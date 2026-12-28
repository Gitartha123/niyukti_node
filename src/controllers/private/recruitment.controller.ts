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
     * Get all active Step 2 mapped fields for a post (for document field dependencies mapping)
     */
    getStep2MappedFields: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const postCode = Number(req.query.post_code);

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

            if (!officeId || isNaN(postCode)) {
                return res.status(400).json({ message: "Office ID and post_code are required" });
            }

            const result = await RecruitmentService.getStep2MappedFields(officeId, postCode);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getStep2MappedFields controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch step 2 mapped fields." });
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
    },

    /**
     * Get configured posts for Step 5
     */
    getConfiguredPostsStep5: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep5(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep5 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts for Step 5." });
        }
    },

    /**
     * Get post experience mapping (Step 5)
     */
    getPostExperience: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const rec_id = Number(req.query.rec_id);
            const post_code = req.query.post_code ? Number(req.query.post_code) : undefined;

            if (!rec_id) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [rec_id]);
                if (rows && rows.length > 0) {
                    officeId = rows[0].office_id;
                }
            }

            const result = await RecruitmentService.getPostExperience(Number(officeId || 1), rec_id, post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostExperience controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch post experience." });
        }
    },

    /**
     * Update post experience mapping (Step 5 - supports single and batch save for all posts)
     */
    updatePostExperience: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, posts, post_code, experience, mandetory } = req.body;
            const recId = Number(rec_id);

            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
                if (rows && rows.length > 0) {
                    officeId = rows[0].office_id;
                }
            }

            let postsData: Array<{ post_code: number | string; experience?: boolean | number; mandetory?: boolean | number }> = [];
            if (Array.isArray(posts) && posts.length > 0) {
                postsData = posts;
            } else if (post_code) {
                postsData = [{ post_code, experience, mandetory }];
            }

            const result = await RecruitmentService.updatePostExperience(
                Number(officeId || 1),
                recId,
                postsData
            );
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updatePostExperience controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update post experience." });
        }
    },

    /**
     * Finalize Step 5: advance current_step to 6
     */
    finalizeStep5: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_id } = req.body;
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.finalizeStep5(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in finalizeStep5 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 5." });
        }
    },

    /**
     * Get configured posts for Step 6
     */
    getConfiguredPostsStep6: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep6(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep6 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts for Step 6." });
        }
    },

    /**
     * Get reservation age & category fee criteria for a post_code (Step 6)
     */
    getPostCategoryAge: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const post_code = Number(req.query.post_code);

            if (isNaN(post_code) || post_code <= 0) {
                return res.status(400).json({ message: "post_code query parameter is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId) {
                const rec_id = req.query.rec_id ? Number(req.query.rec_id) : undefined;
                if (rec_id) {
                    const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [rec_id]);
                    if (rows && rows.length > 0) officeId = rows[0].office_id;
                }
            }

            const result = await RecruitmentService.getPostCategoryAge(Number(officeId || 1), post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostCategoryAge controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch post category age criteria." });
        }
    },

    /**
     * Update reservation age & category fee criteria for a post_code (Step 6)
     */
    updatePostCategoryAge: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, post_code, categories } = req.body;
            const pCode = Number(post_code);
            const recId = rec_id ? Number(rec_id) : undefined;

            if (isNaN(pCode) || pCode <= 0) {
                return res.status(400).json({ message: "post_code is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && recId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.updatePostCategoryAge(
                Number(officeId || 1),
                recId,
                pCode,
                categories
            );
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updatePostCategoryAge controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update post category age criteria." });
        }
    },

    /**
     * Finalize Step 6: advance current_step to 7
     */
    finalizeStep6: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_id } = req.body;
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.finalizeStep6(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in finalizeStep6 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 6." });
        }
    },

    /**
     * Get configured posts for Step 7
     */
    getConfiguredPostsStep7: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep7(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep7 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts for Step 7." });
        }
    },

    /**
     * Get age cut-off date for a post_code (Step 7)
     */
    getAgeCutoffDate: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const post_code = Number(req.query.post_code);

            if (isNaN(post_code) || post_code <= 0) {
                return res.status(400).json({ message: "post_code query parameter is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId) {
                const rec_id = req.query.rec_id ? Number(req.query.rec_id) : undefined;
                if (rec_id) {
                    const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [rec_id]);
                    if (rows && rows.length > 0) officeId = rows[0].office_id;
                }
            }

            const result = await RecruitmentService.getAgeCutoffDate(Number(officeId || 1), post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getAgeCutoffDate controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch age cut-off date." });
        }
    },

    /**
     * Update age cut-off date for a post_code (Step 7)
     */
    updateAgeCutoffDate: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, post_code, cdate, enabled } = req.body;
            const pCode = Number(post_code);
            const recId = rec_id ? Number(rec_id) : undefined;

            if (isNaN(pCode) || pCode <= 0) {
                return res.status(400).json({ message: "post_code is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && recId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.updateAgeCutoffDate(
                Number(officeId || 1),
                recId,
                pCode,
                cdate,
                enabled
            );
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updateAgeCutoffDate controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update age cut-off date." });
        }
    },

    /**
     * Finalize Step 7: advance current_step to 8
     */
    finalizeStep7: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_id } = req.body;
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.finalizeStep7(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in finalizeStep7 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 7." });
        }
    },

    /**
     * Get configured posts for Step 8
     */
    getConfiguredPostsStep8: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }
            const result = await RecruitmentService.getConfiguredPostsStep8(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep8 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts for Step 8." });
        }
    },

    /**
     * Get instruction page for a recruitment / post_code (Step 8)
     */
    getInstructionPage: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const rec_id = Number(req.query.rec_id);
            const post_code = req.query.post_code ? Number(req.query.post_code) : 0;

            if (isNaN(rec_id) || rec_id <= 0) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && rec_id) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [rec_id]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.getInstructionPage(Number(officeId || 1), rec_id, post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getInstructionPage controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch instruction page." });
        }
    },

    /**
     * Update instruction page for a recruitment / post_code (Step 8)
     */
    updateInstructionPage: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, post_code, instruction } = req.body;
            const recId = Number(rec_id);
            const pCode = Number(post_code) || 0;

            if (isNaN(recId) || recId <= 0) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && recId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.updateInstructionPage(
                Number(officeId || 1),
                recId,
                pCode,
                instruction
            );
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updateInstructionPage controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update instruction page." });
        }
    },

    /**
     * Finalize Step 8: advance current_step to 9
     */
    finalizeStep8: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_id } = req.body;
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.finalizeStep8(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in finalizeStep8 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 8." });
        }
    },

    /**
     * Get Acknowledgement page for a recruitment / post_code (Step 9)
     */
    getAcknowledgementPage: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const rec_id = Number(req.query.rec_id);
            const post_code = req.query.post_code ? Number(req.query.post_code) : 0;

            if (isNaN(rec_id) || rec_id <= 0) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && rec_id) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [rec_id]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.getAcknowledgementPage(Number(officeId || 1), rec_id, post_code);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getAcknowledgementPage controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch acknowledgement page." });
        }
    },

    /**
     * Update Acknowledgement page for a recruitment / post_code (Step 9)
     */
    updateAcknowledgementPage: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const { rec_id, post_code, ack_page } = req.body;
            const recId = Number(rec_id);
            const pCode = Number(post_code);

            if (isNaN(recId) || recId <= 0) {
                return res.status(400).json({ message: "rec_id is required" });
            }
            if (isNaN(pCode) || pCode <= 0) {
                return res.status(400).json({ message: "valid post_code is required" });
            }

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }

            if (!officeId && recId) {
                const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
                if (rows && rows.length > 0) officeId = rows[0].office_id;
            }

            const result = await RecruitmentService.updateAcknowledgementPage(
                Number(officeId || 1),
                recId,
                pCode,
                ack_page
            );
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updateAcknowledgementPage controller:", error);
            return res.status(500).json({ message: error.message || "Failed to update acknowledgement page." });
        }
    },

    /**
     * Get configured posts for Step 9
     */
    getConfiguredPostsStep9: async (req: Request, res: Response): Promise<any> => {
        try {
            const rec_id = Number(req.query.rec_id);
            if (isNaN(rec_id) || rec_id <= 0) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.getConfiguredPostsStep9(rec_id);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getConfiguredPostsStep9 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to fetch configured posts for step 9." });
        }
    },

    /**
     * Finalize Step 9: advance current_step to 10 (Publish Statement)
     */
    finalizeStep9: async (req: Request, res: Response): Promise<any> => {
        try {
            const { rec_id } = req.body;
            const recId = Number(rec_id);
            if (!recId) {
                return res.status(400).json({ message: "rec_id is required" });
            }

            const result = await RecruitmentService.finalizeStep9(recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in finalizeStep9 controller:", error);
            return res.status(500).json({ message: error.message || "Failed to finalize step 9." });
        }
    },

    // ======================== STEP 10: DASHBOARD LINKS & PUBLISH ========================

    /**
     * Helper to resolve office_id for the authenticated user
     */
    resolveOfficeId: async (req: Request, recId?: number): Promise<number | null> => {
        let officeId = req.user?.officeId || req.user?.office_id || req.body?.office_id || req.query?.office_id;
        if (!officeId) {
            const userId = req.user?.user_id || req.user?.userId || req.user?.id;
            if (userId) {
                const userRepo = AppDataSource.getRepository(UserMaster);
                const user = await userRepo.findOne({ where: { user_id: userId } });
                if (user && user.office_id) officeId = user.office_id;
            }
        }
        if (!officeId && recId) {
            const rows = await AppDataSource.query(`SELECT office_id FROM office_recruitments WHERE rec_id = ?`, [recId]);
            if (rows && rows.length > 0) officeId = rows[0].office_id;
        }
        return officeId ? Number(officeId) : null;
    },

    /**
     * GET /dashboard-links?rec_id=<id>
     */
    getDashboardLinks: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            if (isNaN(recId) || recId <= 0) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.getDashboardLinks(officeId, recId);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getDashboardLinks controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to fetch dashboard links." });
        }
    },

    /**
     * POST /dashboard-links
     */
    createDashboardLink: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.body.rec_id);
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.createDashboardLink(officeId, {
                ...req.body,
                rec_id: recId,
                link_enabled: Number(req.body.link_enabled),
            });
            return res.status(201).json(result);
        } catch (error: any) {
            console.error("Error in createDashboardLink controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to create dashboard link." });
        }
    },

    /**
     * PUT /dashboard-links/:sl
     */
    updateDashboardLink: async (req: Request, res: Response): Promise<any> => {
        try {
            const sl = Number(req.params.sl);
            if (isNaN(sl) || sl < 0) {
                return res.status(400).json({ message: "Invalid link serial number." });
            }
            const recId = Number(req.body.rec_id);
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.updateDashboardLink(officeId, sl, {
                ...req.body,
                rec_id: recId,
                link_enabled: Number(req.body.link_enabled),
            });
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in updateDashboardLink controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to update dashboard link." });
        }
    },

    /**
     * DELETE /dashboard-links/:sl?rec_id=<id>
     */
    deleteDashboardLink: async (req: Request, res: Response): Promise<any> => {
        try {
            const sl = Number(req.params.sl);
            const recId = Number(req.query.rec_id || req.body?.rec_id);
            if (isNaN(sl) || sl <= 0) {
                return res.status(400).json({ message: "Invalid link serial number." });
            }
            if (isNaN(recId) || recId <= 0) {
                return res.status(400).json({ message: "rec_id is required." });
            }
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.deleteDashboardLink(officeId, recId, sl);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in deleteDashboardLink controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to delete dashboard link." });
        }
    },

    /**
     * GET /dashboard-links/file?filepath=<relativePath>
     */
    getDashboardLinkFile: async (req: Request, res: Response): Promise<any> => {
        try {
            const filepath = String(req.query.filepath || "");
            const officeId = await RecruitmentController.resolveOfficeId(req);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const fileInfo = RecruitmentService.resolveDashboardLinkFile(officeId, filepath);
            res.setHeader("Content-Type", fileInfo.mimeType);
            res.setHeader("Content-Disposition", `inline; filename="${fileInfo.fileName}"`);
            return res.sendFile(fileInfo.fullPath);
        } catch (error: any) {
            console.error("Error in getDashboardLinkFile controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to display file." });
        }
    },

    /**
     * POST /publish
     */
    publishRecruitment: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.body.rec_id);
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.setRecruitmentPublishStatus(officeId, recId, true);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in publishRecruitment controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to publish recruitment." });
        }
    },

    /**
     * POST /unpublish
     */
    unpublishRecruitment: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.body.rec_id);
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.setRecruitmentPublishStatus(officeId, recId, false);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in unpublishRecruitment controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to unpublish recruitment." });
        }
    },

    /**
     * GET /application-preview?rec_id=<id>&post_code=<code?>
     */
    getApplicationPreview: async (req: Request, res: Response): Promise<any> => {
        try {
            const recId = Number(req.query.rec_id);
            const postCode = req.query.post_code ? Number(req.query.post_code) : undefined;
            if (isNaN(recId) || recId <= 0) {
                return res.status(400).json({ message: "rec_id query parameter is required" });
            }
            const officeId = await RecruitmentController.resolveOfficeId(req, recId);
            if (!officeId) {
                return res.status(400).json({ message: "Office ID is required or not found in user session." });
            }
            const result = await RecruitmentService.getApplicationPreview(officeId, recId, postCode);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getApplicationPreview controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to load application preview." });
        }
    },

    /**
     * Step 2: GET /post-field-options?post_code=<id>&fieldname=<name>
     */
    getPostFieldOptions: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.query.office_id;
            const postCode = Number(req.query.post_code);
            const fieldname = String(req.query.fieldname || "").trim();

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            if (officeId) officeId = Number(officeId);

            if (!officeId || isNaN(postCode) || postCode <= 0 || !fieldname) {
                return res.status(400).json({ message: "Office, post, and field name are required." });
            }

            const useDefaults = req.query.use_defaults === "1" || req.query.use_defaults === "true";
            const result = await RecruitmentService.getPostFieldOptions(officeId, postCode, fieldname, useDefaults);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPostFieldOptions controller:", error);
            return res.status(error.statusCode || 500).json({
                message: error.message || "Failed to load options.",
            });
        }
    },

    /**
     * Step 2: PUT /post-field-options
     */
    savePostFieldOptions: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.user?.officeId || req.user?.office_id || req.body.office_id;
            const postCode = Number(req.body.post_code);
            const fieldname = String(req.body.fieldname || "").trim();
            const options = Array.isArray(req.body.options) ? req.body.options : [];
            const resetToDefault = Boolean(req.body.resetToDefault);

            if (!officeId) {
                const userId = req.user?.user_id || req.user?.userId || req.user?.id;
                if (userId) {
                    const userRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userRepo.findOne({ where: { user_id: userId } });
                    if (user && user.office_id) officeId = user.office_id;
                }
            }
            if (officeId) officeId = Number(officeId);

            if (!officeId || isNaN(postCode) || postCode <= 0 || !fieldname) {
                return res.status(400).json({ message: "Office, post, and field name are required." });
            }

            const result = await RecruitmentService.savePostFieldOptions(officeId, postCode, fieldname, options, resetToDefault);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in savePostFieldOptions controller:", error);
            return res.status(error.statusCode || 500).json({
                message: error.message || "Failed to save options.",
            });
        }
    },

    /**
     * Public GET /api/public/recruitment
     * Returns published recruitments for the public index page with filtering & pagination
     */
    getPublicRecruitments: async (req: Request, res: Response): Promise<any> => {
        try {
            const result = await RecruitmentService.getPublicRecruitments({
                page: req.query.page ? Number(req.query.page) : 1,
                limit: req.query.limit ? Number(req.query.limit) : 6,
                search: typeof req.query.search === "string" ? req.query.search : undefined,
                department: typeof req.query.department === "string" ? req.query.department : undefined,
                state: typeof req.query.state === "string" ? req.query.state : undefined,
                qualification: typeof req.query.qualification === "string" ? req.query.qualification : undefined,
                status: typeof req.query.status === "string" ? req.query.status : undefined,
                sortBy: typeof req.query.sortBy === "string" ? req.query.sortBy : undefined,
            });
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPublicRecruitments controller:", error);
            return res.status(error.statusCode || 500).json({
                message: error.message || "Failed to load public recruitments.",
            });
        }
    },

    /**
     * Public GET /api/public/recruitment/:rid
     */
    getPublicRecruitment: async (req: Request, res: Response): Promise<any> => {
        try {
            const rid = String(req.params.rid || "");
            const result = await RecruitmentService.getPublicRecruitment(rid);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getPublicRecruitment controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to load recruitment." });
        }
    },

    /**
     * Public GET /api/public/recruitment/:rid/file?filepath=<path>
     */
    getPublicDashboardLinkFile: async (req: Request, res: Response): Promise<any> => {
        try {
            const rid = String(req.params.rid || "");
            const filepath = String(req.query.filepath || "");
            const fileInfo = await RecruitmentService.resolvePublicDashboardLinkFile(rid, filepath);
            res.setHeader("Content-Type", fileInfo.mimeType);
            res.setHeader("Content-Disposition", `inline; filename="${fileInfo.fileName}"`);
            return res.sendFile(fileInfo.fullPath);
        } catch (error: any) {
            console.error("Error in getPublicDashboardLinkFile controller:", error);
            return res.status(error.statusCode || 500).json({ message: error.message || "Failed to display file." });
        }
    }
};



