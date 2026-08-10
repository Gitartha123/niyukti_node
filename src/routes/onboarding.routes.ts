import { Router } from "express";
import { OnboardingController } from "../controllers/onboarding.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

// Private route to get recruiter details
router.get("/recruiter-details", authMiddleware, OnboardingController.getRecruiterDetails);

// Private route to get office list
router.get("/office-list", authMiddleware, OnboardingController.getOfficeList);

export default router;
