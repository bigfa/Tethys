"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function VerifyStatus() {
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
      router.replace("/dashboard");
    };

    verify().catch(() => setStatus("Verification failed."));
  }, [router, searchParams]);

  return <p className="muted">{status}</p>;
}

export default function VerifyPage() {
  return (
    <main>
      <div className="card" style={{ maxWidth: 560, margin: "1rem auto" }}>
        <h1 style={{ margin: 0 }}>Magic Link Verification</h1>
        <Suspense fallback={<p className="muted">Verifying...</p>}>
          <VerifyStatus />
        </Suspense>
      </div>
    </main>
  );
}
