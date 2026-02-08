import Link from "next/link";

export default function MarketingPage() {
  return (
    <main className="grid two">
      <section className="card stack">
        <h1 style={{ fontFamily: "var(--font-heading)", margin: 0, fontSize: "2rem" }}>
          Remove Backgrounds in Seconds
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Invite-only access, magic-link login, free 10 images/day, and paid history retention.
        </p>
        <div className="row">
          <Link href="/register">
            <button className="primary">Join with Invite</button>
          </Link>
          <Link href="/login">
            <button className="secondary">Login</button>
          </Link>
        </div>
      </section>
      <section className="card stack">
        <h2 style={{ margin: 0 }}>Plans</h2>
        <p style={{ margin: 0 }}>
          <strong>Free:</strong> 10/day, no history
        </p>
        <p style={{ margin: 0 }}>
          <strong>Pro:</strong> unlimited processing (fair-use), history saved
        </p>
      </section>
    </main>
  );
}
