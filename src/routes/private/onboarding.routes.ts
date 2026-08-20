import { Router } from "express";
import { OnboardingController } from "../../controllers/private/onboarding.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { addOfficeSchema } from "../../schemas/onboarding.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Private route to get recruiter details
router.get("/recruiter-details", OnboardingController.getRecruiterDetails);

// Private route to get recruiter details filters
router.get("/recruiter-details/filters", OnboardingController.getRecruiterDetailsFilters);

// Private route to get office list
router.get("/office-list", OnboardingController.getOfficeList);

// Private route to get office list filters
router.get("/office-list/filters", OnboardingController.getOfficeListFilters);

// Private route to create a new office
router.post("/office", validate(addOfficeSchema), OnboardingController.createOffice);

export default router;
