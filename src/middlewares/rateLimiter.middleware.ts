import { Request, Response, NextFunction } from "express";
import redisClient from "../config/redis";

/**
 * Creates a rate limiting middleware using Redis.
 * @param limit Maximum number of requests allowed within the time window.
 * @param windowSec Time window in seconds.
 */
export const rateLimiter = (limit: number, windowSec: number) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            // Use IP address as the identifier. 
            // In a production environment behind a reverse proxy (like Nginx), make sure `app.set('trust proxy', 1)` is enabled in Express.
            const identifier = req.ip || req.socket.remoteAddress || "unknown_ip";
            const key = `ratelimit:${req.path}:${identifier}`;

            // Increment the request count for this identifier
            const currentCount = await redisClient.incr(key);

            // If it's the first request, set the expiration window
            if (currentCount === 1) {
                await redisClient.expire(key, windowSec);
            }

            // Check if limit is exceeded
            if (currentCount > limit) {
                res.status(429).json({ 
                    message: "Too many requests. Please try again later.",
                    retryAfter: windowSec
                });
                return;
            }

            next();
        } catch (error) {
            console.error("Redis Rate Limiter Error:", error);
            // If Redis fails, it's safer to bypass the rate limiter rather than completely blocking traffic
            next();
        }
    };
};
