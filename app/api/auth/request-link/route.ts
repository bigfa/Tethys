export const runtime = "edge";

import { z } from "zod";

import { getEnv } from "@/lib/env";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { getClientIp } from "@/lib/network";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import {
  getUserByEmail,
  issueMagicLinkToken,
  validateInvite
} from "@/lib/store/store";

const requestSchema = z.object({
  email: z.string().email(),
  inviteCode: z.string().min(6).optional()
});

const GENERIC_MESSAGE =
  "If this email is registered or the invite code is valid, you will receive a magic link.";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rateLimit = consumeRateLimit({
    key: `auth:request-link:${ip}`,
    max: 15,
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

  const email = parsed.data.email.toLowerCase().trim();
  const existingUser = await getUserByEmail(email);

  if (existingUser) {
    const token = await issueMagicLinkToken(email, getEnv().MAGIC_LINK_EXPIRY_MINUTES);
    logger.info("magic_link_issued_existing_user", { email, ip });
    logger.info("magic_link_dev_url", {
      email,
      url: `${getEnv().APP_BASE_URL}/verify?token=${token}`
    });

    return jsonResponse({ message: GENERIC_MESSAGE });
  }

  if (parsed.data.inviteCode) {
    const invite = await validateInvite(parsed.data.inviteCode);
    if (invite) {
      const token = await issueMagicLinkToken(
        email,
        getEnv().MAGIC_LINK_EXPIRY_MINUTES,
        invite.id
      );
      logger.info("magic_link_issued_new_user", { email, ip, inviteId: invite.id });
      logger.info("magic_link_dev_url", {
        email,
        url: `${getEnv().APP_BASE_URL}/verify?token=${token}`
      });
    }
  }

  return jsonResponse({ message: GENERIC_MESSAGE });
}
