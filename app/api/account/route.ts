export const runtime = "edge";

import { clearSessionCookie } from "@/lib/auth/session";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { errorResponse, jsonResponse } from "@/lib/http";
import { requestAccountDeletion } from "@/lib/store/store";

export async function DELETE(request: Request) {
  const auth = await getCurrentSessionUser(request);
  if (!auth) {
    return errorResponse(401, "UNAUTHORIZED", "Authentication required.");
  }

  const deletionRequest = await requestAccountDeletion(auth.user.id);

  const response = jsonResponse(
    {
      accepted: true,
      deletionDeadline: deletionRequest.deadlineAt
    },
    { status: 202 }
  );

  return clearSessionCookie(response);
}
