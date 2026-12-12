import { publicWordmark } from "../../lib/brand";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import SolutionLinks, { SolutionsMenu } from "../../components/solution-links";
import styles from "../web3-campaign-management/page.module.css";

const title = "Community onboarding campaigns | Actmodo";
const description =
  "Help new members understand your Web3 project and complete their first useful action.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/community-onboarding-campaigns" },
  openGraph: {
    title,
    description,
    url: "/community-onboarding-campaigns",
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
            <h1>Community onboarding campaigns</h1>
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
              <h2>Start with a member goal</h2>
              <p>
                Choose Community onboarding in the campaign editor. Replace the
                starter instructions with a short introduction and a first task
                a newcomer can finish in one sitting.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Give members a clear path</h2>
              <p>
                For example, link to the project guide, invite members to try
                the demo, and ask which term or screen was hardest to
                understand. Preview the steps on mobile before publishing.
              </p>
            </div>
            <div className={styles.detail}>
              <h2>Improve the next introduction</h2>
              <p>
                Read the submitted answers together. If several members mention
                the same unfamiliar term, revise the instructions and publish
                the updated campaign.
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
