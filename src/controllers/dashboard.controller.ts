import { Request, Response } from "express";
import { AppDataSource } from "../config/data-source";
import { OfficeMaster } from "../models/OfficeMaster";
import { OfficeRecruitment } from "../models/OfficeRecruitment";

export const getDashboardStats = async (req: Request, res: Response) => {
    try {
        const totalOffices = await AppDataSource.getRepository(OfficeMaster).count();
        const totalRecruitments = await AppDataSource.getRepository(OfficeRecruitment).count();

        const stats = {
            totalOffices,
            totalRecruitments,
        };

        res.status(200).json(stats);
    } catch (error) {
        console.error("Error fetching dashboard stats:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};
