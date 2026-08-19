import { Request, Response, NextFunction } from "express";
import { UrlsService } from "../../services/private/urls.service";

export class UrlsController {
    static async getUrls(req: Request, res: Response, next: NextFunction) {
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
                    // Fallback
                    filters = {};
                }
            } else if (req.query.filters) {
                filters = req.query.filters as Record<string, any>;
            }
            
            const result = await UrlsService.getUrls({ page, limit, search, sortBy, sortOrder, filters });
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getMenu(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.getMenu();
            res.status(200).json(result);
        } catch (error) {
            next(error);
        }
    }

    static async getControllers(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.getControllers();
            res.status(200).json({ data: result });
        } catch (error) {
            next(error);
        }
    }

    static async addUrl(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.addUrl(req.body);
            res.status(201).json({ message: "URL added successfully", data: result });
        } catch (error) {
            next(error);
        }
    }
}
