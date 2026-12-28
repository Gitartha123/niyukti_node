import { Router } from "express";
import { RecruitmentController } from "../../controllers/private/recruitment.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { saveStep1Schema, checkUniquenessSchema, reorderSectionsSchema, updatePostFieldsSchema, updatePostFieldOptionsSchema, updatePostQualificationsSchema, updatePostDocsSchema, updatePostExperienceSchema, updatePostCategoryAgeSchema, updateAgeCutoffDateSchema, updateInstructionPageSchema, updateAcknowledgementPageSchema, createDashboardLinkSchema, updateDashboardLinkSchema, publishRecruitmentSchema } from "../../schemas/recruitment.schema";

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

// Step 2: Get all mapped fields for a post (used in Step 4 field dependencies mapping)
router.get(
  "/step2-mapped-fields",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getStep2MappedFields
);

// Step 2: Update post fields configuration (labels, placeholders, enabled, mendatory, order)
router.put(
  "/post-fields",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostFieldsSchema),
  RecruitmentController.updatePostFields
);

// Step 2: Get & save office/post-scoped option choices (select/radio/checkbox, exam languages, exam centers)
router.get(
  "/post-field-options",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostFieldOptions
);

router.put(
  "/post-field-options",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostFieldOptionsSchema),
  RecruitmentController.savePostFieldOptions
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

// Step 5: Get post experience mapping (office_id, rec_id, post_code)
router.get(
  "/post-experience",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostExperience
);

// Step 5: Update post experience mapping
router.post(
  "/post-experience",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostExperienceSchema),
  RecruitmentController.updatePostExperience
);

// Step 5: Check which post_codes have been configured for Step 5
router.get(
  "/configured-posts-step5",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep5
);

// Step 5: Finalize step 5 (advance current_step to 6 once all posts are configured)
router.post(
  "/step5/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep5
);

// Step 6: Get post category age criteria (RIGHT JOIN rcategory and post_category_age)
router.get(
  "/post-category-age",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getPostCategoryAge
);

// Step 6: Update post category age & fee criteria
router.post(
  "/post-category-age",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updatePostCategoryAgeSchema),
  RecruitmentController.updatePostCategoryAge
);

// Step 6: Check which post_codes have been configured for Step 6
router.get(
  "/configured-posts-step6",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep6
);

// Step 6: Finalize step 6 (advance current_step to 7 once all posts are configured)
router.post(
  "/step6/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep6
);

// Step 7: Get age cut-off date (SELECT * FROM age_cutoffdate WHERE office_id = ? AND post_code = ?)
router.get(
  "/age-cutoff-date",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getAgeCutoffDate
);

// Step 7: Update age cut-off date
router.post(
  "/age-cutoff-date",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updateAgeCutoffDateSchema),
  RecruitmentController.updateAgeCutoffDate
);

// Step 7: Check which post_codes have been configured for Step 7
router.get(
  "/configured-posts-step7",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep7
);

// Step 7: Finalize step 7 (advance current_step to 8 once all posts are configured)
router.post(
  "/step7/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep7
);

// Step 8: Get instruction page (raw template & compiled preview)
router.get(
  "/instruction-page",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getInstructionPage
);

// Step 8: Update instruction page
router.post(
  "/instruction-page",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updateInstructionPageSchema),
  RecruitmentController.updateInstructionPage
);

// Step 8: Check which post_codes have been configured for Step 8
router.get(
  "/configured-posts-step8",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep8
);

// Step 8: Finalize step 8 (advance current_step to 9 once all posts are configured)
router.post(
  "/step8/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep8
);

// Step 9: Get acknowledgement page
router.get(
  "/acknowledgement-page",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getAcknowledgementPage
);

// Step 9: Update acknowledgement page
router.post(
  "/acknowledgement-page",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updateAcknowledgementPageSchema),
  RecruitmentController.updateAcknowledgementPage
);

// Step 9: Check which post_codes have been configured for Step 9
router.get(
  "/configured-posts-step9",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getConfiguredPostsStep9
);

// Step 9: Finalize step 9 (advance current_step to 10 for Publish Statement)
router.post(
  "/step9/finalize",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.finalizeStep9
);

// Step 10: Dashboard Links & Publish Recruitment (mirrors CodeIgniter /dashboard_links/*)
router.get(
  "/dashboard-links/file",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getDashboardLinkFile
);

router.get(
  "/dashboard-links",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getDashboardLinks
);

router.post(
  "/dashboard-links",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(createDashboardLinkSchema),
  RecruitmentController.createDashboardLink
);

router.put(
  "/dashboard-links/:sl",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(updateDashboardLinkSchema),
  RecruitmentController.updateDashboardLink
);

router.delete(
  "/dashboard-links/:sl",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.deleteDashboardLink
);

router.post(
  "/publish",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(publishRecruitmentSchema),
  RecruitmentController.publishRecruitment
);

router.post(
  "/unpublish",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  validate(publishRecruitmentSchema),
  RecruitmentController.unpublishRecruitment
);

// Dynamic candidate application form preview (mirrors CodeIgniter User::preview -> *_perview)
router.get(
  "/application-preview",
  authorizeFrontendRoute("/recruitments/create", "/recruitments"),
  RecruitmentController.getApplicationPreview
);

export default router;


