export const runtime = "edge";

import { readHistoryOutput } from "@/lib/storage/history-store";
import { serveHistoryAsset } from "../asset-response";

export async function GET(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  return serveHistoryAsset({
    request,
    context,
    authorize: (entitlement) => entitlement.canDownloadHistory,
    deniedCode: "READ_ONLY",
    deniedMessage: "History download is disabled for your current plan state.",
    readAsset: (item) => readHistoryOutput(item.outputKey),
    missingAssetMessage: "History output not found.",
    contentDisposition: (item) => `attachment; filename=\"${item.jobId}.png\"`
  });
}
