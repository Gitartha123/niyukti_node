import { Router } from "express";
import { OnboardingController } from "../controllers/onboarding.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { requireLevel0 } from "../middlewares/role.middleware";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Private route to get recruiter details
router.get("/recruiter-details", OnboardingController.getRecruiterDetails);

// Private route to get office list
router.get("/office-list", OnboardingController.getOfficeList);

export default router;
