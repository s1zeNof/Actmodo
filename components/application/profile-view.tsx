"use client";
import type { ClosureState } from "../../lib/application/account-privacy";
import { AccountPrivacyControls } from "./account-privacy-controls";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  startTransition,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Globe,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  Plus,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  User,
  Compass,
  Bug,
} from "lucide-react";
import type { AccountProfile } from "../../lib/application/data";
import { REFERRAL_MILESTONES } from "../../lib/application/referrals";
import {
  COMMON_TIMEZONES,
  PROFILE_INTERESTS,
  PROFILE_LANGUAGES,
  type ProfileInterestKey,
  type ProfileLanguageCode,
} from "../../lib/application/profile-validation";
import { BioText } from "./rich-text";
import {
  claimReferralCode,
  removeProfileAvatar,
  requestEmailChange,
  signOutAllSessions,
  updatePassword,
  updateProfile,
  updateReferralWorkspace,
  uploadProfileAvatar,
} from "../../lib/application/profile-actions";
import { signOut } from "../../lib/application/actions";
import "./profile.css";

function formatMemberDate(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function providerLabel(provider: string) {
  if (provider === "google") return "Google";
  if (provider === "discord") return "Discord";
  if (provider === "email") return "Email & password";
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function ProfileView({
  profile,
  isPlatformAdmin,
  closure,
  siteOrigin,
  pendingReferralCookie,
}: {
  closure: ClosureState;
  profile: AccountProfile;
  isPlatformAdmin: boolean;
  siteOrigin: string;
  pendingReferralCookie: string;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [language, setLanguage] = useState<ProfileLanguageCode>(
    profile.language,
  );
  const [timezone, setTimezone] = useState(profile.timezone);
  const [interests, setInterests] = useState<ProfileInterestKey[]>(
    profile.interests || [],
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [clientAvatarError, setClientAvatarError] = useState<string | null>(
    null,
  );
  const [sidebarMode, setSidebarMode] = useState<"expanded" | "compact">(
    "expanded",
  );

  const [profileState, dispatchProfile, savingProfile] = useActionState(
    updateProfile,
    {},
  );
  const [avatarState, dispatchAvatar, uploadingAvatar] = useActionState(
    uploadProfileAvatar,
    {},
  );
  const [removeState, dispatchRemove, removingAvatar] = useActionState(
    removeProfileAvatar,
    {},
  );
  const [emailState, dispatchEmail, savingEmail] = useActionState(
    requestEmailChange,
    {},
  );
  const [passwordState, dispatchPassword, savingPassword] = useActionState(
    updatePassword,
    {},
  );
  const [claimState, dispatchClaim, claimingReferral] = useActionState(
    claimReferralCode,
    {},
  );
  const [refWsState, dispatchRefWs, savingRefWs] = useActionState(
    updateReferralWorkspace,
    {},
  );
  const [copiedRef, setCopiedRef] = useState(false);

  const ownedWorkspaces = profile.workspaces.filter((ws) => ws.role === "owner");
  const referralSummary = profile.referralSummary;
  const referralHandle =
    referralSummary.username || referralSummary.referral_code || "";
  const referralUrl = referralHandle
    ? `${siteOrigin.replace(/\/+$/, "")}/r/${referralHandle}`
    : "";
  const workspaceNameById = new Map(
    profile.workspaces.map((ws) => [ws.id, ws.name]),
  );

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      window.setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      /* Clipboard unavailable in restricted contexts */
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("actmodo.sidebarMode");
      if (saved === "compact" || saved === "expanded") setSidebarMode(saved);
    } catch {
      /* Ignore storage restrictions */
    }
  }, []);

  useEffect(() => {
    if (avatarState.url) {
      setAvatarUrl(avatarState.url);
      setClientAvatarError(null);
    }
  }, [avatarState.url]);

  useEffect(() => {
    if (removeState.success) {
      setAvatarUrl(null);
    }
  }, [removeState.success]);

  const updateSidebarPreference = (next: "expanded" | "compact") => {
    setSidebarMode(next);
    try {
      window.localStorage.setItem("actmodo.sidebarMode", next);
    } catch {
      /* Ignore storage restrictions */
    }
  };

  const handleAvatarSelect = (file?: File | null) => {
    if (!file) return;
    setClientAvatarError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setClientAvatarError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setClientAvatarError("Choose an image smaller than 4 MB.");
      return;
    }
    const fd = new FormData();
    fd.set("avatar", file);
    startTransition(() => dispatchAvatar(fd));
  };

  const timezoneOptions = COMMON_TIMEZONES.includes(
    timezone as (typeof COMMON_TIMEZONES)[number],
  )
    ? [...COMMON_TIMEZONES]
    : [timezone, ...COMMON_TIMEZONES];

  const toggleInterest = (key: ProfileInterestKey) => {
    setInterests((prev) => {
      if (prev.includes(key)) return prev.filter((item) => item !== key);
      if (prev.length >= 8) return prev;
      return [...prev, key];
    });
  };

  const primaryWorkspace = profile.workspaces[0];

  return (
    <main className="a-profile-shell" id="app-content">
      <header className="a-profile-topbar">
        <div className="a-profile-topbar-left">
          <Link href="/app" aria-label="Actmodo workspaces">
            <img
              src="/brand/wordmark.svg"
              alt="Actmodo"
              width={134}
              height={34}
            />
          </Link>
        </div>
        <div className="a-profile-topbar-actions">
          {primaryWorkspace ? (
            <Link
              className="a-button secondary"
              href={`/app/w/${primaryWorkspace.id}`}
            >
              <ArrowLeft size={14} /> Back to {primaryWorkspace.name}
            </Link>
          ) : (
            <Link className="a-button secondary" href="/app">
              <ArrowLeft size={14} /> Workspaces
            </Link>
          )}
          {isPlatformAdmin && (
            <Link className="a-button secondary" href="/app/admin">
              <Shield size={14} /> Platform admin
            </Link>
          )}
        </div>
      </header>

      {!profile.migrationReady && (
        <p className="a-message error" role="status">
          Profile fields require migration 17 (
          <code>202612130002_account_profile.sql</code>) in Supabase. Apply it
          before saving username, bio, timezone, or avatar changes.
        </p>
      )}

      {/* Overview */}
      <section className="a-profile-hero" id="overview">
        <div className="a-profile-hero-banner" aria-hidden="true" />
        <div className="a-profile-hero-body">
          <div className="a-profile-hero-main">
            <div className="a-profile-avatar-lg">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} width={84} height={84} />
              ) : (
                displayName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="a-profile-hero-copy">
              <h1>{displayName}</h1>
              <span className="a-profile-handle">
                {username ? `@${username}` : profile.email}
              </span>
              {bio && (
                <p className="a-profile-bio">
                  <BioText text={bio} />
                </p>
              )}
              <div className="a-profile-badges">
                <span className="a-profile-meta-pill">
                  <CheckCircle2 size={12} /> Private Early Access
                </span>
                {isPlatformAdmin && (
                  <span className="a-profile-meta-pill">
                    <Shield size={12} /> Platform Admin
                  </span>
                )}
                <span className="a-profile-meta-pill neutral">
                  <Calendar size={12} /> Member since{" "}
                  {formatMemberDate(profile.memberSince)}
                </span>
                <span className="a-profile-meta-pill neutral">
                  <Lock size={12} /> Profile private
                </span>
              </div>
              {interests.length > 0 && (
                <div className="a-profile-interest-pills" aria-label="Interests">
                  {interests.map((key) => {
                    const found = PROFILE_INTERESTS.find((i) => i.key === key);
                    return (
                      <span key={key} className="a-interest-tag">
                        {found?.label || key}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <a className="a-button secondary" href="#personal">
            Edit profile
          </a>
        </div>
      </section>

      <div className="a-profile-layout">
        <nav className="a-profile-nav" aria-label="Profile sections">
          <a href="#personal">
            <User size={15} /> Personal info
          </a>
          <a href="#campaigns">
            <Compass size={15} /> My campaigns
          </a>
          <a href="#referrals">
            <Gift size={15} /> Invite &amp; earn
          </a>
          <a href="#workspaces">
            <Building2 size={15} /> My workspaces
          </a>
          <a href="#connected">
            <Link2 size={15} /> Connected accounts
          </a>
          <a href="#preferences">
            <Sliders size={15} /> Preferences
          </a>
          <a href="#security">
            <Shield size={15} /> Security &amp; privacy
          </a>
        </nav>

        <div className="a-profile-sections">
          {/* Personal Information */}
          <section className="a-profile-card" id="personal">
            <div className="a-profile-card-head">
              <div>
                <h2>Personal information</h2>
                <p>
                  Your personal identity across Actmodo. Plans, AI units and
                  limits stay scoped to each workspace.
                </p>
              </div>
            </div>

            <div className="a-avatar-row">
              <div
                className="a-profile-avatar-lg"
                style={{ width: 56, height: 56, fontSize: 22 }}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" width={56} height={56} />
                ) : (
                  displayName.slice(0, 1).toUpperCase()
                )}
              </div>
              <div style={{ display: "grid", gap: 6, flex: 1, minWidth: 200 }}>
                <div className="a-avatar-actions">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      handleAvatarSelect(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    className="a-button secondary"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} />{" "}
                    {uploadingAvatar ? "Uploading…" : "Upload avatar"}
                  </button>
                  {avatarUrl && (
                    <form action={dispatchRemove}>
                      <button
                        type="submit"
                        className="a-button secondary"
                        disabled={removingAvatar}
                      >
                        <Trash2 size={14} />{" "}
                        {removingAvatar ? "Removing…" : "Remove"}
                      </button>
                    </form>
                  )}
                </div>
                <span className="a-profile-hint">
                  PNG, JPEG or WebP up to 4 MB. Automatically compressed to a
                  lightweight 256×256 WebP avatar.
                </span>
                {(clientAvatarError || avatarState.error || removeState.error) && (
                  <p className="a-message error" role="status">
                    {clientAvatarError || avatarState.error || removeState.error}
                  </p>
                )}
                {(avatarState.success || removeState.success) && (
                  <p className="a-message success" role="status">
                    {avatarState.success || removeState.success}
                  </p>
                )}
              </div>
            </div>

            <form
              className="a-profile-form"
              action={dispatchProfile}
              aria-busy={savingProfile}
            >
              <div className="a-profile-grid-2">
                <label>
                  Display name
                  <input
                    name="displayName"
                    required
                    minLength={1}
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </label>
                <label>
                  Username
                  <input
                    name="username"
                    maxLength={30}
                    placeholder="e.g. alex_builder"
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                    }
                  />
                  <span className="a-profile-hint">
                    3–30 lowercase letters, numbers, hyphens or underscores.
                    Unique across Actmodo.
                  </span>
                </label>
              </div>

              <label>
                Short bio ({bio.length}/280)
                <textarea
                  name="bio"
                  rows={3}
                  maxLength={280}
                  placeholder="Founder, product tester, community builder..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </label>

              <div className="a-profile-grid-2">
                <label>
                  Language
                  <select
                    name="language"
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value as ProfileLanguageCode)
                    }
                  >
                    {PROFILE_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                  <span className="a-profile-hint">
                    Saved as your account language preference. Full localized UI
                    is planned.
                  </span>
                </label>
                <label>
                  Timezone
                  <select
                    name="timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="a-interests-picker">
                <span className="a-interests-label">
                  Interests &amp; expertise ({interests.length}/8)
                </span>
                <div className="a-interests-grid" role="group" aria-label="Interests and expertise">
                  {PROFILE_INTERESTS.map((item) => {
                    const active = interests.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={active}
                        className={`a-interest-chip ${active ? "active" : ""}`}
                        onClick={() => toggleInterest(item.key)}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
                {interests.map((key) => (
                  <input key={key} type="hidden" name="interests" value={key} />
                ))}
                <span className="a-profile-hint">
                  Helps tailor future campaign discovery and product-testing
                  matches. Private to your account by default.
                </span>
              </div>

              {profileState.error && (
                <p className="a-message error" role="status">
                  {profileState.error}
                </p>
              )}
              {profileState.success && (
                <p className="a-message success" role="status">
                  {profileState.success}
                </p>
              )}

              <div className="a-profile-actions-row">
                <button
                  type="submit"
                  className="a-button"
                  disabled={savingProfile}
                >
                  {savingProfile ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>

            <hr className="a-profile-divider" />

            <form
              className="a-profile-form"
              action={dispatchEmail}
              aria-busy={savingEmail}
            >
              <label>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Mail size={13} /> Account email
                </span>
                <input
                  type="email"
                  name="email"
                  required
                  maxLength={254}
                  defaultValue={profile.email}
                />
                <span className="a-profile-hint">
                  Sends a secure Supabase Auth confirmation link. In Private
                  Early Access, your new email must also be approved for Early
                  Access before confirming.
                </span>
              </label>
              {emailState.error && (
                <p className="a-message error" role="status">
                  {emailState.error}
                </p>
              )}
              {emailState.success && (
                <p className="a-message success" role="status">
                  {emailState.success}
                </p>
              )}
              <div className="a-profile-actions-row">
                <button
                  type="submit"
                  className="a-button secondary"
                  disabled={savingEmail}
                >
                  {savingEmail ? "Sending confirmation…" : "Request email change"}
                </button>
              </div>
            </form>
          </section>

          {/* My Campaigns & Participant Activity (P2.7b) */}
          <section className="a-profile-card" id="campaigns">
            <div className="a-profile-card-head">
              <div>
                <h2>My campaigns &amp; participation</h2>
                <p>
                  Campaigns you are testing or have completed while signed in.
                  Progress syncs across desktop and mobile automatically.
                </p>
              </div>
            </div>

            {!profile.participantActivity.available ? (
              <p className="a-profile-hint">
                Apply migration 21 (
                <code>202612140001_participant_profile.sql</code>) in Supabase
                to enable cross-device progress sync and your personal campaign
                history.
              </p>
            ) : (
              <>
                <div className="a-participant-stats">
                  <div className="a-pstat">
                    <strong>
                      {profile.participantActivity.stats.completed_campaigns}
                    </strong>
                    <span>Campaigns completed</span>
                  </div>
                  <div className="a-pstat">
                    <strong>
                      {profile.participantActivity.stats.in_progress_campaigns}
                    </strong>
                    <span>In progress</span>
                  </div>
                  <div className="a-pstat">
                    <strong>
                      {profile.participantActivity.stats.total_submissions}
                    </strong>
                    <span>Feedback submitted</span>
                  </div>
                  <div className="a-pstat">
                    <strong>
                      {profile.participantActivity.stats.bug_reports_submitted}
                    </strong>
                    <span>Bug reports</span>
                  </div>
                  <div className="a-pstat">
                    <strong>
                      {profile.participantActivity.stats.proofs_submitted}
                    </strong>
                    <span>Proofs submitted</span>
                  </div>
                </div>

                <div className="a-participant-subblock">
                  <h3>
                    In progress (
                    {profile.participantActivity.in_progress.length})
                  </h3>
                  {profile.participantActivity.in_progress.length === 0 ? (
                    <p className="a-profile-hint">
                      No campaigns in progress right now. Start any published
                      campaign while signed in to save and resume your steps
                      across devices.
                    </p>
                  ) : (
                    <div className="a-profile-ws-list">
                      {profile.participantActivity.in_progress.map((item) => {
                        const pct = item.total_steps
                          ? Math.round(
                              (item.steps_addressed / item.total_steps) * 100,
                            )
                          : 0;
                        return (
                          <div
                            className="a-profile-ws-row"
                            key={item.campaign_id}
                          >
                            <div className="a-profile-ws-copy">
                              <strong>{item.campaign_title}</strong>
                              <small>
                                {item.workspace_name} · {item.steps_addressed} /{" "}
                                {item.total_steps} steps ({pct}%)
                              </small>
                            </div>
                            <Link
                              className="a-button secondary"
                              href={`/p/${item.workspace_slug}/${item.campaign_slug}`}
                              target="_blank"
                            >
                              Continue <ArrowUpRight size={14} />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="a-participant-subblock">
                  <h3>
                    Completed history (
                    {profile.participantActivity.completed.length})
                  </h3>
                  {profile.participantActivity.completed.length === 0 ? (
                    <p className="a-profile-hint">
                      Completed campaigns and feedback submissions made while
                      signed in will appear here.
                    </p>
                  ) : (
                    <div className="a-profile-ws-list">
                      {profile.participantActivity.completed.map((item) => (
                        <div
                          className="a-profile-ws-row"
                          key={item.submission_id}
                        >
                          <div className="a-profile-ws-copy">
                            <strong>{item.campaign_title}</strong>
                            <small>
                              {item.workspace_name} · v{item.revision} ·{" "}
                              {item.completed_count}/{item.total_steps} steps ·{" "}
                              {new Date(item.created_at).toLocaleDateString(
                                "en-GB",
                                { timeZone: "UTC" },
                              )}
                            </small>
                          </div>
                          <div className="a-profile-ws-right">
                            {item.has_bug_report && (
                              <span className="a-profile-meta-pill neutral">
                                <Bug size={11} /> Bug report
                              </span>
                            )}
                            <span className="a-role-pill">
                              {item.review_status.replace("_", " ")}
                            </span>
                            {item.campaign_slug && (
                              <Link
                                className="a-button secondary"
                                href={`/p/${item.workspace_slug}/${item.campaign_slug}`}
                                target="_blank"
                              >
                                View <ArrowUpRight size={13} />
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Invite & Earn / Referrals (P2.7c) */}
          <section className="a-profile-card" id="referrals">
            <div className="a-profile-card-head">
              <div>
                <h2>Invite &amp; earn</h2>
                <p>
                  Share your personal referral link. When an invited builder
                  creates a workspace and publishes their first campaign, you
                  earn <strong>+5 bonus AI units</strong> and they unlock{" "}
                  <strong>+3 welcome AI units</strong>.
                </p>
              </div>
              {referralSummary.available && (
                <span className="a-profile-meta-pill">
                  <Sparkles size={12} /> +{referralSummary.ai_units_earned} AI
                  units earned
                </span>
              )}
            </div>

            {!referralSummary.available ? (
              <p className="a-profile-hint">
                Apply migration 22 (
                <code>202612140002_referral_program.sql</code>) in Supabase to
                activate referral links, activation tracking, and bonus AI unit
                rewards.
              </p>
            ) : (
              <>
                <div className="a-ref-link-box">
                  <div className="a-ref-link-copy">
                    <span className="a-interests-label">
                      Your personal referral link
                    </span>
                    <div className="a-ref-url-row">
                      <code className="a-ref-url">{referralUrl}</code>
                      <button
                        type="button"
                        className="a-button"
                        onClick={handleCopyReferral}
                      >
                        {copiedRef ? (
                          <>
                            <Check size={14} /> Copied
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Copy link
                          </>
                        )}
                      </button>
                    </div>
                    <span className="a-profile-hint">
                      {referralSummary.username &&
                      referralSummary.referral_code &&
                      referralSummary.username !== referralSummary.referral_code
                        ? `Code: ${referralSummary.referral_code} (both /r/${referralSummary.username} and /r/${referralSummary.referral_code} work). Rewards unlock only after an invited builder publishes a real campaign.`
                        : `Code: ${referralSummary.referral_code}. Rewards unlock only after an invited builder publishes a real campaign — never on signup alone.`}
                    </span>
                  </div>
                </div>

                <div className="a-participant-stats">
                  <div className="a-pstat">
                    <strong>{referralSummary.clicks}</strong>
                    <span>Link clicks</span>
                  </div>
                  <div className="a-pstat">
                    <strong>{referralSummary.registered_count}</strong>
                    <span>Registered</span>
                  </div>
                  <div className="a-pstat">
                    <strong>{referralSummary.activated_count}</strong>
                    <span>Activated</span>
                  </div>
                  <div className="a-pstat">
                    <strong>+{referralSummary.ai_units_earned}</strong>
                    <span>Bonus AI units</span>
                  </div>
                </div>

                <div className="a-participant-subblock">
                  <h3>Activation milestones</h3>
                  <div className="a-ref-milestones">
                    {REFERRAL_MILESTONES.map((milestone) => {
                      const unlocked =
                        referralSummary.activated_count >= milestone.target;
                      const pct = Math.min(
                        100,
                        Math.round(
                          (referralSummary.activated_count / milestone.target) *
                            100,
                        ),
                      );
                      return (
                        <div
                          key={milestone.target}
                          className={`a-ref-milestone ${unlocked ? "unlocked" : ""}`}
                        >
                          <div className="a-ref-milestone-head">
                            <strong>
                              {milestone.target}{" "}
                              {milestone.target === 1
                                ? "activated referral"
                                : "activated referrals"}
                            </strong>
                            <span className="a-role-pill">
                              {unlocked
                                ? "Unlocked"
                                : `${Math.min(referralSummary.activated_count, milestone.target)}/${milestone.target}`}
                            </span>
                          </div>
                          <span className="a-profile-hint">
                            {milestone.reward}
                          </span>
                          <div className="a-ref-bar" aria-hidden="true">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <hr className="a-profile-divider" />

                <div className="a-participant-subblock">
                  <h3>Reward destination workspace</h3>
                  {ownedWorkspaces.length > 0 ? (
                    <form
                      className="a-profile-form"
                      action={dispatchRefWs}
                      aria-busy={savingRefWs}
                    >
                      <div className="a-ref-inline-form">
                        <label style={{ flex: 1, minWidth: 220 }}>
                          Target owned workspace
                          <select
                            name="workspaceId"
                            defaultValue={
                              referralSummary.referral_workspace_id ||
                              ownedWorkspaces[0].id
                            }
                          >
                            {ownedWorkspaces.map((ws) => (
                              <option key={ws.id} value={ws.id}>
                                {ws.name} ({ws.slug})
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="submit"
                          className="a-button secondary"
                          disabled={savingRefWs}
                        >
                          {savingRefWs ? "Saving…" : "Save destination"}
                        </button>
                      </div>
                      <span className="a-profile-hint">
                        Bonus AI units are one-time grants added to this single
                        active workspace you own — they do not change your
                        monthly plan limits across other workspaces.
                      </span>
                      {refWsState.error && (
                        <p className="a-message error" role="status">
                          {refWsState.error}
                        </p>
                      )}
                      {refWsState.success && (
                        <p className="a-message success" role="status">
                          {refWsState.success}
                        </p>
                      )}
                    </form>
                  ) : (
                    <div className="a-privacy-box">
                      <strong>No owned workspace yet</strong>
                      <p>
                        Bonus AI units are granted to a workspace you own.
                        Create a workspace first so future referral rewards can
                        be delivered automatically.
                      </p>
                      <div className="a-profile-actions-row" style={{ marginTop: 4 }}>
                        <Link className="a-button secondary" href="/app/onboarding">
                          <Plus size={14} /> Create workspace
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div className="a-participant-subblock">
                  <h3>Reward history ({referralSummary.rewards.length})</h3>
                  {referralSummary.rewards.length === 0 ? (
                    <p className="a-profile-hint">
                      No bonus AI units awarded yet. Rewards appear here
                      automatically when an invited builder publishes their
                      first campaign.
                    </p>
                  ) : (
                    <div className="a-profile-ws-list">
                      {referralSummary.rewards.map((reward) => (
                        <div className="a-profile-ws-row" key={reward.id}>
                          <div className="a-profile-ws-copy">
                            <strong>{reward.label}</strong>
                            <small>
                              {(reward.workspace_id &&
                                workspaceNameById.get(reward.workspace_id)) ||
                                "Workspace"}{" "}
                              ·{" "}
                              {new Date(reward.created_at).toLocaleDateString(
                                "en-GB",
                                { timeZone: "UTC" },
                              )}
                            </small>
                          </div>
                          <span className="a-profile-meta-pill">
                            +{reward.ai_units} AI units
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <hr className="a-profile-divider" />

                <div className="a-participant-subblock">
                  <h3>Invited by someone?</h3>
                  {referralSummary.invited_by_code ? (
                    <div className="a-privacy-box">
                      <strong>
                        Linked referral code:{" "}
                        <code>{referralSummary.invited_by_code}</code>
                      </strong>
                      <p>
                        {referralSummary.invited_status === "activated"
                          ? "Status: Activated — your +3 welcome AI units bonus has been unlocked."
                          : "Status: Registered — publish your first campaign in a workspace you own to unlock +3 welcome AI units for your workspace (and +5 for your inviter)."}
                      </p>
                    </div>
                  ) : (
                    <form
                      className="a-profile-form"
                      action={dispatchClaim}
                      aria-busy={claimingReferral}
                    >
                      <div className="a-ref-inline-form">
                        <label style={{ flex: 1, minWidth: 220 }}>
                          Referral code
                          <input
                            name="referralCode"
                            maxLength={30}
                            defaultValue={pendingReferralCookie}
                            placeholder="e.g. alex_builder or 8a4f2c9b10"
                          />
                        </label>
                        <button
                          type="submit"
                          className="a-button secondary"
                          disabled={claimingReferral}
                        >
                          {claimingReferral ? "Applying…" : "Apply code"}
                        </button>
                      </div>
                      <span className="a-profile-hint">
                        Can be applied once before you publish your first
                        campaign. Self-referrals are not allowed.
                      </span>
                      {claimState.error && (
                        <p className="a-message error" role="status">
                          {claimState.error}
                        </p>
                      )}
                      {claimState.success && (
                        <p className="a-message success" role="status">
                          {claimState.success}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              </>
            )}
          </section>

          {/* My Workspaces */}
          <section className="a-profile-card" id="workspaces">
            <div className="a-profile-card-head">
              <div>
                <h2>My workspaces ({profile.workspaces.length})</h2>
                <p>
                  Workspaces you belong to. Billing plans, AI request allowances
                  and campaign quotas are managed per workspace.
                </p>
              </div>
              <div className="a-profile-actions-row">
                <Link className="a-button secondary" href="/app/invitations">
                  Invitations
                </Link>
                <Link className="a-button" href="/app/onboarding">
                  <Plus size={14} /> Create workspace
                </Link>
              </div>
            </div>

            {profile.workspaces.length === 0 ? (
              <p className="a-profile-hint">
                You are not a member of any workspace yet. Create one or accept
                an invitation.
              </p>
            ) : (
              <div className="a-profile-ws-list">
                {profile.workspaces.map((ws) => (
                  <div className="a-profile-ws-row" key={ws.id}>
                    <div className="a-profile-ws-left">
                      <span className="a-workspace-avatar">
                        {ws.logo_url ? (
                          <img src={ws.logo_url} alt="" width={36} height={36} />
                        ) : (
                          ws.name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <div className="a-profile-ws-copy">
                        <strong>{ws.name}</strong>
                        <small>
                          {ws.slug} · plan: {ws.plan_key}
                        </small>
                      </div>
                    </div>
                    <div className="a-profile-ws-right">
                      <span className="a-role-pill">{ws.role}</span>
                      <Link
                        className="a-button secondary"
                        href={`/app/w/${ws.id}`}
                      >
                        Open <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Connected Accounts */}
          <section className="a-profile-card" id="connected">
            <div className="a-profile-card-head">
              <div>
                <h2>Connected accounts</h2>
                <p>
                  Authentication providers currently linked to your single
                  Actmodo account.
                </p>
              </div>
            </div>

            <div className="a-identity-list">
              {profile.identities.length > 0 ? (
                profile.identities.map((identity) => (
                  <div className="a-identity-row" key={identity.id}>
                    <div className="a-identity-provider">
                      <Globe size={15} />
                      <span>{providerLabel(identity.provider)}</span>
                    </div>
                    <span className="a-identity-meta">
                      Connected
                      {identity.created_at
                        ? ` · ${formatMemberDate(identity.created_at)}`
                        : ""}
                    </span>
                  </div>
                ))
              ) : (
                <div className="a-identity-row">
                  <div className="a-identity-provider">
                    <Mail size={15} />
                    <span>Email authentication</span>
                  </div>
                  <span className="a-identity-meta">{profile.email}</span>
                </div>
              )}
            </div>
            <p className="a-profile-hint">
              Self-service linking or unlinking of additional OAuth identities
              will be added once multi-provider verification flows are enabled.
            </p>
          </section>

          {/* Preferences */}
          <section className="a-profile-card" id="preferences">
            <div className="a-profile-card-head">
              <div>
                <h2>Preferences</h2>
                <p>
                  Interface behavior stored for your browser, alongside your
                  profile language and timezone above.
                </p>
              </div>
            </div>

            <div className="a-privacy-box">
              <strong>Sidebar layout</strong>
              <p>
                Choose whether the workspace sidebar stays fully expanded or
                collapses to icons and expands smoothly on hover.
              </p>
              <div
                className="a-pref-toggle"
                role="group"
                aria-label="Sidebar layout"
                style={{ maxWidth: 280, marginTop: 6 }}
              >
                <button
                  type="button"
                  className={sidebarMode === "expanded" ? "active" : ""}
                  aria-pressed={sidebarMode === "expanded"}
                  onClick={() => updateSidebarPreference("expanded")}
                >
                  Expanded
                </button>
                <button
                  type="button"
                  className={sidebarMode === "compact" ? "active" : ""}
                  aria-pressed={sidebarMode === "compact"}
                  onClick={() => updateSidebarPreference("compact")}
                >
                  Icons (hover)
                </button>
              </div>
            </div>
          </section>

          {/* Security & Privacy */}
          <section className="a-profile-card" id="security">
            <div className="a-profile-card-head">
              <div>
                <h2>Security &amp; privacy</h2>
                <p>
                  Manage your password, active sessions, and personal data
                  boundaries.
                </p>
              </div>
            </div>

            {profile.hasPasswordAuth && (
              <form
                className="a-profile-form"
                action={dispatchPassword}
                aria-busy={savingPassword}
              >
                <div className="a-profile-grid-2">
                  <label>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <KeyRound size={13} /> New password
                    </span>
                    <input
                      type="password"
                      name="password"
                      minLength={10}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="At least 10 characters"
                      required
                    />
                  </label>
                  <label>
                    Confirm new password
                    <input
                      type="password"
                      name="confirmPassword"
                      minLength={10}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Repeat new password"
                      required
                    />
                  </label>
                </div>
                {passwordState.error && (
                  <p className="a-message error" role="status">
                    {passwordState.error}
                  </p>
                )}
                {passwordState.success && (
                  <p className="a-message success" role="status">
                    {passwordState.success}
                  </p>
                )}
                <div className="a-profile-actions-row">
                  <button
                    type="submit"
                    className="a-button secondary"
                    disabled={savingPassword}
                  >
                    {savingPassword ? "Updating…" : "Update password"}
                  </button>
                </div>
              </form>
            )}

            <hr className="a-profile-divider" />

            <div className="a-privacy-box">
              <strong>Sessions</strong>
              <p>
                {profile.lastSignInAt
                  ? `Last sign-in: ${new Date(profile.lastSignInAt).toUTCString()}`
                  : "Active authenticated session."}
              </p>
              <div className="a-profile-actions-row" style={{ marginTop: 6 }}>
                <form action={signOut}>
                  <button type="submit" className="a-button secondary">
                    <LogOut size={14} /> Sign out this device
                  </button>
                </form>
                <form action={signOutAllSessions}>
                  <button type="submit" className="a-button secondary">
                    <LogOut size={14} /> Sign out all sessions
                  </button>
                </form>
              </div>
            </div>

            <AccountPrivacyControls closure={closure} />
          </section>
        </div>
      </div>
    </main>
  );
}
