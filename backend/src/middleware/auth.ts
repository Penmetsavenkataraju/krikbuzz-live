import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { db } from "../config/db";

export type AuthRequest = Request & {
  user?: { id: number; role: "fan" | "admin"; name: string; email: string };
};
const secret = () => process.env.JWT_SECRET || "krikbuzz-development-secret";

export function signToken(user: { id: number; role: string; name: string; email: string }) {
  return jwt.sign(
    { id: user.id, role: user.role, name: user.name, email: user.email },
    secret(),
    { expiresIn: "7d" }
  );
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    req.user = jwt.verify(header.slice(7), secret()) as AuthRequest["user"];
    const storedUser = db.prepare(
      "SELECT id, email, name, role FROM users WHERE id = ?"
    ).get(req.user?.id) as AuthRequest["user"] | undefined;
    if (!storedUser) return res.status(401).json({ error: "User no longer exists" });
    req.user = storedUser;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (req.user?.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    next();
  });
}
