import { resolveEntitlement } from "@/lib/billing/entitlements";
import { processImage } from "@/lib/images/process-image";
import { logger } from "@/lib/observability/logger";
import { getSoftQueueDelayMs } from "@/lib/quota/check-quota";
import { consumeFreeUsage, getFreeUsage } from "@/lib/quota/free-daily-usage";
import type { ProcessImageQueueMessage } from "@/lib/queues/messages";
import {
  readQueuedObject,
  removeQueuedObject,
  storeQueuedOutput
} from "@/lib/storage/queued-job-artifacts";
import { createHistoryItem, storeHistoryObjects } from "@/lib/storage/history-store";
import { updateJob } from "@/lib/store/store";

export async function handleProcessImageMessage(message: ProcessImageQueueMessage): Promise<void> {
  if (message.softQueued) {
    const usage = await getFreeUsage(message.userId);
    const delayMs = getSoftQueueDelayMs({
      softQueued: true,
      used: usage.used
    });

    if (delayMs > 0) {
      logger.info("queued_job_soft_delay", {
        jobId: message.jobId,
        userId: message.userId,
        delayMs
      });
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  const stagedInput = await readQueuedObject(message.inputKey);
  if (!stagedInput) {
    await updateJob(message.jobId, {
      status: "failed",
      errorCode: "INPUT_NOT_FOUND",
      completedAt: new Date().toISOString()
    });
    throw new Error(`Queued input not found for ${message.jobId}`);
  }

  const sourceBytes = Uint8Array.from(stagedInput.bytes);

  const sourceFile = new File([sourceBytes], `job-${message.jobId}`, {
    type: message.inputMime
  });

  await updateJob(message.jobId, {
    status: "processing"
  });

  let shouldCleanupInput = false;

  try {
    const output = await processImage(sourceFile, {
      allowPassthroughFallback: false
    });

    const queuedOutputKey = await storeQueuedOutput({
      userId: message.userId,
      jobId: message.jobId,
      bytes: output.output,
      mime: output.mime
    });

    if (!queuedOutputKey) {
      throw new Error("Queued output storage binding is missing.");
    }

    const entitlement = await resolveEntitlement(message.userId);
    await consumeFreeUsage(message.userId);

    if (entitlement.plan === "pro") {
      const objectKeys = await storeHistoryObjects({
        userId: message.userId,
        jobId: message.jobId,
        original: {
          bytes: stagedInput.bytes,
          mime: message.inputMime
        },
        output: {
          bytes: output.output,
          mime: output.mime
        }
      });

      await createHistoryItem({
        userId: message.userId,
        jobId: message.jobId,
        originalKey: objectKeys.originalKey,
        outputKey: objectKeys.outputKey
      });
    }

    await updateJob(message.jobId, {
      status: "succeeded",
      outputMime: output.mime,
      outputSizeBytes: output.output.byteLength,
      errorCode: null,
      completedAt: new Date().toISOString()
    });

    logger.info("queued_image_process_succeeded", {
      jobId: message.jobId,
      userId: message.userId
    });
    shouldCleanupInput = true;
  } catch (error) {
    await updateJob(message.jobId, {
      status: "failed",
      errorCode: "PROCESSING_FAILED",
      completedAt: new Date().toISOString()
    });

    logger.error("queued_image_process_failed", {
      jobId: message.jobId,
      userId: message.userId,
      error: error instanceof Error ? error.message : "unknown"
    });

    throw error;
  } finally {
    if (shouldCleanupInput) {
      await removeQueuedObject(message.inputKey);
    }
  }
}
