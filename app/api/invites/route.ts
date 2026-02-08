export const runtime = "edge";

import { z } from "zod";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { errorResponse, jsonResponse } from "@/lib/http";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { createInvite, listInvites, revokeInvite } from "@/lib/store/store";

const createSchema = z.object({
  maxUses: z.coerce.number().int().positive().max(500),
  expiresAt: z.string().datetime().optional().nullable()
});

const deleteSchema = z.object({
  inviteCodeId: z.string().uuid()
});

const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

function mapInviteSummary(invite: {
  id: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}) {
  const nowMs = Date.now();
  const remainingUses = Math.max(invite.maxUses - invite.usedCount, 0);
  const isExpired = invite.expiresAt ? new Date(invite.expiresAt).getTime() <= nowMs : false;
  const isActive = !invite.revokedAt && remainingUses > 0 && !isExpired;

  return {
    id: invite.id,
    maxUses: invite.maxUses,
    usedCount: invite.usedCount,
    remainingUses,
    expiresAt: invite.expiresAt,
    revokedAt: invite.revokedAt,
    createdAt: invite.createdAt,
    isActive
  };
}

export async function GET(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  if (auth.user.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "Admin role required.");
  }

  const parsed = listSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries())
  );
  if (!parsed.success) {
    return errorResponse(400, "INVALID_QUERY", "Invalid query parameters.");
  }

  const invites = await listInvites(parsed.data.limit);
  return jsonResponse({
    items: invites.map(mapInviteSummary)
  });
}

export async function POST(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  if (auth.user.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "Admin role required.");
  }

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const rate = consumeRateLimit({
    key: `invites:create:${ip}`,
    max: 30,
    windowMs: 60_000
  });
  if (!rate.allowed) {
    return errorResponse(429, "RATE_LIMITED", "Too many attempts. Please try again later.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Malformed request payload.");
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid request body.");
  }

  const { invite, rawCode } = await createInvite(
    auth.user.id,
    parsed.data.maxUses,
    parsed.data.expiresAt ?? null
  );

  return jsonResponse(
    {
      id: invite.id,
      code: rawCode,
      expiresAt: invite.expiresAt,
      maxUses: invite.maxUses
    },
    { status: 201 }
  );
}

export async function DELETE(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  if (auth.user.role !== "admin") {
    return errorResponse(403, "FORBIDDEN", "Admin role required.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_JSON", "Malformed request payload.");
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid request body.");
  }

  const revoked = await revokeInvite(parsed.data.inviteCodeId);
  if (!revoked) {
    return errorResponse(404, "NOT_FOUND", "Invite code not found.");
  }

  return jsonResponse({ revoked: true });
}
