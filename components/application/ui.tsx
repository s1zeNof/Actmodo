import Link from "next/link";
import { ArrowUpRight, LockKeyhole, FolderPlus, Layers3 } from "lucide-react";
import { applicationConfig } from "../../lib/application/config";
export function AppGate({
  reason = "closed",
}: {
  reason?: "closed" | "denied";
}) {
  const preview = applicationConfig().preview;
  return (
    <div className="a-gate">
      <Link href="/" aria-label="Actmodo home">
        <img src="/brand/wordmark.svg" alt="Actmodo" width={170} height={46} />
      </Link>
      <div className="a-gate-content">
        <span className="a-symbol">
          <LockKeyhole size={28} />
        </span>
        <span className="a-eyebrow">Actmodo Early Access</span>
        <h1>
          {reason === "denied"
            ? "Your next chapter is on its way."
            : "A little space to build what’s next."}
        </h1>
        <p>
          {reason === "denied"
            ? "This account has not been approved for the private application. Contact the team if you have an invitation."
            : "We’re preparing a connected workspace for Web3 teams. Application access is currently limited to invited testers."}
        </p>
        <Link className="a-button" href="/#waitlist">
          Join the waitlist <ArrowUpRight size={16} />
        </Link>
        <a className="a-text-link" href="mailto:hello@actmodo.xyz">
          hello@actmodo.xyz
        </a>
        {preview && (
          <Link className="a-preview-link" href="/app/preview">
            Open local design preview
          </Link>
        )}
      </div>
      <p className="a-gate-footer">ACT — Activate. Create. Transform.</p>
    </div>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="a-page-title">
      <div>
        {eyebrow && <span className="a-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="a-empty">
      <span className="a-empty-icon">
        <FolderPlus size={25} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </div>
  );
}
export function WorkspaceCard({
  id,
  name,
  slug,
}: {
  id: string;
  name: string;
  slug: string;
}) {
  return (
    <Link className="a-workspace-card" href={`/app/w/${id}`}>
      <span className="a-symbol">
        <Layers3 size={22} />
      </span>
      <div>
        <h3>{name}</h3>
        <p>{slug}</p>
      </div>
      <ArrowUpRight size={18} />
    </Link>
  );
}
