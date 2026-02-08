export const runtime = "edge";

import { z } from "zod";

import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { errorResponse, jsonResponse } from "@/lib/http";
import { logger } from "@/lib/observability/logger";
import {
  getSubscription,
  getUserById,
  setUserRole,
  setUserStatus,
  upsertSubscription
} from "@/lib/store/store";

const patchSchema = z
  .object({
    role: z.enum(["user", "admin"]).optional(),
    status: z.enum(["active", "suspended"]).optional(),
    plan: z.enum(["free", "pro"]).optional()
  })
  .refine((value) => value.role !== undefined || value.status !== undefined || value.plan !== undefined, {
    message: "At least one field must be provided."
  });

function resolveEffectivePlan(role: "user" | "admin", plan: "free" | "pro") {
  return role === "admin" ? "pro" : plan;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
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

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "INVALID_REQUEST", "Invalid request body.");
  }

  const { userId } = await context.params;
  const target = await getUserById(userId);
  if (!target) {
    return errorResponse(404, "NOT_FOUND", "User not found.");
  }

  const currentStatus = target.deactivatedAt ? "suspended" : "active";
  if (target.id === auth.user.id && parsed.data.role === "user") {
    return errorResponse(400, "INVALID_OPERATION", "Admin cannot remove their own admin role.");
  }

  if (target.id === auth.user.id && parsed.data.status === "suspended") {
    return errorResponse(400, "INVALID_OPERATION", "Admin cannot suspend their own account.");
  }

  let updatedUser = target;
  let subscription = await getSubscription(updatedUser.id);
  const changes: Record<string, { from: string; to: string }> = {};

  if (parsed.data.role && parsed.data.role !== updatedUser.role) {
    const nextUser = await setUserRole(updatedUser.id, parsed.data.role);
    if (!nextUser) {
      return errorResponse(404, "NOT_FOUND", "User not found.");
    }
    changes.role = {
      from: updatedUser.role,
      to: nextUser.role
    };
    updatedUser = nextUser;
  }

  const nextRole = parsed.data.role ?? updatedUser.role;
  if (parsed.data.plan === "free" && nextRole === "admin") {
    return errorResponse(
      400,
      "INVALID_OPERATION",
      "Admin accounts are always paid and cannot be set to free."
    );
  }

  if (parsed.data.status && parsed.data.status !== currentStatus) {
    const nextUser = await setUserStatus(updatedUser.id, parsed.data.status);
    if (!nextUser) {
      return errorResponse(404, "NOT_FOUND", "User not found.");
    }
    changes.status = {
      from: currentStatus,
      to: parsed.data.status
    };
    updatedUser = nextUser;
  }

  if (parsed.data.plan) {
    const currentEffectivePlan = resolveEffectivePlan(updatedUser.role, subscription.plan);
    if (parsed.data.plan !== currentEffectivePlan || subscription.status !== "active") {
      const nextSubscription = await upsertSubscription(updatedUser.id, parsed.data.plan, "active", {
        graceUntil: null
      });
      subscription = nextSubscription;
      changes.plan = {
        from: currentEffectivePlan,
        to: parsed.data.plan
      };
    }
  }

  const nextStatus = updatedUser.deactivatedAt ? "suspended" : "active";
  const effectivePlan = resolveEffectivePlan(updatedUser.role, subscription.plan);

  if (Object.keys(changes).length) {
    logger.info("admin_user_updated", {
      actorUserId: auth.user.id,
      targetUserId: updatedUser.id,
      changes,
      at: new Date().toISOString()
    });
  }

  return jsonResponse({
    updated: Object.keys(changes).length > 0,
    user: {
      id: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      accountStatus: nextStatus,
      plan: effectivePlan,
      subscriptionStatus: subscription.status,
      createdAt: updatedUser.createdAt,
      updatedAt: updatedUser.updatedAt,
      deactivatedAt: updatedUser.deactivatedAt
    }
  });
}
