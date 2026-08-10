import { Request, Response } from "express";
import { MasterDataService } from "../services/masterdata.service";

export const MasterDataController = {
    getAllFields: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await MasterDataService.getAllFields(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getAllFields:", error);
            return res.status(500).json({ message: "Server error fetching master data fields" });
        }
    },

    getQualifications: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await MasterDataService.getQualifications(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getQualifications:", error);
            return res.status(500).json({ message: "Server error fetching qualifications" });
        }
    },

    getDocuments: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await MasterDataService.getDocuments(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getDocuments:", error);
            return res.status(500).json({ message: "Server error fetching documents" });
        }
    },

    getReservationCategories: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await MasterDataService.getReservationCategories(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getReservationCategories:", error);
            return res.status(500).json({ message: "Server error fetching reservation categories" });
        }
    },

    getRejectionGrounds: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10
            };
            
            const results = await MasterDataService.getRejectionGrounds(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getRejectionGrounds:", error);
            return res.status(500).json({ message: "Server error fetching rejection grounds" });
        }
    }
};
