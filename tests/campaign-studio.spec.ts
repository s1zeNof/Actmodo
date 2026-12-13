import { test, expect } from "@playwright/test";
import sharp from "sharp";
import {
  campaignTemplates,
  buildTemplateDraft,
} from "../lib/application/campaign-templates";
import { normalizeLogo } from "../lib/application/logo-image";
import { workspaceLogoUrl } from "../lib/application/logo-url";
import { createCampaignSchema } from "../lib/application/validation";

test("each scenario creates its own valid editable structure and blank really starts empty", () => {
  for (const template of campaignTemplates) {
    const draft = buildTemplateDraft(template.id, {
      projectName: "Senzo",
      goal: "Test onboarding",
      description: "A product for testers",
      sourceTitles: ["Getting started"],
    });
    expect(draft.tasks).toHaveLength(template.steps.length);
    expect(draft.description).toContain("Getting started");
    expect(
      draft.tasks.every(
        (task) => task.title.length <= 120 && task.instruction.length <= 1000,
      ),
    ).toBe(true);
  }
  expect(
    buildTemplateDraft("testnet", {
      projectName: "Senzo",
      goal: "",
      description: "",
      sourceTitles: [],
    }).tasks.at(-1)?.instruction,
  ).toContain("no automatic on-chain verification");
  expect(() =>
    buildTemplateDraft("unknown", {
      projectName: "Senzo",
      goal: "",
      description: "",
      sourceTitles: [],
    }),
  ).toThrow();
  expect(
    createCampaignSchema.safeParse({
      workspaceId: "10000000-0000-4000-8000-000000000001",
      projectId: "10000000-0000-4000-8000-000000000002",
      title: "Campaign",
      slug: "campaign",
      goal: "",
      summary: "",
      draftSource: "template",
      templateId: "injected",
    }).success,
  ).toBe(false);
});

test("logos are decoded, resized and stripped into WebP; clean SVG rasterizes safely while unsafe SVG, corrupt and oversized files are rejected", async () => {
  const png = await sharp({
    create: { width: 1000, height: 600, channels: 4, background: "#c6f432" },
  })
    .png()
    .toBuffer();
  const normalized = await normalizeLogo(
    new File([new Uint8Array(png)], "image.svg", { type: "image/svg+xml" }),
  );
  const meta = await sharp(normalized).metadata();
  expect(meta.format).toBe("webp");
  expect(meta.width).toBe(512);
  expect(meta.height).toBe(307);

  const cleanSvg = await normalizeLogo(
    new File(
      [
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' width='64' height='64'><rect width='64' height='64' rx='12' fill='#111827'/><circle cx='32' cy='32' r='16' fill='#c6f432'/></svg>",
      ],
      "logo.svg",
      { type: "image/svg+xml" },
    ),
  );
  const svgMeta = await sharp(cleanSvg).metadata();
  expect(svgMeta.format).toBe("webp");
  expect(svgMeta.width).toBeLessThanOrEqual(512);
  expect(svgMeta.height).toBeLessThanOrEqual(512);

  await expect(
    normalizeLogo(
      new File(
        [
          "<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'><script>alert(1)</script></svg>",
        ],
        "evil.svg",
        { type: "image/svg+xml" },
      ),
    ),
  ).rejects.toThrow();
  await expect(
    normalizeLogo(
      new File(
        [
          "<svg xmlns='http://www.w3.org/2000/svg'><image href='https://evil.example/x.png'/></svg>",
        ],
        "ssrf.svg",
        { type: "image/svg+xml" },
      ),
    ),
  ).rejects.toThrow();
  await expect(
    normalizeLogo(new File(["invalid bytes"], "image.png")),
  ).rejects.toThrow();
  await expect(
    normalizeLogo(new File([new Uint8Array(2 * 1024 * 1024 + 1)], "large.png")),
  ).rejects.toThrow(/smaller than/);
  expect(
    workspaceLogoUrl("../secret.svg", "https://example.invalid"),
  ).toBeNull();
});
