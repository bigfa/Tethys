import { getCurrentSessionUser } from "@/lib/auth/current-user";
import type { Entitlement } from "@/lib/billing/entitlements";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse } from "@/lib/http";
import { getHistoryItem } from "@/lib/storage/history-store";

type HistoryItemRecord = NonNullable<Awaited<ReturnType<typeof getHistoryItem>>>;

type ReadHistoryAsset = (
  item: HistoryItemRecord
) => Promise<{ bytes: Uint8Array; contentType: string } | null>;

type ServeHistoryAssetInput = {
  request: Request;
  context: { params: Promise<{ itemId: string }> };
  authorize: (entitlement: Entitlement) => boolean;
  deniedCode: string;
  deniedMessage: string;
  readAsset: ReadHistoryAsset;
  missingAssetMessage: string;
  contentDisposition?: (item: HistoryItemRecord) => string | null;
};

export async function serveHistoryAsset(input: ServeHistoryAssetInput): Promise<Response> {
  const auth = await getCurrentSessionUser(input.request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  if (!input.authorize(entitlement)) {
    return errorResponse(403, input.deniedCode, input.deniedMessage);
  }

  const { itemId } = await input.context.params;
  const item = await getHistoryItem(auth.user.id, itemId);
  if (!item) {
    return errorResponse(404, "NOT_FOUND", "History item not found.");
  }

  const asset = await input.readAsset(item);
  if (!asset) {
    return errorResponse(404, "NOT_FOUND", input.missingAssetMessage);
  }

  const headers = new Headers({
    "Content-Type": asset.contentType,
    "Cache-Control": "private, no-store"
  });

  const contentDisposition = input.contentDisposition?.(item);
  if (contentDisposition) {
    headers.set("Content-Disposition", contentDisposition);
  }

  return new Response(asset.bytes as unknown as BodyInit, {
    status: 200,
    headers
  });
}
