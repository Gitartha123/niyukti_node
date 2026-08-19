import { Router } from "express";
import { CommonController } from "../../controllers/private/common.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";

const router = Router();

// Apply middleware to all routes in this router (private route)
router.use(authMiddleware, requireLevel0);

// Private route to get states
router.get("/states", CommonController.getStates);

export default router;
