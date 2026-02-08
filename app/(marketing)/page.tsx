import Link from "next/link";

import { HomeUploadWorkbench } from "@/app/components/uploader/HomeUploadWorkbench";
import { getServerSessionState } from "@/lib/auth/server-session";

export default async function MarketingPage() {
  const session = await getServerSessionState();

  return (
    <main className="stack" style={{ gap: "1rem" }}>
      <section className="card stack">
        <h1 style={{ fontFamily: "var(--font-heading)", margin: 0, fontSize: "2rem" }}>
          Remove Backgrounds in Seconds
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Invite-only access, magic-link login, free 10 images/day, and paid history retention.
        </p>
        <div className="row">
          {session.isAuthenticated ? (
            <>
              <Link href="/dashboard">
                <button className="primary">Go to Dashboard</button>
              </Link>
              <Link href="/dashboard/history">
                <button className="secondary">View History</button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/register">
                <button className="primary">Join with Invite</button>
              </Link>
              <Link href="/login">
                <button className="secondary">Login</button>
              </Link>
            </>
          )}
        </div>
      </section>
      <section className="card stack">
        {session.isAuthenticated ? (
          <>
            <h2 style={{ margin: 0 }}>Workspace</h2>
            <p style={{ margin: 0 }}>
              <strong>Plan:</strong> {session.plan === "pro" ? "Pro" : "Free"}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Upload and process directly on this page. Dashboard keeps account, billing, and admin tools.
            </p>
          </>
        ) : (
          <>
            <h2 style={{ margin: 0 }}>Plans</h2>
            <p style={{ margin: 0 }}>
              <strong>Free:</strong> 10/day, no server-side history
            </p>
            <p style={{ margin: 0 }}>
              <strong>Pro:</strong> unlimited processing (fair-use), history saved
            </p>
          </>
        )}
      </section>

      <HomeUploadWorkbench canProcess={session.isAuthenticated} />
    </main>
  );
}
