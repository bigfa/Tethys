import Link from "next/link";

import { getServerSessionState } from "@/lib/auth/server-session";
import { isStripeEnabled } from "@/lib/env";

export default async function DashboardPage() {
  const session = await getServerSessionState();
  const stripeEnabled = isStripeEnabled();

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>Dashboard</h1>
        <p className="muted" style={{ margin: 0 }}>
          Welcome back{session.email ? `, ${session.email}` : ""}.
        </p>
        <p style={{ margin: 0 }}>
          <strong>Plan:</strong> {session.plan === "pro" ? "Pro" : "Free"}
        </p>
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Quick Actions</h2>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <Link href="/">
            <button className="primary">Open Home Uploader</button>
          </Link>
          <Link href="/dashboard/history">
            <button className="secondary">History</button>
          </Link>
          {stripeEnabled ? (
            <Link href="/dashboard/billing">
              <button className="secondary">Billing</button>
            </Link>
          ) : null}
          {session.role === "admin" ? (
            <Link href="/dashboard/admin">
              <button className="secondary">Admin</button>
            </Link>
          ) : null}
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Background removal workbench is now on the homepage for faster entry.
        </p>
      </div>
    </div>
  );
}
