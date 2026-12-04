import { model, Schema } from "mongoose";

const questionItemSchema = new Schema(
    {
        questionNumber: {
            type: Number,
            required: true,
        },
        topic: {
            type: String,
            required: true,
            trim: true,
        },
        question: {
            type: String,
            required: true,
            trim: true,
        },
        expectedKeyPoints: {
            type: [String],
            default: [],
        },
        answer: {
            type: String,
            default: "",
            trim: true,
        },
        answeredAt: {
            type: Date,
            default: null,
        },
    },
    { _id: false }
);

const questionReviewSchema = new Schema(
    {
        questionNumber: {
            type: Number,
            required: true,
        },
        score: {
            type: Number,
            required: true,
            min: 0,
            max: 10,
        },
        maxScore: {
            type: Number,
            default: 10,
        },
        feedback: {
            type: String,
            required: true,
            trim: true,
        },
    },
    { _id: false }
);

const reviewSchema = new Schema(
    {
        totalScore: {
            type: Number,
            required: true,
            min: 0,
        },
        maxScore: {
            type: Number,
            required: true,
            min: 1,
        },
        percentage: {
            type: Number,
            required: true,
            min: 0,
            max: 100,
        },
        overallFeedback: {
            type: String,
            required: true,
            trim: true,
        },
        strengths: {
            type: [String],
            default: [],
        },
        improvements: {
            type: [String],
            default: [],
        },
        questionReviews: {
            type: [questionReviewSchema],
            default: [],
        },
    },
    { _id: false }
);

const interviewSchema = new Schema(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        sessionId: {
            type: Schema.Types.ObjectId,
            ref: "Session",
            required: true,
        },
        topics: {
            type: [String],
            required: true,
        },
        level: {
            type: String,
            enum: ["easy", "medium", "hard"],
            required: true,
        },
        questionsNo: {
            type: Number,
            required: true,
            min: 1,
            max: 20,
        },
        questions: {
            type: [questionItemSchema],
            default: [],
        },
        status: {
            type: String,
            enum: ["in_progress", "completed"],
            default: "in_progress",
        },
        review: {
            type: reviewSchema,
            default: null,
        },
        completedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

const Interview = model("Interview", interviewSchema);

export default Interview;
