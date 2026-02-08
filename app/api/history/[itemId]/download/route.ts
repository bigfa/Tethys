export const runtime = "edge";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse } from "@/lib/http";
import { getHistoryItem, readHistoryOutput } from "@/lib/storage/history-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  if (!entitlement.canDownloadHistory) {
    return errorResponse(403, "READ_ONLY", "History download is disabled for your current plan state.");
  }

  const { itemId } = await context.params;
  const item = await getHistoryItem(auth.user.id, itemId);
  if (!item) {
    return errorResponse(404, "NOT_FOUND", "History item not found.");
  }

  const output = await readHistoryOutput(item.outputKey);
  if (!output) {
    return errorResponse(404, "NOT_FOUND", "History output not found.");
  }

  const bytes = Uint8Array.from(output.bytes);
  const body = new Blob([bytes], {
    type: output.contentType
  });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": output.contentType,
      "Content-Disposition": `attachment; filename=\"${item.jobId}.png\"`
    }
  });
}
