import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { motionExamples } from "../shared/motion-examples.js";
import { publicationFigure } from "../shared/motion-figure.js";

const out = "qa/component-gallery", checks = [];
const workspace = await harness();
await fs.mkdir(out, { recursive: true });
try {
  const page = await (await getBrowser()).newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(workspace.url);
  await page.locator("html[data-ready]").waitFor();
  await page.evaluate(() => { go("components"); VNLibrary.advanced(); });
  assert.equal(await page.locator('[data-section="advanced"] .vn-lib-card').count(), 8);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-section="advanced"] .vn-lib-image img')].every((img) => img.complete && img.naturalWidth > 0));
  await page.screenshot({ path: out + "/advanced-library.png", fullPage: true });

  await page.locator('.vn-lib-image[data-key="motion-orbit"]').click();
  const orbit = () => page.frameLocator('[data-sample-section="motion-orbit-camera"] iframe');
  await page.frameLocator('[data-sample-section="motion-orbit"] iframe').locator(".vn-motion-camera").waitFor({ timeout: 90000 });
  await page.locator('[data-example="motion-orbit-camera"]').click();
  await orbit().getByRole("heading", { name: "桌面测量设备的四层结构" }).waitFor({ timeout: 90000 });
  await orbit().locator("html").evaluate(() => window.__VIBENOTES_READY__);
  const camera = orbit().locator(".vn-motion-camera");
  const stage = orbit().locator("#study-stage");
  await stage.getByRole("slider", { name: "时间轴" }).fill("3.2");
  assert.equal(await stage.evaluate((el) => el.vnMotion.time), 3.2);
  const frameBeforeDrag = await camera.locator("svg").innerHTML();
  const rect = await camera.boundingBox();
  const x = rect.x + rect.width * .4, y = rect.y + rect.height * .54;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+70,y-20,{ steps: 10 });
  await page.mouse.up();
  assert.ok(Number.isFinite(await stage.evaluate((el) => el.vnMotion.values.yaw)));
  assert.notEqual(await camera.locator("svg").innerHTML(), frameBeforeDrag);
  await stage.getByRole("combobox", { name: "聚焦条目" }).selectOption("2");
  assert.equal(await stage.evaluate((el) => el.vnMotion.values.focus), 2);
  await page.screenshot({ path: out + "/orbit-variant.png" });
  checks.push({ case: "real-variant-selected-and-draggable-with-timeline", variants: await page.locator(".vn-lib-examples button").count() });

  await page.evaluate(() => p1ShowComp("motion-conveyor"));
  const conveyor = page.frameLocator('[data-sample-section="motion-conveyor"] iframe');
  await conveyor.locator(".vn-motion-timeline").waitFor({ timeout: 90000 });
  const seek = conveyor.getByRole("slider", { name: "时间轴" });
  await seek.fill("0");
  assert.match(await conveyor.locator(".vn-motion svg").textContent(), /完成 0/);
  await seek.fill("10");
  assert.match(await conveyor.locator(".vn-motion svg").textContent(), /完成 [1-9]/);
  await conveyor.getByRole("button", { name: "单步" }).click();
  assert.ok(await conveyor.locator("#study-stage").evaluate((el) => el.vnMotion.time > 10));
  await page.screenshot({ path: out + "/conveyor-timeline.png" });
  checks.push({ case: "queue-timeline-affects-real-model", atSeconds: 10 });

  await page.evaluate(() => p1ShowComp("text-image"));
  assert.equal(await page.locator(".vn-lib-examples button").count(), 5);
  await page.locator('[data-example="shared-illustration"]').click();
  const selected = page.locator('[data-example="shared-illustration"]');
  assert.equal(await selected.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "实际源码", exact: true }).click();
  assert.match(await page.locator(".vn-lib-read").textContent(), /assets\/sensor-section\.svg/);
  await page.locator('[data-sample-section="shared-illustration"] canvas[data-ready]').waitFor({ timeout: 90000 });
  assert.equal(await page.locator(".vn-sample-description").count(), 5);
  await page.screenshot({ path: out + "/technical-figure-gallery.png" });
  checks.push({ case: "five-illustration-and-caption-examples-with-independent-source" });

  const swatches = new Set();
  for (const [kind, examples] of Object.entries(motionExamples)) {
    for (const [index, example] of examples.entries()) {
      const options = { content: example.content, theme: example.theme, ...example.parameters };
      const first = publicationFigure(kind, .3, options), second = publicationFigure(kind, 2.6, options);
      assert.notEqual(first.replace(/<metadata[^>]*>.*?<\/metadata>/, ""), second.replace(/<metadata[^>]*>.*?<\/metadata>/, ""), kind);
      assert.match(first, new RegExp(example.content.items[0].label));
      assert.doesNotMatch(first, /undefined|NaN|Infinity/);
      if (index === 0) swatches.add(first.match(/<rect x="0" y="0" width="900" height="470" fill="(#[\da-f]+)"/)?.[1]);
    }
  }
  assert.equal(swatches.size, 8);
  checks.push({ case: "all-sixteen-scenes-change-and-have-distinct-primary-palettes", examples: 16, palettes: swatches.size });
  assert.deepEqual(errors, []);
  await fs.writeFile(out + "/results.json", JSON.stringify({ checks, errors }, null, 2) + "\n");
  console.log(JSON.stringify({ checks, errors }));
} finally {
  await workspace.close();
}
