import { Router } from "express";
import { createUserSession, getCurrentUser } from "../Controllers/userController.js";
import { requireSession } from "../Middleware/sessionMiddleware.js";
import { validateBody } from "../Middleware/validateMiddleware.js";
import { createUserSessionSchema } from "../Schemas/interviewSchema.js";

const router = Router();

router.post("/session", validateBody(createUserSessionSchema), createUserSession);
router.get("/me", requireSession, getCurrentUser);

export default router;
