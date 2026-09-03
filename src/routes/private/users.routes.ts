import { Router } from "express";
import { UsersController } from "../../controllers/private/users.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";
import { usersSchema } from "../../schemas/users.schema";

const router = Router();

// Apply middleware to all routes in this router
router.use(authMiddleware);

// Route: GET /users/audit-trail
router.get("/audit-trail", authorizeFrontendRoute("/users/audit-trail"), UsersController.getAuditLog);

// Route: GET /users/audit-trail/filters
router.get("/audit-trail/filters", UsersController.getAuditLogFilters);

// Route: GET /users/levels
router.get("/levels", authorizeFrontendRoute("/users/levels", "/users/levels/add", "/users/department/add"), UsersController.getLevels);

// Route: GET /users/levels/filters
router.get("/levels/filters", UsersController.getLevelsFilters);

// Route: POST /users/levels
router.post("/levels", authorizeFrontendRoute("/users/levels/add"), validate(usersSchema.createUserLevel), UsersController.createUserLevel);

// Route: GET /users/department
router.get("/department", authorizeFrontendRoute("/users/department", "/users/department/add"), UsersController.getDepartmentUsers);

// Route: POST /users/department
router.post("/department", authorizeFrontendRoute("/users/department/add"), validate(usersSchema.createDepartmentUser), UsersController.createDepartmentUser);

// Route: GET /users/department/filters
router.get("/department/filters", UsersController.getDepartmentUsersFilters);

export default router;
