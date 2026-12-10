import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "../../../p/campaign.css";

export default function CampaignNotFound() {
  return (
    <div className="p-surface">
      <main className="p-container p-not-found">
        <Link href="/" aria-label="Actmodo home">
          <img
            src="/brand/wordmark.svg"
            alt="Actmodo"
            width={148}
            height={38}
          />
        </Link>
        <h1>This campaign is not available.</h1>
        <p>
          It may still be a draft, archived, or moved by its workspace team.
        </p>
        <Link className="p-button" href="/">
          <ArrowLeft size={16} /> Back to Actmodo
        </Link>
      </main>
    </div>
  );
}
