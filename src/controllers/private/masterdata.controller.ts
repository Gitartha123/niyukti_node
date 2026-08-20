import { Request, Response } from "express";
import { MasterDataService } from "../../services/private/masterdata.service";

export const MasterDataController = {
    getAllFieldsFilters: async (req: Request, res: Response): Promise<any> => {
        try {
            const results = await MasterDataService.getAllFieldsFilters();
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getAllFieldsFilters:", error);
            return res.status(500).json({ message: "Server error fetching field filters" });
        }
    },

    getAllFields: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit, search, sortBy, sortOrder } = req.query;
            let filters: Record<string, any> = {};
            if (typeof req.query.filters === 'string') {
                try {
                    filters = JSON.parse(req.query.filters);
                } catch (e) {
                    filters = {};
                }
            } else if (req.query.filters) {
                filters = req.query.filters as Record<string, any>;
            }
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc',
                filters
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
            const { page, limit, search, sortBy, sortOrder } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc'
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
            const { page, limit, search, sortBy, sortOrder } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc'
            };
            
            const results = await MasterDataService.getDocuments(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getDocuments:", error);
            return res.status(500).json({ message: "Server error fetching documents" });
        }
    },

    createDocument: async (req: Request, res: Response): Promise<any> => {
        try {
            const documentData = req.body;
            const newDocument = await MasterDataService.createDocument(documentData);
            return res.status(201).json({ message: "Document inserted successfully", document: newDocument });
        } catch (error: any) {
            console.error("Error in createDocument:", error);
            if (error.message === "Document details already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error creating document" });
        }
    },

    getReservationCategories: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit, search, sortBy, sortOrder } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc'
            };
            
            const results = await MasterDataService.getReservationCategories(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getReservationCategories:", error);
            return res.status(500).json({ message: "Server error fetching reservation categories" });
        }
    },

    createReservationCategory: async (req: Request, res: Response): Promise<any> => {
        try {
            const categoryData = req.body;
            const newCategory = await MasterDataService.createReservationCategory(categoryData);
            return res.status(201).json({ message: "Reservation Category inserted successfully", category: newCategory });
        } catch (error: any) {
            console.error("Error in createReservationCategory:", error);
            if (error.message === "Category details already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error creating reservation category" });
        }
    },

    getRejectionGrounds: async (req: Request, res: Response): Promise<any> => {
        try {
            const { page, limit, search, sortBy, sortOrder, office_id } = req.query;
            
            const paginationOptions = {
                page: page ? parseInt(page as string, 10) : 1,
                limit: limit ? parseInt(limit as string, 10) : 10,
                search: search as string,
                sortBy: sortBy as string,
                sortOrder: sortOrder as 'asc' | 'desc',
                officeId: office_id as string
            };
            
            const results = await MasterDataService.getRejectionGrounds(paginationOptions);
            
            return res.status(200).json(results);
        } catch (error) {
            console.error("Error in getRejectionGrounds:", error);
            return res.status(500).json({ message: "Server error fetching rejection grounds" });
        }
    },

    createRejectionGround: async (req: Request, res: Response): Promise<any> => {
        try {
            const data = req.body;
            
            const savedGround = await MasterDataService.createRejectionGround(data);
            
            return res.status(201).json({ message: "Rejection ground created successfully", ground: savedGround });
        } catch (error: any) {
            console.error("Error in createRejectionGround:", error);
            if (error.message === "Rejection ground details already used.") {
                return res.status(409).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error creating rejection ground" });
        }
    },

    createQualification: async (req: Request, res: Response): Promise<any> => {
        try {
            const data = req.body;
            
            const savedQual = await MasterDataService.createQualification(data);
            
            return res.status(201).json({ message: "Qualification created successfully", qualification: savedQual });
        } catch (error) {
            console.error("Error in createQualification:", error);
            return res.status(500).json({ message: "Server error creating qualification" });
        }
    }
};
