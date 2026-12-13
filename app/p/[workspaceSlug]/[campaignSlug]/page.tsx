import {
  CampaignBanner,
  CampaignCallout,
  CampaignFaq,
  CampaignIntro,
  CampaignQuickLinks,
} from "../../../../components/application/campaign-presentation";
import {
  campaignThemeStyle,
  isDarkColor,
  normalizeCampaignTheme,
} from "../../../../lib/application/campaign-theme";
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
  const theme = normalizeCampaignTheme(data.campaign.theme_config);
  const ogImages =
    theme.bannerStyle === "image" && theme.bannerImageUrl
      ? [theme.bannerImageUrl]
      : undefined;
  return {
    title: `${data.campaign.title} — ${data.workspace_name} | Actmodo`,
    description:
      data.campaign.summary ||
      "Participate and share structured product feedback.",
    openGraph: ogImages ? { images: ogImages } : undefined,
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

  const theme = normalizeCampaignTheme(data.campaign.theme_config);
  const darkHeader = isDarkColor(theme.backgroundColor);
  const logoUrl = workspaceLogoUrl(
    data.workspace_logo_path,
    process.env.SUPABASE_URL,
  );

  return (
    <div className="p-surface" style={campaignThemeStyle(theme)}>
      <header className="p-header">
        <div className="p-container p-header-inner">
          <Link href="/" aria-label="Actmodo home">
            <img
              src={darkHeader ? "/brand/wordmark-lime.svg" : "/brand/wordmark.svg"}
              alt="Actmodo"
              width={136}
              height={35}
            />
          </Link>
          <span className="p-pill">
            {logoUrl && <img src={logoUrl} width={28} height={28} alt="" />}
            {data.workspace_name} · {data.project_name}
          </span>
        </div>
      </header>
      <main className="p-container p-main">
        <CampaignBanner theme={theme} />
        <CampaignIntro {...data.campaign} eyebrow={theme.eyebrow} />
        <CampaignQuickLinks links={theme.quickLinks} />
        <CampaignCallout title={theme.calloutTitle} body={theme.calloutBody} />
        <PublicCampaignForm data={data} theme={theme} />
        <CampaignFaq items={theme.faq} />
      </main>
      <footer className="p-container p-footer">
        <span>Powered by Actmodo ? <Link href="/privacy">Privacy Policy</Link> ? <Link href="/terms">Terms of Service</Link></span>
        <Link href="/" target="_blank" rel="noopener noreferrer">
          Learn about Actmodo <ArrowUpRight size={14} />
        </Link>
      </footer>
    </div>
  );
}
