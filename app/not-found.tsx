export const runtime = "edge";

export default function NotFoundPage() {
  return (
    <main>
      <div className="card stack" style={{ maxWidth: 640, margin: "2rem auto" }}>
        <h1 style={{ margin: 0 }}>Page Not Found</h1>
        <p className="muted" style={{ margin: 0 }}>
          The page you are looking for does not exist.
        </p>
      </div>
    </main>
  );
}
