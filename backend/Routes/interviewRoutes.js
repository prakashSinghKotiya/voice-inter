import { Router } from "express";
import {
    completeInterview,
    getInterviewById,
    getUserInterviews,
    startInterview,
    submitAnswer,
} from "../Controllers/interviewController.js";

import { requireSession } from "../Middleware/sessionMiddleware.js";

import { validateBody, validateParams } from "../Middleware/validateMiddleware.js";
import {
    interviewIdParamSchema,
    startInterviewSchema,
    submitAnswerSchema,
} from "../Schemas/interviewSchema.js";

const router = Router();

router.use(requireSession);

router.post("/start", validateBody(startInterviewSchema), startInterview);
router.get("/", getUserInterviews);
router.get("/:id", validateParams(interviewIdParamSchema), getInterviewById);
router.post(
    "/:id/answer",
    validateParams(interviewIdParamSchema),
    validateBody(submitAnswerSchema),
    submitAnswer
);
router.post("/:id/complete", validateParams(interviewIdParamSchema), completeInterview);

export default router;
