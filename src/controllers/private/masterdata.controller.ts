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

    getFieldById: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const field = await MasterDataService.getFieldById(id);
            if (!field) return res.status(404).json({ message: "Field not found" });
            return res.status(200).json(field);
        } catch (error: any) {
            console.error("Error in getFieldById:", error);
            return res.status(500).json({ message: "Server error fetching field" });
        }
    },

    updateField: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const data = req.body;
            const updatedField = await MasterDataService.updateField(id, data);
            return res.status(200).json({ message: "Field updated successfully", field: updatedField });
        } catch (error: any) {
            console.error("Error in updateField:", error);
            if (error.message === "Field not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating field" });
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
    },

    updateQualification: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            const data = req.body;
            const updatedQual = await MasterDataService.updateQualification(id, data);
            return res.status(200).json({ message: "Qualification updated successfully", qualification: updatedQual });
        } catch (error: any) {
            console.error("Error in updateQualification:", error);
            if (error.message === "Qualification not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating qualification" });
        }
    },

    updateDocument: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            const data = req.body;
            const updatedDoc = await MasterDataService.updateDocument(id, data);
            return res.status(200).json({ message: "Document updated successfully", document: updatedDoc });
        } catch (error: any) {
            console.error("Error in updateDocument:", error);
            if (error.message === "Document not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating document" });
        }
    },

    updateReservationCategory: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            const data = req.body;
            const updatedCat = await MasterDataService.updateReservationCategory(id, data);
            return res.status(200).json({ message: "Reservation category updated successfully", category: updatedCat });
        } catch (error: any) {
            console.error("Error in updateReservationCategory:", error);
            if (error.message === "Reservation category not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating reservation category" });
        }
    },

    updateRejectionGround: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string);
            const data = req.body;
            const updatedGround = await MasterDataService.updateRejectionGround(id, data);
            return res.status(200).json({ message: "Rejection ground updated successfully", ground: updatedGround });
        } catch (error: any) {
            console.error("Error in updateRejectionGround:", error);
            if (error.message === "Rejection ground not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error updating rejection ground" });
        }
    },

    getFieldOptions: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string, 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const result = await MasterDataService.getFieldOptions(id);
            return res.status(200).json(result);
        } catch (error: any) {
            console.error("Error in getFieldOptions:", error);
            if (error.message === "Field not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error fetching field options" });
        }
    },

    saveFieldOptions: async (req: Request, res: Response): Promise<any> => {
        try {
            const id = parseInt(req.params.id as string, 10);
            if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
            const options = Array.isArray(req.body?.options) ? req.body.options : [];
            const syncToDrafts = Boolean(req.body?.syncToDrafts);
            const result = await MasterDataService.saveFieldOptions(id, options, syncToDrafts);
            return res.status(200).json({
                message: result.syncedPosts
                    ? `Field options saved and updated for ${result.syncedPosts} draft post(s).`
                    : "Field options saved successfully",
                ...result,
            });
        } catch (error: any) {
            console.error("Error in saveFieldOptions:", error);
            if (error.message === "Field not found") {
                return res.status(404).json({ message: error.message });
            }
            return res.status(500).json({ message: "Server error saving field options" });
        }
    }
};
