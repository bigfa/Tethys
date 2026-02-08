export const runtime = "edge";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse, jsonResponse } from "@/lib/http";
import { getFreeUsage } from "@/lib/quota/free-daily-usage";
import { getJobById } from "@/lib/store/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const { jobId } = await context.params;
  const job = await getJobById(jobId);
  if (!job || job.userId !== auth.user.id) {
    return errorResponse(404, "NOT_FOUND", "Job not found.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  const usage = await getFreeUsage(auth.user.id);

  return jsonResponse({
    jobId: job.id,
    status: job.status,
    errorCode: job.errorCode,
    downloadUrl: job.status === "succeeded" ? `/api/images/jobs/${job.id}/download` : undefined,
    quota: {
      used: usage.used,
      remaining: entitlement.plan === "pro" ? -1 : usage.remaining
    }
  });
}
