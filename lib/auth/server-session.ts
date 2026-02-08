import { cookies } from "next/headers";

import { getEnv } from "@/lib/env";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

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

  return {
    isAuthenticated: true,
    email: session.email,
    userId: session.userId,
    role: session.role,
    plan: session.plan
  };
}
