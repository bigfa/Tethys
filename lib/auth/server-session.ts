import { cookies } from "next/headers";

import { getEnv } from "@/lib/env";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { getSubscription, getUserById } from "@/lib/store/store";

export type ServerSessionState = {
  isAuthenticated: boolean;
  email?: string;
  userId?: string;
  role?: "user" | "admin";
  plan?: "free" | "pro";
};

export async function getServerSessionState(): Promise<ServerSessionState> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return {
      isAuthenticated: false
    };
  }

  const session = await verifySessionToken(token, getEnv().AUTH_TOKEN_SECRET);
  if (!session) {
    return {
      isAuthenticated: false
    };
  }

  const [user, subscription] = await Promise.all([
    getUserById(session.userId),
    getSubscription(session.userId)
  ]);

  if (!user || user.deactivatedAt) {
    return {
      isAuthenticated: false
    };
  }

  return {
    isAuthenticated: true,
    email: user.email,
    userId: user.id,
    role: user.role,
    plan: user.role === "admin" || subscription.plan === "pro" ? "pro" : "free"
  };
}
