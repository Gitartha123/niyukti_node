import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { rateLimiter } from "../middlewares/rateLimiter.middleware";

const router = Router();

// Allow 5 requests per 15 minutes for login/register to prevent brute-forcing
const strictRateLimiter = rateLimiter(5, 15 * 60);

router.post("/register", strictRateLimiter, AuthController.register);
router.post("/login", strictRateLimiter, AuthController.login);
router.post("/logout", AuthController.logout);
router.get("/me", authMiddleware, AuthController.me);

export default router;
