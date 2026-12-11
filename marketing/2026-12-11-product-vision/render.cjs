// Reuses approved logo, typography and original campaign art. No website edits.
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("@playwright/test"),
  sharp = require("sharp");
const root = __dirname;
const content = JSON.parse(
  fs.readFileSync(path.join(root, "content.json"), "utf8"),
);
const formats = [
  { id: "x", w: 1200, h: 675 },
  { id: "telegram", w: 1600, h: 900 },
  { id: "instagram-feed", w: 1080, h: 1350 },
  { id: "instagram-feed-3x4", w: 1080, h: 1440 },
  { id: "instagram-story", w: 1080, h: 1920 },
];
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const fontCss = [
  ["Space", "space"],
  ["Inter", "inter"],
]
  .map(
    ([name, file]) =>
      `@font-face{font-family:Campaign${name};font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, "../launch-series/fonts", file + ".woff2")).toString("base64")})}`,
  )
  .join("");
const rawLogo = fs.readFileSync(
  path.join(root, "../../public/brand/wordmark.svg"),
  "utf8",
);
const art = fs
  .readFileSync(path.join(root, "../launch-series/art/03.png"))
  .toString("base64");
const text = (
  x,
  y,
  size,
  value,
  weight = 500,
  color = "#111827",
  font = "CampaignSpace",
) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${color}">${escape(value)}</text>`;
function build(format) {
  const wide = format.w / format.h > 1.5,
    story = format.id === "instagram-story",
    W = wide ? 1200 : 1080,
    H = wide ? 675 : format.h;
  const top = story ? 240 : 64,
    margin = wide ? 64 : 72;
  let out = `<svg xmlns="http://www.w3.org/2000/svg" width="${format.w}" height="${format.h}" viewBox="0 0 ${W} ${H}"><defs><style>${fontCss}</style><clipPath id="art"><rect x="${wide ? 725 : 120}" y="${wide ? 105 : story ? 640 : 470}" width="${wide ? 440 : 860}" height="${wide ? 440 : 800}" rx="32"/></clipPath></defs><rect width="${W}" height="${H}" fill="#F7F9FC"/>`;
  out += rawLogo.replace(
    /<svg[^>]*>/,
    `<svg x="${margin}" y="${top}" width="190" height="50" viewBox="${rawLogo.match(/viewBox="([^"]+)"/)[1]}">`,
  );
  out += `<image x="${wide ? 725 : 120}" y="${wide ? 105 : story ? 640 : 470}" width="${wide ? 440 : 860}" height="${wide ? 440 : 860}" href="data:image/png;base64,${art}" clip-path="url(#art)"/>`;
  out += text(
    margin,
    top + 105,
    wide ? 14 : 20,
    content.eyebrow,
    500,
    "#647454",
    "CampaignInter",
  );
  const headlineY = top + (wide ? 185 : 215),
    size = wide ? 61 : 88,
    line = wide ? 78 : 112;
  content.headline.forEach(
    (value, i) => (out += text(margin, headlineY + i * line, size, value, 600)),
  );
  const bodyY = headlineY + line + (wide ? 64 : 66);
  content.body.forEach(
    (value, i) =>
      (out += text(
        margin,
        bodyY + i * (wide ? 28 : 34),
        wide ? 18 : 25,
        value,
        400,
        "#5B6472",
        "CampaignInter",
      )),
  );
  const flowY = wide ? 505 : story ? 1340 : H - 280,
    cardW = wide ? 346 : 296,
    gap = wide ? 16 : 24;
  content.steps.forEach((step, i) => {
    const x = margin + i * (cardW + gap);
    out += `<rect x="${x}" y="${flowY}" width="${cardW}" height="${wide ? 91 : 100}" rx="13" fill="white" stroke="#DEE6D4"/><circle cx="${x + 26}" cy="${flowY + 28}" r="12" fill="#C6F432"/>`;
    out += text(x + 22, flowY + 33, 13, i + 1, 600);
    out += text(x + 47, flowY + 35, wide ? 23 : 27, step.title, 600);
    out += text(
      x + 18,
      flowY + 70,
      wide ? 16 : 20,
      step.detail,
      400,
      "#5B6472",
      "CampaignInter",
    );
  });
  const footer = wide ? 640 : story ? 1530 : H - 70;
  out += text(margin, footer, wide ? 17 : 25, content.tagline, 600);
  out += text(
    wide ? 990 : margin,
    wide ? footer : footer + 34,
    wide ? 16 : 22,
    content.domain,
    500,
    "#485735",
    "CampaignInter",
  );
  if (story)
    out += text(
      margin,
      footer + 80,
      20,
      "Join the waitlist / link sticker below",
      400,
      "#5B6472",
      "CampaignInter",
    );
  else
    out += text(
      wide ? 650 : margin,
      wide ? top + 29 : footer - 48,
      wide ? 12 : 16,
      content.status,
      400,
      "#68755B",
      "CampaignInter",
    );
  return out + "</svg>";
}
(async () => {
  const output = path.join(root, "exports"),
    editable = path.join(root, "editable");
  fs.mkdirSync(output, { recursive: true });
  fs.mkdirSync(editable, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const manifest = [];
  try {
    for (const f of formats) {
      const svg = build(f);
      fs.writeFileSync(path.join(editable, f.id + ".svg"), svg);
      await page.setViewportSize({ width: f.w, height: f.h });
      await page.setContent(
        `<html><head><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}</style></head><body>${svg}</body></html>`,
      );
      await page.evaluate(async () => {
        await document.fonts.load("600 88px CampaignSpace");
        await document.fonts.load("400 25px CampaignInter");
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll("svg image")].map(async (el) => {
            const image = new Image();
            image.src = el.getAttribute("href");
            await image.decode();
          }),
        );
      });
      const overflow = await page.evaluate(() => {
        const svg = document.querySelector("svg"),
          v = svg.viewBox.baseVal;
        return [...svg.querySelectorAll("text")]
          .filter((el) => {
            const b = el.getBBox();
            return (
              b.x < 0 ||
              b.y < 0 ||
              b.x + b.width > v.width ||
              b.y + b.height > v.height
            );
          })
          .map((el) => el.textContent);
      });
      if (overflow.length)
        throw Error(f.id + " text overflow: " + overflow.join(","));
      const png = path.join(output, f.id + ".png");
      await page.screenshot({ path: png });
      await sharp(png)
        .jpeg({ quality: 94, chromaSubsampling: "4:4:4" })
        .toFile(path.join(output, f.id + ".jpg"));
      const info = await sharp(png).metadata();
      if (info.width !== f.w || info.height !== f.h)
        throw Error("Incorrect dimensions");
      if (fs.statSync(png).size > 5 * 1024 * 1024)
        throw Error("Export too large");
      manifest.push({ ...f, png: f.id + ".png", jpg: f.id + ".jpg" });
    }
    fs.writeFileSync(
      path.join(output, "manifest.json"),
      JSON.stringify(manifest, null, 2),
    );
    fs.writeFileSync(
      path.join(output, "index.html"),
      `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Actmodo / Product Vision 03</title><style>body{font:16px system-ui;background:#f7f9fc;color:#111827;margin:30px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}article{background:white;padding:18px;border:1px solid #dfe6d7;border-radius:12px}img{width:100%;height:380px;object-fit:contain}a{color:#425b1c}</style><h1>Actmodo / Product Vision 03</h1><p>Local review only. No posts published. PNG + JPG + editable SVG.</p><main>${manifest.map((f) => `<article><h2>${f.id} / ${f.w} x ${f.h}</h2><img src="${f.png}" alt="Product vision campaign graphic"><p><a href="${f.png}">PNG</a> / <a href="${f.jpg}">JPG</a> / <a href="../editable/${f.id}.svg">SVG</a></p></article>`).join("")}</main></html>`,
    );
    console.log(
      "PASS: 5 platform compositions, PNG/JPG exports, editable SVGs, dimensions and text bounds verified.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
