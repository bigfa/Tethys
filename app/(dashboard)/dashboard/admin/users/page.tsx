import { redirect } from "next/navigation";

import { getServerSessionState } from "@/lib/auth/server-session";

import { AdminUsersClient } from "./AdminUsersClient";

export default async function AdminUsersPage() {
  const session = await getServerSessionState();
  if (!session.isAuthenticated || session.role !== "admin" || !session.userId) {
    redirect("/dashboard");
  }

  return <AdminUsersClient currentUserId={session.userId} />;
}
