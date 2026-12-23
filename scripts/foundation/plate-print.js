import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import { getBrowser, closeBrowser } from "../../server/render/browser.js";
import { PDFDocument } from "pdf-lib";
const base = "qa/foundation/VibeNotes-视觉图册";
const errors = [];
try {
  const page = await (
    await getBrowser()
  ).newPage({
    viewport: { width: 1430, height: 945 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(await fs.readFile(base + ".html", "utf8"));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.querySelectorAll("img[src]"), (img) => {
        img.loading = "eager";
        return img.decode();
      }),
    );
  });
  await page.screenshot({ path: base + ".png" });
  const section = await page.locator(".prints").boundingBox();
  await page.screenshot({
    fullPage: true,
    path: "qa/foundation/VibeNotes-海报选集.png",
    clip: { x: 0, y: section.y - 22, width: 1430, height: section.height + 44 },
  });
  const pdf = await page.pdf({
    path: base + ".pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });
  console.log((await PDFDocument.load(pdf)).getPageCount(), "sheets");
  const poster = page.locator("dialog.vn-poster");
  await page.locator('.prints [data-art="resonance"]').click();
  await poster.getByRole("img").evaluate((img) => img.decode());
  assert.equal(
    await poster
      .locator("[data-group=format][aria-pressed=true]")
      .getAttribute("value"),
    "wide",
  );
  await poster.getByRole("button", { name: /关闭/ }).click();
  await page.locator("nav button").nth(1).click();
  await page.locator("#voiceprint [data-clock]").fill("3.4", { timeout: 3200 });
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 3400 }),
    page.locator("#voiceprint [data-svg]").click(),
  ]);
  console.log(
    download.suggestedFilename(),
    (await fs.stat(await download.path())).size,
  );
  await page.locator("#voiceprint [data-poster]").click();
  await poster.getByRole("img").evaluate((img) => img.decode());
  await page.screenshot({ path: "qa/foundation/gallery/poster.png" });
  await poster.getByRole("button", { name: "研究图版" }).click();
  await poster.getByRole("button", { name: /发布封面/ }).click();
  await poster.getByLabel("标题第二行").fill("印进这一页。");
  const [editable] = await Promise.all([
    page.waitForEvent("download", { timeout: 5500 }),
    poster.getByRole("button", { name: "保存海报 SVG" }).click(),
  ]);
  const source = await fs.readFile(await editable.path(), "utf8");
  assert.ok(source.includes("印进这一页。") && source.includes("03.40 s"));
  const [bitmap] = await Promise.all([
    page.waitForEvent("download", { timeout: 7500 }),
    poster.getByRole("button", { name: /保存 2× PNG/ }).click(),
  ]);
  const { width, height } = await sharp(await bitmap.path()).metadata();
  assert.deepEqual([width, height], [3840, 2160]);
  console.log(editable.suggestedFilename(), width, height);
  await page.setViewportSize({ width: 390, height: 844 });
  const screenWidth = await poster.evaluate(
    (el) => el.getBoundingClientRect().width,
  );
  assert.ok(screenWidth > 0 && screenWidth <= 390);
  await poster.getByRole("button", { name: /关闭/ }).click();
  await fs.writeFile(
    "qa/foundation/gallery/poster.json",
    JSON.stringify(
      {
        source: editable.suggestedFilename(),
        time: 3.4,
        byline: "印进这一页。",
        png: [width, height],
        mobileWidth: screenWidth,
      },
      null,
      2,
    ) + "\n",
  );

  console.log(
    "mobile width",
    await page.evaluate(() => document.documentElement.scrollWidth),
    errors,
  );
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await closeBrowser();
}
