import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const accessToken = req.cookies.accessToken;
    const refreshToken = req.cookies.refreshToken;

    if (!accessToken && !refreshToken) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    try {
      // 1. Try to verify the access token first
      if (accessToken) {
        const decoded = jwt.verify(accessToken, JWT_SECRET);
        req.user = decoded;
        return next();
      }
    } catch (error) {
      // Access token is expired or invalid, we will fall through to refresh token check
    }

    // 2. If access token failed, try to use refresh token
    if (!refreshToken) {
      res.status(401).json({ message: "Session expired. Please log in again." });
      return;
    }

    const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || JWT_SECRET;
    const decodedRefresh: any = jwt.verify(refreshToken, REFRESH_SECRET);

    // 3. Since refresh token is valid, we need to generate a new access token.
    // We only put user_id in the refresh token, so we need to fetch the user to get role/username
    const { AppDataSource } = await import("../config/data-source");
    const { UserMaster } = await import("../models/UserMaster");
    const redisClient = (await import("../config/redis")).default;

    // Look up the user in Redis first
    const cachedUser = await redisClient.get(`user:${decodedRefresh.user_id}`);
    let user;

    if (cachedUser) {
      user = JSON.parse(cachedUser);
      // Ensure properties map correctly if pulled from cache
      user.user_id = user.id || user.user_id;
      user.user_level = user.role || user.user_level;
    } else {
      const userRepository = AppDataSource.getRepository(UserMaster);
      user = await userRepository.findOne({
        where: { user_id: decodedRefresh.user_id },
        select: { user_id: true, username: true, user_level: true, active: true }
      });

      if (user) {
        // Repopulate the cache
        const userPayload = {
          id: user.user_id,
          username: user.username,
          role: user.user_level,
          active: user.active
        };
        await redisClient.set(`user:${user.user_id}`, JSON.stringify(userPayload), 'EX', 7 * 24 * 60 * 60);
      }
    }

    if (!user || !user.active) {
      res.status(401).json({ message: "User account disabled or not found." });
      return;
    }

    // Generate new Access Token
    const newAccessToken = jwt.sign(
      { user_id: user.user_id, username: user.username, role: user.user_level },
      JWT_SECRET,
      { expiresIn: "15m" }
    );

    // Set it in cookies
    res.cookie("accessToken", newAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 15 * 60 * 1000 // 15 minutes
    });

    // Proceed with the request
    req.user = { user_id: user.user_id, username: user.username, role: user.user_level };
    next();

  } catch (error) {
    res.status(401).json({ message: "Invalid or expired session" });
  }
};
