"use client";

import { useEffect, useState } from "react";

type HistoryItem = {
  id: string;
  jobId: string;
  outputUrl: string | null;
  downloadAllowed: boolean;
  createdAt: string;
};

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load(nextCursor?: string | null) {
    const params = new URLSearchParams();
    if (nextCursor) {
      params.set("cursor", nextCursor);
    }

    const response = await fetch(`/api/history?${params.toString()}`);
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error?.message ?? "Failed to load history.");
      return;
    }

    setItems((current) => [...current, ...data.items]);
    setCursor(data.cursor ?? null);
  }

  useEffect(() => {
    load().catch(() => setMessage("Failed to load history."));
  }, []);

  async function onDelete(itemId: string) {
    const response = await fetch(`/api/history/${itemId}`, {
      method: "DELETE"
    });
    const data = await response.json();
    if (!response.ok) {
      setMessage(data.error?.message ?? "Failed to delete.");
      return;
    }

    if (data.deleted) {
      setItems((current) => current.filter((item) => item.id !== itemId));
    }
  }

  return (
    <div className="card stack">
      <h1 style={{ margin: 0 }}>History</h1>
      {message ? <p className="muted">{message}</p> : null}
      {items.length === 0 ? <p className="muted">No history items yet.</p> : null}
      {items.map((item) => (
        <div key={item.id} className="card stack" style={{ background: "#fff" }}>
          <p style={{ margin: 0 }}>
            <strong>{item.jobId}</strong>
          </p>
          <p className="muted" style={{ margin: 0 }}>
            {new Date(item.createdAt).toLocaleString()}
          </p>
          <div className="row">
            {item.downloadAllowed && item.outputUrl ? (
              <a href={item.outputUrl} download={`history-${item.id}.png`}>
                <button className="secondary">Download</button>
              </a>
            ) : (
              <span className="muted">Read-only during grace period</span>
            )}
            <button className="secondary" onClick={() => onDelete(item.id)} disabled={!item.downloadAllowed}>
              Delete
            </button>
          </div>
        </div>
      ))}
      {cursor ? (
        <button className="secondary" onClick={() => load(cursor)}>
          Load More
        </button>
      ) : null}
    </div>
  );
}
