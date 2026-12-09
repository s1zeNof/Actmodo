// Run against a local production server on port 3100. No network fonts/assets.
const { chromium } = require("@playwright/test");
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      javaScriptEnabled: false,
    });
    await page.goto("http://127.0.0.1:3100");
    await page.evaluate(async () => {
      await document.fonts.ready;
      document.body.innerHTML = `<div style="height:630px;padding:64px 76px;display:flex;flex-direction:column;justify-content:space-between;background:#f7f9fc;color:#111827">
        <div><img src="/brand/wordmark.svg" alt="Actmodo" width="245" height="64" style="object-fit:contain;object-position:left" /></div>
        <div><h1 style="font:600 83px/1.06 var(--font-space);letter-spacing:-5px;margin:0 0 22px">Turn community<br>into action with AI.</h1><p style="font:400 24px var(--font-inter);color:#5b6472;margin:0">The AI operating system for Web3.</p></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font:500 19px var(--font-inter)"><span>Built for Web3 teams</span><span style="background:#c6f432;padding:14px 22px;border-radius:9px">Don’t wait. Just ACT.</span></div>
      </div>`;
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    await page.screenshot({ path: "public/og.png" });
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
