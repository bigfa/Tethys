import Link from "next/link";

import { getServerSessionState } from "@/lib/auth/server-session";
import { isStripeEnabled } from "@/lib/env";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSessionState();
  const stripeEnabled = isStripeEnabled();

  return (
    <main className="dashboard-shell">
      <header className="card dashboard-nav">
        <h2 style={{ margin: 0 }}>Workspace</h2>
        <nav className="dashboard-nav__links" aria-label="Dashboard navigation">
          <Link href="/" className="dashboard-nav__link">
            Home Uploader
          </Link>
          <Link href="/dashboard" className="dashboard-nav__link">
            Overview
          </Link>
          <Link href="/dashboard/history" className="dashboard-nav__link">
            History
          </Link>
          {stripeEnabled ? (
            <Link href="/dashboard/billing" className="dashboard-nav__link">
              Billing
            </Link>
          ) : null}
          {session.role === "admin" ? (
            <Link href="/dashboard/admin" className="dashboard-nav__link">
              Admin
            </Link>
          ) : null}
        </nav>
      </header>
      <section className="stack">{children}</section>
    </main>
  );
}
