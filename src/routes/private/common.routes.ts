import { Router } from "express";
import { CommonController } from "../../controllers/private/common.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorizeFrontendRoute } from "../../middlewares/authorize.middleware";

const router = Router();

// Apply middleware to all routes in this router (private route)
router.use(authMiddleware);

// Private route to get states
router.get("/states", CommonController.getStates);

// Private route to get districts of Assam
router.get("/districts", CommonController.getDistricts);

// Private route to get posts
router.get("/posts", CommonController.getPosts);

// Private route to get offices based on user access
router.get("/offices", CommonController.getOffices);

// Private route to get user levels based on user access
router.get("/user-levels", authorizeFrontendRoute("/users/department", "/users/department/add", "/users/department/edit/:id", "/users/levels", "/users/levels/add", "/auth-matrix/route-permissions"), CommonController.getUserLevels);

// Private route to generate a new office code based on state
router.get("/generate-office-code", authorizeFrontendRoute("/onboarding/add"), CommonController.generateOfficeCode);

// Private route to generate a new username based on office
router.get("/generate-username/:officeId", authorizeFrontendRoute("/users/department/add"), CommonController.generateUserName);

export default router;
