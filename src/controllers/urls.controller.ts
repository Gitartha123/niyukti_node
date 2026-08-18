import { Request, Response, NextFunction } from "express";
import { UrlsService } from "../services/urls.service";

export class UrlsController {
    static async getUrls(req: Request, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            
            const result = await UrlsService.getUrls({ page, limit });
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

    static async addUrl(req: Request, res: Response, next: NextFunction) {
        try {
            const result = await UrlsService.addUrl(req.body);
            res.status(201).json({ message: "URL added successfully", data: result });
        } catch (error) {
            next(error);
        }
    }
}
