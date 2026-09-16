import { Request, Response, NextFunction } from "express";
import { UsersService } from "../../services/private/users.service";
import { validatePassword } from "../../utils/passwordPolicy.util";
import { AppDataSource } from "../../config/data-source";
import { UserMaster } from "../../models/UserMaster";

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
            const userLevelId = req.user?.role;
            let officeId = req.user?.office_id;
            
            if (!officeId && req.user?.user_id) {
                const user = await AppDataSource.getRepository(UserMaster).findOne({
                    where: { user_id: req.user.user_id },
                    select: { office_id: true }
                });
                officeId = user?.office_id;
            }

            const result = await UsersService.getDepartmentUsersFilters({ userLevelId, officeId });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getDepartmentUsers(req: Request, res: Response, next: NextFunction) {
        try {
            const userLevelId = req.user?.role;
            let officeId = req.user?.office_id;
            
            if (!officeId && req.user?.user_id) {
                const user = await AppDataSource.getRepository(UserMaster).findOne({
                    where: { user_id: req.user.user_id },
                    select: { office_id: true }
                });
                officeId = user?.office_id;
            }
            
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
            
            const result = await UsersService.getDepartmentUsers({ page, limit, search, sortBy, sortOrder, filters, userLevelId, officeId } as any);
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

    static async toggleUserStatus(req: Request, res: Response, next: NextFunction): Promise<any> {
        try {
            const userId = parseInt(req.params.userId as string, 10);
            if (isNaN(userId)) {
                return res.status(400).json({ message: "Invalid user ID" });
            }

            const requestingUserId = req.user!.userId;
            const requestingUserLevel = req.user!.userLevel;
            
            // Get requester officeId dynamically if missing (system admin fallback from db done in service)
            let requestingOfficeId = req.user!.officeId;

            const updatedUser = await UsersService.toggleUserStatus(
                userId, 
                requestingUserId, 
                requestingUserLevel, 
                requestingOfficeId || 0
            );

            return res.status(200).json({ 
                message: `User status successfully ${updatedUser.active ? 'activated' : 'deactivated'}`, 
                active: updatedUser.active 
            });
        } catch (error: any) {
            console.error("Error toggling user status:", error);
            if (error.message === "Cannot change your own status." || error.message === "Unauthorized to modify this user.") {
                return res.status(403).json({ message: error.message });
            }
            if (error.message === "User not found.") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error toggling user status." });
        }
    }

    static async updateUserLevel(req: Request, res: Response): Promise<any> {
        try {
            const id = parseInt(req.params.id as string);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const data = req.body;
            const updatedLevel = await UsersService.updateUserLevel(id, data);
            return res.status(200).json({ message: "User level updated successfully", level: updatedLevel });
        } catch (error: any) {
            console.error("Error in updateUserLevel:", error);
            if (error.message === "User level not found.") {
                return res.status(404).json({ message: error.message });
            }
            if (error.message === "Level name already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating user level" });
        }
    }

    static async getDepartmentUserById(req: Request, res: Response): Promise<any> {
        try {
            const id = parseInt(req.params.id as string, 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const user = await UsersService.getDepartmentUserById(id);
            return res.status(200).json(user);
        } catch (error: any) {
            console.error("Error in getDepartmentUserById:", error);
            if (error.message === "User not found.") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: error.message || "Server error fetching user" });
        }
    }

    static async updateDepartmentUser(req: Request, res: Response): Promise<any> {
        try {
            const id = parseInt(req.params.id as string);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const data = req.body;
            const updatedUser = await UsersService.updateDepartmentUser(id, data);
            return res.status(200).json({ message: "User updated successfully", user: updatedUser });
        } catch (error: any) {
            console.error("Error in updateDepartmentUser:", error);
            if (error.message === "User not found.") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: error.message || "Server error updating user" });
        }
    }
}
