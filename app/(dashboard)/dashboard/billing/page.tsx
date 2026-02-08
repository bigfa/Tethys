export default function BillingPage() {
  return (
    <div className="card stack">
      <h1 style={{ margin: 0 }}>Billing</h1>
      <p className="muted" style={{ margin: 0 }}>
        Subscription state is synchronized from Stripe webhooks.
      </p>
      <ul style={{ margin: 0 }}>
        <li>Free: 10/day, no history retention</li>
        <li>Pro: unlimited processing with fair-use + history retention</li>
        <li>Cancellation: 30-day grace for read-only history access</li>
      </ul>
    </div>
  );
}
