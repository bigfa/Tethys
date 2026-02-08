import Link from "next/link";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid two" style={{ alignItems: "start" }}>
      <aside className="card stack" style={{ position: "sticky", top: "1rem" }}>
        <h2 style={{ margin: 0 }}>Workspace</h2>
        <Link href="/dashboard">Process</Link>
        <Link href="/dashboard/history">History</Link>
        <Link href="/dashboard/billing">Billing</Link>
        <Link href="/dashboard/admin">Admin</Link>
      </aside>
      <section className="stack">{children}</section>
    </main>
  );
}
