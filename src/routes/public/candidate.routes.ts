import { Router } from "express";
import rateLimit from "express-rate-limit";
import { CandidateController } from "../../controllers/public/candidate.controller";
import { validate } from "../../middlewares/validate.middleware";
import {
    candidateBasicInfoSchema,
    candidateQualificationsSchema,
    candidateExperienceSchema,
    candidateDocumentUploadSchema,
    candidateLookupSchema,
} from "../../schemas/candidate.schema";

const router = Router();

const lookupLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: { message: "Too many lookup attempts. Please try again later." },
});

router.get("/:rid/posts", CandidateController.getPosts);
router.get("/:rid/instructions", CandidateController.getInstructions);
router.get("/:rid/form-schema", CandidateController.getFormSchema);
router.post("/:rid/basic-info", validate(candidateBasicInfoSchema), CandidateController.saveBasicInfo);
router.get("/:rid/application", CandidateController.getApplicationState);
router.post("/:rid/qualifications", validate(candidateQualificationsSchema), CandidateController.saveQualifications);
router.post("/:rid/experience", validate(candidateExperienceSchema), CandidateController.saveExperience);
router.delete("/:rid/experience/:slNo", CandidateController.deleteExperience);
router.post("/:rid/documents", validate(candidateDocumentUploadSchema), CandidateController.uploadDocument);
router.get("/:rid/document-file", CandidateController.getDocumentFile);
router.post("/:rid/submit", CandidateController.submitApplication);
router.post("/:rid/lookup", lookupLimiter, validate(candidateLookupSchema), CandidateController.lookupCandidate);
router.get("/:rid/acknowledgement", CandidateController.getAcknowledgement);
router.get("/:rid/admit", CandidateController.getAdmitCard);

export default router;
