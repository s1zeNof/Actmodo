"use client";
import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  ContactRound,
  FolderKanban,
  Megaphone,
  BookOpen,
  Users,
  Settings,
  Search,
  Bell,
  ChevronDown,
  Menu,
  X,
  LockKeyhole,
  ArrowUpRight,
  Sparkles,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  Plus,
  User,
  Building2,
  Shield,
} from "lucide-react";
import type { Workspace, Project, Event } from "../../lib/application/data";
import { signOut } from "../../lib/application/actions";
import { plannedModules } from "../../lib/application/modules";
export function AppShell({
  children,
  workspaces,
  current,
  projects,
  events,
  name,
  username = null,
  avatarUrl = null,
  aiQuota = null,
  preview = false,
  platformAdmin = false,
}: {
  children: React.ReactNode;
  workspaces: Workspace[];
  current: Workspace;
  projects: Project[];
  events: Event[];
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
  aiQuota?: {
    limit: number;
    used: number | null;
    remaining: number | null;
    featureEnabled: boolean;
  } | null;
  preview?: boolean;
  platformAdmin?: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const wsRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const [sidebarMode, setSidebarMode] = useState<"expanded" | "compact">(
    "expanded",
  );
  const [query, setQuery] = useState("");
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("actmodo.sidebarMode");
      if (saved === "compact" || saved === "expanded") setSidebarMode(saved);
    } catch {
      /* Ignore storage access restrictions. */
    }
  }, []);
  const updateSidebarMode = (next: "expanded" | "compact") => {
    setSidebarMode(next);
    try {
      window.localStorage.setItem("actmodo.sidebarMode", next);
    } catch {
      /* Ignore storage access restrictions. */
    }
  };
  const search = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const base = `/app/w/${current.id}`;
  const navigation = [
    { title: "Overview", suffix: "", icon: LayoutDashboard },
    { title: "Projects", suffix: "/projects", icon: FolderKanban },
    { title: "Campaigns", suffix: "/campaigns", icon: Megaphone },
    { title: "Audience", suffix: "/audience", icon: ContactRound },
    { title: "Insights", suffix: "/insights", icon: BarChart3 },
    { title: "Knowledge", suffix: "/knowledge", icon: BookOpen },
    { title: "Team", suffix: "/team", icon: Users },
    { title: "Settings", suffix: "/settings", icon: Settings },
  ];
  const results = [
    ...navigation.map((n) => ({ title: n.title, href: base + n.suffix })),
    ...projects.map((p) => ({
      title: p.name,
      href: `${base}/projects/${p.id}`,
    })),
  ].filter((r) => r.title.toLowerCase().includes(query.toLowerCase()));
  useEffect(() => {
    if (!wsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) {
        setWsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setWsOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [wsOpen]);
  useEffect(() => {
    if (!userMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setUserMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [userMenuOpen]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuToggle.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <div
      className={`a-shell ${sidebarMode === "compact" ? "compact-sidebar" : ""}`}
    >
      {open && (
        <button
          aria-label="Close sidebar"
          className="a-overlay"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        id="workspace-navigation"
        className={`a-sidebar ${open ? "open" : ""}`}
      >
        <div className="a-sidebar-head">
          <Link className="a-brand" href={preview ? "/app/preview" : "/app"}>
            <img
              src="/brand/wordmark.svg"
              alt="Actmodo"
              width={145}
              height={39}
              className="a-brand-full"
            />
            <img
              src="/brand/icon.svg"
              alt="Actmodo"
              width={32}
              height={32}
              className="a-brand-icon-only"
            />
          </Link>
          <button
            type="button"
            className="a-icon-button a-sidebar-pin"
            title={
              sidebarMode === "compact"
                ? "Keep sidebar expanded"
                : "Auto-collapse sidebar to icons"
            }
            aria-label={
              sidebarMode === "compact"
                ? "Keep sidebar expanded"
                : "Auto-collapse sidebar to icons"
            }
            onClick={() =>
              updateSidebarMode(
                sidebarMode === "compact" ? "expanded" : "compact",
              )
            }
          >
            {sidebarMode === "compact" ? (
              <PanelLeftOpen size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )}
          </button>
        </div>
        <div className="a-workspace-switcher" ref={wsRef}>
          <button
            type="button"
            className={`a-workspace-select ${wsOpen ? "open" : ""}`}
            aria-label="Switch workspace"
            aria-haspopup="listbox"
            aria-expanded={wsOpen}
            disabled={preview}
            onClick={() => setWsOpen((prev) => !prev)}
          >
            <span className="a-workspace-avatar">
              {preview ? (
                <LockKeyhole size={18} />
              ) : current.logo_url ? (
                <img src={current.logo_url} alt="" width={36} height={36} />
              ) : (
                current.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <span className="a-workspace-meta">
              <small>Workspace</small>
              <strong className="a-workspace-name">{current.name}</strong>
            </span>
            <ChevronDown
              size={14}
              className={`a-workspace-chevron ${wsOpen ? "open" : ""}`}
            />
          </button>
          {wsOpen && !preview && (
            <div
              className="a-workspace-menu"
              role="listbox"
              aria-label="Workspaces"
            >
              <span className="a-workspace-menu-title">Switch workspace</span>
              <div className="a-workspace-menu-list">
                {workspaces.map((w) => {
                  const active = w.id === current.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`a-workspace-option ${active ? "active" : ""}`}
                      onClick={() => {
                        setWsOpen(false);
                        setOpen(false);
                        if (!active) {
                          window.dispatchEvent(new Event("actmodo:nav-start"));
                          router.push(`/app/w/${w.id}`);
                        }
                      }}
                    >
                      <span className="a-workspace-option-avatar">
                        {w.logo_url ? (
                          <img src={w.logo_url} alt="" width={26} height={26} />
                        ) : (
                          w.name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <span className="a-workspace-option-copy">
                        <strong>{w.name}</strong>
                        <small>{w.slug}</small>
                      </span>
                      {active && (
                        <Check size={14} className="a-workspace-check" />
                      )}
                    </button>
                  );
                })}
              </div>
              <Link
                href="/app"
                className="a-workspace-menu-footer"
                onClick={() => {
                  setWsOpen(false);
                  setOpen(false);
                }}
              >
                <Plus size={13} /> All workspaces / Create new
              </Link>
            </div>
          )}
        </div>
        <span className="a-nav-label">Your workspace</span>
        <nav aria-label="Workspace navigation">
          {navigation.map(({ title, suffix, icon: Icon }) =>
            preview ? (
              <span
                key={title}
                title={title}
                className={`a-nav-item ${title === "Overview" ? "active" : "disabled"}`}
                aria-disabled={title !== "Overview"}
              >
                <Icon size={18} />
                <span className="a-nav-text">{title}</span>
                {title !== "Overview" && (
                  <LockKeyhole size={12} className="a-nav-text" />
                )}
              </span>
            ) : (
              <Link
                onClick={() => setOpen(false)}
                title={title}
                className={`a-nav-item ${path === base + suffix || (suffix !== "" && path.startsWith(base + suffix + "/")) ? "active" : ""}`}
                key={title}
                href={base + suffix}
              >
                <Icon size={18} />
                <span className="a-nav-text">{title}</span>
              </Link>
            ),
          )}
        </nav>
        <span className="a-nav-label a-future-label">The next chapter</span>
        <div className="a-planned-nav">
          {plannedModules.map((n) => (
            <span
              className="a-nav-item disabled"
              key={n.key}
              title={n.name}
              aria-disabled="true"
            >
              <Sparkles size={16} />
              <span className="a-nav-text">{n.name}</span>
              <small className="a-nav-text">Planned</small>
            </span>
          ))}
        </div>
        <div className="a-sidebar-bottom">
          {!preview && (
            <div className="a-sidebar-user-wrap" ref={userMenuRef}>
              <button
                type="button"
                className={`a-sidebar-user-btn ${userMenuOpen ? "open" : ""}`}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                aria-label="Open account menu"
                onClick={() => setUserMenuOpen((prev) => !prev)}
              >
                <span className="a-user-avatar a-user-avatar-sm">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="" width={30} height={30} />
                  ) : (
                    name.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="a-sidebar-user-meta">
                  <strong>{name}</strong>
                  <small>{username ? `@${username}` : "Account profile"}</small>
                </span>
                <ChevronDown
                  size={14}
                  className={`a-workspace-chevron ${userMenuOpen ? "open" : ""}`}
                />
              </button>
              {userMenuOpen && (
                <div className="a-user-menu" role="menu" aria-label="Account">
                  <Link
                    href="/app/profile"
                    role="menuitem"
                    className="a-user-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setOpen(false);
                    }}
                  >
                    <User size={14} /> My profile
                  </Link>
                  <Link
                    href="/app/profile#security"
                    role="menuitem"
                    className="a-user-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setOpen(false);
                    }}
                  >
                    <Settings size={14} /> Account settings
                  </Link>
                  <Link
                    href="/app"
                    role="menuitem"
                    className="a-user-menu-item"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setOpen(false);
                    }}
                  >
                    <Building2 size={14} /> My workspaces
                  </Link>
                  {platformAdmin && (
                    <Link
                      href="/app/admin"
                      role="menuitem"
                      className="a-user-menu-item"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setOpen(false);
                      }}
                    >
                      <Shield size={14} /> Platform admin
                    </Link>
                  )}
                  <form action={signOut} className="a-user-menu-signout">
                    <button type="submit" className="a-user-menu-item danger">
                      <LogOut size={14} /> Sign out
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
          <div className="a-sidebar-bottom-copy">
            <span className="a-small-badge">Private Early Access</span>
            <p>Activate. Create. Transform.</p>
            <a href="mailto:hello@actmodo.xyz">
              Share feedback <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
      </aside>
      <div className="a-main">
        <header className="a-topbar">
          <div className="a-breadcrumb">
            <button
              ref={menuToggle}
              className="a-icon-button a-mobile-toggle"
              aria-label={open ? "Close workspace menu" : "Open workspace menu"}
              aria-expanded={open}
              aria-controls="workspace-navigation"
              onClick={() => setOpen(!open)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span>Workspace</span>
            <span>/</span>
            <strong>
              {preview
                ? "Design preview"
                : navigation.find(
                    (n) =>
                      path === base + n.suffix ||
                      (n.suffix !== "" &&
                        path.startsWith(`${base}${n.suffix}/`)),
                  )?.title || "Project"}
            </strong>
          </div>
          <div className="a-topbar-actions">
            <button
              className="a-search-button"
              onClick={() => {
                setQuery("");
                search.current?.showModal();
                searchInput.current?.focus();
              }}
              aria-label="Search projects and pages"
            >
              <Search size={16} />
              <span>Search your workspace</span>
            </button>
            {!preview && aiQuota && (
              <details className="a-popover">
                <summary
                  className={`a-ai-quota-pill ${aiQuota.remaining === 0 || !aiQuota.featureEnabled ? "depleted" : ""}`}
                  aria-label="Workspace AI request allowance"
                  title="Workspace AI units"
                >
                  <Sparkles size={13} />
                  <span>
                    {aiQuota.remaining !== null
                      ? `${aiQuota.remaining} / ${aiQuota.limit} AI`
                      : `${aiQuota.limit} AI`}
                  </span>
                </summary>
                <div className="a-popover-content">
                  <strong>Workspace AI units</strong>
                  {aiQuota.remaining !== null ? (
                    <p>
                      <strong>{aiQuota.remaining}</strong> remaining of{" "}
                      <strong>{aiQuota.limit}</strong> total ({aiQuota.used}{" "}
                      used).
                    </p>
                  ) : (
                    <p>
                      Workspace allowance: <strong>{aiQuota.limit}</strong> AI
                      units.
                    </p>
                  )}
                  <p>
                    Used when generating or refining campaign drafts. Failed
                    provider attempts are refunded automatically.
                  </p>
                  {!aiQuota.featureEnabled && (
                    <p>AI drafting is currently disabled for this workspace.</p>
                  )}
                  <Link href={`${base}/campaigns`}>Open Campaign Builder</Link>
                </div>
              </details>
            )}
            <details className="a-popover">
              <summary aria-label="Recent workspace activity">
                <Bell size={19} />
              </summary>
              <div className="a-popover-content">
                <strong>Recent activity</strong>
                {events.length ? (
                  events.slice(0, 5).map((e) => (
                    <p key={e.id}>
                      {e.event_type.replaceAll(".", " ")}
                      <small>
                        {new Date(e.created_at).toLocaleDateString("en-GB", {
                          timeZone: "UTC",
                        })}
                      </small>
                    </p>
                  ))
                ) : (
                  <p>No workspace activity yet.</p>
                )}
              </div>
            </details>
            <details className="a-popover">
              <summary aria-label="Account menu">
                <span className="a-user-avatar">
                  {preview ? (
                    "P"
                  ) : avatarUrl ? (
                    <img src={avatarUrl} alt="" width={34} height={34} />
                  ) : (
                    name.slice(0, 1).toUpperCase()
                  )}
                </span>
              </summary>
              <div className="a-popover-content">
                <strong>{name}</strong>
                <p>
                  {preview
                    ? "Local layout preview. No account session."
                    : username
                      ? `@${username} · Private Early Access`
                      : "Private Early Access"}
                </p>
                <div className="a-account-pref">
                  <small>Sidebar layout</small>
                  <div className="a-pref-toggle" role="group" aria-label="Sidebar layout">
                    <button
                      type="button"
                      className={sidebarMode === "expanded" ? "active" : ""}
                      aria-pressed={sidebarMode === "expanded"}
                      onClick={() => updateSidebarMode("expanded")}
                    >
                      Expanded
                    </button>
                    <button
                      type="button"
                      className={sidebarMode === "compact" ? "active" : ""}
                      aria-pressed={sidebarMode === "compact"}
                      onClick={() => updateSidebarMode("compact")}
                    >
                      Icons (hover)
                    </button>
                  </div>
                </div>
                {preview ? (
                  <Link href="/">Back to website</Link>
                ) : (
                  <>
                    <Link href="/app/profile">My profile</Link>
                    <Link href="/app/profile#security">Account settings</Link>
                    <Link href="/app">My workspaces</Link>
                    <Link href="/app/invitations">Your invitations</Link>
                    {platformAdmin && (
                      <Link href="/app/admin">Platform administration</Link>
                    )}
                    <form action={signOut}>
                      <button className="a-button secondary">
                        <LogOut size={14} />
                        Sign out
                      </button>
                    </form>
                  </>
                )}
              </div>
            </details>
          </div>
        </header>
        {preview && (
          <div className="a-preview-banner">
            <LockKeyhole size={14} />
            <strong>Local design preview</strong> No backend connection, account
            or saved data. Editing is disabled.
          </div>
        )}
        <main className="a-content" id="app-content">
          {children}
        </main>
      </div>
      <dialog
        className="a-search-dialog"
        ref={search}
        onClick={(e) => {
          if (e.target === search.current) search.current.close();
        }}
      >
        <div>
          <div className="a-dialog-heading">
            <Search size={19} />
            <input
              ref={searchInput}
              aria-label="Find a project or page"
              placeholder="Find a project or page…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              className="a-icon-button"
              aria-label="Close search"
              onClick={() => search.current?.close()}
            >
              <X size={19} />
            </button>
          </div>
          <p>Search covers available projects and workspace pages.</p>
          {preview ? (
            <p>No connected workspace to search.</p>
          ) : results.length ? (
            results.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                onClick={() => search.current?.close()}
              >
                {r.title}
                <ArrowUpRight size={15} />
              </Link>
            ))
          ) : (
            <p>No matching projects or pages.</p>
          )}
        </div>
      </dialog>
    </div>
  );
}
