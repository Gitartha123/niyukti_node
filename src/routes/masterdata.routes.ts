import { Router } from "express";
import { MasterDataController } from "../controllers/masterdata.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

// Private route to get all fields
router.get("/all-fields", authMiddleware, MasterDataController.getAllFields);

// Private route to get qualifications
router.get("/qualifications", authMiddleware, MasterDataController.getQualifications);

// Private route to get documents
router.get("/documents", authMiddleware, MasterDataController.getDocuments);

// Private route to get reservation categories
router.get("/reservation", authMiddleware, MasterDataController.getReservationCategories);

// Private route to get rejection grounds
router.get("/rejection", authMiddleware, MasterDataController.getRejectionGrounds);

export default router;
