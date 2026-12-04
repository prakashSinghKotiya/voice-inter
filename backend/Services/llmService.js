import { z } from "zod";

export class LlmServiceError extends Error {
    constructor(message, statusCode = 502) {
        super(message);
        this.name = "LlmServiceError";
        this.statusCode = statusCode;
    }
}

const llmQuestionsResponseSchema = z.object({
    questions: z
        .array(
            z.object({
                questionNumber: z.number().int().min(1).optional(),
                topic: z.string().trim().min(1),
                question: z.string().trim().min(5),
                expectedKeyPoints: z.array(z.string().trim().min(1)).default([]),
            })
        )
        .min(1),
});

const llmReviewResponseSchema = z.object({
    overallFeedback: z.string().trim().min(1),
    strengths: z.array(z.string().trim().min(1)).default([]),
    improvements: z.array(z.string().trim().min(1)).default([]),
    questionReviews: z
        .array(
            z.object({
                questionNumber: z.number().int().min(1),
                score: z.number().min(0).max(10),
                feedback: z.string().trim().min(1),
            })
        )
        .min(1),
});

const extractJsonText = (rawText) => {
    const trimmed = rawText.trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenceMatch ? fenceMatch[1].trim() : trimmed;
};

const DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";

const getGroqConfig = () => {
    const apiKey = process.env.GROQ_API_KEY?.trim() || process.env.LLM_API_KEY?.trim();

    if (!apiKey) {
        throw new LlmServiceError(
            "GROQ_API_KEY (or LLM_API_KEY) is not configured. Set it in your .env file.",
            500
        );
    }

    const model = process.env.LLM_MODEL?.trim() || DEFAULT_GROQ_MODEL;
    const baseUrl = (process.env.LLM_BASE_URL?.trim() || DEFAULT_GROQ_BASE_URL).replace(/\/+$/, "");

    return { apiKey, model, baseUrl };
};

const callGroq = async ({ apiKey, model, baseUrl, systemPrompt, userPrompt, fetchImpl }) => {
    const endpoint = `${baseUrl}/chat/completions`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    try {
        const response = await fetchImpl(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
                model,
                temperature: 0.7,
                response_format: { type: "json_object" },
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt },
                ],
            }),
        });

        const data = await response.json().catch(() => null);
        if (!response.ok) {
            const errMsg = data?.error?.message || `Groq API error (${response.status})`;
            throw new LlmServiceError(errMsg, 502);
        }

        const text = data?.choices?.[0]?.message?.content;
        if (!text) {
            throw new LlmServiceError("Groq returned an empty response.", 502);
        }
        return text;
    } catch (error) {
        if (error instanceof LlmServiceError) throw error;
        if (error.name === "AbortError") {
            throw new LlmServiceError("Groq request timed out.", 504);
        }
        throw new LlmServiceError(`Failed to reach Groq API: ${error.message}`, 502);
    } finally {
        clearTimeout(timeout);
    }
};

const requestStructuredJson = async ({ systemPrompt, userPrompt, schema, fetchImpl = fetch }) => {
    const config = getGroqConfig();

    const rawText = await callGroq({ ...config, systemPrompt, userPrompt, fetchImpl });

    let parsedJson;
    try {
        parsedJson = JSON.parse(extractJsonText(rawText));
    } catch {
        throw new LlmServiceError("LLM returned invalid JSON.", 502);
    }

    const validated = schema.safeParse(parsedJson);
    if (!validated.success) {
        throw new LlmServiceError("LLM response did not match the expected format.", 502);
    }

    return validated.data;
};

/**
 * Generate voice-friendly mock interview questions using the configured LLM.
 */
