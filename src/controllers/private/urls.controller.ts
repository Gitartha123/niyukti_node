import { Request, Response, NextFunction } from "express";
import { UrlsService } from "../../services/private/urls.service";

export class UrlsController {

    // ========================================
    // NEW DYNAMIC RBAC CONTROLLERS
    // ========================================

    static async getAuthMenus(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string);
            if (isNaN(page)) {
                const result = await UrlsService.getAuthMenus();
                return res.status(200).json(result);
            }
            
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = (req.query.sortBy || req.query.sort) as string;
            const sortOrder = (req.query.sortOrder || req.query.order) as 'asc' | 'desc';
            
            let filters: Record<string, any> = {};
            if (req.query.filters) {
                try {
                    filters = typeof req.query.filters === 'string' ? JSON.parse(req.query.filters) : req.query.filters;
                } catch (e) { }
            }
            
            const result = await UrlsService.getAuthMenus({ page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async createAuthMenu(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.createAuthMenu(req.body);
            res.status(201).json({ message: "Menu created successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async updateAuthMenu(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.updateAuthMenu(id, req.body);
            res.status(200).json({ message: "Menu updated successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async deleteAuthMenu(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.deleteAuthMenu(id);
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getAuthMenuItems(req: Request, res: Response, next: NextFunction) {
        try {
            const menuId = (req.params.menuId as string) ? parseInt((req.params.menuId as string), 10) : undefined;
            
            const page = parseInt(req.query.page as string);
            if (isNaN(page)) {
                const result = await UrlsService.getAuthMenuItems(menuId ? { menuId } : undefined);
                return res.status(200).json(result);
            }
            
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = (req.query.sortBy || req.query.sort) as string;
            const sortOrder = (req.query.sortOrder || req.query.order) as 'asc' | 'desc';
            
            let filters: Record<string, any> = {};
            if (req.query.filters) {
                try {
                    filters = typeof req.query.filters === 'string' ? JSON.parse(req.query.filters) : req.query.filters;
                } catch (e) { }
            }
            
            const result = await UrlsService.getAuthMenuItems({ page, limit, search, sortBy, sortOrder, filters, menuId });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async createAuthMenuItem(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.createAuthMenuItem(req.body);
            res.status(201).json({ message: "Menu item created successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async updateAuthMenuItem(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.updateAuthMenuItem(id, req.body);
            res.status(200).json({ message: "Menu item updated successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async deleteAuthMenuItem(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.deleteAuthMenuItem(id);
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }


    static async getMyMenu(req: Request, res: Response, next: NextFunction) {
        try {
            const userlevelId = req.user?.role;
            if (userlevelId === undefined) return res.status(401).json({ message: "Unauthorized" });
            const result = await UrlsService.getDynamicMenuForUser(userlevelId);
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }
    static async getAuthRoutes(req: Request, res: Response, next: NextFunction) {
        try {
            const unassignedOnly = req.query.unassignedOnly === 'true';
            const excludeMenuItemId = req.query.excludeMenuItemId ? parseInt(req.query.excludeMenuItemId as string, 10) : undefined;

            const page = parseInt(req.query.page as string);
            if (isNaN(page)) {
                const result = await UrlsService.getAuthRoutes({ unassignedOnly, excludeMenuItemId } as any);
                return res.status(200).json(result);
            }
            
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = (req.query.sortBy || req.query.sort) as string;
            const sortOrder = (req.query.sortOrder || req.query.order) as 'asc' | 'desc';
            
            let filters: Record<string, any> = {};
            if (req.query.filters) {
                try {
                    filters = typeof req.query.filters === 'string' ? JSON.parse(req.query.filters) : req.query.filters;
                } catch (e) { }
            }
            
            const result = await UrlsService.getAuthRoutes({ page, limit, search, sortBy, sortOrder, filters, unassignedOnly, excludeMenuItemId });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async createAuthRoute(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.createAuthRoute(req.body);
            res.status(201).json({ message: "Route created successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async updateAuthRoute(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.updateAuthRoute(id, req.body);
            res.status(200).json({ message: "Route updated successfully", data: result });
        } catch (error) {
            next(error);
        }
    }

    static async deleteAuthRoute(req: Request, res: Response, next: NextFunction) {
        try {
            const id = parseInt((req.params.id as string), 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await UrlsService.deleteAuthRoute(id);
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getAuthRoutePermissions(req: Request, res: Response, next: NextFunction) {
        try {
            const userlevelId = parseInt((req.params.userlevelId as string), 10);
            if (isNaN(userlevelId)) return res.status(400).json({ message: "Invalid userlevel ID" });
            
            const page = parseInt(req.query.page as string);
            if (isNaN(page)) {
                const result = await UrlsService.getAuthRoutePermissionsByUserLevel(userlevelId);
                return res.status(200).json(result);
            }
            
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = (req.query.sortBy || req.query.sort) as string;
            const sortOrder = (req.query.sortOrder || req.query.order) as 'asc' | 'desc';
            
            let filters: Record<string, any> = {};
            if (req.query.filters) {
                try {
                    filters = typeof req.query.filters === 'string' ? JSON.parse(req.query.filters) : req.query.filters;
                } catch (e) { }
            }
            
            const result = await UrlsService.getAuthRoutePermissionsByUserLevel(userlevelId, { page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async setAuthRoutePermissions(req: Request, res: Response, next: NextFunction) {
        try {
            const userlevelId = req.body.userlevel_id;
            const permissions = req.body.permissions;
            const result = await UrlsService.setAuthRoutePermissions(userlevelId, permissions);
            
            // Invalidate the cache for this user level so their next request gets fresh permissions
            UrlsService.clearPermissionCache(userlevelId);
            
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }
}
