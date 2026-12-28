import { Request, Response } from "express";
import { CommonService } from "../../services/private/common.service";
import { AppDataSource } from "../../config/data-source";
import { UserMaster } from "../../models/UserMaster";

export const CommonController = {
    getStates: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await CommonService.getStates();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getStates:", error);
            return res.status(500).json({ message: "Server error fetching states" });
        }
    },

    getDistricts: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await CommonService.getDistricts();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getDistricts:", error);
            return res.status(500).json({ message: "Server error fetching districts" });
        }
    },

    getPosts: async (req: Request, res: Response): Promise<any> => {
        try {
            const officeId = req.query.office_id ? Number(req.query.office_id) : undefined;
            const results = await CommonService.getPosts(officeId);
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getPosts:", error);
            return res.status(500).json({ message: "Server error fetching posts" });
        }
    },

    getOffices: async (req: Request, res: Response): Promise<any> => {
        try {
            let officeId = req.query.office_id ? Number(req.query.office_id) : undefined;
            
            // If user is System Admin, enforce their own officeId
            if (req.user && req.user.userLevel === 1) {
                officeId = req.user.officeId;
                if (!officeId) {
                    const userMasterRepo = AppDataSource.getRepository(UserMaster);
                    const user = await userMasterRepo.findOne({ where: { user_id: req.user.userId } });
                    if (user) {
                        officeId = user.office_id;
                    }
                }
            }
            
            const results = await CommonService.getOffices(officeId);
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getOffices:", error);
            return res.status(500).json({ message: "Server error fetching offices" });
        }
    },

    getUserLevels: async (req: Request, res: Response): Promise<any> => {
        try {
            const officeId = req.query.office_id ? Number(req.query.office_id) : undefined;
            const userLevel = req.query.user_level ? Number(req.query.user_level) : undefined;
            const results = await CommonService.getUserLevels(officeId, userLevel);
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getUserLevels:", error);
            return res.status(500).json({ message: "Server error fetching user levels" });
        }
    },

    generateOfficeCode: async (req: Request, res: Response): Promise<any> => {
        try {
            const stateCode = (req.query.state_code as string) || "AS";
            const newCode = await CommonService.generateOfficeCode(stateCode);
            return res.status(200).json({ office_code: newCode });
        } catch (error) {
            console.error("Error in generateOfficeCode:", error);
            return res.status(500).json({ message: "Server error generating office code" });
        }
    },

    generateUserName: async (req: Request, res: Response): Promise<any> => {
        try {
            const officeId = parseInt(req.params.officeId as string, 10);
            if (isNaN(officeId)) {
                return res.status(400).json({ message: "Invalid office ID" });
            }
            
            const newUserName = await CommonService.generateNewUserName(officeId);
            return res.status(200).json({ username: newUserName });
        } catch (error: any) {
            console.error("Error generating username:", error);
            if (error.message === "Office not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: error.message || "Server error generating username" });
        }
    }
};
