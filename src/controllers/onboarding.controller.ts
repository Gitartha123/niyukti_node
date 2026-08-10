import { Request, Response } from "express";
import { OnboardingService } from "../services/onboarding.service";

export const OnboardingController = {
    getRecruiterDetails: async (req: Request, res: Response): Promise<any> => {
        try {
            const { order, page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            // Controller just handles the request/response, the Service does the heavy lifting
            const results = await OnboardingService.getRecruiters(paginationOptions, order as string);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getRecruiterDetails:", error);
            return res.status(500).json({ message: "Server error fetching recruiter details" });
        }
    },

    getOfficeList: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await OnboardingService.getOfficeList(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getOfficeList:", error);
            return res.status(500).json({ message: "Server error fetching office list" });
        }
    }
};
