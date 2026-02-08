"use client";

import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch("/api/auth/request-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await response.json();
      setMessage(data.message ?? "Check your inbox.");
    } catch {
      setMessage("Request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack">
      <h1 style={{ margin: 0 }}>Login</h1>
      <p className="muted" style={{ margin: 0 }}>
        Existing users can sign in using only their email.
      </p>
      <form className="stack" onSubmit={onSubmit}>
        <label className="stack">
          <span>Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <button className="primary" disabled={loading} type="submit">
          {loading ? "Sending..." : "Send Magic Link"}
        </button>
      </form>
      {message ? <p className="muted">{message}</p> : null}
    </div>
  );
}
