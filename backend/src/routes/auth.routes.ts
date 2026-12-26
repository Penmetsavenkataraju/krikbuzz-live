import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../config/db";
import { AuthRequest, requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();

authRouter.post("/signup", (req, res) => {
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
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail);
  if (existing) return res.status(409).json({ error: "Email already registered" });
  const result = db.prepare(
    "INSERT INTO users (email, password, name, role) VALUES (?, ?, ?, 'fan')"
  ).run(normalizedEmail, bcrypt.hashSync(password, 12), normalizedName);
  const user = db.prepare("SELECT id, email, name, role FROM users WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ token: signToken(user as any), user });
});

authRouter.post("/login", (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "email and password are required" });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizedEmail) as any;
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  const publicUser = { id: user.id, email: user.email, name: user.name, role: user.role };
  res.json({ token: signToken(publicUser), user: publicUser });
});

authRouter.get("/me", requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});
