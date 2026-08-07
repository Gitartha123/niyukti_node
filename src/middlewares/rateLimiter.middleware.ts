import { Request, Response, NextFunction } from "express";

const rateLimits = new Map<string, { count: number; expiresAt: number }>();

/**
 * Creates a simple in-memory rate limiting middleware.
 * @param limit Maximum number of requests allowed within the time window.
 * @param windowSec Time window in seconds.
 */
export const rateLimiter = (limit: number, windowSec: number) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const identifier = req.ip || req.socket.remoteAddress || "unknown_ip";
            const key = `ratelimit:${req.path}:${identifier}`;
            const now = Date.now();

            let record = rateLimits.get(key);

            if (!record || record.expiresAt < now) {
                // Initial or expired
                record = { count: 1, expiresAt: now + windowSec * 1000 };
                rateLimits.set(key, record);
            } else {
                record.count += 1;
            }

            // Check if limit is exceeded
            if (record.count > limit) {
                res.status(429).json({ 
                    message: "Too many requests. Please try again later.",
                    retryAfter: Math.ceil((record.expiresAt - now) / 1000)
                });
                return;
            }

            next();
        } catch (error) {
            console.error("Rate Limiter Error:", error);
            next();
        }
    };
};
