import { computeGraceUntil } from "@/lib/billing/grace-period";
import { upsertSubscription } from "@/lib/store/store";
import type { SubscriptionStatus } from "@/lib/store/types";

type StripeEvent = {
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
): Promise<{ handled: boolean; userId?: string }> {
  const object = event.data?.object;
  const userId = object?.metadata?.userId;
  if (!userId) {
    return { handled: false };
  }

  const status = normalizeStatus(object.status);
  const plan = mapPlan(status);
  const currentPeriodEnd =
    typeof object.current_period_end === "number"
      ? new Date(object.current_period_end * 1000).toISOString()
      : null;

  await upsertSubscription(userId, plan, status, {
    provider: "stripe",
    providerCustomerId: object.customer ?? null,
    providerSubscriptionId: object.id ?? null,
    currentPeriodEnd,
    graceUntil: plan === "free" ? computeGraceUntil(currentPeriodEnd) : null,
    manualPlanExpiresAt: null
  });

  return {
    handled: true,
    userId
  };
}
