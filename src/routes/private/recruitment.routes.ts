import { Router } from "express";
import { RecruitmentController } from "../../controllers/private/recruitment.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { saveStep1Schema, checkUniquenessSchema, reorderSectionsSchema, updatePostFieldsSchema, updatePostQualificationsSchema, updatePostDocsSchema } from "../../schemas/recruitment.schema";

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

// Step 2: Get post fields mapping for a post and section
router.get(
  "/post-fields",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostFields
);

// Step 2: Update post fields configuration (labels, placeholders, enabled, mendatory, order)
router.put(
  "/post-fields",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostFieldsSchema),
  RecruitmentController.updatePostFields
);

// Step 2: Check which post_codes have been configured (have rows in postfieldmaping)
router.get(
  "/configured-posts",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPosts
);

// Step 2: Finalize step 2 (advance current_step to 3 once all posts are configured)
router.post(
  "/step2/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep2
);

// Step 3: Get post qualifications (LEFT JOIN qualification_name and postqualification_maping)
router.get(
  "/post-qualifications",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostQualifications
);

// Step 3: Update post qualifications configuration
router.post(
  "/post-qualifications",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostQualificationsSchema),
  RecruitmentController.updatePostQualifications
);

// Step 3: Check which post_codes have been configured for Step 3
router.get(
  "/configured-posts-step3",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep3
);

// Step 3: Finalize step 3 (advance current_step to 4 once all posts are configured)
router.post(
  "/step3/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep3
);

// Step 4: Get document upload mappings (LEFT JOIN doc_name and postdoc_maping)
router.get(
  "/post-docs",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostDocs
);

// Step 4: Update document upload mappings configuration
router.post(
  "/post-docs",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostDocsSchema),
  RecruitmentController.updatePostDocs
);

// Step 4: Check which post_codes have been configured for Step 4
router.get(
  "/configured-posts-step4",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep4
);

// Step 4: Finalize step 4 (advance current_step to 5 once all posts are configured)
router.post(
  "/step4/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep4
);

export default router;


