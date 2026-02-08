import { describe, expect, it } from "vitest";

import { POST as stripeWebhookPost } from "@/app/api/webhooks/stripe/route";

describe("stripe webhook in admin-managed mode", () => {
  it("returns ignored response when Stripe config is missing", async () => {
    const response = await stripeWebhookPost(
      new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ test: true })
      })
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      received: boolean;
      handled: boolean;
      mode: string;
    };

    expect(payload.received).toBe(true);
    expect(payload.handled).toBe(false);
    expect(payload.mode).toBe("admin_managed");
  });
});
