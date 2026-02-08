import { computeGraceUntil } from "@/lib/billing/grace-period";
import {
  markBillingEventStatus,
  recordBillingEventIfFirst,
  upsertSubscription
} from "@/lib/store/store";
import type { SubscriptionStatus } from "@/lib/store/types";

type StripeEvent = {
  id?: string;
  type: string;
  data?: {
    object?: {
      customer?: string;
      id?: string;
      status?: string;
      current_period_end?: number;
      metadata?: {
        userId?: string;
      };
    };
  };
};

function mapPlan(status: string | undefined): "free" | "pro" {
  if (status === "active" || status === "trialing" || status === "past_due") {
    return "pro";
  }
  return "free";
}

function normalizeStatus(status: string | undefined): SubscriptionStatus {
  if (
    status === "active" ||
    status === "trialing" ||
    status === "past_due" ||
    status === "canceled" ||
    status === "incomplete"
  ) {
    return status;
  }

  return "incomplete";
}

export async function syncStripeEvent(
  event: StripeEvent
): Promise<{ handled: boolean; userId?: string; duplicate?: boolean }> {
  const eventId = event.id;
  if (!eventId) {
    return { handled: false };
  }

  const shouldProcess = await recordBillingEventIfFirst({
    provider: "stripe",
    providerEventId: eventId,
    eventType: event.type
  });

  if (!shouldProcess) {
    return {
      handled: true,
      duplicate: true
    };
  }

  const object = event.data?.object;
  const userId = object?.metadata?.userId;
  if (!userId) {
    await markBillingEventStatus(eventId, "processed", null);
    return { handled: false };
  }

  const status = normalizeStatus(object.status);
  const plan = mapPlan(status);
  const currentPeriodEnd =
    typeof object.current_period_end === "number"
      ? new Date(object.current_period_end * 1000).toISOString()
      : null;

  try {
    await upsertSubscription(userId, plan, status, {
      provider: "stripe",
      providerCustomerId: object.customer ?? null,
      providerSubscriptionId: object.id ?? null,
      currentPeriodEnd,
      graceUntil: plan === "free" ? computeGraceUntil(currentPeriodEnd) : null,
      manualPlanExpiresAt: null
    });
    await markBillingEventStatus(eventId, "processed", null);
  } catch (error) {
    await markBillingEventStatus(
      eventId,
      "failed",
      error instanceof Error ? error.message : "unknown"
    );
    throw error;
  }

  return {
    handled: true,
    userId
  };
}
