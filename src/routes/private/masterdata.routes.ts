import { Router } from "express";
import { MasterDataController } from "../../controllers/private/masterdata.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Private route to get all fields
router.get("/all-fields", MasterDataController.getAllFields);

// Private route to get all fields filters
router.get("/all-fields/filters", MasterDataController.getAllFieldsFilters);

// Private route to get qualifications
router.get("/qualifications", MasterDataController.getQualifications);

// Private route to get documents
router.get("/documents", MasterDataController.getDocuments);

// Private route to get reservation categories
router.get("/reservation", MasterDataController.getReservationCategories);

// Private route to get rejection grounds
router.get("/rejection", MasterDataController.getRejectionGrounds);

export default router;
