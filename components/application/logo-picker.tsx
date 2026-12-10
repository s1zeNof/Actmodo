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
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => {
            const next = event.target.files?.[0];
            if (
              next &&
              (next.size > 2 * 1024 * 1024 ||
                !["image/png", "image/jpeg", "image/webp"].includes(next.type))
            ) {
              event.target.value = "";
              setFile(null);
              setError("Choose a PNG, JPEG or WebP smaller than 2 MB.");
            } else {
              setFile(next || null);
              setError("");
            }
          }}
        />
      </label>
      <small>
        PNG, JPEG or WebP, up to 2 MB. You can change this later in Settings.
      </small>
      {error && (
        <p className="a-message error" role="status">
          {error}
        </p>
      )}
    </div>
  );
}
