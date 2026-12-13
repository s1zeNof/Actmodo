import type { MetadataRoute } from "next";
import { SITE_URL, IS_PREVIEW, publicUrl } from "../lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return IS_PREVIEW
    ? []
    : [
        { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
        { url: publicUrl("/web3-campaign-management") },
        { url: publicUrl("/testnet-feedback-campaigns") },
        { url: publicUrl("/community-onboarding-campaigns") },
        { url: publicUrl("/web3-campaign-analytics") },
        { url: publicUrl("/actmodo-vs-galxe") },
        { url: publicUrl("/actmodo-vs-zealy") },
        { url: publicUrl("/privacy") },
        { url: publicUrl("/terms") },
      ];
}
