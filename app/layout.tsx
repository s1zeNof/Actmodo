import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { SITE_URL, IS_PREVIEW } from "../lib/site";
import { Suspense } from "react";
import Snowfall from "../components/snowfall";
import { Analytics } from "../components/analytics";
import { TopProgressBar } from "../components/top-progress-bar";
import { GTM_ID, GA4_ID } from "../lib/analytics/config";
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const space = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  applicationName: "Actmodo",
  title: "Actmodo — The AI Operating System for Web3",
  description:
    "Launch campaigns, activate your community, educate users, and test products. One AI-powered workspace for Web3 teams.",
  openGraph: {
    title: "Actmodo — Don’t wait. Just ACT.",
    description: "Turn community into action with AI.",
    type: "website",
    url: SITE_URL,
    siteName: "Actmodo",
    locale: "en_US",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Actmodo — Turn community into action with AI.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Actmodo — Don’t wait. Just ACT.",
    description: "Turn community into action with AI.",
    images: ["/og.png"],
  },
  robots: { index: !IS_PREVIEW, follow: !IS_PREVIEW },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${space.variable}`}>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
        <Snowfall />
        <Suspense fallback={null}>
          <Analytics gtmId={GTM_ID} measurementId={GA4_ID} origin={SITE_URL} />
        </Suspense>
      </body>
    </html>
  );
}
