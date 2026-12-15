import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { performance } from "node:perf_hooks";

const h = await harness();
try {
  const browser = await getBrowser(),
    page = await browser.newPage({ viewport: { width: 1600, height: 1000 } }),
    results = {};
  await page.goto(h.url);
  await page.waitForFunction(
    () => document.documentElement.dataset.ready === "true",
  );
  for (const kind of ["templates", "components"]) {
    await page.evaluate((kind) => go(kind), kind);
    const t = performance.now(),
      cards = await page.locator(".vn-lib-card").count();
    await page.locator(".vn-lib-image img").first().waitFor();
    await page.waitForFunction(() => {
      const image = document.querySelector(".vn-lib-image img");
      return image?.complete && image.naturalWidth > 0;
    });
    const firstMs = Math.round(performance.now() - t);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".vn-lib-image img")]
        .filter((image) => {
          const rect = image.getBoundingClientRect();
          return rect.top < innerHeight && rect.bottom >= 0;
        })
        .every((image) => image.complete && image.naturalWidth > 0),
    );
    const visibleMs = Math.round(performance.now() - t);
    const detail = performance.now();
    await page.locator(".vn-lib-image").first().click();
    await page
      .locator(".vn-lib-detail canvas[data-ready=true]")
      .first()
      .waitFor();
    results[kind] = {
      cards,
      firstMs,
      visibleMs,
      detailMs: Math.round(performance.now() - detail),
    };
  }
  const diskRenderInvoked = (await fs.readdir(h.dir)).includes("library");
  assert.equal(
    diskRenderInvoked,
    false,
    "bundled default views must not require the runtime render queue",
  );
  await fs.mkdir("qa/performance", { recursive: true });
  await fs.writeFile(
    "qa/performance/gallery.json",
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        context:
          "Local Chromium, 1600×1000, new service workspace and new browser context. Collection starts after navigation returns. First and visible cover metrics include decoding. Detail ends at a ready PDF.js canvas.",
        diskRenderInvoked,
        results,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify(results));
} finally {
  await h.close();
}
