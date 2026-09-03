import { Request, Response, NextFunction } from "express";

export const csrfMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    // CSRF protection is not needed for GET, HEAD, or OPTIONS requests
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        return next();
    }

    const csrfCookie = req.cookies["XSRF-TOKEN"];
    const csrfHeader = req.headers["x-xsrf-token"];

    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        console.warn(`CSRF Validation Failed for ${req.method} ${req.url}. Cookie: ${csrfCookie}, Header: ${csrfHeader}`);
        res.status(403).json({ message: "Invalid or missing CSRF token" });
        return;
    }

    next();
};
