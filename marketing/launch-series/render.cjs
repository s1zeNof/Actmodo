// Editable sources: content.json + this layout + SVGs + original art. No website changes.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");
const sharp = require("sharp");
const root = __dirname;
const content = JSON.parse(
  fs.readFileSync(path.join(root, "content.json"), "utf8"),
);
const formats = [
  { id: "x", w: 1200, h: 675 },
  { id: "telegram", w: 1600, h: 900 },
  { id: "instagram-feed", w: 1080, h: 1350 },
  { id: "instagram-story", w: 1080, h: 1920 },
];
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const logo = fs
  .readFileSync(path.join(root, "../../public/brand/wordmark.svg"), "utf8")
  .replace(
    /<svg[^>]+>/,
    '<svg x="76" y="60" width="180" height="48" viewBox="' +
      fs
        .readFileSync(
          path.join(root, "../../public/brand/wordmark.svg"),
          "utf8",
        )
        .match(/viewBox="([^"]+)"/)[1] +
      '">',
  );
const fonts = [
  ["CampaignSpace", "space"],
  ["CampaignInter", "inter"],
]
  .map(
    ([name, file]) =>
      `@font-face{font-family:${name};font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, "fonts", file + ".woff2")).toString("base64")})}`,
  )
  .join("");
const text = (
  x,
  y,
  size,
  value,
  { weight = 500, color = "#111827", font = "CampaignSpace", spacing = 0 } = {},
) =>
  `<text x="${x}" y="${y}" fill="${color}" font-family="${font}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}">${esc(value)}</text>`;
