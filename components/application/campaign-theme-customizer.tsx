"use client";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  startTransition,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  BANNER_GRADIENTS,
  BANNER_STYLES,
  FONT_PAIRS,
  RADIUS_MODES,
  SURFACE_STYLES,
  THEME_PRESETS,
  normalizeCampaignTheme,
  type BannerGradient,
  type BannerStyle,
  type CampaignTheme,
  type FontPair,
  type RadiusMode,
  type SurfaceStyle,
  type ThemePresetId,
} from "../../lib/application/campaign-theme";
import {
  saveCampaignTheme,
  saveWorkspaceBrandKit,
  uploadCampaignBanner,
} from "../../lib/application/theme-actions";
import "./campaign-theme-customizer.css";

export function CampaignThemeCustomizer({
  workspaceId,
  campaignId,
  theme,
  onChange,
  workspaceBrandKit,
  canEdit,
  canManageBrandKit,
  onSaved,
  bannerControlMode = "sliders",
  onBannerControlModeChange,
}: {
  workspaceId: string;
  campaignId: string;
  theme: CampaignTheme;
  onChange: (next: CampaignTheme) => void;
  workspaceBrandKit?: Record<string, unknown> | null;
  canEdit: boolean;
  canManageBrandKit: boolean;
  onSaved?: () => void;
  bannerControlMode?: "sliders" | "preview";
  onBannerControlModeChange?: (mode: "sliders" | "preview") => void;
}) {
  const [saveState, dispatchSave, saving] = useActionState(
    saveCampaignTheme,
    {},
  );
  const [kitState, dispatchKit, savingKit] = useActionState(
    saveWorkspaceBrandKit,
    {},
  );
  const [bannerState, dispatchBanner, uploadingBanner] = useActionState(
    uploadCampaignBanner,
    {},
  );
  const [clientBannerError, setClientBannerError] = useState<string | null>(
    null,
  );
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const lastUploadedUrl = useRef<string | undefined>(undefined);

  const lastSavedSuccess = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (saveState.success && saveState.success !== lastSavedSuccess.current) {
      lastSavedSuccess.current = saveState.success;
      onSaved?.();
    }
  }, [saveState.success, onSaved]);

  useEffect(() => {
    if (bannerState.url && bannerState.url !== lastUploadedUrl.current) {
      lastUploadedUrl.current = bannerState.url;
      setClientBannerError(null);
      onChange({
        ...theme,
        bannerStyle: "image",
        bannerImageUrl: bannerState.url,
        bannerPositionX: 50,
        bannerPositionY: 50,
        bannerZoom: 100,
      });
    }
  }, [bannerState.url, onChange, theme]);

  const handleBannerFile = (file?: File | null) => {
    if (!file) return;
    setClientBannerError(null);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setClientBannerError("Choose a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setClientBannerError("Choose an image smaller than 4 MB.");
      return;
    }
    const fd = new FormData();
    fd.set("workspaceId", workspaceId);
    fd.set("banner", file);
    startTransition(() => dispatchBanner(fd));
  };

  const update = (patch: Partial<CampaignTheme>) =>
    onChange({ ...theme, ...patch });

  const moveItem = <T,>(list: T[], index: number, delta: -1 | 1): T[] => {
    const target = index + delta;
    if (target < 0 || target >= list.length) return list;
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    return next;
  };

  const applyPreset = (presetId: ThemePresetId) => {
    const preset = THEME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onChange({
      ...theme,
      ...preset.values,
    });
  };

  const hasBrandKit = Boolean(
    workspaceBrandKit && Object.keys(workspaceBrandKit).length > 0,
  );

  const submitSave = () => {
    const fd = new FormData();
    fd.set("workspaceId", workspaceId);
    fd.set("campaignId", campaignId);
    fd.set("themeJson", JSON.stringify(theme));
    startTransition(() => dispatchSave(fd));
  };

  const submitBrandKit = () => {
    const fd = new FormData();
    fd.set("workspaceId", workspaceId);
    fd.set("themeJson", JSON.stringify(theme));
    startTransition(() => dispatchKit(fd));
  };

  return (
    <section className="a-card a-theme-customizer">
      <div className="a-card-heading">
        <div>
          <h2>
            <Palette size={17} /> Page design &amp; themes
          </h2>
          <p>
            Customize how your public campaign page looks. Changes update Live
            preview immediately and go live when you publish.
          </p>
        </div>
      </div>

      <div className="a-preset-grid" role="group" aria-label="Theme presets">
        {THEME_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={!canEdit}
            aria-pressed={theme.preset === preset.id}
            className={`a-preset-card ${theme.preset === preset.id ? "active" : ""}`}
            onClick={() => applyPreset(preset.id)}
          >
            <span className="a-preset-swatches" aria-hidden="true">
              <i style={{ background: preset.values.backgroundColor }} />
              <i style={{ background: preset.values.cardColor }} />
              <i style={{ background: preset.values.accentColor }} />
            </span>
            <strong>{preset.name}</strong>
            <small>{preset.tagline}</small>
          </button>
        ))}
      </div>

      {canEdit && (
        <div className="a-theme-sections">
          <details open>
            <summary>Colors, fonts &amp; surface</summary>
            <div className="a-theme-grid">
              <label className="a-color-field">
                Accent
                <div>
                  <input
                    type="color"
                    value={theme.accentColor}
                    onChange={(e) => update({ accentColor: e.target.value })}
                  />
                  <span>{theme.accentColor}</span>
                </div>
              </label>
              <label className="a-color-field">
                Background
                <div>
                  <input
                    type="color"
                    value={theme.backgroundColor}
                    onChange={(e) =>
                      update({ backgroundColor: e.target.value })
                    }
                  />
                  <span>{theme.backgroundColor}</span>
                </div>
              </label>
              <label className="a-color-field">
                Card surface
                <div>
                  <input
                    type="color"
                    value={theme.cardColor}
                    onChange={(e) => update({ cardColor: e.target.value })}
                  />
                  <span>{theme.cardColor}</span>
                </div>
              </label>
              <label className="a-color-field">
                Text
                <div>
                  <input
                    type="color"
                    value={theme.textColor}
                    onChange={(e) => update({ textColor: e.target.value })}
                  />
                  <span>{theme.textColor}</span>
                </div>
              </label>
              <label>
                Typography
                <select
                  value={theme.fontPair}
                  onChange={(e) =>
                    update({ fontPair: e.target.value as FontPair })
                  }
                >
                  {FONT_PAIRS.map((font) => (
                    <option key={font} value={font}>
                      {font === "space"
                        ? "Space Grotesk + Inter"
                        : font === "inter"
                          ? "Clean Inter"
                          : font === "mono"
                            ? "Protocol Mono + Inter"
                            : "Editorial Serif + Inter"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Corners
                <select
                  value={theme.radius}
                  onChange={(e) =>
                    update({ radius: e.target.value as RadiusMode })
                  }
                >
                  {RADIUS_MODES.map((r) => (
                    <option key={r} value={r}>
                      {r === "sharp"
                        ? "Sharp"
                        : r === "rounded"
                          ? "Rounded"
                          : "Pill / Soft"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Card style
                <select
                  value={theme.surfaceStyle}
                  onChange={(e) =>
                    update({ surfaceStyle: e.target.value as SurfaceStyle })
                  }
                >
                  {SURFACE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s === "bordered"
                        ? "Bordered"
                        : s === "elevated"
                          ? "Soft shadow"
                          : "Frosted glass"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="a-theme-note">
              Contrast Guard automatically adjusts button and muted text colors
              for legibility.
            </p>
          </details>

          <details>
            <summary>Hero banner &amp; label</summary>
            <div className="a-theme-stack">
              <label>
                Badge label above title (optional)
                <input
                  maxLength={40}
                  value={theme.eyebrow}
                  placeholder="Community campaign"
                  onChange={(e) => update({ eyebrow: e.target.value })}
                />
              </label>
              <label>
                Hero banner (wide 16:5 · 1600×500)
                <select
                  value={theme.bannerStyle}
                  onChange={(e) =>
                    update({ bannerStyle: e.target.value as BannerStyle })
                  }
                >
                  {BANNER_STYLES.map((b) => (
                    <option key={b} value={b}>
                      {b === "none"
                        ? "No banner"
                        : b === "gradient"
                          ? "Styled gradient banner"
                          : "Custom HTTPS image"}
                    </option>
                  ))}
                </select>
              </label>
              {theme.bannerStyle === "gradient" && (
                <label>
                  Gradient preset
                  <select
                    value={theme.bannerGradient}
                    onChange={(e) =>
                      update({
                        bannerGradient: e.target.value as BannerGradient,
                      })
                    }
                  >
                    {BANNER_GRADIENTS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {theme.bannerStyle === "image" && (
                <>
                  {canManageBrandKit && (
                    <div className="a-theme-subblock">
                      <input
                        ref={bannerInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          handleBannerFile(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        className="a-button secondary"
                        disabled={uploadingBanner}
                        onClick={() => bannerInputRef.current?.click()}
                      >
                        <Upload size={14} />{" "}
                        {uploadingBanner
                          ? "Uploading banner…"
                          : "Upload banner from device (PNG/JPEG/WebP, max 4 MB)"}
                      </button>
                      {(clientBannerError || bannerState.error) && (
                        <p className="a-message error" role="status">
                          {clientBannerError || bannerState.error}
                        </p>
                      )}
                      {bannerState.success && (
                        <p className="a-message success" role="status">
                          {bannerState.success}
                        </p>
                      )}
                    </div>
                  )}
                  <label>
                    Or paste banner image URL (https://)
                    <input
                      type="url"
                      maxLength={400}
                      value={theme.bannerImageUrl}
                      placeholder="https://yourproject.xyz/campaign-banner.png"
                      onChange={(e) =>
                        update({ bannerImageUrl: e.target.value })
                      }
                    />
                  </label>
                  {theme.bannerImageUrl && (
                    <div className="a-theme-subblock">
                      <div className="a-theme-subhead">
                        <strong>Reposition &amp; zoom</strong>
                        <button
                          type="button"
                          className="a-button secondary"
                          onClick={() =>
                            update({
                              bannerPositionX: 50,
                              bannerPositionY: 50,
                              bannerZoom: 100,
                            })
                          }
                        >
                          Reset
                        </button>
                      </div>
                      <div
                        className="a-banner-mode-toggle"
                        role="group"
                        aria-label="Banner adjustment mode"
                      >
                        <button
                          type="button"
                          className={
                            bannerControlMode === "sliders" ? "active" : ""
                          }
                          aria-pressed={bannerControlMode === "sliders"}
                          onClick={() =>
                            onBannerControlModeChange?.("sliders")
                          }
                        >
                          Sliders
                        </button>
                        <button
                          type="button"
                          className={
                            bannerControlMode === "preview" ? "active" : ""
                          }
                          aria-pressed={bannerControlMode === "preview"}
                          onClick={() =>
                            onBannerControlModeChange?.("preview")
                          }
                        >
                          Drag on preview
                        </button>
                      </div>
                      {bannerControlMode === "preview" ? (
                        <p className="a-theme-note">
                          Move directly on the Live preview banner: hold{" "}
                          <strong>LMB</strong> to drag,{" "}
                          <strong>scroll</strong> to zoom, or{" "}
                          <strong>RMB</strong> to reset.
                        </p>
                      ) : (
                        <>
                          <div className="a-slider-field">
                            <div className="a-slider-head">
                              <span>Vertical position</span>
                              <span className="a-slider-val">
                                {theme.bannerPositionY}%
                              </span>
                            </div>
                            <input
                              className="a-range"
                              type="range"
                              min={0}
                              max={100}
                              value={theme.bannerPositionY}
                              onChange={(e) =>
                                update({
                                  bannerPositionY: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="a-slider-field">
                            <div className="a-slider-head">
                              <span>Horizontal position</span>
                              <span className="a-slider-val">
                                {theme.bannerPositionX}%
                              </span>
                            </div>
                            <input
                              className="a-range"
                              type="range"
                              min={0}
                              max={100}
                              value={theme.bannerPositionX}
                              onChange={(e) =>
                                update({
                                  bannerPositionX: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="a-slider-field">
                            <div className="a-slider-head">
                              <span>Zoom</span>
                              <span className="a-slider-val">
                                {theme.bannerZoom}%
                              </span>
                            </div>
                            <input
                              className="a-range"
                              type="range"
                              min={50}
                              max={200}
                              step={5}
                              value={theme.bannerZoom}
                              onChange={(e) =>
                                update({ bannerZoom: Number(e.target.value) })
                              }
                            />
                          </div>
                          <p className="a-theme-note">
                            Tip: if your banner already matches 16:5, increase{" "}
                            <strong>Zoom (&gt;100%)</strong> or re-upload the
                            original image to pan freely in all directions.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </details>

          <details>
            <summary>Extra blocks (Quick links, Callout, Mini FAQ)</summary>
            <div className="a-theme-stack">
              <div className="a-theme-subblock">
                <div className="a-theme-subhead">
                  <strong>Quick links ({theme.quickLinks.length}/3)</strong>
                  {theme.quickLinks.length < 3 && (
                    <button
                      type="button"
                      className="a-button secondary"
                      onClick={() =>
                        update({
                          quickLinks: [
                            ...theme.quickLinks,
                            { label: "Open app", url: "https://" },
                          ],
                        })
                      }
                    >
                      <Plus size={13} /> Add link
                    </button>
                  )}
                </div>
                {theme.quickLinks.map((link, i) => (
                  <div className="a-theme-row" key={i}>
                    <input
                      maxLength={40}
                      placeholder="Label (e.g. Open testnet)"
                      value={link.label}
                      onChange={(e) =>
                        update({
                          quickLinks: theme.quickLinks.map((item, idx) =>
                            idx === i
                              ? { ...item, label: e.target.value }
                              : item,
                          ),
                        })
                      }
                    />
                    <input
                      type="url"
                      maxLength={300}
                      placeholder="https://..."
                      value={link.url}
                      onChange={(e) =>
                        update({
                          quickLinks: theme.quickLinks.map((item, idx) =>
                            idx === i ? { ...item, url: e.target.value } : item,
                          ),
                        })
                      }
                    />
                    <div className="a-theme-row-actions">
                      <button
                        type="button"
                        className="a-icon-btn"
                        aria-label="Move link up"
                        title="Move up"
                        disabled={i === 0}
                        onClick={() =>
                          update({
                            quickLinks: moveItem(theme.quickLinks, i, -1),
                          })
                        }
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="a-icon-btn"
                        aria-label="Move link down"
                        title="Move down"
                        disabled={i === theme.quickLinks.length - 1}
                        onClick={() =>
                          update({
                            quickLinks: moveItem(theme.quickLinks, i, 1),
                          })
                        }
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="a-icon-btn"
                        aria-label="Remove link"
                        title="Remove"
                        onClick={() =>
                          update({
                            quickLinks: theme.quickLinks.filter(
                              (_, idx) => idx !== i,
                            ),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="a-theme-subblock">
                <strong>Info / context callout</strong>
                <input
                  maxLength={80}
                  placeholder="Callout heading (optional)"
                  value={theme.calloutTitle}
                  onChange={(e) => update({ calloutTitle: e.target.value })}
                />
                <textarea
                  rows={2}
                  maxLength={400}
                  placeholder="Highlight a deadline, test focus, or how your team uses feedback..."
                  value={theme.calloutBody}
                  onChange={(e) => update({ calloutBody: e.target.value })}
                />
              </div>

              <div className="a-theme-subblock">
                <div className="a-theme-subhead">
                  <strong>Mini FAQ ({theme.faq.length}/4)</strong>
                  {theme.faq.length < 4 && (
                    <button
                      type="button"
                      className="a-button secondary"
                      onClick={() =>
                        update({
                          faq: [...theme.faq, { question: "", answer: "" }],
                        })
                      }
                    >
                      <Plus size={13} /> Add FAQ
                    </button>
                  )}
                </div>
                {theme.faq.map((item, i) => (
                  <div className="a-theme-faq-item" key={i}>
                    <div className="a-theme-row">
                      <input
                        maxLength={120}
                        placeholder="Question"
                        value={item.question}
                        onChange={(e) =>
                          update({
                            faq: theme.faq.map((q, idx) =>
                              idx === i
                                ? { ...q, question: e.target.value }
                                : q,
                            ),
                          })
                        }
                      />
                      <div className="a-theme-row-actions">
                        <button
                          type="button"
                          className="a-icon-btn"
                          aria-label="Move FAQ up"
                          title="Move up"
                          disabled={i === 0}
                          onClick={() =>
                            update({ faq: moveItem(theme.faq, i, -1) })
                          }
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          className="a-icon-btn"
                          aria-label="Move FAQ down"
                          title="Move down"
                          disabled={i === theme.faq.length - 1}
                          onClick={() =>
                            update({ faq: moveItem(theme.faq, i, 1) })
                          }
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          className="a-icon-btn"
                          aria-label="Remove FAQ"
                          title="Remove"
                          onClick={() =>
                            update({
                              faq: theme.faq.filter((_, idx) => idx !== i),
                            })
                          }
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={400}
                      placeholder="Short, clear answer"
                      value={item.answer}
                      onChange={(e) =>
                        update({
                          faq: theme.faq.map((q, idx) =>
                            idx === i ? { ...q, answer: e.target.value } : q,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </details>

          <details>
            <summary>Custom Thank-You screen</summary>
            <div className="a-theme-stack">
              <label>
                Thank-you heading
                <input
                  maxLength={80}
                  placeholder="Thank you for participating"
                  value={theme.thankYouTitle}
                  onChange={(e) => update({ thankYouTitle: e.target.value })}
                />
              </label>
              <label>
                Thank-you message
                <textarea
                  rows={2}
                  maxLength={400}
                  placeholder="Your feedback goes directly to our product team."
                  value={theme.thankYouMessage}
                  onChange={(e) => update({ thankYouMessage: e.target.value })}
                />
              </label>
              <div className="a-theme-row">
                <input
                  maxLength={40}
                  placeholder="Next-step button (e.g. Join Telegram)"
                  value={theme.thankYouCtaLabel}
                  onChange={(e) => update({ thankYouCtaLabel: e.target.value })}
                />
                <input
                  type="url"
                  maxLength={300}
                  placeholder="https://t.me/..."
                  value={theme.thankYouCtaUrl}
                  onChange={(e) => update({ thankYouCtaUrl: e.target.value })}
                />
              </div>
              {theme.thankYouCtaUrl.trim() &&
                !theme.thankYouCtaUrl.trim().startsWith("https://") && (
                  <p className="a-message error" role="status">
                    Button URL must start with https:// to appear on the
                    Thank-You screen.
                  </p>
                )}
            </div>
          </details>

          <div className="a-theme-actions">
            <button
              type="button"
              className="a-button"
              disabled={saving}
              onClick={submitSave}
            >
              {saving ? "Saving design…" : "Save page design"}
            </button>
            {hasBrandKit && (
              <button
                type="button"
                className="a-button secondary"
                onClick={() =>
                  onChange(normalizeCampaignTheme(workspaceBrandKit))
                }
              >
                Apply workspace Brand Kit
              </button>
            )}
            {canManageBrandKit && (
              <button
                type="button"
                className="a-button secondary"
                disabled={savingKit}
                onClick={submitBrandKit}
              >
                <Sparkles size={14} />{" "}
                {savingKit ? "Saving kit…" : "Save as workspace Brand Kit"}
              </button>
            )}
          </div>
          {saveState.error && (
            <p className="a-message error" role="status">
              {saveState.error}
            </p>
          )}
          {saveState.success && (
            <p className="a-message success" role="status">
              {saveState.success}
            </p>
          )}
          {kitState.error && (
            <p className="a-message error" role="status">
              {kitState.error}
            </p>
          )}
          {kitState.success && (
            <p className="a-message success" role="status">
              {kitState.success}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
