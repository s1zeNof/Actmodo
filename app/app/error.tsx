"use client";
import Link from "next/link";
export default function AppError({ reset }: { reset: () => void }) {
  return (
    <div className="app-surface a-route-loading" role="alert">
      <h2>Your workspace couldn’t be loaded.</h2>
      <p>
        No changes have been made. Try again or contact hello@actmodo.xyz if
        this continues.
      </p>
      <button className="a-button" onClick={() => reset()}>
        Try again
      </button>
      <Link className="a-text-link" href="/">
        Back to website
      </Link>
    </div>
  );
}
