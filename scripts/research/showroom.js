// A short real interaction path. Only a disposable workspace is used.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
const h = await harness({ hidden: true }),
  out = "qa/foundation/gallery",
  errors = [];
try {
  const p = await h.store.createProject({ name: "版式校样" });
  const page = await (
    await getBrowser()
  ).newPage({
    viewport: { width: 1512, height: 966 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  const snap = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out + "/" + name + ".png" });
  };
  const visit = async (params, n) => {
    await page.goto(h.url + "/?view=" + params);
    await page.locator("html[data-ready]").waitFor();
    const cards = page.locator(".vn-lib-card");
    await cards.first().waitFor();
    assert.equal(await cards.count(), n);
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".vn-lib-image img")]
        .filter((el) => el.getBoundingClientRect().top < innerHeight)
        .every((el) => el.complete && el.naturalWidth),
    );
  };
  try {
    await visit("components&collection=creative", 18);
    await snap("creative");
    const [reader] = await Promise.all([
      page.waitForEvent("popup"),
      page.locator('a[href="/api/plates/reader"]').click(),
    ]);
    reader.setDefaultTimeout(5000);
    try {
      await reader.locator("nav button").nth(1).click();
      await reader.locator("#voiceprint canvas").waitFor();
      assert.equal(await reader.locator("article").count(), 24);
    } finally {
      await reader.close();
    }
    await page.locator('.vn-lib-image[data-key="case-imprint"]').click();
    await page.locator(".vn-tune-live canvas").waitFor();
    await page.locator(".vn-tune-editions button").getByText("钴蓝").click();
    await page.getByLabel("画面时间", { exact: true }).fill("2.75");
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "导出 SVG" }).click(),
    ]);
    const svg = await fs.readFile(await dl.path(), "utf8");
    assert.match(svg, /<svg/);
    assert.match(svg, /#0a2044/i);
    await snap("detail");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "下载声明" }).click(),
    ]);
    const json = await fs.readFile(await file.path());
    await page.getByRole("button", { name: "还原", exact: true }).click();
    await page
      .locator(".vn-tune-actions input[type=file]")
      .setInputFiles({
        name: "cover.json",
        mimeType: "application/json",
        buffer: json,
      });
    await page
      .locator(".vn-tune-status")
      .filter({ hasText: "已载入" })
      .waitFor();
    assert.equal(
      await page.getByLabel("画面时间", { exact: true }).inputValue(),
      "2.75",
    );
    await page.locator(".vn-tuner summary").first().click();
    await page
      .locator(".vn-tuner details[open]")
      .getByRole("button", { name: "上移一层" })
      .click();
    await page
      .locator(".vn-tuner details[open] input[aria-label=线宽]")
      .fill("3.5");
    await snap("layers");
    await visit("templates", h.store.templates.size);
    assert.equal(h.store.samples.size,4);
    for (const id of h.store.samples.keys())
      assert.equal(await page.locator(`[data-key="${id}"]`).count(),0);
    // The research document is opened from its project, independent of the gallery.
    const source=h.store.samples.get("robotics-briefing");
    const note=await h.store.createNote(p.id,{title:source.foundation.title,templateId:source.id,useExample:true});
    assert.equal(note.content,source.example);
    assert.ok(h.store.listAssets(p.id).length >= 4);
    await h.renderer.render(p.id,note.id,{expectedRevision:note.revision});
    await page.goto(h.url+"/?project="+p.id+"&note="+note.id);
    await page.locator("html[data-ready]").waitFor();
    await page.locator('canvas[data-ready=true][data-page="1"]').first().waitFor();
    await snap("briefing");
    const report = {
      creative: 18,
      restoredTime: 2.75,
      readerPlates: 24,
      samples: 4,
      svg: dl.suggestedFilename(),
      svgBytes: Buffer.byteLength(svg),
      copy: note.title,
      assets: h.store.listAssets(p.id).length,
      errors,
    };
    console.log(JSON.stringify(report));
    assert.deepEqual(errors, []);
    await fs.writeFile(
      out + "/press.json",
      JSON.stringify(report, null, 2) + "\n",
    );
  } catch (e) {
    await snap("debug");
    console.log(errors);
    throw e;
  } finally {
    await page.close();
  }
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
