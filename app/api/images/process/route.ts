export const runtime = "edge";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import { evaluateQuota } from "@/lib/quota/check-quota";
import { consumeFreeUsage } from "@/lib/quota/free-daily-usage";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { processImage, validateInputImage } from "@/lib/images/process-image";
import { createHistoryItem, storeHistoryObjects } from "@/lib/storage/history-store";
import { createJob, updateJob } from "@/lib/store/store";

function toDataUrl(bytes: Uint8Array, mime: string) {
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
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

  const formData = await request.formData();
  const image = formData.get("image");

  if (!(image instanceof File)) {
    return errorResponse(400, "INVALID_REQUEST", "Missing image file.");
  }

  const validated = validateInputImage(image);
  if (!validated.ok) {
    if (validated.reason === "payload_too_large") {
      return errorResponse(413, "PAYLOAD_TOO_LARGE", "Image must be 10 MB or smaller.");
    }

    return errorResponse(400, "UNSUPPORTED_IMAGE", "Only JPEG, PNG, and WebP are supported.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  const quota = await evaluateQuota(auth.user.id);

  if (!quota.allowed) {
    return errorResponse(402, "UPGRADE_REQUIRED", "Daily free quota exhausted.");
  }

  const job = await createJob({
    userId: auth.user.id,
    inputMime: image.type,
    inputSizeBytes: image.size,
    status: quota.softQueued ? "queued" : "processing"
  });

  if (quota.softQueued) {
    logger.warn("job_soft_queued", { userId: auth.user.id, jobId: job.id });
  }

  const result = await processImage(image);
  const downloadUrl = toDataUrl(result.output, result.mime);

  await updateJob(job.id, {
    status: "succeeded",
    outputMime: result.mime,
    outputSizeBytes: result.output.byteLength,
    completedAt: new Date().toISOString()
  });

  const usageState = await consumeFreeUsage(auth.user.id);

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
