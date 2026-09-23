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
            const { rec_id, sections, post_code } = req.body;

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
            const postCode = post_code ? Number(post_code) : undefined;

            if (!recId) {
                return res.status(400).json({ message: "Recruitment ID is required" });
            }

            if (!Array.isArray(sections) || sections.length === 0) {
                return res.status(400).json({ message: "Sections array is required" });
            }

            const result = await RecruitmentService.reorderSections(officeId, recId, sections, postCode);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in reorderSections controller:", error);
            return res.status(500).json({ message: error.message || "Failed to reorder sections." });
        }
    },

    /**
     * Get post field mapping for a post and section
     */
    getPostFields: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const postCode = Number(req.query.post_code);
            const secId = Number(req.query.sec_id);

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

            if (!officeId || isNaN(postCode) || isNaN(secId)) {
                return res.status(400).json({ message: "Office ID, post_code, and sec_id are required" });
            }

            const result = await RecruitmentService.getPostFields(officeId, postCode, secId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostFields controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch post fields." });
        }
    },

    /**
     * Update post field mapping configuration & order
     */
    
    updatePostFields: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { post_code, sec_id, fields } = req.body;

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

            const pCode = Number(post_code);
            const sId = Number(sec_id);

            if (!officeId || isNaN(pCode) || isNaN(sId)) {
                return res.status(400).json({ message: "Office ID, post_code, and sec_id are required" });
            }

            if (!Array.isArray(fields) || fields.length === 0) {
                return res.status(400).json({ message: "Fields array is required" });
            }

            const result = await RecruitmentService.updatePostFields(officeId, pCode, sId, fields);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updatePostFields controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update post fields." });
        }
    },

    /**
     * Get which post_codes the user has explicitly saved in Step 2
     * (reads from step2_configured_posts column in office_recruitments)
     */
    getConfiguredPosts: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const recId = Number(req.query.rec_id);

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

            if (!recId || isNaN(recId)) {
                return res.status(400).json({ message: "rec_id query param is required" });
            }

            const result = await RecruitmentService.getConfiguredPosts(officeId, recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPosts controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts." });
        }
    },

    /**
     * Finalize Step 2: advance current_step to 3 when all posts are configured
     */
    finalizeStep2: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id } = req.body;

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
                return res.status(400).json({ message: "rec_id is required" });
            }

            await AppDataSource.query(
                `UPDATE office_recruitments SET current_step = GREATEST(COALESCE(current_step, 1), 3) WHERE office_id = ? AND rec_id = ?`,
                [officeId, recId]
            );

            return res.status(200).json({ success: true, message: "Step 2 finalized. Proceeding to Step 3." });
        } catch (error: any) {
            console.error("Error in finalizeStep2 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 2." });
        }
    },

    /**
     * Get configured posts for Step 3
     */
    getConfiguredPostsStep3: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const rec_id = req.query.rec_id ? Number(req.query.rec_id) : 0;
            if (!rec_id) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep3(Number(officeId), rec_id);
            return res.status(200).json({ success: true, ...result });
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep3 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts." });
        }
    },

    /**
     * Get educational qualifications for a post_code (Step 3)
     */
    getPostQualifications: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const post_code = req.query.post_code ? Number(req.query.post_code) : 0;
            if (!post_code) {
                return res.status(400).json({ message: "post_code query parameter is required" });
            }

            const result = await RecruitmentService.getPostQualifications(Number(officeId), post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostQualifications controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch post qualifications." });
        }
    },

    /**
     * Update post educational qualifications (Step 3)
     */
    updatePostQualifications: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const { rec_id, post_code, qualifications } = req.body;
            const pCode = Number(post_code);
            const recId = rec_id ? Number(rec_id) : undefined;

            const result = await RecruitmentService.updatePostQualifications(Number(officeId), recId, pCode, qualifications);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updatePostQualifications controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update post qualifications." });
        }
    },

    /**
     * Finalize Step 3: advance current_step to 4 when all posts are configured
     */
    finalizeStep3: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id } = req.body;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            await AppDataSource.query(
                `UPDATE office_recruitments SET current_step = GREATEST(COALESCE(current_step, 1), 4) WHERE office_id = ? AND rec_id = ?`,
                [Number(officeId), recId]
            );

            return res.status(200).json({ success: true, message: "Step 3 finalized. Proceeding to Step 4." });
        } catch (error: any) {
            console.error("Error in finalizeStep3 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 3." });
        }
    },

    /**
     * Get configured posts for Step 4
     */
    getConfiguredPostsStep4: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const rec_id = req.query.rec_id ? Number(req.query.rec_id) : 0;
            if (!rec_id) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep4(Number(officeId), rec_id);
            return res.status(200).json({ success: true, ...result });
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep4 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts." });
        }
    },

    /**
     * Get document upload mappings for a post_code (Step 4)
     */
    getPostDocs: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const post_code = req.query.post_code ? Number(req.query.post_code) : 0;
            if (!post_code) {
                return res.status(400).json({ message: "post_code query parameter is required" });
            }

            const result = await RecruitmentService.getPostDocs(Number(officeId), post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostDocs controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch post document mappings." });
        }
    },

    /**
     * Update post document upload mappings (Step 4)
     */
    updatePostDocs: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const { rec_id, post_code, documents } = req.body;
            const pCode = Number(post_code);
            const recId = rec_id ? Number(rec_id) : undefined;

            const result = await RecruitmentService.updatePostDocs(Number(officeId), recId, pCode, documents);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updatePostDocs controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update post document mappings." });
        }
    },

    /**
     * Finalize Step 4: advance current_step to 5 when all posts are configured
     */
    finalizeStep4: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id } = req.body;
            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            await AppDataSource.query(
                `UPDATE office_recruitments SET current_step = GREATEST(COALESCE(current_step, 1), 5) WHERE office_id = ? AND rec_id = ?`,
                [Number(officeId), recId]
            );

            return res.status(200).json({ success: true, message: "Step 4 finalized. Proceeding to Step 5." });
        } catch (error: any) {
            console.error("Error in finalizeStep4 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 4." });
        }
    }
};


