import { publicWordmark } from "../../lib/brand";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "../web3-campaign-management/page.module.css";

const title = "Testnet feedback campaigns | Actmodo";
const description =
  "Give testers a repeatable path through a release and collect observations your team can reproduce.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/testnet-feedback-campaigns" },
  openGraph: {
    title,
    description,
    url: "/testnet-feedback-campaigns",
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
            <h1>Testnet feedback campaigns</h1>
            <p>{description}</p>
          </div>
          <figure>
            <Image
              unoptimized
                src="/product/campaign-editor.png"
              width={600}
              height={600}
              alt="Campaign editor in Actmodo"
            />
            <figcaption>Campaign editor ? Sample workspace</figcaption>
          </figure>
        </section>
        <article className={styles.section}>
          <div className={styles.steps}>
            <div className={styles.detail}>
              <h2>Write a test brief</h2>
              <p>
                Name the test network, build version and expected outcome. Ask
                testers to try one action at a time, such as connecting a test
                wallet or confirming a test transaction.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Collect a useful report</h2>
              <p>
                Ask for the failing step, the message on screen and what the
                tester expected. Participants can submit their observations
                through the published campaign.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Review the release</h2>
              <p>
                Mark submissions that need follow-up and export the responses
                for your release review. Keep the campaign revision with each
                report when instructions change.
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
