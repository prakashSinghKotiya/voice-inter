import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import interviewRoutes from "./Routes/interviewRoutes.js";
import userRoutes from "./Routes/userRoutes.js";

export const createApp = () => {
    const app = express();

    app.use(
        cors({
            origin: process.env.CLIENT_URL || "http://localhost:5173",
            credentials: true,
        })
    );
    app.use(express.json());
    app.use(cookieParser(process.env.COOKIE_SECRET || "dev-cookie-secret"));

    app.get("/health", (_req, res) => {
        res.status(200).json({ success: true, status: "ok" });
    });

    app.use("/api/users", userRoutes);
    app.use("/api/interviews", interviewRoutes);

    app.use((_req, res) => {
        res.status(404).json({
            success: false,
            message: "Route not found",
        });
    });

    app.use((err, _req, res, _next) => {
        const statusCode = err.statusCode || 500;
        const message = err.message || "Internal server error";
        res.status(statusCode).json({
            success: false,
            message,
        });
    });

    return app;
};
