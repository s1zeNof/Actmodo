import { publicWordmark } from "../../lib/brand";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "../web3-campaign-management/page.module.css";

const title = "Actmodo vs. Zealy | Actmodo";
const description =
  "Compare two approaches to involving a Web3 community in a launch.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/actmodo-vs-zealy" },
  openGraph: {
    title,
    description,
    url: "/actmodo-vs-zealy",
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
            <h1>Actmodo vs. Zealy</h1>
            <p>{description}</p>
          </div>
          <figure>
            <Image
              unoptimized
                src="/product/audience.png"
              width={600}
              height={600}
              alt="Workspace audience in Actmodo"
            />
            <figcaption>Workspace audience ? Sample workspace</figcaption>
          </figure>
        </section>
        <article className={styles.section}>
          <div className={styles.steps}>
            <div className={styles.detail}>
              <h2>When to consider Zealy</h2>
              <p>
                Zealy presents quests with token and digital rewards and offers
                clipping campaigns. Explore its public listings if your goal is
                a campaign built around rewarded participation.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>When to consider Actmodo</h2>
              <p>
                A community manager can publish a guided onboarding campaign and
                ask members where they got stuck. Project teammates can review
                the replies and inspect task completion by campaign revision.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Example decision</h2>
              <p>
                A campaign inviting creators to share clips fits Zealy's
                clipping offering. A guided product walkthrough whose output is
                member feedback fits Actmodo's campaign editor and review
                workflow.
              </p>
            </div>
          </div>
          <p>
            <a href="https://zealy.io/">Official Zealy product overview</a>
          </p>
        </article>
        <section className={styles.section}>
          <SolutionLinks />
        </section>
      </main>
    </div>
  );
}
