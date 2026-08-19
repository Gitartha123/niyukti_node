import { Request, Response } from "express";
import { DashboardService } from "../../services/private/dashboard.service";

export const getDashboardStats = async (req: Request, res: Response) => {
    try {
        const totalOffices = await DashboardService.getOfficeCount();
        const totalRecruitments = await DashboardService.getRecruitmentCount();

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
