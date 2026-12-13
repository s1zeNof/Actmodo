import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import "../../../p/campaign.css";

export default function CampaignNotFound() {
  return (
    <div className="p-surface">
      <main className="p-container p-not-found">
        <div className="p-not-found-card">
          <Link href="/" aria-label="Actmodo home" className="p-not-found-logo">
            <img
              src="/brand/wordmark.svg"
              alt="Actmodo"
              width={138}
              height={35}
            />
          </Link>

          <div className="p-not-found-art" aria-hidden="true">
            <svg
              viewBox="0 0 220 156"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="p-vector-scene"
            >
              <defs>
                <radialGradient id="pGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#c6f432" stopOpacity="0.42" />
                  <stop offset="65%" stopColor="#c6f432" stopOpacity="0.08" />
                  <stop offset="100%" stopColor="#c6f432" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="pCardGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#f3f7ec" />
                </linearGradient>
              </defs>

              {/* Soft ambient lime halo */}
              <circle
                cx="110"
                cy="78"
                r="66"
                fill="url(#pGlow)"
                className="p-svg-pulse"
              />

              {/* Rotating dashed orbital ring */}
              <g className="p-svg-orbit">
                <circle
                  cx="110"
                  cy="78"
                  r="58"
                  stroke="#cbd9b2"
                  strokeWidth="1.25"
                  strokeDasharray="4 6"
                />
                <circle cx="110" cy="20" r="4.5" fill="#c6f432" stroke="#111827" strokeWidth="1.4" />
                <circle cx="168" cy="78" r="3" fill="#111827" opacity="0.25" />
                <circle cx="52" cy="78" r="3.5" fill="#94b938" opacity="0.55" />
              </g>

              {/* Counter-rotating inner ring */}
              <g className="p-svg-orbit-rev">
                <circle
                  cx="110"
                  cy="78"
                  r="42"
                  stroke="#dfe7d4"
                  strokeWidth="1"
                  strokeDasharray="2 5"
                />
                <circle cx="110" cy="120" r="3" fill="#c6f432" />
              </g>

              {/* Floating campaign card */}
              <g className="p-svg-float">
                <rect
                  x="62"
                  y="44"
                  width="96"
                  height="68"
                  rx="14"
                  fill="url(#pCardGrad)"
                  stroke="#d5dfc4"
                  strokeWidth="1.5"
                />
                {/* Top pill bar */}
                <rect x="74" y="56" width="32" height="7" rx="3.5" fill="#c6f432" />
                <rect x="112" y="56" width="16" height="7" rx="3.5" fill="#e5ece0" />
                {/* Content lines */}
                <rect x="74" y="71" width="68" height="6" rx="3" fill="#111827" opacity="0.16" />
                <rect x="74" y="82" width="52" height="5" rx="2.5" fill="#111827" opacity="0.1" />
                {/* Animated progress bar */}
                <rect x="74" y="95" width="72" height="6" rx="3" fill="#e7eee0" />
                <rect
                  x="74"
                  y="95"
                  width="40"
                  height="6"
                  rx="3"
                  fill="#8fb82a"
                  className="p-svg-progress"
                />

                {/* Clock / schedule badge */}
                <g transform="translate(148, 44)">
                  <circle
                    cx="0"
                    cy="0"
                    r="15"
                    fill="#111827"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="0"
                    cy="0"
                    r="11"
                    stroke="#c6f432"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                    opacity="0.65"
                  />
                  {/* Minute hand */}
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-6.5"
                    stroke="#c6f432"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    className="p-svg-hand-fast"
                  />
                  {/* Hour hand */}
                  <line
                    x1="0"
                    y1="0"
                    x2="4.5"
                    y2="1.5"
                    stroke="#ffffff"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    className="p-svg-hand-slow"
                  />
                  <circle cx="0" cy="0" r="1.6" fill="#c6f432" />
                </g>
              </g>

              {/* Corner sparkles */}
              <path
                d="M36 42 L38.5 36 L41 42 L47 44.5 L41 47 L38.5 53 L36 47 L30 44.5 Z"
                fill="#c6f432"
                className="p-svg-twinkle"
              />
              <path
                d="M182 104 L183.8 100 L185.6 104 L189.6 105.8 L185.6 107.6 L183.8 111.6 L182 107.6 L178 105.8 Z"
                fill="#9ec733"
                className="p-svg-twinkle-delay"
              />
            </svg>
          </div>

          <span className="p-not-found-badge">Standing by</span>
          <h1>This campaign isn’t open right now.</h1>
          <p>
            It may be scheduled to launch soon, still in draft, or archived by
            its workspace team. Check back at the scheduled start time or return
            to Actmodo.
          </p>
          <Link className="p-button p-not-found-cta" href="/">
            <ArrowLeft size={16} /> Back to Actmodo
          </Link>
        </div>
      </main>
    </div>
  );
}
