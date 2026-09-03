import { Router } from "express";
import { AuthController } from "../../controllers/public/auth.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import rateLimit from "express-rate-limit";
import { validate } from "../../middlewares/validate.middleware";
import { loginSchema, registerSchema } from "../../schemas/auth.schema";

const router = Router();

// Allow 5 requests per 15 minutes for login/register to prevent brute-forcing
const strictRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 50, // Limit each IP to 5 requests per windowMs
    message: { message: "Too many requests. Please try again later." },
});

router.post("/register", strictRateLimiter, validate(registerSchema), AuthController.register);
router.post("/login", strictRateLimiter, validate(loginSchema), AuthController.login);
router.post("/logout", AuthController.logout);
router.get("/me", authMiddleware, AuthController.me);

export default router;
