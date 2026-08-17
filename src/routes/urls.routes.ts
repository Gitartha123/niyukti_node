import { Router } from "express";
import { UrlsController } from "../controllers/urls.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { requireLevel0 } from "../middlewares/role.middleware";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Route: GET /urls
router.get("/", UrlsController.getUrls);

// Route: GET /urls/menu
router.get("/menu", UrlsController.getMenu);

export default router;
