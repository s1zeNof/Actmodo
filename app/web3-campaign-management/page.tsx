import { publicWordmark } from "../../lib/brand";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "./page.module.css";

const path = "/web3-campaign-management";
const title = "Web3 Campaign Management | Actmodo";
const description =
  "Create Web3 campaigns, publish guided tasks, and review participant feedback in one workspace. Explore Actmodo's Early Access campaign workflow.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    type: "website",
    siteName: "Actmodo",
    images: ["/og.png"],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og.png"],
  },
};

export default function Web3CampaignManagement() {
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
            <p className={styles.eyebrow}>Early Access</p>
            <h1>Web3 campaign management</h1>
            <p>
              Give your community a clear set of tasks and see what participants
              learned, tried, or struggled with. Actmodo brings campaign
              creation, publishing, and feedback review into one workspace.
            </p>
          </div>
          <figure>
            <Image
              unoptimized
                src="/product/campaign-editor.png"
              width={600}
              height={600}
              sizes="(max-width: 760px) 90vw, 500px"
              alt="Actmodo campaign editor beside the participant preview and feedback review panel"
            />
            <figcaption>
              Actmodo campaign editor shown with sample data.
            </figcaption>
          </figure>
        </section>
        <section className={styles.section}>
          <h2>From first draft to participant feedback</h2>
          <ol className={styles.steps}>
            <li>
              <h3>Build the campaign</h3>
              <p>
                Choose a starter for onboarding, product feedback, testnet
                exploration, or learning. Edit the instructions and decide which
                steps are required.
              </p>
            </li>
            <li>
              <h3>Preview and publish</h3>
              <p>
                Check what participants will see on desktop and mobile. Publish
                when the campaign is ready and share its public link with your
                community.
              </p>
            </li>
            <li>
              <h3>Review submissions</h3>
              <p>
                Read responses in your workspace, filter by review status, and
                export them as CSV for follow-up.
              </p>
            </li>
          </ol>
        </section>
        <section className={styles.section}>
          <h2>Example: collect feedback on a testnet release</h2>
          <p>
            Ask participants to try one feature in your test environment and
            describe what happened. Include a prompt for the step that caused
            trouble and what they expected to see. Your team can review
            submissions in Actmodo and decide which issues to investigate first.
          </p>
          <Link className={styles.cta} href="/#waitlist">
            Join the Early Access waitlist
          </Link>
        </section>
        <section id="solutions" className={styles.section}>
          <SolutionLinks />
        </section>
      </main>
    </div>
  );
}
