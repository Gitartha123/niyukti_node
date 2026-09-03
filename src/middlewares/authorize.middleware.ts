import { Request, Response, NextFunction } from "express";
import { UrlsService } from "../services/private/urls.service";

/**
 * Middleware to check if the authenticated user has permission to access the specified frontend route.
 * This effectively maps backend API endpoints to their frontend authorization matrix counterparts.
 * 
 * @param frontendRoutePath The path of the frontend route (e.g., "/users/levels/add")
 */
export const authorizeFrontendRoute = (...frontendRoutePaths: string[]) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const user = req.user;

            // Ensure the user is authenticated (should be guaranteed if authMiddleware runs first)
            if (!user || user.role === undefined) {
                res.status(401).json({ message: "Authentication required before checking permissions." });
                return;
            }

            // Fetch the permitted route paths for the user's role
            const permittedRoutes = await UrlsService.getPermittedRoutePathsForUser(user.role);

            // Check if ANY of the required frontend routes are in the user's permitted routes
            const hasPermission = frontendRoutePaths.some(path => permittedRoutes.includes(path));

            if (!hasPermission) {
                res.status(403).json({ 
                    message: "Forbidden: You do not have permission to perform this action.",
                    required_routes: frontendRoutePaths
                });
                return;
            }

            // User is authorized, proceed to the next middleware/controller
            next();
        } catch (error) {
            console.error("Authorization Middleware Error:", error);
            res.status(500).json({ message: "Internal server error during authorization check." });
        }
    };
};
