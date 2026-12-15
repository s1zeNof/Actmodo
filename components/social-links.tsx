export const SOCIAL_LINKS = [
  {
    id: "x",
    name: "X",
    ariaLabel: "Actmodo on X",
    href: "https://x.com/actmodo/",
  },
  {
    id: "telegram",
    name: "Telegram",
    ariaLabel: "Actmodo on Telegram",
    href: "https://t.me/actmodo",
  },
  {
    id: "instagram",
    name: "Instagram",
    ariaLabel: "Actmodo on Instagram",
    href: "https://www.instagram.com/actmodo/",
  },
  {
    id: "threads",
    name: "Threads",
    ariaLabel: "Actmodo on Threads",
    href: "https://www.threads.com/@actmodo",
  },
] as const;

type SocialId = (typeof SOCIAL_LINKS)[number]["id"];

function SocialGlyph({ id }: { id: SocialId }) {
  if (id === "x") {
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  if (id === "telegram") {
    return (
      <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
        <path d="M21.93 4.66a1.15 1.15 0 0 0-1.18-.2L2.94 11.42a1.1 1.1 0 0 0 .06 2.06l4.46 1.44 1.72 5.31a1.05 1.05 0 0 0 1.75.43l2.48-2.42 4.55 3.35a1.15 1.15 0 0 0 1.81-.68l2.58-14.95a1.15 1.15 0 0 0-.42-1.3zM9.72 15.1l-.57 3.12-1.14-3.52 9.48-6.48-7.77 6.88z" />
      </svg>
    );
  }
  if (id === "instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        width="15"
        height="15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5.2" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.35" cy="6.65" r="1.05" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  // Threads (@-loop glyph)
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19.2 10.6c-.4-4.7-3.4-7.6-7.4-7.6-4.5 0-8 3.6-8 8.9 0 5.4 3.4 9.1 8.4 9.1 3.2 0 5.6-1.3 6.8-3.5" />
      <path d="M15.8 11.4c-.1-2.5-1.5-4-3.7-4-1.6 0-2.9.8-3.4 2.1" />
      <path d="M15.8 11.4c0 3.2-1.5 5-3.8 5-1.7 0-2.9-1-2.9-2.4 0-1.6 1.4-2.5 3.6-2.5 1.1 0 2.2.2 3.1.6 2.1.8 3.4 2.2 3.4 4.1 0 1-.2 1.8-.6 2.5" />
    </svg>
  );
}

export function SocialLinks({ className = "" }: { className?: string }) {
  return (
    <div
      className={`footer-socials ${className}`.trim()}
      role="group"
      aria-label="Actmodo social channels"
    >
      {SOCIAL_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.ariaLabel}
          title={item.name}
          className="footer-social-link"
        >
          <SocialGlyph id={item.id} />
        </a>
      ))}
    </div>
  );
}
