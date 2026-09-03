import { Router } from "express";
import { getDashboardStats } from "../../controllers/private/dashboard.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import rateLimit from "express-rate-limit";

const router = Router();

const dashboardLimiter = rateLimit({
    windowMs: 60 * 1000, // 60 seconds
    max: 200, // 20 requests
    message: { message: "Too many requests. Please try again later." }
});

router.get("/stats", authMiddleware, dashboardLimiter, getDashboardStats);

export default router;
