import { Router } from "express";
import { MasterDataController } from "../../controllers/private/masterdata.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { addQualificationSchema, addDocumentSchema, addReservationCategorySchema, addRejectionGroundSchema } from "../../schemas/masterdata.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware);

// Private route to get all fields
router.get("/all-fields", authorizeFrontendRoute("/master-data/edit-input"), MasterDataController.getAllFields);

// Private route to get all fields filters
router.get("/all-fields/filters", MasterDataController.getAllFieldsFilters);

// Private route to get qualifications
router.get("/qualifications", authorizeFrontendRoute("/master-data/qualifications", "/master-data/qualifications/add"), MasterDataController.getQualifications);

// Private route to create a new qualification
router.post("/qualifications", authorizeFrontendRoute("/master-data/qualifications/add"), validate(addQualificationSchema), MasterDataController.createQualification);

// Private route to get documents
router.get("/documents", authorizeFrontendRoute("/master-data/documents", "/master-data/documents/add"), MasterDataController.getDocuments);

// Private route to create a new document
router.post("/documents", authorizeFrontendRoute("/master-data/documents/add"), validate(addDocumentSchema), MasterDataController.createDocument);

// Private route to get reservation categories
router.get("/reservation", authorizeFrontendRoute("/master-data/reservation", "/master-data/reservation/add"), MasterDataController.getReservationCategories);

// Private route to create a new reservation category
router.post("/reservation", authorizeFrontendRoute("/master-data/reservation/add"), validate(addReservationCategorySchema), MasterDataController.createReservationCategory);

// Private route to get rejection grounds
router.get("/rejection", authorizeFrontendRoute("/master-data/rejection", "/master-data/rejection/add"), MasterDataController.getRejectionGrounds);

// Private route to create a new rejection ground
router.post("/rejection", authorizeFrontendRoute("/master-data/rejection/add"), validate(addRejectionGroundSchema), MasterDataController.createRejectionGround);

export default router;
