import { Router } from "express";
import bcrypt from "bcryptjs";
import { nextSequence, users } from "../config/db";
import { AuthRequest, requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const { email, password, name } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || typeof name !== "string") {
    return res.status(400).json({ error: "email, password and name are required" });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = name.trim();
  if (!normalizedEmail.includes("@") || normalizedEmail.length > 254 ||
      password.length < 6 || normalizedName.length < 1 || normalizedName.length > 100) {
    return res.status(400).json({ error: "Use a valid email and password of at least 6 characters" });
  }
  const existing = await users().findOne({ email: normalizedEmail }, { projection: { id: 1 } });
  if (existing) return res.status(409).json({ error: "Email already registered" });
  const id = await nextSequence("users");
  const user = { id, email: normalizedEmail, name: normalizedName, role: "fan" };
  await users().insertOne({
    ...user,
    password: bcrypt.hashSync(password, 12),
    created_at: new Date().toISOString()
  });
  res.status(201).json({ token: signToken(user as any), user });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "email and password are required" });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = await users().findOne({ email: normalizedEmail });
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  const publicUser = { id: user.id, email: user.email, name: user.name, role: user.role };
  res.json({ token: signToken(publicUser), user: publicUser });
});

authRouter.get("/me", requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});
