"use client";
import { SolutionsMenu } from "./solution-links";
import { SocialLinks } from "./social-links";
import {
  CONTACT_EMAIL,
  WINTER_BRANDING,
  publicWordmark,
  publicWordmarkLime,
} from "../lib/brand";
import { analyticsEvent } from "../lib/analytics/client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  LoaderCircle,
  ArrowRight,
  Sparkles,
  Check,
  ChevronDown,
  Menu,
  X,
  Layers3,
  LayoutDashboard,
  Megaphone,
  Users,
  BookOpen,
  FlaskConical,
  ChartNoAxesCombined,
  Plus,
  CircleHelp,
  Command,
  Send,
  Globe,
  FileText,
  Zap,
  CheckCheck,
} from "lucide-react";
import { Button } from "./ui/button";
const slogans = [
  "Don’t wait. Just ACT.",
  "Turn ideas into action.",
  "Build. Launch. Grow.",
  "Turn community into growth.",
  "Create campaigns with AI.",
  "Test products with your community.",
  "Educate users. Activate growth.",
  "Your Web3 growth starts here.",
];
const features = [
  {
    icon: Sparkles,
    title: "AI Campaign Builder",
    text: "Turn your docs and product context into campaigns, tasks, and user journeys.",
    detail: "From a blank page to a clear plan.",
  },
  {
    icon: Users,
    title: "Community Activation",
    text: "Give your community a reason to return with missions, leaderboards, and engagement loops.",
    detail: "Participation with a purpose.",
  },
  {
    icon: BookOpen,
    title: "AI Knowledge Assistant",
    text: "Help users find answers grounded in your own documentation and knowledge base.",
    detail: "Your knowledge. Always within reach.",
  },
  {
    icon: FlaskConical,
    title: "Testnet Lab",
    text: "Guide early users through product tests and collect feedback your team can act on.",
    detail: "Better testing. Clearer signals.",
  },
  {
    icon: Layers3,
    title: "Learning Flows",
    text: "Make onboarding an experience with guided tasks and interactive learning journeys.",
    detail: "From first visit to first success.",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Growth Intelligence",
    text: "Understand completions, engagement, and drop-offs across the whole user journey.",
    detail: "Learn what moves your community.",
  },
];
const audiences = [
  [
    "Founders",
    "A small team. A long to-do list.",
    "Bring your launch, onboarding, and feedback into one workspace. Spend more time building.",
  ],
  [
    "Community Managers",
    "Busy chats. Passive members.",
    "Give people clear missions and learning paths that turn conversations into participation.",
  ],
  [
    "Growth Teams",
    "Activity without a clear signal.",
    "Connect campaigns to meaningful actions and see where your users need a better next step.",
  ],
  [
    "Web3 Agencies",
    "Too many clients. Too many tools.",
    "Plan repeatable campaign and community workflows for each client in one platform.",
  ],
  [
    "Testnet Teams",
    "More testers. Scattered feedback.",
    "Create guided testing missions and turn user experiences into structured product insights.",
  ],
  [
    "Product Teams",
    "A gap between users and the roadmap.",
    "Connect onboarding, product education, and feedback to understand what to improve next.",
  ],
];
const faqs = [
  [
    "What is Actmodo?",
    "Actmodo is an AI-native platform being built for Web3 teams. It brings campaigns, community activation, education, product testing, and growth insights into one workspace.",
  ],
  [
    "Is Actmodo only for crypto quests?",
    "No. Quests are one part of the vision. Actmodo connects campaigns with onboarding, learning flows, knowledge assistance, and structured product feedback.",
  ],
  [
    "Do I need coding skills?",
    "The planned experience is designed for non-technical teams. You will provide your project context, then review and adapt AI-assisted workflows before launching.",
  ],
  [
    "Can Actmodo work for Telegram communities?",
    "Telegram community experiences and mini apps are part of the product vision. Specific integrations and availability will be confirmed during early access.",
  ],
  [
    "Will Actmodo support AI-generated campaigns?",
    "Yes, AI-assisted campaign generation from your docs and project context is a core planned capability. Teams will stay in control of what they publish.",
  ],
  [
    "Is the product live already?",
    "Actmodo is in development. The interfaces on this page are concept previews, not a live application. Join the waitlist for early access updates.",
  ],
  [
    "Can agencies use Actmodo for clients?",
    "An agency plan with workflows for multiple projects is planned. We are collecting agency requirements during early access.",
  ],
  [
    "When will the MVP launch?",
    "A public launch date has not been announced. Waitlist members will receive updates as the first version becomes ready to test.",
  ],
];
function Logo({ adaptive = false, seasonal = false }: { adaptive?: boolean; seasonal?: boolean }) {
  const useWinter = seasonal && WINTER_BRANDING;
  const width = useWinter ? 152 : 148;
  const height = useWinter ? 53 : 38;
  const baseClass = useWinter ? "logo-image logo-seasonal" : "logo-image";
  return (
    <span className={adaptive ? "logo logo-switch" : "logo"}>
      <img
        src={useWinter ? publicWordmark : "/brand/wordmark.svg"}
        alt="Actmodo"
        width={width}
        height={height}
        className={baseClass}
      />
      {adaptive && (
        <img
          src={useWinter ? publicWordmarkLime : "/brand/wordmark-lime.svg"}
          alt=""
          aria-hidden="true"
          width={width}
          height={height}
          className={`${baseClass} logo-lime`}
        />
      )}
    </span>
  );
}
function TypingSlogan() {
  const reduced = useReducedMotion();
  const [text, setText] = useState(slogans[0]);
  const [index, setIndex] = useState(0);
  const [erasing, setErasing] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const full = slogans[index];
    const timer = setTimeout(
      () => {
        if (!erasing && text === full) setErasing(true);
        else if (erasing && !text) {
          setIndex((index + 1) % slogans.length);
          setErasing(false);
        } else
          setText(erasing ? text.slice(0, -1) : full.slice(0, text.length + 1));
      },
      !erasing && text === full ? 2000 : erasing ? 30 : 65,
    );
    return () => clearTimeout(timer);
  }, [text, index, erasing, reduced]);
  return (
    <div className="slogan" aria-label={slogans[0]}>
      <span aria-hidden="true">
        {text}
        <span className="cursor">|</span>
      </span>
    </div>
  );
}
function ProductPreview() {
  const [tab, setTab] = useState("Campaigns");
  return (
    <div className="preview-stage" id="preview">
      <div className="preview-caption">
        <span>
          <span className="live-dot" /> Your next growth chapter, in one
          workspace.
        </span>
        <span>
          Product concept preview <ArrowUpRight size={13} />
        </span>
      </div>
      <div className="dashboard">
        <aside className="sidebar">
          <Logo />
          <div className="workspace">
            <span className="workspace-icon">O</span>
            <span>
              Orbit Protocol<small>Project workspace</small>
            </span>
            <ChevronDown size={13} />
          </div>
          <p className="sidebar-label">Workspace</p>
          {[
            [LayoutDashboard, "Overview"],
            [Megaphone, "Campaigns"],
            [Users, "Community"],
            [BookOpen, "Knowledge"],
            [FlaskConical, "Testnet Lab"],
            [ChartNoAxesCombined, "Analytics"],
          ].map(([Icon, label]) => {
            const I = Icon as typeof Users;
            return (
              <button
                key={String(label)}
                onClick={() => setTab(String(label))}
                className={`side-link ${tab === label ? "selected" : ""}`}
              >
                <I size={15} />
                {String(label)}
                {label === "Campaigns" && <span>4</span>}
              </button>
            );
          })}
          <div className="sidebar-bottom">
            <Sparkles size={17} />
            <strong>A little AI. A lot of action.</strong>
            <p>Your next idea starts here.</p>
          </div>
        </aside>
        <div className="dashboard-main">
          <div className="dashboard-top">
            <span>
              Workspace <span>/</span> <b>{tab}</b>
            </span>
            <span className="avatar">JD</span>
          </div>
          <div className="dashboard-content">
            <div className="dash-heading">
              <div>
                <span className="micro">Let’s make things happen</span>
                <h3>
                  {tab === "Campaigns"
                    ? "Your campaigns"
                    : tab === "Overview"
                      ? "Workspace overview"
                      : tab}
                </h3>
                <p>Small actions. Meaningful growth.</p>
              </div>
              <span className="mini-button">
                <Plus size={13} /> New campaign
              </span>
            </div>
            <div className="metrics">
              {[
                ["Active campaigns", "4", "Ready for your community"],
                ["Participants", "2,846", "Sample community activity"],
                ["Completion rate", "76.8%", "Sample campaign progress"],
              ].map(([a, b, c]) => (
                <div key={a}>
                  <span>{a}</span>
                  <strong>{b}</strong>
                  <small>{c}</small>
                </div>
              ))}
            </div>
            {tab === "Analytics" || tab === "Overview" ? (
              <div className="analytics-demo">
                <div>
                  <strong>Community activity</strong>
                  <span>Illustrative data</span>
                </div>
                <div className="bars">
                  {[28, 42, 33, 58, 46, 67, 62, 81, 73, 92, 82, 100].map(
                    (n, i) => (
                      <i key={i} style={{ height: `${n}%` }} />
                    ),
                  )}
                </div>
                <p>Participation across your community journey</p>
              </div>
            ) : tab === "Knowledge" ? (
              <div className="knowledge-demo">
                <BookOpen size={25} />
                <h4>Your project, understood.</h4>
                <p>
                  Connect documentation so your community can learn with
                  context.
                </p>
                <div>
                  <FileText size={16} /> Orbit documentation <Check size={15} />
                </div>
                <div>
                  <Globe size={16} /> orbit.example <Check size={15} />
                </div>
              </div>
            ) : (
              <>
                <div className="table-heading">
                  <strong>
                    {tab === "Campaigns" ? "All campaigns" : `${tab} missions`}
                  </strong>
                  <span>Concept preview</span>
                </div>
                <div className="campaign-table">
                  {[
                    [
                      "☀",
                      "Explore the Orbit ecosystem",
                      "Learning flow",
                      "1,204",
                      "lime",
                    ],
                    [
                      "↗",
                      "Testnet explorers program",
                      "Product testing",
                      "986",
                      "blue",
                    ],
                    [
                      "✧",
                      "Community launch sprint",
                      "Community growth",
                      "656",
                      "purple",
                    ],
                  ].map(([icon, name, type, count, color]) => (
                    <div className="campaign-row" key={name}>
                      <span className={`campaign-icon ${color}`}>{icon}</span>
                      <span className="campaign-name">
                        <b>{name}</b>
                        <small>{type}</small>
                      </span>
                      <span className="status">Active</span>
                      <span className="participants">
                        <Users size={12} />
                        {count}
                      </span>
                      <ChevronDown size={13} />
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="ai-prompt">
              <span className="ai-icon">
                <Sparkles size={17} />
              </span>
              <span>
                <b>What will you build next?</b>
                <small>Turn your project docs into your next campaign.</small>
              </span>
              <span className="prompt-arrow">
                <ArrowUpRight size={17} />
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="floating-ai">
        <span className="ai-icon">
          <Sparkles size={16} />
        </span>
        <span>
          <strong>From context to campaign.</strong>
          <small>Your ideas, with an AI head start.</small>
        </span>
        <span className="done-icon">
          <CheckCheck size={16} />
        </span>
      </div>
      <div className="floating-task">
        <span className="done-icon">
          <Check size={17} />
        </span>
        <span>
          <strong>First mission completed</strong>
          <small>One more user activated.</small>
        </span>
        <span className="task-points">+50 XP</span>
      </div>
    </div>
  );
}
function Waitlist() {
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setState("loading");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(data)),
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      setState("success");
      analyticsEvent("generate_lead", { section: "waitlist" });
      form.reset();
    } catch (error) {
      setState("error");
      analyticsEvent("waitlist_error", { section: "waitlist" });
      setMessage(
        error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError")
          ? "This is taking longer than expected. Please try again shortly."
          : error instanceof Error
            ? error.message
            : "Could not save your request. Please try again.",
      );
    }
  }
  return (
    <form
      className="waitlist-form"
      onSubmit={submit}
      aria-busy={state === "loading"}
    >
      <label htmlFor="email">Work email</label>
      <div className="email-row">
        <input
          id="email"
          name="email"
          type="email"
          maxLength={254}
          required
          placeholder="you@yourproject.xyz"
          autoComplete="email"
          disabled={state === "loading" || state === "success"}
        />
        <Button disabled={state === "loading" || state === "success"}>
          {state === "loading"
            ? "Joining…"
            : state === "success"
              ? "You’re on the list"
              : "Join Waitlist"}
          {state === "loading" ? (
            <LoaderCircle
              size={17}
              className="loading-spinner"
              aria-hidden="true"
            />
          ) : state === "success" ? (
            <Check size={17} />
          ) : (
            <ArrowUpRight size={17} />
          )}
        </Button>
      </div>
      <div className="honeypot" aria-hidden="true">
        <label htmlFor="website">Leave this empty</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="consent">
        <input
          type="checkbox"
          name="consent"
          required
          disabled={state === "success" || state === "loading"}
        />
        I agree to receive Actmodo early access updates. Unsubscribe anytime.
      </label>
      <p className={`form-message ${state}`} role="status">
        {state === "loading"
          ? "Saving your place on the waitlist…"
          : state === "success"
            ? "You’re on the waitlist. We’ll be in touch when early access is ready."
            : state === "error"
              ? message
              : "No wallet needed. Just a little ambition."}
      </p>
    </form>
  );
}
export default function Landing() {
  const [menu, setMenu] = useState(false);
  const [audience, setAudience] = useState(0);
  const [compact, setCompact] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!menu) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus({ preventScroll: true });
      }
    };
    const closeOnResize = () => {
      if (window.innerWidth > 760) setMenu(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [menu]);
  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const nav = [
    ["Features", "features"],
    ["Use Cases", "use-cases"],
    ["How it works", "how-it-works"],
    ["Pricing", "pricing"],
    ["FAQ", "faq"],
  ];
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className={compact ? "header compact" : "header"}>
        <div className="container header-inner">
          <a href="#" aria-label="Actmodo home">
            <Logo seasonal adaptive />
          </a>
          <nav
            id="main-navigation"
            className={menu ? "nav open" : "nav"}
            aria-label="Main navigation"
          >
            {nav.map(([title, id]) => (
              <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>
                {title}
              </a>
            ))}
            <SolutionsMenu />
          </nav>
          <Button asChild className="header-cta">
            <a href="#waitlist">
              Join Waitlist <ArrowUpRight size={16} />
            </a>
          </Button>
          <button
            ref={menuButton}
            className="menu-toggle"
            aria-label={menu ? "Close navigation" : "Open navigation"}
            aria-expanded={menu}
            aria-controls="main-navigation"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main id="main">
        <section className="hero container">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <a className="hero-badge" href="#waitlist">
              <span className="live-dot" /> AI-native Web3 growth platform{" "}
              <span className="badge-divider" />
              <span>Early access</span>
              <ArrowUpRight size={13} />
            </a>
            <h1>
              Turn community
              <br />
              into action with AI<span className="headline-period">.</span>
            </h1>
            <p className="hero-description">
              Launch campaigns. Activate users. Test products.
              <br className="desktop-break" /> One AI-powered workspace to move
              your Web3 project forward.
            </p>
            <div className="hero-actions">
              <Button asChild>
                <a href="#waitlist">
                  Join Waitlist <ArrowUpRight size={18} />
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href="#how-it-works">
                  <span className="play-icon">▶</span> See how it works
                </a>
              </Button>
            </div>
            <TypingSlogan />
          </motion.div>
          <ProductPreview />
          <div className="audience-strip">
            <span>
              Built for the teams
              <br />
              <b>building what’s next.</b>
            </span>
            <div>
              <Command /> Web3 founders
            </div>
            <div>
              <Users /> Community teams
            </div>
            <div>
              <ChartNoAxesCombined /> Growth leaders
            </div>
            <div>
              <FlaskConical /> Product builders
            </div>
          </div>
        </section>
        <section className="problem section">
          <div className="container problem-layout">
            <div>
              <span className="section-kicker">
                Less fragmentation. More momentum.
              </span>
              <h2>
                Great communities.
                <br />
                Disconnected tools.
              </h2>
              <p>
                Campaigns in one tab. Support in another. Feedback somewhere in
                the chat. Your growth deserves a clearer path.
              </p>
            </div>
            <div className="fragment-list">
              {[
                ["Campaigns", "Built manually, again and again."],
                ["Knowledge", "Great docs. Unanswered questions."],
                ["Product testing", "Plenty of feedback. Little structure."],
                ["Engagement", "A big audience. Too few next steps."],
              ].map(([title, text], i) => (
                <div key={title}>
                  <span className="fragment-icon">
                    {
                      [
                        <Megaphone key="m" />,
                        <FileText key="f" />,
                        <FlaskConical key="t" />,
                        <Users key="u" />,
                      ][i]
                    }
                  </span>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="section container" id="features">
          <div className="section-heading centered">
            <span className="section-kicker">
              The AI operating system for Web3
            </span>
            <h2>
              One workspace.
              <br />A whole lot of forward.
            </h2>
            <p>
              Connect the dots between campaigns, community, and product.
              <br />
              Built to help your team launch, learn, test, and grow.
            </p>
          </div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, text, detail }, i) => (
              <article className="feature-card" key={title}>
                <span className={`feature-icon color-${i}`}>
                  <Icon size={23} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="feature-detail">{detail}</span>
              </article>
            ))}
          </div>
          <p className="preview-note">
            <CircleHelp size={14} /> Platform vision. Features are in
            development and will roll out over time.
          </p>
        </section>
        <section className="section workflow-section" id="how-it-works">
          <div className="container">
            <div className="section-heading">
              <span className="section-kicker">From context to community</span>
              <h2>
                Your next launch starts
                <br />
                with what you already know.
              </h2>
              <p>
                Bring your project. Let AI help with the busywork. Make it
                yours.
              </p>
            </div>
            <div className="workflow">
              {[
                [
                  "Connect your project",
                  "Add your docs, website, and product context.",
                  Globe,
                ],
                [
                  "Generate your workspace",
                  "Shape campaigns, learning paths, and community flows.",
                  Sparkles,
                ],
                [
                  "Launch and engage",
                  "Give your users a clear next action.",
                  Send,
                ],
                [
                  "Analyze and improve",
                  "Learn from completions, drop-offs, and feedback.",
                  ChartNoAxesCombined,
                ],
              ].map(([title, text, Icon], i) => {
                const I = Icon as typeof Globe;
                return (
                  <article key={String(title)}>
                    <div className="step-top">
                      <span>0{i + 1}</span>
                      <I size={21} />
                    </div>
                    <h3>{String(title)}</h3>
                    <p>{String(text)}</p>
                  </article>
                );
              })}
            </div>
            <div className="showcase">
              <div className="showcase-copy">
                <span className="section-kicker">
                  A closer look at what’s next
                </span>
                <h2>
                  One connected journey.
                  <br />
                  From curious to committed.
                </h2>
                <p>
                  Help someone discover your project, understand your product,
                  try it, and tell you what could be better.
                </p>
                <ul>
                  {[
                    "AI grounded in your project knowledge",
                    "Campaigns, education, and testing together",
                    "Built for Web3 community experiences",
                  ].map((t) => (
                    <li key={t}>
                      <Check size={17} />
                      {t}
                    </li>
                  ))}
                </ul>
                <a className="text-link" href="#waitlist">
                  Be part of the first chapter <ArrowUpRight size={17} />
                </a>
              </div>
              <div className="mini-showcase">
                <div className="assistant-card">
                  <div>
                    <span className="ai-icon">
                      <Sparkles size={18} />
                    </span>
                    <b>Orbit assistant</b>
                    <span className="tiny-badge">Concept</span>
                  </div>
                  <p className="chat-question">
                    How do I start on the testnet?
                  </p>
                  <p className="chat-answer">
                    Let’s get you set up. Start with the testnet guide, then try
                    your first transaction.
                    <small>
                      <FileText size={12} /> Based on Orbit documentation
                    </small>
                  </p>
                </div>
                <div className="phone">
                  <div className="phone-notch" />
                  <span className="phone-project">☀ Orbit community</span>
                  <h4>
                    Your next
                    <br />
                    small step.
                  </h4>
                  <p>Explore. Learn. Make an impact.</p>
                  <div className="phone-progress">
                    <span>
                      Your journey <b>1 / 3</b>
                    </span>
                    <i />
                  </div>
                  {[
                    "Meet the ecosystem",
                    "Try the testnet",
                    "Share your feedback",
                  ].map((t, i) => (
                    <div className="phone-task" key={t}>
                      <span>{i === 0 ? <Check size={12} /> : i + 1}</span>
                      <b>{t}</b>
                    </div>
                  ))}
                  <div className="phone-button">
                    Continue your journey <ArrowRight size={12} />
                  </div>
                  <small>Mini app concept preview</small>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="section container" id="use-cases">
          <div className="section-heading centered">
            <span className="section-kicker">
              Different roles. Shared momentum.
            </span>
            <h2>Built for real Web3 teams.</h2>
            <p>
              For the people behind the project, and the community moving it
              forward.
            </p>
          </div>
          <div
            className="use-case-tabs"
            role="tablist"
            aria-label="Your team role"
          >
            {audiences.map(([title], i) => (
              <button
                id={`role-${i}`}
                role="tab"
                aria-selected={audience === i}
                aria-controls="role-panel"
                key={title}
                onClick={() => setAudience(i)}
              >
                {title}
              </button>
            ))}
          </div>
          <div
            className="use-case-panel"
            id="role-panel"
            role="tabpanel"
            aria-labelledby={`role-${audience}`}
          >
            <div>
              <span className="section-kicker">
                For {audiences[audience][0].toLowerCase()}
              </span>
              <h3>{audiences[audience][1]}</h3>
              <p>{audiences[audience][2]}</p>
              <a className="text-link" href="#waitlist">
                Find your momentum <ArrowUpRight size={16} />
              </a>
            </div>
            <div className="connected-visual">
              <span>
                <FileText /> Project knowledge
              </span>
              <div className="connect-line" />
              <span className="connected-center">
                <Zap fill="currentColor" /> Actmodo
              </span>
              <div className="connect-line" />
              <span>
                <Users /> Community in action
              </span>
            </div>
          </div>
        </section>
        <section className="section why-section">
          <div className="container why-layout">
            <h2>
              Less tool-switching.
              <br />
              More things happening.
            </h2>
            <div>
              {[
                "One connected platform instead of scattered tools",
                "AI-powered from the very first step",
                "Purpose-built for Web3 teams",
                "Room to grow beyond simple quests",
              ].map((t) => (
                <p key={t}>
                  <Check size={18} />
                  {t}
                </p>
              ))}
            </div>
          </div>
        </section>
        <section className="section container" id="pricing">
          <div className="section-heading centered">
            <span className="section-kicker">A plan for your next chapter</span>
            <h2>Start small. Build momentum.</h2>
            <p>
              Planned tiers for teams at every stage. Final pricing is coming
              closer to launch.
            </p>
          </div>
          <div className="pricing-grid">
            {[
              [
                "Free",
                "Find your starting point.",
                [
                  "Explore the workspace",
                  "Try core workflows",
                  "Community resources",
                ],
              ],
              [
                "Starter",
                "Make your first moves.",
                [
                  "Campaign essentials",
                  "Guided onboarding flows",
                  "Basic engagement insights",
                ],
              ],
              [
                "Growth",
                "Connect your growth engine.",
                [
                  "Advanced AI workflows",
                  "Testing and learning tools",
                  "Deeper growth insights",
                ],
              ],
              [
                "Agency",
                "Build across projects.",
                [
                  "Multiple project workspaces",
                  "Client campaign workflows",
                  "Team collaboration",
                ],
              ],
            ].map(([name, description, items]) => (
              <article
                className={`pricing-card ${name === "Growth" ? "featured" : ""}`}
                key={String(name)}
              >
                {name === "Growth" && (
                  <span className="plan-tag">Built for momentum</span>
                )}
                <h3>{String(name)}</h3>
                <p>{String(description)}</p>
                <div className="price">
                  Coming soon<span>Planned early access tier</span>
                </div>
                <Button
                  asChild
                  variant={name === "Growth" ? "default" : "outline"}
                >
                  <a href="#waitlist">
                    Join Waitlist <ArrowUpRight size={15} />
                  </a>
                </Button>
                <ul>
                  {(items as string[]).map((t) => (
                    <li key={t}>
                      <Check size={14} />
                      {t}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="preview-note">
            Early pricing and feature availability may evolve as the product
            matures.
          </p>
        </section>
        <section className="section faq-section container" id="faq">
          <div className="section-heading">
            <span className="section-kicker">A little more context</span>
            <h2>
              Good questions.
              <br />
              Clear answers.
            </h2>
            <p>Getting to know Actmodo.</p>
          </div>
          <div className="faq-list">
            {faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus size={18} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="container final-section" id="waitlist">
          <div className="final-cta">
            <div>
              <span className="hero-badge">
                <span className="live-dot" /> For the next generation of Web3
                teams
              </span>
              <h2>
                Don’t wait.
                <br />
                Just ACT<span>.</span>
              </h2>
              <p>
                Ready to turn ideas into action?
                <br />
                Join the early access list. Let’s build what comes next.
              </p>
            </div>
            <Waitlist />
          </div>
        </section>
      </main>
      <footer className="container footer">
        <div className="footer-top">
          <div>
            <a href="#" aria-label="Actmodo home">
              <Logo seasonal />
            </a>
            <p>Turn community into action.</p>
            <span className="footer-note">
              The AI operating system for Web3.
            </span>
            <div style={{ marginTop: "14px" }}>
              <a
                href="https://sellwithboost.com"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-block" }}
              >
                <img
                  src="https://sellwithboost.com/badge/listing.svg"
                  alt="Listed on Sell With boost"
                  style={{ height: "40px", width: "auto", display: "block" }}
                />
              </a>
            </div>
          </div>
          <div className="footer-links">
            <strong>Explore</strong>
            {nav.slice(0, 3).map(([title, id]) => (
              <a key={id} href={`#${id}`}>
                {title}
              </a>
            ))}
          </div>
          <div className="footer-links">
            <strong>Stay in the loop</strong>
            <a href="/web3-campaign-management">Web3 campaign management</a>
            <a href="#waitlist">Get early access</a>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <SocialLinks />
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Actmodo. Built for what’s next.
          </span>
          <span><a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms of Service</a></span>
          <span className="footer-status">
            <span className="live-dot" /> Building in progress
          </span>
        </div>
      </footer>
    </>
  );
}
