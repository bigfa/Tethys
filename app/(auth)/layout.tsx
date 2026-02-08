export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main>
      <div className="card" style={{ maxWidth: 560, margin: "1rem auto" }}>
        {children}
      </div>
    </main>
  );
}
