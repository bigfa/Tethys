export const runtime = "edge";

import { readHistoryOriginal } from "@/lib/storage/history-store";
import { serveHistoryAsset } from "../asset-response";

export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  return serveHistoryAsset({
    request,
    context,
    authorize: (entitlement) => entitlement.canAccessHistory,
    deniedCode: "NOT_ENTITLED",
    deniedMessage: "History is available for paid users only.",
    readAsset: (item) => readHistoryOriginal(item.originalKey),
    missingAssetMessage: "History original image not found."
  });
}
