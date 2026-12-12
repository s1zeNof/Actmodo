import { publicWordmark } from "../../lib/brand";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "../web3-campaign-management/page.module.css";

const title = "Actmodo vs. Galxe Quest | Actmodo";
const description =
  "Choosing a platform for a Web3 launch depends on what your team needs to learn from participants.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/actmodo-vs-galxe" },
  openGraph: {
    title,
    description,
    url: "/actmodo-vs-galxe",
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
            <h1>Actmodo vs. Galxe Quest</h1>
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
              <h2>When to consider Galxe Quest</h2>
              <p>
                Galxe describes Quest as a platform for reward-based loyalty
                programs and community growth. Its public quest directory lets
                participants discover live quests.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>When to consider Actmodo</h2>
              <p>
                For an invite-only product pilot, create a campaign around a
                specific feature and ask testers to describe friction. Your team
                can review those submissions and flag issues for follow-up.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Example decision</h2>
              <p>
                For a loyalty campaign with rewards, evaluate Galxe Quest. For a
                test release where the deliverable is a set of reviewed user
                observations, explore Actmodo Early Access.
              </p>
            </div>
          </div>
          <p>
            <a href="https://www.galxe.com/quest">
              Official Galxe Quest product overview
            </a>
          </p>
        </article>
        <section className={styles.section}>
          <SolutionLinks />
        </section>
      </main>
    </div>
  );
}
