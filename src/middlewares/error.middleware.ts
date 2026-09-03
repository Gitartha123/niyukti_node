import { Request, Response, NextFunction } from "express";

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    // Determine the status code, default to 500 if not specified
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal Server Error";
    let fieldErrors: Record<string, string> | undefined;

    // Handle Zod Validation Errors gracefully
    if (err.name === "ZodError") {
        statusCode = 400;
        message = "Validation failed";
        fieldErrors = {};
        const errorsList = err.errors || err.issues || [];
        if (Array.isArray(errorsList)) {
            errorsList.forEach((e: any) => {
                if (e && e.path) {
                    const path = e.path.join('.');
                    if (path) {
                        fieldErrors![path] = e.message;
                    }
                }
            });
        }
    }

    // Log error details for the server console
    console.error(`[Error] ${statusCode} - ${message}`);
    if (err.stack && process.env.NODE_ENV !== "production") {
        console.error(err.stack);
    }

    // Send the standardized JSON response
    res.status(statusCode).json({
        success: false,
        message: message,
        ...(fieldErrors && { fieldErrors }),
        // Only reveal stack traces in development mode for security
        ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
    });
};
