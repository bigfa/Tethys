export const runtime = "edge";

import { z } from "zod";

import { sendMagicLinkEmail } from "@/lib/email/send-magic-link";
import { getEnv } from "@/lib/env";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { enqueueMagicLinkEmailTask } from "@/lib/queues/enqueue-email";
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
const MIN_RESPONSE_MS = 350;

async function waitToUniformDuration(startedAt: number) {
  const elapsed = Date.now() - startedAt;
  const remaining = MIN_RESPONSE_MS - elapsed;
  if (remaining > 0) {
    await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

async function deliverMagicLink(input: {
  email: string;
  magicLink: string | null;
  noop: boolean;
}) {
  const env = getEnv();
  const queued = await enqueueMagicLinkEmailTask({
    toEmail: input.email,
    magicLink: input.magicLink,
    expiryMinutes: env.MAGIC_LINK_EXPIRY_MINUTES,
    noop: input.noop
  });

  if (queued.enqueued) {
    logger.info(input.noop ? "magic_link_email_enqueued_noop" : "magic_link_email_enqueued", {
      email: input.email
    });
    return;
  }

  if (input.noop || !input.magicLink) {
    logger.warn("magic_link_email_queue_noop_fallback", {
      email: input.email,
      reason: queued.reason ?? "unknown"
    });
    return;
  }

  logger.warn("magic_link_email_queue_fallback_inline", {
    email: input.email,
    reason: queued.reason ?? "unknown"
  });

  const delivery = await sendMagicLinkEmail({
    toEmail: input.email,
    magicLink: input.magicLink,
    expiryMinutes: env.MAGIC_LINK_EXPIRY_MINUTES
  });

  if (delivery.status === "sent") {
    logger.info("magic_link_email_sent", {
      email: input.email,
      providerMessageId: delivery.providerMessageId
    });
    return;
  }

  if (delivery.status === "skipped") {
    logger.warn("magic_link_email_skipped", {
      email: input.email,
      reason: delivery.reason
    });
    logger.info("magic_link_dev_url", {
      email: input.email,
      url: input.magicLink
    });
    return;
  }

  logger.error("magic_link_email_failed", {
    email: input.email,
    reason: delivery.reason,
    statusCode: delivery.statusCode
  });
}

export async function POST(request: Request) {
  const startedAt = Date.now();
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

  let verifyUrl: string | null = null;
  let shouldSend = false;

  if (existingUser) {
    const token = await issueMagicLinkToken(email, getEnv().MAGIC_LINK_EXPIRY_MINUTES);
    verifyUrl = `${getEnv().APP_BASE_URL}/verify?token=${token}`;
    shouldSend = true;
    logger.info("magic_link_issued_existing_user", { email, ip });
  } else if (parsed.data.inviteCode) {
    const invite = await validateInvite(parsed.data.inviteCode);
    if (invite) {
      const token = await issueMagicLinkToken(
        email,
        getEnv().MAGIC_LINK_EXPIRY_MINUTES,
        invite.id
      );
      verifyUrl = `${getEnv().APP_BASE_URL}/verify?token=${token}`;
      shouldSend = true;
      logger.info("magic_link_issued_new_user", { email, ip, inviteId: invite.id });
    }
  }

  await deliverMagicLink({
    email,
    magicLink: verifyUrl,
    noop: !shouldSend
  });
  await waitToUniformDuration(startedAt);

  return jsonResponse({ message: GENERIC_MESSAGE });
}
