import fs from "node:fs";
import app from "./app.js";
import { connectDB } from "./Config/db.js";

if (fs.existsSync(".env") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env");
}

const PORT = Number(process.env.PORT) || 3000;

try {
    await connectDB();
} catch {
    process.exit(1);
}

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
