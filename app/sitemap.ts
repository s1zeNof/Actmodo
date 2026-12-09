import type { MetadataRoute } from "next";
import { SITE_URL, IS_PREVIEW } from "../lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return IS_PREVIEW
    ? []
    : [{ url: SITE_URL, changeFrequency: "monthly", priority: 1 }];
}
