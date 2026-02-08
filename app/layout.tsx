import type { Metadata } from "next";
import Link from "next/link";
import { Noto_Sans_SC, Space_Grotesk } from "next/font/google";

import { getServerSessionState } from "@/lib/auth/server-session";

import "./globals.css";

const fontHeading = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading"
});

const fontBody = Noto_Sans_SC({
  subsets: ["latin"],
  variable: "--font-body"
});

export const metadata: Metadata = {
  title: "Tethys",
  description: "Invite-only background removal SaaS"
};

export const runtime = "edge";
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSessionState();

  return (
    <html lang="en">
      <body className={`${fontHeading.variable} ${fontBody.variable}`}>
        <header
          style={{
            borderBottom: "1px solid var(--border)",
            background: "rgba(255,255,255,0.72)",
            backdropFilter: "blur(5px)"
          }}
        >
          <main style={{ marginTop: "0", marginBottom: "0", padding: "0.9rem 0" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <Link href="/" style={{ fontFamily: "var(--font-heading)", fontWeight: 700, fontSize: "1.2rem" }}>
                Tethys
              </Link>
              <div className="row">
                {session.isAuthenticated ? (
                  <>
                    <span className="muted" style={{ fontSize: "0.92rem" }}>
                      {session.email}
                    </span>
                    <Link href="/dashboard">Dashboard</Link>
                    {session.role === "admin" ? <Link href="/dashboard/admin">Admin</Link> : null}
                  </>
                ) : (
                  <>
                    <Link href="/login" className="muted">
                      Login
                    </Link>
                    <Link href="/register" className="muted">
                      Register
                    </Link>
                  </>
                )}
              </div>
            </div>
          </main>
        </header>
        {children}
      </body>
    </html>
  );
}
