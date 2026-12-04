import Session from "../Model/Session.Model.js";
import User from "../Model/User.Model.js";

export const createUserSession = async (req, res, next) => {
    try {
        const { name } = req.body;

        const user = await User.create({ name });
        const session = await Session.create({ userId: user._id });

        const isProduction =
            process.env.NODE_ENV === "production" || process.env.VERCEL === "1";

        res.cookie("sid", session._id.toString(), {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax",
            signed: true,
            maxAge: 3600 * 1000,
        });

        return res.status(201).json({
            success: true,
            message: "User session created successfully",
            user,
            sessionId: session._id,
        });
    } catch (error) {
        return next(error);
    }
};

export const getCurrentUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.userId).lean();
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found for current session",
            });
        }

        return res.status(200).json({
            success: true,
            user,
            sessionId: req.sessionId,
        });
    } catch (error) {
        return next(error);
    }
};
