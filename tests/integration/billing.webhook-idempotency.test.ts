import { beforeEach, describe, expect, it } from "vitest";

import { syncStripeEvent } from "@/lib/billing/stripe-sync";
import { createUser, getSubscription, resetStoreForTests } from "@/lib/store/store";

describe("stripe webhook idempotency", () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it("processes an event once and ignores replay by provider_event_id", async () => {
    const user = await createUser("paid@example.com");

    const event = {
      id: "evt_test_duplicate_1",
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "active",
          current_period_end: Math.floor(new Date("2030-01-01T00:00:00.000Z").getTime() / 1000),
          metadata: {
            userId: user.id
          }
        }
      }
    };

    const first = await syncStripeEvent(event);
    const second = await syncStripeEvent(event);

    const subscription = await getSubscription(user.id);

    expect(first.handled).toBe(true);
    expect(first.duplicate ?? false).toBe(false);

    expect(second.handled).toBe(true);
    expect(second.duplicate).toBe(true);

    expect(subscription.plan).toBe("pro");
    expect(subscription.provider).toBe("stripe");
    expect(subscription.providerSubscriptionId).toBe("sub_123");
    expect(subscription.providerCustomerId).toBe("cus_123");
  });
});
