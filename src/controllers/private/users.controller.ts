import { Request, Response, NextFunction } from "express";
import { UsersService } from "../../services/private/users.service";
import { validatePassword } from "../../utils/passwordPolicy.util";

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

    static async createDepartmentUser(req: Request, res: Response, next: NextFunction): Promise<any> {
        try {
            const userData = req.body;
            const newUser = await UsersService.createDepartmentUser(userData);
            return res.status(201).json({ message: "User created successfully", user: { user_id: newUser.user_id, username: newUser.username } });
        } catch (error: any) {
            console.error("Error creating user:", error);
            return res.status(500).json({ message: error.message || "Server error creating user" });
        }
    }

    static async createUserLevel(req: Request, res: Response, next: NextFunction): Promise<any> {
        try {
            const data = req.body;
            const newLevel = await UsersService.createUserLevel(data);
            return res.status(201).json({ message: "User level created successfully", level: { level_id: newLevel.level_id, level_name: newLevel.level_name } });
        } catch (error: any) {
            console.error("Error creating user level:", error);
            if (error.message === "Level name already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: error.message || "Server error creating user level" });
        }
    }
}
