import { publicWordmark } from "../../lib/brand";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "../web3-campaign-management/page.module.css";

const title = "Web3 campaign analytics | Actmodo";
const description =
  "Understand participation from submitted responses, task completion and your team's review activity.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/web3-campaign-analytics" },
  openGraph: {
    title,
    description,
    url: "/web3-campaign-analytics",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
};

export default function Page() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" aria-label="Actmodo home">
          <Image
            src={publicWordmark}
            width={118}
            height={41}
            alt="Actmodo"
          />
        </Link>
        <SolutionsMenu />
        <Link className={styles.cta} href="/#waitlist">
          Join the waitlist
        </Link>
      </header>
      <main className={styles.main}>
        <section className={styles.hero}>
          <div>
            <h1>Web3 campaign analytics</h1>
            <p>{description}</p>
          </div>
          <figure>
            <Image
              unoptimized
                src="/product/insights.png"
              width={600}
              height={600}
              alt="Campaign insights in Actmodo"
            />
            <figcaption>Campaign insights ? Sample workspace</figcaption>
          </figure>
        </section>
        <article className={styles.section}>
          <div className={styles.steps}>
            <div className={styles.detail}>
              <h2>Track responses over time</h2>
              <p>
                Insights shows daily submission counts across 30 UTC calendar
                days. Use the trend to see when feedback arrived following a
                campaign announcement.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Read task completion in context</h2>
              <p>
                Completion is self-reported. For each published revision the
                denominator is the number of submissions containing that task. A
                visitor who leaves before submitting is outside that measure.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Plan the review queue</h2>
              <p>
                Compare submission and review counts by campaign. Open a
                campaign to read individual responses, filter by review status
                or export feedback for a team discussion.
              </p>
            </div>
          </div>
        </article>
        <section className={styles.section}>
          <SolutionLinks />
        </section>
      </main>
    </div>
  );
}
