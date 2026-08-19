import { Router } from "express";
import { UsersController } from "../../controllers/private/users.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { requireLevel0 } from "../../middlewares/role.middleware";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware, requireLevel0);

// Route: GET /users/audit-trail
router.get("/audit-trail", UsersController.getAuditLog);

// Route: GET /users/audit-trail/filters
router.get("/audit-trail/filters", UsersController.getAuditLogFilters);

// Route: GET /users/levels
router.get("/levels", UsersController.getLevels);

// Route: GET /users/levels/filters
router.get("/levels/filters", UsersController.getLevelsFilters);

// Route: GET /users/department
router.get("/department", UsersController.getDepartmentUsers);

// Route: GET /users/department/filters
router.get("/department/filters", UsersController.getDepartmentUsersFilters);

export default router;
