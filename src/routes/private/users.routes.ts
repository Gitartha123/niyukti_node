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
router.get("/levels", authorizeFrontendRoute("/users/levels", "/users/levels/add", "/users/department/add", "/users/department/edit/:id"), UsersController.getLevels);

// Route: GET /users/levels/filters
router.get("/levels/filters", UsersController.getLevelsFilters);

// Route: POST /users/levels
router.post("/levels", authorizeFrontendRoute("/users/levels/add"), validate(usersSchema.createUserLevel), UsersController.createUserLevel);

// Route: GET /users/department
router.get("/department", authorizeFrontendRoute("/users/department", "/users/department/add", "/users/department/edit/:id"), UsersController.getDepartmentUsers);

// Route: GET /users/department/:id
router.get("/department/:id", authorizeFrontendRoute("/users/department", "/users/department/add", "/users/department/edit/:id"), UsersController.getDepartmentUserById);

// Route: POST /users/department
router.post("/department", authorizeFrontendRoute("/users/department/add"), validate(usersSchema.createDepartmentUser), UsersController.createDepartmentUser);

// Route: GET /users/department/filters
router.get("/department/filters", UsersController.getDepartmentUsersFilters);

// Route: PATCH /users/department/:userId/toggle-status
router.patch("/department/:userId/toggle-status", authorizeFrontendRoute("/users/department"), UsersController.toggleUserStatus);

// Route: PUT /users/levels/:id
router.put("/levels/:id", authorizeFrontendRoute("/users/levels", "/users/levels/add"), validate(usersSchema.updateUserLevel), UsersController.updateUserLevel);

// Route: PUT /users/department/:id
router.put("/department/:id", authorizeFrontendRoute("/users/department", "/users/department/add", "/users/department/edit/:id"), validate(usersSchema.updateDepartmentUser), UsersController.updateDepartmentUser);

export default router;
