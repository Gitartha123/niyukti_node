import { Request, Response } from "express";
import { CommonService } from "../../services/private/common.service";

export const CommonController = {
    getStates: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await CommonService.getStates();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getStates:", error);
            return res.status(500).json({ message: "Server error fetching states" });
        }
    }
};
