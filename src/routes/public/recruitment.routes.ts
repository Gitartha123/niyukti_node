import { Router } from "express";
import { RecruitmentController } from "../../controllers/private/recruitment.controller";

const router = Router();

// Public index page listing of published recruitments
router.get("/", RecruitmentController.getPublicRecruitments);

// Public recruitment landing page data (mirrors CodeIgniter User::index($pr) -> home_view.php)
router.get("/:rid/file", RecruitmentController.getPublicDashboardLinkFile);
router.get("/:rid", RecruitmentController.getPublicRecruitment);

export default router;
