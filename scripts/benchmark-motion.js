import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { getBrowser, closeBrowser } from "../server/render/browser.js";
import { engineInfo } from "../server/render/index.js";
import { hash } from "../server/core/utils.js";
const catalog = JSON.parse(
    await fs.readFile("shared/components.json", "utf8"),
  ).filter((c) => c.motion),
  results = [];
await fs.mkdir("qa/performance/motion", { recursive: true });
try {
  const browser = await getBrowser();
  for (const c of catalog) {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 1000 },
    });
    try {
      await page.setContent(
        await fs.readFile(`qa/components/${c.id}/html/document.html`, "utf8"),
      );
      await page.evaluate(() => window.__VIBENOTES_READY__);
      await page.evaluate(() => {
        study.pause();
        study.seek(1.6);
      });
      const before = await page.locator(".vn-motion svg").screenshot();
      const measured = await page.evaluate((kind) => {
        const svg = document.querySelector(".vn-motion>div:first-child"),
          samples = { full: [], current: [] },
          paint = VibeNotesMotion.createStage(svg, kind),
          options = study.values;
        const run = (key, fn) => {
          for (let i = 0; i < 82; i++) {
            const t = performance.now();
            fn(i * 0.03);
            const elapsed = performance.now() - t;
            if (i >= 2) samples[key].push(elapsed);
          }
        };
        run("current", (t) => paint(t, options));
        run("full", (t) => {
          svg.innerHTML = VibeNotesMotion.sceneSVG(kind, t, options);
        });
        const stats = (values) => {
          values.sort((a, b) => a - b);
          return {
            p50ms: values[Math.floor(values.length * 0.5)],
            p95ms: values[Math.floor(values.length * 0.95)],
          };
        };
        return {
          full: stats(samples.full),
          current: stats(samples.current),
          samples: 80,
        };
      }, c.motion);
      // Both paths produce identical pixels at the exact same clock/configuration.
      await page.evaluate((kind) => {
        document.querySelector(".vn-motion>div:first-child").innerHTML =
          VibeNotesMotion.sceneSVG(kind, 1.6, study.values);
      }, c.motion);
      const after = await page.locator(".vn-motion svg").screenshot();
      assert.deepEqual(after, before);
      const png = `qa/performance/motion/${c.id}.png`;
      await fs.writeFile(png, before);
      results.push({
        id: c.id,
        ...measured,
        pixelsEqual: true,
        png,
        sha256: hash(before),
      });
    } finally {
      await page.close();
    }
  }
  await fs.writeFile(
    "qa/performance/motion.json",
    JSON.stringify(
      {
        engine: engineInfo.sourceHash,
        description:
          "80 synchronous scene updates after 2 warmups; full SVG replacement vs current retained-background frame updates, same live document and clock. DOM update cost only, not total GPU/frame throughput.",
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await closeBrowser();
}
console.log(JSON.stringify(results));
