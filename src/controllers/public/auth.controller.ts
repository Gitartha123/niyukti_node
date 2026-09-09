import { Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { AuthService } from "../../services/public/auth.service";
import { UrlsService } from "../../services/private/urls.service";

const PRIVATE_KEY = process.env.RSA_PRIVATE_KEY?.replace(/\\n/g, '\n') || "";
const JWT_SECRET = process.env.JWT_SECRET || "";

export const AuthController = {
    register: async (req: Request, res: Response): Promise<any> => {
        try {
            const { username, password, name, user_level } = req.body;

            const existingUser = await AuthService.findUserForRegister(username);
            if (existingUser) {
                return res.status(400).json({ message: "Username already exists" });
            }

            // Standard bcrypt hashing for the database
            const passwordHash = await bcrypt.hash(password, 10);

            await AuthService.createUser({
                username,
                password: passwordHash,
                name,
                user_level: user_level || 1,
                active: true,
                login_failure_count: 0,
                first_login_flag: true
            });
            return res.status(201).json({ message: "User created successfully" });
        } catch (error) {
            console.error("Register Error:", error);
            return res.status(500).json({ message: "Server error during registration" });
        }
    },

    login: async (req: Request, res: Response): Promise<any> => {
        try {
            const { username, encryptedPassword } = req.body;

            if (!PRIVATE_KEY) {
                return res.status(500).json({ message: "Server misconfiguration: Missing RSA key" });
            }

            // 1. Decrypt the incoming password using RSA
            let plaintextPassword;
            try {
                const decryptedPasswordBuffer = crypto.privateDecrypt(
                    {
                        key: PRIVATE_KEY,
                        padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
                    },
                    Buffer.from(encryptedPassword, 'base64')
                );
                plaintextPassword = decryptedPasswordBuffer.toString('utf8');
            } catch (decryptionError) {
                return res.status(400).json({ message: "Invalid payload formatting or decryption failed" });
            }

            // 2. Fetch the user from the database
            const user = await AuthService.findUserForLogin(username);

            if (!user) {
                return res.status(401).json({ message: "Invalid credentials" });
            }

            if (user.active !== true) {
                return res.status(401).json({ message: "Not activated, Please contact with the authoritative administrator" });
            }

            // 3. Verify using Bcrypt
            const isMatch = await bcrypt.compare(plaintextPassword, user.password);

            if (!isMatch) {
                // Increment login_failure_count
                user.login_failure_count += 1;
                await AuthService.updateUser(user);
                return res.status(401).json({ message: "Invalid credentials" });
            }

            // Success! Reset failure count and update last_login_dt
            user.login_failure_count = 0;
            user.last_login_dt = new Date();
            await AuthService.updateUser(user);

            // Cache user in Redis removed
            // Cache expires in 7 days, aligning with the refresh token
            // Generate Access Token (short-lived)
            const accessToken = jwt.sign(
                { user_id: user.user_id, username: user.username, role: user.user_level },
                JWT_SECRET,
                { expiresIn: "15m" }
            );

            // Generate Refresh Token (long-lived)
            const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || JWT_SECRET;
            const refreshToken = jwt.sign(
                { user_id: user.user_id },
                REFRESH_SECRET,
                { expiresIn: "7d" }
            );

            // Generate CSRF Token
            const csrfToken = crypto.randomUUID();

            // Send tokens as HTTP-only cookies
            res.cookie("accessToken", accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/",
                maxAge: 15 * 60 * 1000 // 15 minutes
            });

            res.cookie("refreshToken", refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/",
                maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
            });

            // Set CSRF token in a non-HttpOnly cookie so frontend can read it
            res.cookie("XSRF-TOKEN", csrfToken, {
                httpOnly: false,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/",
                maxAge: 15 * 60 * 1000 // 15 minutes
            });

            // Get permitted routes
            const permittedRoutes = await UrlsService.getPermittedRoutePathsForUser(user.user_level);

            return res.status(200).json({
                message: "Login successful",
                token: accessToken, // Keeping this in the body just in case your frontend currently relies on it
                user: {
                    user_id: user.user_id,
                    username: user.username,
                    name: user.name,
                    role: user.user_level,
                    office_id: user.office_id,
                    user_level: user.user_level,
                    first_login: user.first_login_flag,
                    permitted_routes: permittedRoutes
                }
            });
        } catch (error) {
            console.error("Login Error:", error);
            return res.status(500).json({ message: "Server error during login" });
        }
    },

    me: async (req: Request, res: Response): Promise<any> => {
        try {
            // req.user is set by the authMiddleware
            if (!req.user) {
                return res.status(401).json({ message: "Not authenticated" });
            }

            const user = await AuthService.findUserById(req.user.user_id);

            if (!user || !user.active) {
                return res.status(401).json({ message: "User not found or disabled" });
            }

            const permittedRoutes = await UrlsService.getPermittedRoutePathsForUser(user.user_level);

            return res.status(200).json({
                user: {
                    user_id: user.user_id,
                    username: user.username,
                    name: user.name,
                    role: user.user_level,
                    office_id: user.office_id,
                    user_level: user.user_level,
                    permitted_routes: permittedRoutes
                }
            });
        } catch (error) {
            console.error("Me Error:", error);
            return res.status(500).json({ message: "Server error retrieving user profile" });
        }
    },

    logout: async (req: Request, res: Response): Promise<any> => {

        // The refresh token check and decoding logic was removed here since Redis is no longer used.

        // Clear cookies for the root path (the new standard)
        res.clearCookie("accessToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/"
        });
        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/"
        });
        res.clearCookie("XSRF-TOKEN", {
            httpOnly: false,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/"
        });

        // Clear cookies for the old path (in case there are stale cookies stuck in the browser from earlier testing)
        res.clearCookie("accessToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/api/auth/login"
        });
        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/api/auth/login"
        });

        return res.status(200).json({ message: "Logged out successfully" });
    }
};
