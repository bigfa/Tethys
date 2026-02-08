"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type InviteItem = {
  id: string;
  maxUses: number;
  usedCount: number;
  remainingUses: number;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  isActive: boolean;
};

type CreateInviteResponse = {
  id: string;
  code: string;
  expiresAt: string | null;
  maxUses: number;
};

function formatDate(value: string | null) {
  if (!value) {
    return "Never";
  }
  return new Date(value).toLocaleString();
}

export function AdminInvitesClient() {
  const [invites, setInvites] = useState<InviteItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [maxUses, setMaxUses] = useState(10);
  const [expiresAt, setExpiresAt] = useState("");
  const [latestInvite, setLatestInvite] = useState<CreateInviteResponse | null>(null);

  const activeCount = useMemo(() => invites.filter((item) => item.isActive).length, [invites]);

  async function loadInvites() {
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch("/api/invites?limit=100");
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Failed to load invites.");
        return;
      }

      setInvites(data.items ?? []);
    } catch {
      setMessage("Failed to load invites.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvites().catch(() => setMessage("Failed to load invites."));
  }, []);

  async function onCreateInvite(event: FormEvent) {
    event.preventDefault();
    setCreateLoading(true);
    setMessage(null);

    const payload = {
      maxUses,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null
    };

    try {
      const response = await fetch("/api/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Failed to create invite.");
        return;
      }

      setLatestInvite(data);
      await loadInvites();
    } catch {
      setMessage("Failed to create invite.");
    } finally {
      setCreateLoading(false);
    }
  }

  async function onRevokeInvite(inviteCodeId: string) {
    setMessage(null);
    try {
      const response = await fetch("/api/invites", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ inviteCodeId })
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error?.message ?? "Failed to revoke invite.");
        return;
      }

      if (data.revoked) {
        await loadInvites();
      }
    } catch {
      setMessage("Failed to revoke invite.");
    }
  }

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      <div className="card stack">
        <h1 style={{ margin: 0 }}>Admin</h1>
        <p className="muted" style={{ margin: 0 }}>
          Manage invite codes for registration.
        </p>
        <p className="muted" style={{ margin: 0 }}>
          Active invites: {activeCount}
        </p>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <a href="/dashboard/admin/users">
            <button className="secondary">Open User Management</button>
          </a>
        </div>
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Create Invite</h2>
        <form className="stack" onSubmit={onCreateInvite}>
          <label className="stack">
            <span>Max Uses</span>
            <input
              type="number"
              min={1}
              max={500}
              required
              value={maxUses}
              onChange={(event) => setMaxUses(Number(event.target.value))}
            />
          </label>
          <label className="stack">
            <span>Expires At (Optional)</span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
          </label>
          <button className="primary" type="submit" disabled={createLoading}>
            {createLoading ? "Creating..." : "Create Invite"}
          </button>
        </form>

        {latestInvite ? (
          <div className="card stack" style={{ background: "#fff" }}>
            <p style={{ margin: 0 }}>
              <strong>Code:</strong> <code>{latestInvite.code}</code>
            </p>
            <p className="muted" style={{ margin: 0 }}>
              ID: {latestInvite.id}
            </p>
          </div>
        ) : null}
      </div>

      <div className="card stack">
        <h2 style={{ margin: 0 }}>Recent Invites</h2>
        {loading ? <p className="muted">Loading...</p> : null}
        {message ? <p className="muted">{message}</p> : null}
        {!loading && invites.length === 0 ? <p className="muted">No invites yet.</p> : null}

        {invites.map((invite) => (
          <div key={invite.id} className="card stack" style={{ background: "#fff" }}>
            <p style={{ margin: 0 }}>
              <strong>{invite.isActive ? "Active" : "Inactive"}</strong>
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Uses: {invite.usedCount}/{invite.maxUses}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Expires: {formatDate(invite.expiresAt)}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Created: {formatDate(invite.createdAt)}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              ID: {invite.id}
            </p>
            <div className="row">
              <button
                className="secondary"
                onClick={() => onRevokeInvite(invite.id)}
                disabled={Boolean(invite.revokedAt)}
              >
                {invite.revokedAt ? "Revoked" : "Revoke"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