function build(post, format, artData, template = false) {
  const landscape = format.w / format.h > 1.5,
    story = format.id === "instagram-story";
  const W = landscape ? 1200 : 1080,
    H = landscape ? 675 : format.h;
  const top = story ? 160 : 60;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${format.w}" height="${format.h}" viewBox="0 0 ${W} ${H}"><metadata>Actmodo campaign source. Editable text; generated supporting art. Fonts: SIL OFL, see fonts/ licenses.</metadata><defs><style>${fonts}</style><linearGradient id="fade"><stop stop-color="#F7F9FC"/><stop offset="1" stop-color="#F7F9FC" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="#F7F9FC"/>`;
  out += logo.replace('y="60"', `y="${top}"`);
  const image = (x, y, size) =>
    `<image x="${x}" y="${y}" width="${size}" height="${size}" href="data:image/png;base64,${artData}"/>`;
  if (landscape) {
    out += image(
      post.kind === "vision" ? 720 : 630,
      post.kind === "vision" ? 100 : 85,
      post.kind === "vision" ? 440 : 570,
    );
    out += '<rect x="590" y="100" width="150" height="480" fill="url(#fade)"/>';
    out += text(76, 167, 14, post.eyebrow, {
      font: "CampaignInter",
      color: "#68755B",
    });
    const start = post.kind === "manifesto" ? 245 : 268;
    post.headline.forEach(
      (line, i) =>
        (out += text(
          76,
          start + i * (post.kind === "manifesto" ? 79 : 90),
          post.kind === "vision" ? 67 : post.kind === "manifesto" ? 74 : 88,
          line,
          { weight: 600, spacing: -3 },
        )),
    );
    if (post.kind === "vision") {
      out += text(78, 386, 18, post.body.join(" "), {
        font: "CampaignInter",
        color: "#5B6472",
      });
      post.modules.forEach((label, i) => {
        const x = 76 + (i % 2) * 305,
          y = 420 + Math.floor(i / 2) * 44;
        out +=
          `<rect x="${x}" y="${y}" width="287" height="34" rx="8" fill="white" stroke="#E5EAF0"/>` +
          text(x + 13, y + 23, 14, label, {
            font: "CampaignInter",
            weight: 500,
          });
      });
    } else
      post.body.forEach(
        (line, i) =>
          (out += text(
            79,
            post.kind === "manifesto" ? 512 + i * 25 : 448 + i * 30,
            20,
            line,
            { font: "CampaignInter", color: "#5B6472", weight: 400 },
          )),
      );
  } else {
    const artY = story
      ? post.kind === "manifesto"
        ? 740
        : 660
      : post.kind === "manifesto"
        ? 530
        : 440;
    out += image(post.kind === "vision" ? 260 : 230, artY, story ? 800 : 780);
    const labelY = top + 147;
    out += text(76, labelY, 21, post.eyebrow, {
      font: "CampaignInter",
      color: "#68755B",
    });
    const headlineY = labelY + 108;
    post.headline.forEach(
      (line, i) =>
        (out += text(
          70,
          headlineY + i * 112,
          post.kind === "vision" ? 85 : 103,
          line,
          { weight: 600, spacing: -4 },
        )),
    );
    if (post.kind === "vision") {
      const y = story ? 1350 : 928;
      post.modules.forEach((label, i) => {
        const x = 76 + (i % 2) * 476,
          py = y + Math.floor(i / 2) * 65;
        out +=
          `<rect x="${x}" y="${py}" width="452" height="51" rx="10" fill="white" stroke="#E5EAF0"/>` +
          text(x + 18, py + 33, 21, label, { font: "CampaignInter" });
      });
    } else
      post.body.forEach(
        (line, i) =>
          (out += text(76, (story ? 1590 : 1085) + i * 37, 27, line, {
            font: "CampaignInter",
            color: "#5B6472",
            weight: 400,
          })),
      );
  }
  const footer = H - (story ? 160 : 55);
  out += `<line x1="76" x2="${W - 76}" y1="${footer - 45}" y2="${footer - 45}" stroke="#DDE5D4"/>`;
  out += text(76, footer, landscape ? 16 : 23, "Don't wait. Just ACT.", {
    weight: 600,
    font: "CampaignInter",
  });
  out += text(
    landscape ? 690 : 76,
    landscape ? footer : footer + 37,
    landscape ? 13 : 18,
    template
      ? "TEMPLATE — REPLACE COPY BEFORE PUBLISHING"
      : post.kind === "vision"
        ? "Product vision · Planned capabilities · In development"
        : "ACT — Activate. Create. Transform.",
    { font: "CampaignInter", color: "#738061", weight: 400 },
  );
  return out + "</svg>";
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  const manifest = [];
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    for (const [template, list] of [
      [false, content.posts],
      [true, content.templates],
    ])
      for (const item of list) {
        const post = template ? { ...item, kind: "intro", art: "01" } : item;
        const art = await sharp(path.join(root, "art", post.art + ".png"))
          .resize(900, 900)
          .png()
          .toBuffer();
        for (const format of formats) {
          const svg = build(post, format, art.toString("base64"), template);
          const sourceDir = path.join(
            root,
            template ? "templates" : "source",
            item.id,
          );
          fs.mkdirSync(sourceDir, { recursive: true });
          const source = path.join(sourceDir, format.id + ".svg");
          fs.writeFileSync(source, svg);
          const outputDir = path.join(
            root,
            template ? "template-previews" : "exports",
            item.id,
          );
          fs.mkdirSync(outputDir, { recursive: true });
          await page.setViewportSize({ width: format.w, height: format.h });
          await page.setContent(
            `<html><head><style>html,body{margin:0;overflow:hidden}</style></head><body>${svg}</body></html>`,
          );
          await page.evaluate(async () => {
            await document.fonts.load("600 84px CampaignSpace");
            await document.fonts.load("400 24px CampaignInter");
            await document.fonts.ready;
            await Promise.all(
              [...document.querySelectorAll("svg image")].map(async (img) => {
                const i = new Image();
                i.src = img.getAttribute("href");
                await i.decode();
              }),
            );
          });
          // Reject overflow before delivering an export; text remains editable in SVG.
          const overflow = await page.evaluate(() => {
            const svg = document.querySelector("svg");
            const vb = svg.viewBox.baseVal;
            return [...svg.querySelectorAll("text")]
              .filter((t) => {
                const b = t.getBBox();
                return (
                  b.x < 0 ||
                  b.y < 0 ||
                  b.x + b.width > vb.width ||
                  b.y + b.height > vb.height
                );
              })
              .map((t) => t.textContent);
          });
          if (overflow.length)
            throw Error(
              `${item.id}/${format.id} text overflow: ${overflow.join(", ")}`,
            );
          const output = path.join(outputDir, format.id + ".png");
          await page.screenshot({ path: output });
          const info = await sharp(output).metadata();
          if (info.width !== format.w || info.height !== format.h)
            throw Error("Export dimensions mismatch");
          manifest.push({
            id: item.id,
            template,
            format: format.id,
            width: info.width,
            height: info.height,
            source: path.relative(root, source).replaceAll("\\", "/"),
            png: path.relative(root, output).replaceAll("\\", "/"),
          });
        }
      }
    fs.writeFileSync(
      path.join(root, "manifest.json"),
      JSON.stringify(manifest, null, 2) + "\n",
    );
    const cards = manifest
      .map(
        (m) =>
          `<article><h2>${m.id} · ${m.format}</h2><a href="${m.png}"><img src="${m.png}" alt="${m.id} ${m.format}" loading="lazy"/></a><p><a href="${m.source}">Editable SVG</a> · ${m.width} × ${m.height}</p></article>`,
      )
      .join("");
    fs.writeFileSync(
      path.join(root, "index.html"),
      `<!doctype html><html lang="en"><meta charset="utf-8"><title>Actmodo campaign materials</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px system-ui;background:#f7f9fc;color:#111827;margin:40px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:25px}article{background:white;padding:20px;border:1px solid #e5eaf0;border-radius:12px}h2{font-size:16px}img{width:100%;max-height:450px;object-fit:contain}a{color:#4e702c}</style><h1>Actmodo launch series and reusable templates</h1><p>Local review gallery. Nothing has been published. Templates must be edited before use.</p><main>${cards}</main></html>`,
    );
    console.log(
      `PASS: ${manifest.length} PNGs + editable SVGs rendered and checked for dimensions/text overflow. Open marketing/launch-series/index.html.`,
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
