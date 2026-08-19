import { Request, Response } from "express";
import { OnboardingService } from "../../services/private/onboarding.service";

export const OnboardingController = {
    getRecruiterDetailsFilters: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await OnboardingService.getRecruitersFilters();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getRecruiterDetailsFilters:", error);
            return res.status(500).json({ message: "Server error fetching recruiter filters" });
        }
    },

    getRecruiterDetails: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit, search, sortBy, sortOrder } = req.query;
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
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc',
                filters
            };
            
            // Controller just handles the request/response, the Service does the heavy lifting
            const results = await OnboardingService.getRecruiters(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getRecruiterDetails:", error);
            return res.status(500).json({ message: "Server error fetching recruiter details" });
        }
    },

    getOfficeListFilters: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await OnboardingService.getOfficeListFilters();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getOfficeListFilters:", error);
            return res.status(500).json({ message: "Server error fetching office list filters" });
        }
    },

    getOfficeList: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit, search, sortBy, sortOrder } = req.query;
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
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc',
                filters
            };
            
            const results = await OnboardingService.getOfficeList(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getOfficeList:", error);
            return res.status(500).json({ message: "Server error fetching office list" });
        }
    }
};
