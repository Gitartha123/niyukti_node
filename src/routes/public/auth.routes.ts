import { Router } from "express";
import { AuthController } from "../../controllers/public/auth.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { rateLimiter } from "../../middlewares/rateLimiter.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { loginSchema, registerSchema } from "../../schemas/auth.schema";

const router = Router();

// Allow 5 requests per 15 minutes for login/register to prevent brute-forcing
const strictRateLimiter = rateLimiter(5, 15 * 60);

router.post("/register", strictRateLimiter, validate(registerSchema), AuthController.register);
router.post("/login", strictRateLimiter, validate(loginSchema), AuthController.login);
router.post("/logout", AuthController.logout);
router.get("/me", authMiddleware, AuthController.me);

export default router;
