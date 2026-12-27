import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { matches, users, nextSequence } from "./config/db";
import { authRouter } from "./routes/auth.routes";
import { healthRouter } from "./routes/health.routes";
import { matchRouter } from "./routes/match.routes";
import { predictionRouter } from "./routes/prediction.routes";
import { chatRouter } from "./routes/chat.routes";
import { aiRouter } from "./routes/ai.routes";
import { errorHandler } from "./middleware/errorHandler";

export async function seedDatabase(): Promise<void> {
  await matches().updateOne(
    { id: "demo" },
    { $setOnInsert: {
      id: "demo",
      title: "India vs Australia",
      team_a: "India",
      team_b: "Australia",
      status: "live",
      created_at: new Date().toISOString()
    } },
    { upsert: true }
  );
  const adminEmail = "admin@krikbuzz.live";
  const existingAdmin = await users().findOne({ email: adminEmail });
  if (!existingAdmin) {
    await users().insertOne({
      id: await nextSequence("users"),
      email: adminEmail,
      password: bcrypt.hashSync(process.env.ADMIN_PASSWORD || "admin123", 10),
      name: "Match Admin",
      role: "admin",
      created_at: new Date().toISOString()
    });
  } else {
    await users().updateOne({ email: adminEmail }, { $set: { role: "admin" } });
  }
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
