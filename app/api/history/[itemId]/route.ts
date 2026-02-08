import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse, jsonResponse } from "@/lib/http";
import { deleteHistoryItem } from "@/lib/storage/history-store";

export async function DELETE(
  request: Request,
  context: { params: { itemId: string } }
) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const entitlement = resolveEntitlement(auth.user.id);
  if (!entitlement.canDownloadHistory) {
    return errorResponse(403, "READ_ONLY", "History is read-only for your current plan state.");
  }

  const { itemId } = context.params;
  const deleted = deleteHistoryItem(auth.user.id, itemId);

  if (!deleted) {
    return errorResponse(404, "NOT_FOUND", "History item not found.");
  }

  return jsonResponse({ deleted: true });
}
