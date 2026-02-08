import { getSubscription, getUserById } from "@/lib/store/store";

export type Entitlement = {
  plan: "free" | "pro";
  canAccessHistory: boolean;
  canDownloadHistory: boolean;
  isGraceMode: boolean;
};

export async function resolveEntitlement(userId: string): Promise<Entitlement> {
  const [user, subscription] = await Promise.all([getUserById(userId), getSubscription(userId)]);

  if (user?.role === "admin") {
    return {
      plan: "pro",
      canAccessHistory: true,
      canDownloadHistory: true,
      isGraceMode: false
    };
  }

  const isStripePro =
    subscription.provider === "stripe" &&
    subscription.plan === "pro" &&
    (subscription.status === "active" ||
      subscription.status === "trialing" ||
      subscription.status === "past_due");
  if (isStripePro) {
    return {
      plan: "pro",
      canAccessHistory: true,
      canDownloadHistory: true,
      isGraceMode: false
    };
  }

  const hasUnexpiredManualPro =
    subscription.provider === "manual" &&
    subscription.plan === "pro" &&
    (subscription.manualPlanExpiresAt === null ||
      new Date(subscription.manualPlanExpiresAt).getTime() > Date.now());
  if (hasUnexpiredManualPro) {
    return {
      plan: "pro",
      canAccessHistory: true,
      canDownloadHistory: true,
      isGraceMode: false
    };
  }

  if (subscription.graceUntil && new Date(subscription.graceUntil).getTime() > Date.now()) {
    return {
      plan: "free",
      canAccessHistory: true,
      canDownloadHistory: false,
      isGraceMode: true
    };
  }

  return {
    plan: "free",
    canAccessHistory: false,
    canDownloadHistory: false,
    isGraceMode: false
  };
}
