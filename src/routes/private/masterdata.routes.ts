import { Router } from "express";
import { MasterDataController } from "../../controllers/private/masterdata.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { addQualificationSchema, addDocumentSchema, addReservationCategorySchema, addRejectionGroundSchema } from "../../schemas/masterdata.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Private route to get all fields
router.get("/all-fields", MasterDataController.getAllFields);

// Private route to get all fields filters
router.get("/all-fields/filters", MasterDataController.getAllFieldsFilters);

// Private route to get qualifications
router.get("/qualifications", MasterDataController.getQualifications);

// Private route to create a new qualification
router.post("/qualifications", validate(addQualificationSchema), MasterDataController.createQualification);

// Private route to get documents
router.get("/documents", MasterDataController.getDocuments);

// Private route to create a new document
router.post("/documents", validate(addDocumentSchema), MasterDataController.createDocument);

// Private route to get reservation categories
router.get("/reservation", MasterDataController.getReservationCategories);

// Private route to create a new reservation category
router.post("/reservation", validate(addReservationCategorySchema), MasterDataController.createReservationCategory);

// Private route to get rejection grounds
router.get("/rejection", MasterDataController.getRejectionGrounds);

// Private route to create a new rejection ground
router.post("/rejection", validate(addRejectionGroundSchema), MasterDataController.createRejectionGround);

export default router;
