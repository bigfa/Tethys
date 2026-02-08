export function QuotaExceeded() {
  return (
    <div className="card stack">
      <h2 style={{ margin: 0 }}>Daily Quota Reached</h2>
      <p className="muted" style={{ margin: 0 }}>
        Free plan supports up to 10 successful images per UTC day.
      </p>
    </div>
  );
}
