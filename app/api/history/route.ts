export const runtime = "edge";

import { z } from "zod";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { resolveEntitlement } from "@/lib/billing/entitlements";
import { errorResponse, jsonResponse } from "@/lib/http";
import { listHistoryItems } from "@/lib/storage/history-store";

const querySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export async function GET(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const entitlement = await resolveEntitlement(auth.user.id);
  if (!entitlement.canAccessHistory) {
    return errorResponse(403, "NOT_ENTITLED", "History is available for paid users only.");
  }

  const url = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) {
    return errorResponse(400, "INVALID_QUERY", "Invalid pagination query.");
  }

  const result = await listHistoryItems(auth.user.id, parsed.data.limit, parsed.data.cursor ?? null);

  return jsonResponse({
    items: result.items.map((item) => ({
      id: item.id,
      jobId: item.jobId,
      originalUrl: `/api/history/${item.id}/original`,
      outputUrl: entitlement.canDownloadHistory ? `/api/history/${item.id}/output` : null,
      downloadUrl: entitlement.canDownloadHistory ? `/api/history/${item.id}/download` : null,
      downloadAllowed: entitlement.canDownloadHistory,
      createdAt: item.createdAt
    })),
    cursor: result.nextCursor
  });
}
