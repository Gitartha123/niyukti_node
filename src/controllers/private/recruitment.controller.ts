import { Request, Response } from "express";
import { RecruitmentService } from "../../services/private/recruitment.service";
import { AppDataSource } from "../../config/data-source";
import { UserMaster } from "../../models/UserMaster";

export const RecruitmentController = {
    /**
     * Save Step 1 basic details draft
     */
    saveStep1Draft: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id || req.query.office_id;

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) {
                        officeId = user.office_id;
                    }
                }
            }

            if (officeId) {
                officeId = Number(officeId);
            }

            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }

            const { rec_id, rec_number, rec_date, rec_details, public_url_userdefined, start_date, end_date, postDetails } = req.body;

            if (!rec_number || !rec_date || !rec_details) {
                return res.status(400).json({ message: "Recruitment number, date, and details are required." });
            }

            const result = await RecruitmentService.saveStep1Draft(officeId, {
                rec_id: rec_id ? Number(rec_id) : undefined,
                rec_number,
                rec_date,
                rec_details,
                public_url_userdefined,
                start_date,
                end_date,
                postDetails: Array.isArray(postDetails) ? postDetails : []
            });

            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in saveStep1Draft controller:", error);
            const status = error.statusCode || 500;
            return res.status(status).json({
                message: error.message || "Failed to save recruitment draft.",
                field: error.field
            });
        }
    },

    /**
     * Check uniqueness of recruitment number or custom URL
     */
    checkUniqueness: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_number, public_url_userdefined, current_rec_id } = req.body;
            const result = await RecruitmentService.checkUniqueness({
                rec_number,
                public_url_userdefined,
                current_rec_id: current_rec_id ? Number(current_rec_id) : undefined
            });

            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in checkUniqueness controller:", error);
            return res.status(500).json({ message: error.message || "Failed to check uniqueness." });
        }
    },

    /**
     * Get all recruitments for the office with post names and status
     */
    getOfficeRecruitments: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) {
                        officeId = user.office_id;
                    }
                }
            }

            if (officeId) {
                officeId = Number(officeId);
            }

            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }

            const { page, limit, search, sortBy, sortOrder } = req.query;

            const result = await RecruitmentService.getOfficeRecruitments(officeId, {
                page: page ? Number(page) : 1,
                limit: limit ? Number(limit) : 10,
                search: typeof search === "string" ? search : undefined,
                sortBy: typeof sortBy === "string" ? sortBy : undefined,
                sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : undefined
            });

            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getOfficeRecruitments controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch recruitments list." });
        }
    },

    /**
     * Get recruitment draft details
     */
    getRecruitmentDraft: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const recId = Number(req.params.recId);

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) {
                        officeId = user.office_id;
                    }
                }
            }

            if (officeId) {
                officeId = Number(officeId);
            }

            if (!recId) {
                return res.status(400).json({ message: "Invalid recruitment ID" });
            }

            const draft = await RecruitmentService.getRecruitmentDraft(officeId, recId);
            if (!draft) {
                return res.status(404).json({ message: "Recruitment draft not found" });
            }

            return res.status(200).json({ success: true, data: draft });
        } catch (error: any) {
            console.error("Error in getRecruitmentDraft controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch recruitment draft." });
        }
    },

    /**
     * Get sections joined with section_master for a recruitment
     */
    
    getSections: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const recId = Number(req.query.rec_id || req.params.recId);
            const postCode = req.query.post_code ? Number(req.query.post_code) : undefined;

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) {
                        officeId = user.office_id;
                    }
                }
            }

            if (officeId) {
                officeId = Number(officeId);
            }

            if (!recId) {
                return res.status(400).json({ message: "Recruitment ID is required" });
            }

            const result = await RecruitmentService.getSections(officeId, recId, postCode);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getSections controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch sections." });
        }
    },

    /**
     * Reorder sections (update sec_poition & sec_active)
     */
    reorderSections: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, sections } = req.body;

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) {
                        officeId = user.office_id;
                    }
                }
            }

            if (officeId) {
                officeId = Number(officeId);
            }

            const recId = Number(rec_id);

            if (!recId) {
                return res.status(400).json({ message: "Recruitment ID is required" });
            }

            if (!Array.isArray(sections) || sections.length === 0) {
                return res.status(400).json({ message: "Sections array is required" });
            }

            const result = await RecruitmentService.reorderSections(officeId, recId, sections);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in reorderSections controller:", error);
            return res.status(500).json({ message: error.message || "Failed to reorder sections." });
        }
    }
};

