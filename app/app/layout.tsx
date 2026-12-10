import "../p/campaign.css";
import type { Metadata } from "next";
import "./application.css";
export const metadata: Metadata = {
  title: "Actmodo Workspace — Private Early Access",
  robots: { index: false, follow: false },
  alternates: { canonical: "/app" },
};
export const dynamic = "force-dynamic";
export default function ApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="app-surface">
      <a className="a-skip" href="#app-content">
        Skip to application content
      </a>
      {children}
    </div>
  );
}
