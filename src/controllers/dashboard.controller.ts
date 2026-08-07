import { Request, Response } from "express";
import { AppDataSource } from "../config/data-source";
import redisClient from "../config/redis";
import { OfficeMaster } from "../models/OfficeMaster";
import { OfficeRecruitment } from "../models/OfficeRecruitment";

export const getDashboardStats = async (req: Request, res: Response) => {
    try {
        const cacheKey = "dashboard:stats";
        const cachedStats = await redisClient.get(cacheKey);

        if (cachedStats) {
            res.status(200).json(JSON.parse(cachedStats));
            return;
        }

        const totalOffices = await AppDataSource.getRepository(OfficeMaster).count();
        const totalRecruitments = await AppDataSource.getRepository(OfficeRecruitment).count();

        const stats = {
            totalOffices,
            totalRecruitments,
        };

        await redisClient.set(cacheKey, JSON.stringify(stats), 'EX', 300);

        res.status(200).json(stats);
    } catch (error) {
        console.error("Error fetching dashboard stats:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};
