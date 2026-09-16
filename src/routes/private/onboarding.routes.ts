import { Router } from "express";
import { OnboardingController } from "../../controllers/private/onboarding.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { addOfficeSchema } from "../../schemas/onboarding.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware);

// Private route to get recruiter details
router.get("/recruiter-details", authorizeFrontendRoute("/onboarding/approve"), OnboardingController.getRecruiterDetails);

// Private route to get recruiter details filters
router.get("/recruiter-details/filters", OnboardingController.getRecruiterDetailsFilters);

// Private route to get office list
router.get("/office-list", authorizeFrontendRoute("/onboarding/view", "/onboarding/add"), OnboardingController.getOfficeList);

// Private route to get office list filters
router.get("/office-list/filters", OnboardingController.getOfficeListFilters);

// Private route to create a new office
router.post("/office", authorizeFrontendRoute("/onboarding/add"), validate(addOfficeSchema), OnboardingController.createOffice);

// Private route to reset office password
router.post("/office/reset-password", authorizeFrontendRoute("/onboarding/view"), OnboardingController.resetOfficePassword);

export default router;
