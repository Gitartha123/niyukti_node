import { Router } from "express";
import { OnboardingController } from "../../controllers/private/onboarding.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";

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

export default router;
