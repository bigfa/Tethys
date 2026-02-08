export const runtime = "edge";

import Stripe from "stripe";

import { getEnv, isStripeEnabled } from "@/lib/env";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { syncStripeEvent } from "@/lib/billing/stripe-sync";

export async function POST(request: Request) {
  const env = getEnv();
  if (!isStripeEnabled(env)) {
    logger.info("stripe_webhook_ignored_no_config");
    return jsonResponse({
      received: true,
      handled: false,
      mode: "admin_managed"
    });
  }

  const signature = request.headers.get("Stripe-Signature");
  if (!signature) {
    return errorResponse(400, "INVALID_SIGNATURE", "Missing Stripe signature header.");
  }

  const payload = await request.text();
  const stripeSecretKey = env.STRIPE_SECRET_KEY as string;
  const stripeWebhookSecret = env.STRIPE_WEBHOOK_SECRET as string;

  let event: Stripe.Event;
  try {
    const stripe = new Stripe(stripeSecretKey);
    event = stripe.webhooks.constructEvent(payload, signature, stripeWebhookSecret);
  } catch (error) {
    logger.warn("stripe_webhook_signature_failed", {
      message: error instanceof Error ? error.message : "unknown_error"
    });
    return errorResponse(400, "INVALID_SIGNATURE", "Invalid Stripe signature.");
  }

  let result: Awaited<ReturnType<typeof syncStripeEvent>>;
  try {
    result = await syncStripeEvent(event as never);
  } catch (error) {
    logger.error("stripe_webhook_processing_failed", {
      eventId: event.id,
      type: event.type,
      message: error instanceof Error ? error.message : "unknown_error"
    });
    return errorResponse(500, "WEBHOOK_PROCESSING_FAILED", "Webhook processing failed.");
  }

  return jsonResponse({
    received: true,
    handled: result.handled,
    duplicate: result.duplicate ?? false,
    userId: result.userId ?? null
  });
}
