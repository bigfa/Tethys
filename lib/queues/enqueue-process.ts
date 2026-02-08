import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { logger } from "@/lib/observability/logger";
import type { ProcessImageQueueMessage } from "@/lib/queues/messages";

export async function enqueueImageProcessTask(
  input: Omit<ProcessImageQueueMessage, "kind" | "requestedAt">
): Promise<{ enqueued: boolean; reason?: "missing_queue" | "enqueue_failed" }> {
  const env = getCloudflareEnvBindings();
  const queue = env.PROCESSING_QUEUE;
  if (!queue) {
    return {
      enqueued: false,
      reason: "missing_queue"
    };
  }

  const message: ProcessImageQueueMessage = {
    kind: "image.process",
    jobId: input.jobId,
    userId: input.userId,
    inputKey: input.inputKey,
    inputMime: input.inputMime,
    inputSizeBytes: input.inputSizeBytes,
    softQueued: input.softQueued ?? false,
    requestedAt: new Date().toISOString()
  };

  try {
    await queue.send(message);
    return {
      enqueued: true
    };
  } catch (error) {
    logger.error("process_queue_enqueue_failed", {
      jobId: input.jobId,
      userId: input.userId,
      error: error instanceof Error ? error.message : "unknown"
    });
    return {
      enqueued: false,
      reason: "enqueue_failed"
    };
  }
}
