import { Router } from "express";
import { UrlsController } from "../../controllers/private/urls.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { addUrlSchema } from "../../schemas/urls.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Route: GET /urls
router.get("/", UrlsController.getUrls);

// Route: POST /urls
router.post("/", validate(addUrlSchema), UrlsController.addUrl);

// Route: GET /urls/menu
router.get("/menu", UrlsController.getMenu);

// Route: GET /urls/controllers
router.get("/controllers", UrlsController.getControllers);

export default router;