export const generateInterviewQuestions = async (
    { topics, level, questionsNo },
    { fetchImpl = fetch } = {}
) => {
    const systemPrompt = [
        "You are an expert technical interviewer conducting a spoken voice mock interview.",
        "Generate clear, concise, conversational interview questions suitable to be read aloud and answered verbally.",
        "Avoid questions requiring large code blocks, visual diagrams, or multiple sub-parts.",
        "Always return strictly valid JSON matching the requested schema.",
    ].join(" ");

    const userPrompt = JSON.stringify({
        task: "Generate mock interview questions",
        topics,
        difficultyLevel: level,
        numberOfQuestions: questionsNo,
        requiredJsonShape: {
            questions: [
                {
                    questionNumber: 1,
                    topic: "Topic name from the provided topics list",
                    question: "Spoken-friendly interview question",
                    expectedKeyPoints: ["Key concept 1", "Key concept 2"],
                },
            ],
        },
        rules: [
            `Generate exactly ${questionsNo} distinct questions.`,
            `Distribute questions across these topics: ${topics.join(", ")}.`,
            `Match the "${level}" difficulty level.`,
            "Include 2 to 4 concise expectedKeyPoints per question for later grading.",
        ],
    });

    const data = await requestStructuredJson({
        systemPrompt,
        userPrompt,
        schema: llmQuestionsResponseSchema,
        fetchImpl,
    });

    if (data.questions.length < questionsNo) {
        throw new LlmServiceError(
            `LLM generated ${data.questions.length} questions, expected ${questionsNo}.`,
            502
        );
    }

    return data.questions.slice(0, questionsNo).map((item, idx) => ({
        questionNumber: idx + 1,
        topic: item.topic,
        question: item.question,
        expectedKeyPoints: item.expectedKeyPoints,
    }));
};

/**
 * Evaluate all interview Q&A pairs and produce a total score and review using the LLM.
 */
export const generateInterviewReview = async (
    { topics, level, questions },
    { fetchImpl = fetch } = {}
) => {
    const systemPrompt = [
        "You are a fair, constructive technical interviewer evaluating a completed voice mock interview.",
        "Score each question from 0 to 10 based on accuracy, clarity, and coverage of expected key points.",
        "If an answer is empty or skipped, score it 0 and note it was not answered.",
        "Always return strictly valid JSON matching the requested schema.",
    ].join(" ");

    const transcript = questions.map((q) => ({
        questionNumber: q.questionNumber,
        topic: q.topic,
        question: q.question,
        expectedKeyPoints: q.expectedKeyPoints || [],
        candidateAnswer: q.answer?.trim() ? q.answer.trim() : "[No answer provided]",
    }));

    const userPrompt = JSON.stringify({
        task: "Evaluate completed mock interview and provide final review",
        topics,
        difficultyLevel: level,
        transcript,
        requiredJsonShape: {
            overallFeedback: "Concise 2-4 sentence summary of overall performance",
            strengths: ["Strength 1", "Strength 2"],
            improvements: ["Actionable improvement 1", "Actionable improvement 2"],
            questionReviews: [
                {
                    questionNumber: 1,
                    score: 8,
                    feedback: "Specific feedback on the candidate's answer",
                },
            ],
        },
        rules: [
            `Provide a questionReviews entry for every questionNumber from 1 to ${questions.length}.`,
            "Each score must be a number from 0 to 10.",
        ],
    });

    const data = await requestStructuredJson({
        systemPrompt,
        userPrompt,
        schema: llmReviewResponseSchema,
        fetchImpl,
    });

    const reviewByNumber = new Map(
        data.questionReviews.map((qr) => [qr.questionNumber, qr])
    );

    const normalizedQuestionReviews = questions.map((q) => {
        const matched = reviewByNumber.get(q.questionNumber);
        const rawScore = matched ? matched.score : 0;
        const clampedScore = Math.max(0, Math.min(10, Math.round(rawScore * 10) / 10));

        return {
            questionNumber: q.questionNumber,
            score: clampedScore,
            maxScore: 10,
            feedback:
                matched?.feedback ||
                (q.answer?.trim() ? "Evaluated." : "No answer was provided for this question."),
        };
    });

    const totalScore = Math.round(
        normalizedQuestionReviews.reduce((sum, r) => sum + r.score, 0) * 10
    ) / 10;
    const maxScore = questions.length * 10;
    const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

    return {
        totalScore,
        maxScore,
        percentage,
        overallFeedback: data.overallFeedback,
        strengths: data.strengths,
        improvements: data.improvements,
        questionReviews: normalizedQuestionReviews,
    };
};
