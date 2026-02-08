export const runtime = "edge";

import { z } from "zod";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { errorResponse, jsonResponse } from "@/lib/http";
import { listUsersForAdmin } from "@/lib/store/store";

const querySchema = z.object({
  search: z.string().trim().max(120).optional(),
  role: z.enum(["user", "admin"]).optional(),
  plan: z.enum(["free", "pro"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export async function GET(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  if (auth.user.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "Admin role required.");
  }

  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries())
  );
  if (!parsed.success) {
    return errorResponse(400, "INVALID_QUERY", "Invalid query parameters.");
  }

  const result = await listUsersForAdmin({
    search: parsed.data.search,
    role: parsed.data.role,
    plan: parsed.data.plan,
    status: parsed.data.status,
    limit: parsed.data.limit,
    cursor: parsed.data.cursor ?? null
  });

  return jsonResponse({
    items: result.items,
    cursor: result.nextCursor
  });
}
