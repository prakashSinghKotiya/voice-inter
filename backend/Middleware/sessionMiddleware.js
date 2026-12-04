import mongoose from "mongoose";
import Session from "../Model/Session.Model.js";

export const requireSession = async (req, res, next) => {
    try {
        const sid = req.signedCookies?.sid;

        if (!sid || !mongoose.isValidObjectId(sid)) {
            return res.status(401).json({
                success: false,
                message: "Session missing or invalid. Create a session first.",
            });
        }

        const session = await Session.findById(sid).lean();
        if (!session) {
            return res.status(401).json({
                success: false,
                message: "Session expired or not found. Create a new session.",
            });
        }

        req.sessionId = session._id;
        req.userId = session.userId;
        return next();
    } catch (error) {
        return next(error);
    }
};
