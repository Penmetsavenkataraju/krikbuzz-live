import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { db } from "./config/db";
import { authRouter } from "./routes/auth.routes";
import { healthRouter } from "./routes/health.routes";
import { matchRouter } from "./routes/match.routes";
import { predictionRouter } from "./routes/prediction.routes";
import { chatRouter } from "./routes/chat.routes";
import { aiRouter } from "./routes/ai.routes";
import { errorHandler } from "./middleware/errorHandler";

const demo = db.prepare("SELECT id FROM matches WHERE id = 'demo'").get();
if (!demo) {
  db.prepare(
    "INSERT INTO matches (id, title, team_a, team_b, status) VALUES ('demo', 'India vs Australia', 'India', 'Australia', 'live')"
  ).run();
}
const admin = db.prepare("SELECT id FROM users WHERE email = 'admin@krikbuzz.live'").get();
if (!admin) {
  db.prepare(
    "INSERT INTO users (email, password, name, role) VALUES (?, ?, 'Match Admin', 'admin')"
  ).run("admin@krikbuzz.live", bcrypt.hashSync(process.env.ADMIN_PASSWORD || "admin123", 10));
} else {
  db.prepare("UPDATE users SET role = 'admin' WHERE email = 'admin@krikbuzz.live'").run();
}

export const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.get("/", (_req, res) => {
  res.redirect(process.env.FRONTEND_URL || "http://localhost:3000");
});
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/matches", matchRouter);
app.use("/api/matches", predictionRouter);
app.use("/api/matches", chatRouter);
app.use("/api/matches", aiRouter);
app.use(errorHandler);
