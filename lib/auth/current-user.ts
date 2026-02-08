import { getEnv } from "@/lib/env";
import { readSessionCookie, verifySessionToken } from "@/lib/auth/session";
import { getUserById } from "@/lib/store/store";

export async function getCurrentSessionUser(request: Request) {
  const token = readSessionCookie(request);
  if (!token) {
    return null;
  }

  const session = await verifySessionToken(token, getEnv().AUTH_TOKEN_SECRET);
  if (!session) {
    return null;
  }

  const user = await getUserById(session.userId);
  if (!user || user.deactivatedAt || user.accountStatus !== "active") {
    return null;
  }

  return {
    session,
    user
  };
}
