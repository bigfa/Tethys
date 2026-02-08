import { cookies } from "next/headers";

import { getEnv } from "@/lib/env";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { getUserById } from "@/lib/store/store";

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

  const user = await getUserById(session.userId);

  if (!user || user.deactivatedAt || user.accountStatus !== "active") {
    return {
      isAuthenticated: false
    };
  }

  const entitlement = await resolveEntitlement(session.userId);

  return {
    isAuthenticated: true,
    email: user.email,
    userId: user.id,
    role: user.role,
    plan: entitlement.plan
  };
}
