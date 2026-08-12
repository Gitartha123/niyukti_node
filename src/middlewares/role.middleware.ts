import { Request, Response, NextFunction } from "express";

export const requireLevel0 = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  // Assuming req.user.role contains the user_level
  if (req.user.role !== 0) {
    res.status(403).json({ message: "Access denied. Requires user level 0." });
    return;
  }

  next();
};
