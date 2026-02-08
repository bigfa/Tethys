import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { logger } from "@/lib/observability/logger";
import type { MagicLinkEmailQueueMessage } from "@/lib/queues/messages";

export async function enqueueMagicLinkEmailTask(
  input: Omit<MagicLinkEmailQueueMessage, "kind" | "requestedAt">
): Promise<{ enqueued: boolean; reason?: "missing_queue" | "enqueue_failed" }> {
  const env = getCloudflareEnvBindings();
  const queue = env.EMAIL_QUEUE;
  if (!queue) {
    return {
      enqueued: false,
      reason: "missing_queue"
    };
  }

  const message: MagicLinkEmailQueueMessage = {
    kind: "email.magic_link",
    toEmail: input.toEmail,
    magicLink: input.magicLink,
    expiryMinutes: input.expiryMinutes,
    noop: input.noop,
    requestedAt: new Date().toISOString()
  };

  try {
    await queue.send(message);
    return {
      enqueued: true
    };
  } catch (error) {
    logger.error("email_queue_enqueue_failed", {
      toEmail: input.toEmail,
      error: error instanceof Error ? error.message : "unknown"
    });
    return {
      enqueued: false,
      reason: "enqueue_failed"
    };
  }
}
