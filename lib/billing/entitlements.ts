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

  if (subscription.plan === "pro" && (subscription.status === "active" || subscription.status === "trialing")) {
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
