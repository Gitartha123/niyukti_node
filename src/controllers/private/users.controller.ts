import { Request, Response, NextFunction } from "express";
import { UsersService } from "../../services/private/users.service";

export class UsersController {
    static async getAuditLog(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = (req.query.sortBy || req.query.sort) as string;
            const sortOrder = (req.query.sortOrder || req.query.order) as 'asc' | 'desc';
            
            let filters: Record<string, any> = {};
            if (typeof req.query.filters === 'string') {
                try {
                    filters = JSON.parse(req.query.filters);
                } catch (e) {
                    filters = {};
                }
            } else if (req.query.filters) {
                filters = req.query.filters as Record<string, any>;
            }
            
            const result = await UsersService.getAuditLog({ page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getAuditLogFilters(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UsersService.getAuditLogFilters();
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getLevelsFilters(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UsersService.getLevelsFilters();
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getLevels(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = req.query.sortBy as string;
            const sortOrder = req.query.sortOrder as 'asc' | 'desc';
            let filters: Record<string, any> = {};
            if (typeof req.query.filters === 'string') {
                try {
                    filters = JSON.parse(req.query.filters);
                } catch (e) {
                    filters = {};
                }
            } else if (req.query.filters) {
                filters = req.query.filters as Record<string, any>;
            }
            const result = await UsersService.getLevels({ page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getDepartmentUsersFilters(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UsersService.getDepartmentUsersFilters();
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getDepartmentUsers(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const search = req.query.search as string;
            const sortBy = req.query.sortBy as string;
            const sortOrder = req.query.sortOrder as 'asc' | 'desc';
            let filters: Record<string, any> = {};
            if (typeof req.query.filters === 'string') {
                try {
                    filters = JSON.parse(req.query.filters);
                } catch (e) {
                    filters = {};
                }
            } else if (req.query.filters) {
                filters = req.query.filters as Record<string, any>;
            }
            
            const result = await UsersService.getDepartmentUsers({ page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }
}
