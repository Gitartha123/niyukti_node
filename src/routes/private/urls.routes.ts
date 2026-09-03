import { Router } from "express";
import { UrlsController } from "../../controllers/private/urls.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
    addUrlSchema,
    updateMappingSchema,
    createMenuSchema,
    updateMenuSchema,
    createMenuItemSchema,
    updateMenuItemSchema,
    createAuthRouteSchema,
    updateAuthRouteSchema,
    setRoutePermissionsSchema
} from "../../schemas/urls.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware);



// ========================================
// NEW DYNAMIC RBAC ROUTES
// ========================================

// Accessible by any authenticated user
router.get("/my-menu", UrlsController.getMyMenu);

// Level 0 only routes
router.get("/menus", authorizeFrontendRoute("/auth-matrix/menus", "/auth-matrix/menus/add", "/auth-matrix/menu-items/add"), UrlsController.getAuthMenus);
router.post("/menus", authorizeFrontendRoute("/auth-matrix/menus/add"), validate(createMenuSchema), UrlsController.createAuthMenu);
router.put("/menus/:id", authorizeFrontendRoute("/auth-matrix/menus/add"), validate(updateMenuSchema), UrlsController.updateAuthMenu);
router.delete("/menus/:id", authorizeFrontendRoute("/auth-matrix/menus"), UrlsController.deleteAuthMenu);

router.get("/menu-items", authorizeFrontendRoute("/auth-matrix/menu-items", "/auth-matrix/menu-items/add"), UrlsController.getAuthMenuItems);
router.get("/menu-items/:menuId", authorizeFrontendRoute("/auth-matrix/menu-items", "/auth-matrix/menu-items/add"), UrlsController.getAuthMenuItems);
router.post("/menu-items", authorizeFrontendRoute("/auth-matrix/menu-items/add"), validate(createMenuItemSchema), UrlsController.createAuthMenuItem);
router.put("/menu-items/:id", authorizeFrontendRoute("/auth-matrix/menu-items/add"), validate(updateMenuItemSchema), UrlsController.updateAuthMenuItem);
router.delete("/menu-items/:id", authorizeFrontendRoute("/auth-matrix/menu-items"), UrlsController.deleteAuthMenuItem);


router.get("/routes", authorizeFrontendRoute("/auth-matrix/routes", "/auth-matrix/routes/add", "/auth-matrix/menu-items/add"), UrlsController.getAuthRoutes);
router.post("/routes", authorizeFrontendRoute("/auth-matrix/routes/add"), validate(createAuthRouteSchema), UrlsController.createAuthRoute);
router.put("/routes/:id", authorizeFrontendRoute("/auth-matrix/routes/add"), validate(updateAuthRouteSchema), UrlsController.updateAuthRoute);
router.delete("/routes/:id", authorizeFrontendRoute("/auth-matrix/routes"), UrlsController.deleteAuthRoute);

router.get("/route-permissions/:userlevelId", authorizeFrontendRoute("/auth-matrix/route-permissions"), UrlsController.getAuthRoutePermissions);
router.post("/route-permissions", authorizeFrontendRoute("/auth-matrix/route-permissions"), validate(setRoutePermissionsSchema), UrlsController.setAuthRoutePermissions);

export default router;
