import { z } from "zod";

export const createUserSessionSchema = z.object({
    name: z
        .string({ error: "Name must be a string" })
        .trim()
        .min(1, "Name is required")
        .max(80, "Name must be 80 characters or fewer"),
});

export const startInterviewSchema = z.object({
    topics: z
        .union([
            z.string().trim().min(1, "Topic cannot be empty"),
            z.array(z.string().trim().min(1, "Topic cannot be empty")).min(1, "At least one topic is required"),
        ])
        .transform((val) => {
            const list = Array.isArray(val) ? val : val.split(",");
            return [...new Set(list.map((t) => t.trim()).filter(Boolean))];
        })
        .refine((arr) => arr.length >= 1, "At least one topic is required"),

    level: z
        .string({ error: "Difficulty level is required" })
        .trim()
        .transform((val) => val.toLowerCase())
        .pipe(z.enum(["easy", "medium", "hard"], { error: "Level must be easy, medium, or hard" })),

    questionsNo: z.coerce
        .number({ error: "Number of questions must be a number" })
        .int("Number of questions must be an integer")
        .min(1, "At least 1 question is required")
        .max(20, "Maximum 20 questions allowed per interview"),
});

export const submitAnswerSchema = z.object({
    questionNumber: z.coerce
        .number({ error: "questionNumber must be a number" })
        .int("questionNumber must be an integer")
        .min(1, "questionNumber must be at least 1"),
    answer: z
        .string({ error: "Answer must be a string" })
        .trim()
        .min(1, "Answer cannot be empty")
        .max(10000, "Answer is too long"),
});

export const interviewIdParamSchema = z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid interview ID"),
});
