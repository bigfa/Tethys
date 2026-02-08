export const runtime = "edge";

import { z } from "zod";

import { createSessionToken, withSessionCookie } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import {
  consumeMagicLinkToken,
  consumeInvite,
  createUser,
  getSubscription,
  getUserByEmail
} from "@/lib/store/store";

const requestSchema = z.object({
  token: z.string().min(16)
});

export async function POST(request: Request) {
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const rateLimit = consumeRateLimit({
    key: `auth:verify-link:${ip}`,
    max: 20,
    windowMs: 60_000
  });

  if (!rateLimit.allowed) {
    return errorResponse(429, "RATE_LIMITED", "Too many attempts. Please try again later.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Malformed request payload.");
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid request body.");
  }

  const tokenData = await consumeMagicLinkToken(parsed.data.token);
  if (!tokenData) {
    return errorResponse(400, "INVALID_TOKEN", "Invalid or expired token.");
  }

  let user = await getUserByEmail(tokenData.email);

  if (!user) {
    if (!tokenData.inviteId) {
      return errorResponse(400, "INVALID_TOKEN", "Invalid or expired token.");
    }

    const consumed = await consumeInvite(tokenData.inviteId);
    if (!consumed) {
      return errorResponse(400, "INVALID_TOKEN", "Invalid or expired token.");
    }

    user = await createUser(tokenData.email, "user");
  }

  const subscription = await getSubscription(user.id);
  const plan = user.role === "admin" || subscription.plan === "pro" ? "pro" : "free";

  const sessionToken = await createSessionToken(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      plan
    },
    getEnv().AUTH_TOKEN_SECRET
  );

  logger.info("session_created", { userId: user.id, email: user.email });

  const response = jsonResponse({
    userId: user.id,
    email: user.email,
    plan
  });

  return withSessionCookie(response, sessionToken);
}
