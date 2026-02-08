export function NotEntitled() {
  return (
    <div className="card stack">
      <h2 style={{ margin: 0 }}>Upgrade Required</h2>
      <p className="muted" style={{ margin: 0 }}>
        This action is available for paid subscriptions.
      </p>
    </div>
  );
}
