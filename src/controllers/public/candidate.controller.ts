import { Request, Response } from "express";
import { CandidateService, verifyCandidateToken, type CandidateTokenPayload } from "../../services/public/candidate.service";

const extractCandidateToken = (req: Request): CandidateTokenPayload => {
    const header = req.headers["x-candidate-token"];
    const queryTok = req.query.token;
    const raw =
        (typeof header === "string" && header) ||
        (typeof queryTok === "string" && queryTok) ||
        "";
    if (!raw) {
        const err: any = new Error("Candidate session token is required. Please complete Basic Info or look up your application.");
        err.statusCode = 401;
        throw err;
    }
    return verifyCandidateToken(raw);
};

export const CandidateController = {
    getPosts: async (req: Request, res: Response): Promise<any> => {
        try {
            const result = await CandidateService.getPosts(String(req.params.rid || ""));
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load posts." });
        }
    },

    getInstructions: async (req: Request, res: Response): Promise<any> => {
        try {
            const postCode = Number(req.query.post_code);
            if (!postCode) return res.status(400).json({ message: "post_code is required." });
            const result = await CandidateService.getInstructions(String(req.params.rid || ""), postCode);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load instructions." });
        }
    },

    getFormSchema: async (req: Request, res: Response): Promise<any> => {
        try {
            const postCode = Number(req.query.post_code);
            if (!postCode) return res.status(400).json({ message: "post_code is required." });
            const result = await CandidateService.getFormSchema(String(req.params.rid || ""), postCode);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load form schema." });
        }
    },

    saveBasicInfo: async (req: Request, res: Response): Promise<any> => {
        try {
            let existingToken: CandidateTokenPayload | undefined;
            const rawHeader = req.headers["x-candidate-token"];
            if (typeof rawHeader === "string" && rawHeader) {
                try {
                    existingToken = verifyCandidateToken(rawHeader);
                } catch { /* treat as new */ }
            }
            const result = await CandidateService.saveBasicInfo(
                String(req.params.rid || ""),
                Number(req.body.post_code),
                req.body.fields || {},
                req.body.mobile_confirm,
                req.body.email_confirm,
                existingToken
            );
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({
                message: err.message || "Failed to save basic info.",
                ...(err.fieldErrors && { fieldErrors: err.fieldErrors }),
            });
        }
    },

    getApplicationState: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.getApplicationState(token);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load application." });
        }
    },

    saveQualifications: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.saveQualifications(token, req.body.qualifications || []);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({
                message: err.message || "Failed to save qualifications.",
                ...(err.fieldErrors && { fieldErrors: err.fieldErrors }),
            });
        }
    },

    saveExperience: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.saveExperience(token, {
                sl_no: req.body.sl_no ? Number(req.body.sl_no) : undefined,
                duration: Number(req.body.duration),
                institution: String(req.body.institution || ""),
                nature_of_work: String(req.body.nature_of_work || ""),
            });
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to save experience." });
        }
    },

    deleteExperience: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const slNo = Number(req.params.slNo);
            const result = await CandidateService.deleteExperience(token, slNo);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to delete experience." });
        }
    },

    uploadDocument: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.uploadDocument(
                token,
                String(req.body.field_name || ""),
                String(req.body.file_name || ""),
                String(req.body.file_data || "")
            );
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to upload document." });
        }
    },

    getDocumentFile: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const fieldName = String(req.query.field_name || "");
            const file = await CandidateService.resolveCandidateDocumentFile(token, fieldName);
            res.setHeader("Content-Type", file.mimeType);
            res.setHeader("Content-Disposition", `inline; filename="${file.fileName}"`);
            return res.sendFile(file.fullPath);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load document." });
        }
    },

    submitApplication: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.submitApplication(token);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to submit application." });
        }
    },

    lookupCandidate: async (req: Request, res: Response): Promise<any> => {
        try {
            const result = await CandidateService.lookupCandidate(
                String(req.params.rid || ""),
                Number(req.body.reg_no),
                String(req.body.dob || ""),
                String(req.body.mobile || ""),
                req.body.purpose || "resume"
            );
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Lookup failed." });
        }
    },

    getAcknowledgement: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.getAcknowledgement(token);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load acknowledgement." });
        }
    },

    getAdmitCard: async (req: Request, res: Response): Promise<any> => {
        try {
            const token = extractCandidateToken(req);
            const result = await CandidateService.getAdmitCard(token);
            return res.status(200).json(result);
        } catch (err: any) {
            return res.status(err.statusCode || 500).json({ message: err.message || "Failed to load admit card." });
        }
    },
};
