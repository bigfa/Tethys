export const runtime = "edge";

import Stripe from "stripe";

import { getEnv } from "@/lib/env";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { syncStripeEvent } from "@/lib/billing/stripe-sync";

export async function POST(request: Request) {
  const env = getEnv();
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    return errorResponse(400, "MISSING_CONFIG", "Stripe webhook configuration is missing.");
  }

  const signature = request.headers.get("Stripe-Signature");
  if (!signature) {
    return errorResponse(400, "INVALID_SIGNATURE", "Missing Stripe signature header.");
  }

  const payload = await request.text();

  let event: Stripe.Event;
  try {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY);
    event = stripe.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    logger.warn("stripe_webhook_signature_failed", {
      message: error instanceof Error ? error.message : "unknown_error"
    });
    return errorResponse(400, "INVALID_SIGNATURE", "Invalid Stripe signature.");
  }

  const result = await syncStripeEvent(event as never);

  return jsonResponse({
    received: true,
    handled: result.handled,
    userId: result.userId ?? null
  });
}
