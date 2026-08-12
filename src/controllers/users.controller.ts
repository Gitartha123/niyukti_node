import { Request, Response, NextFunction } from "express";
import { UsersService } from "../services/users.service";

export class UsersController {
    static async getAuditLog(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            
            const result = await UsersService.getAuditLog({ page, limit });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getLevels(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            
            const result = await UsersService.getLevels({ page, limit });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getDepartmentUsers(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            
            const result = await UsersService.getDepartmentUsers({ page, limit });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }
}
