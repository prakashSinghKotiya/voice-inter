import mongoose from "mongoose";

const globalCache = globalThis.__mongooseCache || {
    conn: null,
    promise: null,
};
globalThis.__mongooseCache = globalCache;

export const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (globalCache.conn) {
        return globalCache.conn;
    }

    const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/interview-voice";

    if (!globalCache.promise) {
        globalCache.promise = mongoose
            .connect(mongoUri)
            .then((conn) => {
                console.log(`MongoDB connected: ${conn.connection.host}`);
                return conn;
            })
            .catch((error) => {
                globalCache.promise = null;
                console.error("MongoDB connection failed:", error.message);
                throw error;
            });
    }

    globalCache.conn = await globalCache.promise;
    return globalCache.conn;
};
