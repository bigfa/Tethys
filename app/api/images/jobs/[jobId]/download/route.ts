export const runtime = "edge";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { errorResponse } from "@/lib/http";
import { getQueuedOutputKey, readQueuedObject } from "@/lib/storage/queued-job-artifacts";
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

  if (job.status !== "succeeded") {
    return errorResponse(409, "NOT_READY", "Job output is not ready yet.");
  }

  const outputKey = getQueuedOutputKey(auth.user.id, job.id, job.outputMime ?? "image/png");
  const output = await readQueuedObject(outputKey);
  if (!output) {
    return errorResponse(404, "NOT_FOUND", "Output is not available.");
  }

  const outputBytes = Uint8Array.from(output.bytes);

  return new Response(new Blob([outputBytes], { type: output.contentType }), {
    status: 200,
    headers: {
      "Content-Type": output.contentType,
      "Content-Disposition": `attachment; filename=\"${job.id}.png\"`
    }
  });
}
