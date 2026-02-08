import { redirect } from "next/navigation";

import { getServerSessionState } from "@/lib/auth/server-session";

import { AdminInvitesClient } from "./AdminInvitesClient";

export default async function AdminPage() {
  const session = await getServerSessionState();
  if (!session.isAuthenticated || session.role !== "admin") {
    redirect("/dashboard");
  }

  return <AdminInvitesClient />;
}
