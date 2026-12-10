import { CampaignIntro } from "../../../../components/application/campaign-presentation";
import { workspaceLogoUrl } from "../../../../lib/application/logo-url";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { publishedCampaign } from "../../../../lib/application/data";
import { PublicCampaignForm } from "../../../../components/application/public-campaign";
import "../../../p/campaign.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workspaceSlug: string; campaignSlug: string }>;
}): Promise<Metadata> {
  const { workspaceSlug, campaignSlug } = await params;
  const data = await publishedCampaign(workspaceSlug, campaignSlug);
  if (!data) {
    return {
      title: "Campaign unavailable — Actmodo",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${data.campaign.title} — ${data.workspace_name} | Actmodo`,
    description:
      data.campaign.goal ||
      data.campaign.summary ||
      "Participate and share structured product feedback.",
  };
}

export default async function PublicCampaignPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; campaignSlug: string }>;
}) {
  const { workspaceSlug, campaignSlug } = await params;
  const data = await publishedCampaign(workspaceSlug, campaignSlug);
  if (!data) notFound();

  return (
    <div className="p-surface">
      <header className="p-header">
        <div className="p-container p-header-inner">
          <Link href="/" aria-label="Actmodo home">
            <img
              src="/brand/wordmark.svg"
              alt="Actmodo"
              width={136}
              height={35}
            />
          </Link>
          <span className="p-pill">
            {workspaceLogoUrl(
              data.workspace_logo_path,
              process.env.SUPABASE_URL,
            ) && (
              <img
                src={workspaceLogoUrl(
                  data.workspace_logo_path,
                  process.env.SUPABASE_URL,
                )!}
                width={28}
                height={28}
                alt=""
              />
            )}
            {data.workspace_name} · {data.project_name}
          </span>
        </div>
      </header>
      <main className="p-container p-main">
        <CampaignIntro {...data.campaign} />
        <PublicCampaignForm data={data} />
      </main>
      <footer className="p-container p-footer">
        <span>Powered by Actmodo</span>
        <Link href="/">
          Learn about Actmodo <ArrowUpRight size={14} />
        </Link>
      </footer>
    </div>
  );
}
