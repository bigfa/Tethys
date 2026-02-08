export const runtime = "edge";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse } from "@/lib/http";
import { getHistoryItem, readHistoryOriginal } from "@/lib/storage/history-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  if (!entitlement.canAccessHistory) {
    return errorResponse(403, "NOT_ENTITLED", "History is available for paid users only.");
  }

  const { itemId } = await context.params;
  const item = await getHistoryItem(auth.user.id, itemId);
  if (!item) {
    return errorResponse(404, "NOT_FOUND", "History item not found.");
  }

  const original = await readHistoryOriginal(item.originalKey);
  if (!original) {
    return errorResponse(404, "NOT_FOUND", "History original image not found.");
  }

  const bytes = Uint8Array.from(original.bytes);
  return new Response(new Blob([bytes], { type: original.contentType }), {
    status: 200,
    headers: {
      "Content-Type": original.contentType,
      "Cache-Control": "private, no-store"
    }
  });
}
