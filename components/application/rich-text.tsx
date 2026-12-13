"use client";
import { useRef, useState, type ReactNode } from "react";
import { Bold, Code, Italic, Link2 } from "lucide-react";

const TOKEN_RE =
  /(\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|https:\/\/[^\s<]+|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`)/g;

function trimTrailingPunctuation(url: string): { clean: string; trailing: string } {
  const match = url.match(/^(.*?)([.,;:!?)]+)$/);
  if (!match) return { clean: url, trailing: "" };
  return { clean: match[1], trailing: match[2] };
}

function renderInline(line: string, lineKey: string): ReactNode[] {
  const out: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      out.push(line.slice(lastIndex, match.index));
    }
    const [full, , mdLabel, mdUrl, boldText, italicText, codeText] = match;
    const key = `${lineKey}-${match.index}`;

    if (mdLabel && mdUrl) {
      out.push(
        <a
          key={key}
          href={mdUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="p-inline-link"
        >
          {mdLabel}
        </a>,
      );
    } else if (full.startsWith("https://")) {
      const { clean, trailing } = trimTrailingPunctuation(full);
      out.push(
        <a
          key={key}
          href={clean}
          target="_blank"
          rel="noopener noreferrer"
          className="p-inline-link"
        >
          {clean}
        </a>,
      );
      if (trailing) out.push(trailing);
    } else if (boldText) {
      out.push(<strong key={key}>{boldText}</strong>);
    } else if (italicText) {
      out.push(<em key={key}>{italicText}</em>);
    } else if (codeText) {
      out.push(
        <code key={key} className="p-inline-code">
          {codeText}
        </code>,
      );
    } else {
      out.push(full);
    }
    lastIndex = match.index + full.length;
  }

  if (lastIndex < line.length) {
    out.push(line.slice(lastIndex));
  }
  return out;
}

export function RichText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <>
      {lines.map((line, index) => (
        <span key={index}>
          {renderInline(line, `l${index}`)}
          {index < lines.length - 1 && <br />}
        </span>
      ))}
    </>
  );
}

const BIO_TOKEN_RE =
  /(\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|https:\/\/[^\s<)]+|(?<![@\w/.-])((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|xyz|io|org|net|app|dev|ai|co|me|gg|eth|so|uk|ua|de|fr|es|pl|ch|network|finance|cloud|site|tech|pro|club|fun)(?:\/[^\s<>()[\]]*)?))/gi;

function renderBioLine(line: string, lineKey: string): ReactNode[] {
  const out: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  BIO_TOKEN_RE.lastIndex = 0;

  while ((match = BIO_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      out.push(line.slice(lastIndex, match.index));
    }
    const [full, , mdLabel, mdUrl, bareDomain] = match;
    const key = `${lineKey}-${match.index}`;

    if (mdLabel && mdUrl) {
      out.push(
        <a
          key={key}
          href={mdUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="a-bio-link"
        >
          {mdLabel}
        </a>,
      );
    } else if (full.toLowerCase().startsWith("https://")) {
      const { clean, trailing } = trimTrailingPunctuation(full);
      out.push(
        <a
          key={key}
          href={clean}
          target="_blank"
          rel="noopener noreferrer"
          className="a-bio-link"
        >
          {clean}
        </a>,
      );
      if (trailing) out.push(trailing);
    } else if (bareDomain) {
      const { clean, trailing } = trimTrailingPunctuation(bareDomain);
      out.push(
        <a
          key={key}
          href={`https://${clean}`}
          target="_blank"
          rel="noopener noreferrer"
          className="a-bio-link"
        >
          {clean}
        </a>,
      );
      if (trailing) out.push(trailing);
    } else {
      out.push(full);
    }
    lastIndex = match.index + full.length;
  }

  if (lastIndex < line.length) {
    out.push(line.slice(lastIndex));
  }
  return out;
}

export function BioText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <>
      {lines.map((line, index) => (
        <span key={index}>
          {renderBioLine(line, `b${index}`)}
          {index < lines.length - 1 && <br />}
        </span>
      ))}
    </>
  );
}

export function RichTextarea({
  value,
  onChange,
  ariaLabel,
  placeholder,
  rows = 2,
  maxLength = 1000,
  name,
}: {
  value: string;
  onChange: (next: string) => void;
  ariaLabel: string;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  name?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("https://");

  const wrapSelection = (before: string, after: string, fallback: string) => {
    const el = ref.current;
    if (!el) {
      onChange(`${value}${before}${fallback}${after}`.slice(0, maxLength));
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = (
      value.slice(0, start) +
      before +
      selected +
      after +
      value.slice(end)
    ).slice(0, maxLength);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const openLinkBar = () => {
    const el = ref.current;
    if (el) {
      const selected = value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0);
      setLinkLabel(selected);
    }
    setLinkUrl("https://");
    setLinkOpen((prev) => !prev);
  };

  const insertLink = () => {
    const url = linkUrl.trim();
    if (!/^https:\/\/[^\s]+$/i.test(url)) return;
    const label = linkLabel.trim() || url.replace(/^https?:\/\//i, "");
    const snippet = `[${label}](${url})`;
    const el = ref.current;
    if (!el) {
      onChange(`${value}${value ? " " : ""}${snippet}`.slice(0, maxLength));
    } else {
      const start = el.selectionStart ?? value.length;
      const end = el.selectionEnd ?? value.length;
      const next = (value.slice(0, start) + snippet + value.slice(end)).slice(
        0,
        maxLength,
      );
      onChange(next);
      requestAnimationFrame(() => {
        el.focus();
        const pos = Math.min(next.length, start + snippet.length);
        el.setSelectionRange(pos, pos);
      });
    }
    setLinkOpen(false);
    setLinkLabel("");
    setLinkUrl("https://");
  };

  return (
    <div className="a-rich-editor">
      <div className="a-rich-toolbar" role="toolbar" aria-label="Text formatting">
        <button
          type="button"
          className="a-rich-btn"
          title="Bold (**text**)"
          aria-label="Bold"
          onClick={() => wrapSelection("**", "**", "bold text")}
        >
          <Bold size={13} />
        </button>
        <button
          type="button"
          className="a-rich-btn"
          title="Italic (*text*)"
          aria-label="Italic"
          onClick={() => wrapSelection("*", "*", "italic text")}
        >
          <Italic size={13} />
        </button>
        <button
          type="button"
          className="a-rich-btn"
          title="Inline code (`code`)"
          aria-label="Code"
          onClick={() => wrapSelection("`", "`", "code")}
        >
          <Code size={13} />
        </button>
        <button
          type="button"
          className={`a-rich-btn ${linkOpen ? "active" : ""}`}
          title="Insert clickable link"
          aria-label="Insert link"
          onClick={openLinkBar}
        >
          <Link2 size={13} />
          <span>Link</span>
        </button>
        <span className="a-rich-hint">
          URLs starting with https:// become clickable automatically
        </span>
      </div>
      {linkOpen && (
        <div className="a-rich-link-bar">
          <input
            type="text"
            placeholder="Link text (e.g. Open Actmodo)"
            maxLength={80}
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
          />
          <input
            type="url"
            placeholder="https://..."
            maxLength={300}
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                insertLink();
              }
            }}
          />
          <button
            type="button"
            className="a-button secondary"
            disabled={!/^https:\/\/[^\s]+$/i.test(linkUrl.trim())}
            onClick={insertLink}
          >
            Insert
          </button>
        </div>
      )}
      <textarea
        ref={ref}
        name={name}
        aria-label={ariaLabel}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
