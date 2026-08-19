import { Router } from "express";
import { getDashboardStats } from "../../controllers/private/dashboard.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { rateLimiter } from "../../middlewares/rateLimiter.middleware";

const router = Router();

router.get("/stats", authMiddleware, rateLimiter(20, 60), getDashboardStats);

export default router;
