"use client";
import { useEffect, useState } from "react";

export function LogoPicker({ currentUrl }: { currentUrl?: string | null }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="a-logo-picker">
      {(preview || currentUrl) && (
        <img
          src={preview || currentUrl!}
          alt="Workspace logo preview"
          width={72}
          height={72}
        />
      )}
      <label>
        Workspace logo (optional)
        <input
          type="file"
          disabled={!hydrated}
          name="logo"
          accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
          onChange={(event) => {
            const next = event.target.files?.[0];
            const allowedType =
              next &&
              ([
                "image/png",
                "image/jpeg",
                "image/webp",
                "image/svg+xml",
              ].includes(next.type) ||
                next.name.toLowerCase().endsWith(".svg"));
            if (next && (next.size > 2 * 1024 * 1024 || !allowedType)) {
              event.target.value = "";
              setFile(null);
              setError("Choose a PNG, JPEG, WebP or SVG smaller than 2 MB.");
            } else {
              setFile(next || null);
              setError("");
            }
          }}
        />
      </label>
      <small>
        PNG, JPEG, WebP or SVG, up to 2 MB (converted safely to WebP). You can
        change this later in Settings.
      </small>
      {error && (
        <p className="a-message error" role="status">
          {error}
        </p>
      )}
    </div>
  );
}
