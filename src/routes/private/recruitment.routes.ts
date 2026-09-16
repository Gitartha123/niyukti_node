import { Router } from "express";
import { RecruitmentController } from "../../controllers/private/recruitment.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { saveStep1Schema, checkUniquenessSchema, reorderSectionsSchema } from "../../schemas/recruitment.schema";

const router = Router();

// Apply auth middleware to all private recruitment routes
router.use(authMiddleware);

// Get list of recruitments for office
router.get(
  "/list",
  authorizeFrontendRoute("/recruitments"),
  RecruitmentController.getOfficeRecruitments
);

// Check uniqueness of recruitment number and custom URL
router.post(
  "/check-unique",
  authorizeFrontendRoute("/recruitments/new", "/recruitments/create"),
  validate(checkUniquenessSchema),
  RecruitmentController.checkUniqueness
);

// Get draft by rec_id
router.get(
  "/draft/:recId",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getRecruitmentDraft
);

// Step 1: Save draft (handles create and update)
router.post(
  "/step1",
  authorizeFrontendRoute("/recruitments/new", "/recruitments/create"),
  validate(saveStep1Schema),
  RecruitmentController.saveStep1Draft
);

// Step 2: Get section configuration (sec_position, sec_id, sec_name, sec_label, sec_icon, etc.)
router.get(
  "/sections",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getSections
);

// Step 2: Reorder section sequence (drag and drop)
router.put(
  "/sections/reorder",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(reorderSectionsSchema),
  RecruitmentController.reorderSections
);

export default router;

