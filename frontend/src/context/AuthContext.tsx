"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api } from "../lib/api";

type User = { id: number; email: string; name: string; role: "fan" | "admin" };
type AuthContextType = {
  user: User | null;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  useEffect(() => {
    const saved = localStorage.getItem("krikbuzz_user");
    if (!saved) {
      setAuthLoading(false);
      return;
    }
    try {
      const savedUser = JSON.parse(saved);
      setUser(savedUser);
      setAuthLoading(false);
      api("/api/auth/me")
        .then((data) => {
          setUser(data.user);
          localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));
        })
        .catch(() => {
          localStorage.removeItem("krikbuzz_token");
          localStorage.removeItem("krikbuzz_user");
          setUser(null);
        })
        .finally(() => {
          setAuthLoading(false);
        });
    } catch {
      localStorage.removeItem("krikbuzz_token");
      localStorage.removeItem("krikbuzz_user");
      setAuthLoading(false);
    }
  }, []);
  const save = (data: { token: string; user: User }) => {
    localStorage.setItem("krikbuzz_token", data.token);
    localStorage.setItem("krikbuzz_user", JSON.stringify(data.user));
    setUser(data.user);
  };
  const login = async (email: string, password: string) => save(await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }));
  const signup = async (email: string, password: string, name: string) => save(await api("/api/auth/signup", { method: "POST", body: JSON.stringify({ email, password, name }) }));
  const logout = () => {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, authLoading, login, signup, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
