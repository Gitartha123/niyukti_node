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
    },

    createOffice: async (req: Request, res: Response): Promise<any> => {
        try {
            const officeData = {
                ...req.body,
                state: req.body.state || req.body.state_code || "AS",
                state_code: req.body.state_code || req.body.state || "AS"
            };

            if (!officeData.office_code || !officeData.office_name || !officeData.office_address || !officeData.district) {
                return res.status(400).json({ message: "Missing required fields" });
            }

            const savedOffice = await OnboardingService.createOffice(officeData);

            // Return early for fast response
            return res.status(201).json({ message: "Office created successfully. User and Master Data processing in background.", office_id: savedOffice.office_id });
        } catch (error: any) {
            console.error("Error in createOffice:", error);
            if (error.message === "Details already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error creating office" });
        }
    },

    resetOfficePassword: async (req: Request, res: Response): Promise<any> => {
        try {
            const user = (req as any).user;
            // Check if user is nicadmin (user_level 0)
            if (!user || user.role !== 0) {
                return res.status(403).json({ message: "Forbidden: Only NIC Admin can perform this action" });
            }

            const { officeId } = req.body;

            if (!officeId) {
                return res.status(400).json({ message: "officeId is required" });
            }

            const result = await OnboardingService.resetOfficePassword(Number(officeId));
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in resetOfficePassword:", error);
            if (error.message === "Office not found" || error.message === "Office has no admin user associated" || error.message === "Admin user not found in the system") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error resetting password" });
        }
    }
};
