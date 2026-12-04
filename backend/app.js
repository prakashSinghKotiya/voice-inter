import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { connectDB } from "./Config/db.js";
import interviewRoutes from "./Routes/interviewRoutes.js";
import userRoutes from "./Routes/userRoutes.js";

const parseAllowedOrigins = () => {
    const raw = process.env.CLIENT_URL || "http://localhost:5173";
    return raw
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean);
};

export const createApp = () => {
    const app = express();
    const allowedOrigins = parseAllowedOrigins();

    app.set("trust proxy", 1);

    app.use(
        cors({
            origin: (origin, callback) => {
                if (!origin) return callback(null, true);
                const normalized = origin.replace(/\/+$/, "");
                if (allowedOrigins.includes(normalized)) {
                    return callback(null, true);
                }
                return callback(new Error(`CORS blocked for origin: ${origin}`));
            },
            credentials: true,
        })
    );
    app.use(express.json());
    app.use(cookieParser(process.env.COOKIE_SECRET || "dev-cookie-secret"));

    app.get("/", (_req, res) => {
        res.status(200).json({ success: true, message: "Interview Voice API is running" });
    });

    app.get("/health", (_req, res) => {
        res.status(200).json({ success: true, status: "ok" });
    });

    app.use("/api", async (_req, _res, next) => {
        try {
            await connectDB();
            return next();
        } catch (error) {
            return next(error);
        }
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

const app = createApp();
const PORT = Number(process.env.PORT) || 3000;

try {
    await connectDB();
} catch {
    process.exit(1);
}

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

