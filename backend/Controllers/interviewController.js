import Interview from "../Model/Interview.Model.js";
import {
    generateInterviewQuestions,
    generateInterviewReview,
} from "../Services/llmService.js";

const formatQuestionForClient = (q, includeKeyPoints = false) => ({
    questionNumber: q.questionNumber,
    topic: q.topic,
    question: q.question,
    answer: q.answer,
    answeredAt: q.answeredAt,
    ...(includeKeyPoints ? { expectedKeyPoints: q.expectedKeyPoints } : {}),
});

const formatInterviewForClient = (interview) => {
    const includeKeyPoints = interview.status === "completed";
    return {
        _id: interview._id,
        userId: interview.userId,
        topics: interview.topics,
        level: interview.level,
        questionsNo: interview.questionsNo,
        status: interview.status,
        questions: interview.questions.map((q) => formatQuestionForClient(q, includeKeyPoints)),
        review: interview.review,
        completedAt: interview.completedAt,
        createdAt: interview.createdAt,
        updatedAt: interview.updatedAt,
    };
};

export const startInterview = async (req, res, next) => {
    try {
        const { topics, level, questionsNo } = req.body;

        const generatedQuestions = await generateInterviewQuestions({
            topics,
            level,
            questionsNo,
        });

        const interview = await Interview.create({
            userId: req.userId,
            sessionId: req.sessionId,
            topics,
            level,
            questionsNo,
            questions: generatedQuestions,
        });

        const formatted = formatInterviewForClient(interview);

        return res.status(201).json({
            success: true,
            message: "Interview questions generated successfully",
            interview: formatted,
            currentQuestion: formatted.questions[0] || null,
        });
    } catch (error) {
        return next(error);
    }
};

export const getUserInterviews = async (req, res, next) => {
    try {
        const interviews = await Interview.find({ userId: req.userId })
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: interviews.length,
            interviews: interviews.map(formatInterviewForClient),
        });
    } catch (error) {
        return next(error);
    }
};

export const getInterviewById = async (req, res, next) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.userId,
        }).lean();

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found",
            });
        }

        return res.status(200).json({
            success: true,
            interview: formatInterviewForClient(interview),
        });
    } catch (error) {
        return next(error);
    }
};

export const submitAnswer = async (req, res, next) => {
    try {
        const { questionNumber, answer } = req.body;

        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.userId,
        });

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found",
            });
        }

        if (interview.status === "completed") {
            return res.status(400).json({
                success: false,
                message: "Interview is already completed",
            });
        }

        const targetQuestion = interview.questions.find(
            (q) => q.questionNumber === questionNumber
        );

        if (!targetQuestion) {
            return res.status(404).json({
                success: false,
                message: `Question ${questionNumber} not found in this interview`,
            });
        }

        targetQuestion.answer = answer;
        targetQuestion.answeredAt = new Date();
        await interview.save();

        const answeredCount = interview.questions.filter((q) => Boolean(q.answer?.trim())).length;
        const nextUnanswered =
            interview.questions.find(
                (q) => q.questionNumber > questionNumber && !q.answer?.trim()
            ) ||
            interview.questions.find((q) => !q.answer?.trim()) ||
            null;

        return res.status(200).json({
            success: true,
            message: "Answer saved successfully",
            questionNumber,
            answeredCount,
            totalQuestions: interview.questions.length,
            isAllAnswered: answeredCount === interview.questions.length,
            nextQuestion: nextUnanswered ? formatQuestionForClient(nextUnanswered) : null,
        });
    } catch (error) {
        return next(error);
    }
};

export const completeInterview = async (req, res, next) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.userId,
        });

        if (!interview) {
            return res.status(404).json({
                success: false,
                message: "Interview not found",
            });
        }

        if (interview.status === "completed" && interview.review) {
            return res.status(200).json({
                success: true,
                message: "Interview already completed",
                interview: formatInterviewForClient(interview),
            });
        }

        const review = await generateInterviewReview({
            topics: interview.topics,
            level: interview.level,
            questions: interview.questions,
        });

        interview.review = review;
        interview.status = "completed";
        interview.completedAt = new Date();
        await interview.save();

        return res.status(200).json({
            success: true,
            message: "Interview completed and reviewed successfully",
            interview: formatInterviewForClient(interview),
        });
    } catch (error) {
        return next(error);
    }
};
