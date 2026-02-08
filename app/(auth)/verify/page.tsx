"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function VerifyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState("Verifying...");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setStatus("Missing token.");
      return;
    }

    const verify = async () => {
      const response = await fetch("/api/auth/verify-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });

      if (!response.ok) {
        setStatus("Link is invalid or expired.");
        return;
      }

      setStatus("Success. Redirecting...");
      router.replace("/dashboard/dashboard");
    };

    verify().catch(() => setStatus("Verification failed."));
  }, [router, searchParams]);

  return (
    <main>
      <div className="card" style={{ maxWidth: 560, margin: "1rem auto" }}>
        <h1 style={{ margin: 0 }}>Magic Link Verification</h1>
        <p className="muted">{status}</p>
      </div>
    </main>
  );
}
