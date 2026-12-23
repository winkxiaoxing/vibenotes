// Genuine editor and library screens. The project is disposable and contains
// only the Notes created below and the built-in tutorial content.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
const out = "qa/foundation/gallery";
const h = await harness({ hidden: true });
await fs.mkdir(out, { recursive: true });
const results = { errors: [] };
try {
  const p = await h.store.createProject({ name: "开放技术文库" });
  const n = await h.store.createNote(p.id, {
    templateId: "record",
    title: "检索重排的阶段记录",
    useExample: true,
  });
  const exportData = await h.renderer.render(p.id, n.id, {
    expectedRevision: n.revision,
  });
  const page = await (
    await getBrowser()
  ).newPage({ viewport: { width: 1512, height: 978 } });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => results.errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.warn("status", r.status(), new URL(r.url()).pathname);
  });
  page.on("console", (m) => {
    if (m.type() === "error") results.errors.push(m.text().slice(0, 480));
  });
  const snap = async (file) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out + "/" + file + ".png" });
  };
  await page.goto(h.url);
  await page.locator("html[data-ready]").waitFor();
  await page.evaluate((id) => openNote(id), n.id);
  results.editor = exportData.pages;
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("canvas")].some(
          (c) => c.width > 20 && c.height > 20 && c.clientWidth > 0,
        ),
      null,
      { timeout: 5000 },
    )
    .catch(() => null);
  await snap("editor");
  const creative = async () => {
    await page.goto(h.url + "/?view=components&collection=creative");
    await page.locator("html[data-ready]").waitFor();
    const group = page.locator(".vn-library[data-collection=creative]");
    results.creative = await group.locator(".vn-lib-card").count();
    assert.equal(results.creative, 18);
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll(".vn-lib-image img")]
          .filter((i) => i.getBoundingClientRect().top < innerHeight)
          .every((i) => i.complete && i.naturalWidth > 0),
      null,
      { timeout: 75000 },
    );
    await snap("creative");
    const card = page.locator('.vn-lib-image[data-key="case-mobius"]');
    await card.hover();
    await card.locator("iframe").waitFor();
    await page
      .locator('.vn-lib-image[data-key="case-mobius"][data-playing=native]')
      .waitFor({ timeout: 10000 });
    const stage = card
      .frameLocator("iframe")
      .locator("[data-vn-program] canvas");
    await stage.waitFor();
    results.hover = await stage.evaluate((c) =>
      c.closest("[data-vn-program]").sceneController.diagnostics(),
    );
    await snap("hover");
    await card.click();
    const knob = page.locator('.vn-tuner input[aria-label="带宽系数"]');
    await knob.fill("0.8");
    await page.mouse.move(20, 60);
    await snap("mobius");
    results.selected = await page.evaluate(() => p1Selected);
    results.parameter = Number(await knob.inputValue());
    assert.equal(results.parameter, 0.8);
    assert.equal(results.selected, "case-mobius");
  };
  await creative();
  if (process.argv.includes("--samples")) {
    // Legacy links should not inject project documents into the gallery.
    await page.goto(h.url + "/?view=templates&collection=samples");
    await page.locator("html[data-ready]").waitFor();
    results.templates = await page.locator(".vn-sheet").count();
    assert.equal(results.templates, h.store.templates.size);
    results.samples = h.store.samples.size;
    assert.equal(results.samples, 4);
    for (const id of h.store.samples.keys())
      assert.equal(await page.locator(`[data-key="${id}"]`).count(), 0);
    const template = h.store.template("style-clarity");
    await page.locator('.vn-lib-image[data-key="style-clarity"]').click();
    await page
      .locator('canvas[data-ready=true][data-page="1"]')
      .first()
      .waitFor();
    await snap("product");
    await page.getByRole("button", { name: "使用模板", exact: true }).click();
    results.title = (template.showcase || template.foundation).title;
    await page.locator("#newTitle").fill(results.title);
    await page.locator("#newUseExample").check();
    // Closing the sheet precedes refreshData + openNote. Don't navigate away
    // until the new Note has opened and its two requests have completed.
    const [visit, exports] = await Promise.all([
      ...["visit", "exports"].map((action) =>
        page.waitForResponse(
          (response) => response.url().endsWith("/" + action) && response.ok(),
          { timeout: 6500 },
        ),
      ),
      page.locator("#vnCreateNote").click(),
    ]);
    await Promise.all([visit.finished(), exports.finished()]);
    const created = h.store
      .listNotes(p.id)
      .find((n) => n.title === results.title);
    const copy = h.store.note(p.id, created.id);
    assert.ok(visit.url().endsWith("/" + copy.id + "/visit"));
    await page.waitForFunction(
      (id) => groups[0].active === id && !!vn.exports[id],
      copy.id,
      { timeout: 4500 },
    );
    assert.equal(copy.content, template.example);
    const expectedFiles = await h.store.templateAssetFiles(
      template.id,
      template.example,
    );
    const installed = new Set(h.store.listAssets(p.id).map((a) => a.name));
    results.installed = expectedFiles.map((a) => a.name);
    assert.ok(
      results.installed.length > 0 &&
        results.installed.every((f) => installed.has(f)),
    );
    results.copy = { templateId: copy.templateId, sourceMatches: true };
    await page.goto(h.url + "/?view=templates&item=studio-space");
    await page.locator("html[data-ready]").waitFor();
    await page.locator(".vn-lib-detail-title h1").waitFor({ timeout: 4500 });
    results.linked = await page.locator(".vn-lib-detail-title h1").innerText();
    assert.equal(results.linked, h.store.template("studio-space").name);
    const view = page.frameLocator("#tplInlinePreview iframe");
    await view.locator("#model3d").waitFor();
    await view.locator("#route").click();
    assert.equal(
      await view.locator("#route").getAttribute("aria-pressed"),
      "false",
    );
    await snap("pavilion");
    // The duplicate must remain discoverable when leaving the built-in edition.
    await page.getByRole("button", { name: "创建副本", exact: true }).click();
    await page.getByLabel("模板名称").fill("我的阅览亭");
    await page.getByRole("button", { name: "保存模板", exact: true }).click();
    await page
      .locator(".vn-lib-detail-title h1")
      .filter({ hasText: "我的阅览亭" })
      .waitFor({ timeout: 6500 });
    await page.locator(".vn-lib-detail-head > button").first().click();
    await page.locator('[data-filter="source"]').selectOption("mine");
    const mine = page.locator('.vn-library[data-collection="mine"]');
    results.own = await mine.locator(".vn-sheet h3").allTextContents();
    assert.deepEqual(results.own, ["我的阅览亭"]);
    const saved = [...h.store.templates.values()].find(
      (t) => t.name === results.own[0],
    );
    assert.equal(saved.example, h.store.template("studio-space").example);
    assert.equal(saved.purpose, "model");
    await mine
      .locator(".vn-sheet img")
      .first()
      .evaluate((img) => img.decode());
    await snap("mine");
  }
  assert.deepEqual(results.errors, []);
} finally {
  console.log(results);
  await fs.writeFile(
    out + "/report.json",
    JSON.stringify(results, null, 2) + "\n",
  );
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
