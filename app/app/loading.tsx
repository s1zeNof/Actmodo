export default function Loading() {
  return (
    <div
      className="app-surface a-route-loading"
      role="status"
      aria-live="polite"
    >
      <span className="a-loading-dot" />
      <h2>Opening your workspace…</h2>
      <p>Checking access and loading your team’s data.</p>
    </div>
  );
}
