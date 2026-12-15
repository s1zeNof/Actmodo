import Link from "next/link";
import Image from "next/image";
import { publicWordmark } from "../lib/brand";
import { SocialLinks } from "./social-links";
import styles from "./legal-page.module.css";
export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" aria-label="Actmodo home">
          <Image src={publicWordmark} alt="Actmodo" width={148} height={52} />
        </Link>
        <Link href="/#waitlist">Get early access</Link>
      </header>
      <main className={styles.content}>
        <h1>{title}</h1>
        <p className={styles.date}>Last updated 13 December 2026</p>
        {children}
      </main>
      <footer className={styles.header}>
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/terms">Terms of Service</Link>
        <a href="mailto:hello@actmodo.xyz">hello@actmodo.xyz</a>
        <SocialLinks />
      </footer>
    </div>
  );
}
