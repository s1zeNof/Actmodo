import Link from "next/link";
export default function NotFound() {
  return (
    <div className="a-route-loading">
      <h2>This workspace page isn’t available.</h2>
      <p>It may not exist, or your account may not have access.</p>
      <Link className="a-button" href="/app">
        Back to workspaces
      </Link>
    </div>
  );
}
