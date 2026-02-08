export const runtime = "edge";

import { z } from "zod";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { getCloudflareEnvBindings } from "@/lib/cloudflare";
import { errorResponse, jsonResponse } from "@/lib/http";
import { fetchImageFileFromUrl } from "@/lib/input/url-ingest";
import { processImage, validateInputImage } from "@/lib/images/process-image";
import { logger } from "@/lib/observability/logger";
import { enqueueImageProcessTask } from "@/lib/queues/enqueue-process";
import { evaluateQuota, getSoftQueueDelayMs } from "@/lib/quota/check-quota";
import { consumeFreeUsage, FREE_DAILY_LIMIT } from "@/lib/quota/free-daily-usage";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createHistoryItem, storeHistoryObjects } from "@/lib/storage/history-store";
import { removeQueuedObject, storeQueuedInput } from "@/lib/storage/queued-job-artifacts";
import { createJob, updateJob } from "@/lib/store/store";

function toDataUrl(bytes: Uint8Array, mime: string) {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

const urlRequestSchema = z.object({
  imageUrl: z.string().min(1)
});

async function resolveInputImage(
  request: Request
): Promise<
  | {
      ok: true;
      image: File;
    }
  | {
      ok: false;
      response: Response;
    }
> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.includes("application/json")) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return {
        ok: false,
        response: errorResponse(400, "INVALID_JSON", "Malformed request payload.")
      };
    }

    const parsed = urlRequestSchema.safeParse(body);
    if (!parsed.success) {
      return {
        ok: false,
        response: errorResponse(400, "INVALID_REQUEST", "Invalid request body.")
      };
    }

    const ingested = await fetchImageFileFromUrl(parsed.data.imageUrl);
    if (!ingested.ok) {
      return {
        ok: false,
        response: errorResponse(ingested.status, ingested.code, ingested.message)
      };
    }

    return {
      ok: true,
      image: ingested.file
    };
  }

  const formData = await request.formData();
  const image = formData.get("image");
  if (!(image instanceof File)) {
    return {
      ok: false,
      response: errorResponse(400, "INVALID_REQUEST", "Missing image file.")
    };
  }

  return {
    ok: true,
    image
  };
}

export async function POST(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const rate = consumeRateLimit({
    key: `images:process:${auth.user.id}`,
    max: 120,
    windowMs: 60_000
  });

  if (!rate.allowed) {
    return errorResponse(429, "RATE_LIMITED", "Too many requests. Please try again later.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  const quota = await evaluateQuota(auth.user.id);

  if (!quota.allowed) {
    return errorResponse(402, "UPGRADE_REQUIRED", "Daily free quota exhausted.");
  }

  const input = await resolveInputImage(request);
  if (!input.ok) {
    return input.response;
  }
  const image = input.image;

  const validated = validateInputImage(image);
  if (!validated.ok) {
    if (validated.reason === "payload_too_large") {
      return errorResponse(413, "PAYLOAD_TOO_LARGE", "Image must be 10 MB or smaller.");
    }

    return errorResponse(400, "UNSUPPORTED_IMAGE", "Only JPEG, PNG, and WebP are supported.");
  }

  const job = await createJob({
    userId: auth.user.id,
    inputMime: image.type,
    inputSizeBytes: image.size,
    status: "queued"
  });

  const envBindings = getCloudflareEnvBindings();
  const queueReady = Boolean(envBindings.PROCESSING_QUEUE && envBindings.HISTORY);
  const shouldEnqueue = queueReady && quota.softQueued;

  if (shouldEnqueue) {
    const inputBytes = new Uint8Array(await image.arrayBuffer());
    const inputKey = await storeQueuedInput({
      userId: auth.user.id,
      jobId: job.id,
      bytes: inputBytes,
      mime: image.type
    });

    if (inputKey) {
      const enqueue = await enqueueImageProcessTask({
        jobId: job.id,
        userId: auth.user.id,
        inputKey,
        inputMime: image.type,
        inputSizeBytes: image.size,
        softQueued: quota.softQueued
      });

      if (enqueue.enqueued) {
        return jsonResponse({
          jobId: job.id,
          status: "queued",
          quota: {
            used: quota.used,
            remaining: entitlement.plan === "pro" ? -1 : quota.remaining
          }
        });
      }

      await removeQueuedObject(inputKey);
      logger.warn("process_queue_fallback_inline", {
        jobId: job.id,
        userId: auth.user.id,
        reason: enqueue.reason ?? "unknown"
      });
    }
  }

  if (quota.softQueued && !shouldEnqueue) {
    const delayMs = getSoftQueueDelayMs({
      softQueued: quota.softQueued,
      used: quota.used
    });

    logger.warn("job_soft_queued_inline", {
      userId: auth.user.id,
      jobId: job.id,
      delayMs
    });

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  await updateJob(job.id, {
    status: "processing"
  });

  let result: Awaited<ReturnType<typeof processImage>>;
  try {
    result = await processImage(image, {
      allowPassthroughFallback: false
    });
  } catch (error) {
    await updateJob(job.id, {
      status: "failed",
      errorCode: "PROCESSING_FAILED",
      completedAt: new Date().toISOString()
    });

    logger.error("inline_processing_failed", {
      userId: auth.user.id,
      jobId: job.id,
      error: error instanceof Error ? error.message : "unknown"
    });

    return errorResponse(502, "PROCESSING_FAILED", "Background removal failed.");
  }

  const downloadUrl = toDataUrl(result.output, result.mime);

  await updateJob(job.id, {
    status: "succeeded",
    outputMime: result.mime,
    outputSizeBytes: result.output.byteLength,
    errorCode: null,
    completedAt: new Date().toISOString()
  });

  const usageState = await consumeFreeUsage(
    auth.user.id,
    undefined,
    entitlement.plan === "free"
      ? {
          maxAllowed: FREE_DAILY_LIMIT
        }
      : undefined
  );

  if (entitlement.plan === "free" && !usageState.incremented) {
    await updateJob(job.id, {
      status: "failed",
      errorCode: "FREE_QUOTA_EXCEEDED",
      completedAt: new Date().toISOString()
    });

    return errorResponse(402, "UPGRADE_REQUIRED", "Daily free quota exhausted.");
  }

  if (entitlement.plan === "pro") {
    const originalBytes = new Uint8Array(await image.arrayBuffer());
    const objectKeys = await storeHistoryObjects({
      userId: auth.user.id,
      jobId: job.id,
      original: {
        bytes: originalBytes,
        mime: image.type
      },
      output: {
        bytes: result.output,
        mime: result.mime
      }
    });

    await createHistoryItem({
      userId: auth.user.id,
      jobId: job.id,
      originalKey: objectKeys.originalKey,
      outputKey: objectKeys.outputKey
    });
  }

  return jsonResponse({
    jobId: job.id,
    status: "succeeded",
    downloadUrl,
    quota: {
      used: usageState.used,
      remaining: entitlement.plan === "pro" ? -1 : usageState.remaining
    }
  });
}
