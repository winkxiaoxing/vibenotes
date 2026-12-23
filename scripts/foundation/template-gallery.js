// A single, isolated gallery walkthrough. No existing project is opened.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { folioFocus } from "./folios/focus.js";
import { focusPages } from "./academic/reading-list.js";
import { hash } from "../../server/core/utils.js";
import {
  builtinAssetVersion,
  libraryDigest,
  loadPreviewPack,
  verifyPackedPreview,
} from "../../server/library-preview-pack.js";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
import {
  templateStyles,
  purposesByStyle,
} from "../../shared/library-taxonomy.js";

const out = "qa/foundation/gallery",
  h = await harness({ hidden: true });
await fs.mkdir(out, { recursive: true });
try {
  const project = await h.store.createProject({ name: "VibeNotes 编辑室" });
  const page = await (
    await getBrowser()
  ).newPage({
    viewport: { width: 1560, height: 1020 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 210)));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  const report = { styles: {}, formats: {}, errors };
  const snap = async (name) => {
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll(".vn-templates img"))
        .filter((im) => im.getBoundingClientRect().top < innerHeight)
        .every((im) => im.complete && im.naturalWidth > 0),
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll(".vn-templates img")]
          .filter((im) => im.getBoundingClientRect().top < innerHeight)
          .map((im) => im.decode()),
      );
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });
    await page.screenshot({ path: out + "/" + name + ".png" });
  };
  try {
    await page.goto(h.url + "/?view=templates");
    await page.locator("html[data-ready]").waitFor();
    const cards = page.locator(".vn-sheet");
    await page.locator(".vn-templates").waitFor();
    await snap("templates");
    const sizes = (report.cards = {});
    const measure = async (view) => {
      const items = await cards.evaluateAll((cards) =>
        cards.map((card) => {
          const r = card.querySelector(".vn-lib-image").getBoundingClientRect();
          return [card.dataset.medium, r.width, r.height];
        }),
      );
      sizes[view] = {};
      for (const [medium, w, h] of items) {
        const [rw, rh] = sizes.all?.[medium] || [w, h];
        assert.ok(
          w > 0 && h > 0 && Math.abs(w - rw) < 1 && Math.abs(h - rh) < 1,
          `${view} ${medium} measures ${w} × ${h}, expected ${rw} × ${rh}`,
        );
        sizes[view][medium] = [w, h];
      }
    };
    const checkZoom = async (format) => {
      const frame = page
        .locator(`.vn-artifact[data-format="${format}"]`)
        .first();
      await frame.waitFor();
      const label = page.locator(".vn-lib-preview-zoom output");
      for (const [button, expected] of [
        ["", 50],
        ["放大预览", 60],
        ["重置预览缩放", 50],
      ]) {
        if (button)
          await page.getByRole("button", { name: button, exact: true }).click();
        assert.equal(await label.innerText(), expected + "%");
        assert.equal(await frame.getAttribute("data-zoom"), String(expected));
      }
      (report.zoom ??= {})[format] = [50, 60, 50];
    };
    await measure("all");
    const gallery = await cards.evaluateAll((rows) =>
      rows.map((r) => ({
        id: r.querySelector("button").dataset.key,
        format: r.dataset.medium,
        style: r.dataset.style,
        purpose: r.dataset.purpose,
      })),
    );
    assert.deepEqual(
      new Set(gallery.map((x) => x.id)),
      new Set(h.store.templates.keys()),
    );
    assert.ok(gallery.every((t) => !h.store.samples.has(t.id)));
    for (const style of Object.keys(templateStyles)) {
      const rows = gallery.filter((t) => t.style === style);
      assert.deepEqual(
        new Set(rows.map((x) => x.purpose)),
        new Set(purposesByStyle[style]),
      );
      report.styles[style] = rows.length;
    }
    for (const { format } of gallery)
      report.formats[format] = (report.formats[format] || 0) + 1;
    assert.deepEqual(report.formats, { pdf: 33, pptx: 22, html: 10 });
    await page.locator('[data-side="inside"]').click();
    await snap("template-insides");
    await page.locator('[data-style-choice="architecture"]').click();
    await page.locator('.vn-shelves[data-trio="true"]').waitFor();
    assert.equal(await cards.count(), 3);
    await snap("architecture-inside");
    await measure("architecture");
    await page.locator('[data-side="cover"]').click();
    await snap("architecture");
    await page
      .locator('.vn-sheet[data-medium="html"] .vn-lib-image')
      .first()
      .click();
    await checkZoom("html");
    await page.locator(".vn-lib-detail-head > button").first().click();
    await page.locator(".vn-current-list [data-clear]").click();
    await page.locator('[data-style-choice="grid"]').click();
    await snap("academic-grid");
    await measure("grid");
    assert.equal(await cards.count(), 20);
    assert.equal(await page.locator(".vn-academic [data-use]").count(), 7);
    await page.locator('[data-side="inside"]').click();
    await snap("academic-grid-inside");
    // Check the actual card response, even for rows below the fold. An old
    // preview pack could otherwise serve a cover when the user chose inside.
    const pack = await loadPreviewPack();
    const version = await builtinAssetVersion(h.store.templatesDir);
    report.academicInside = [];
    for (const [id, selected] of focusPages) {
      const item = h.store.template(id);
      const digest = libraryDigest(item, item.type, false, version);
      const entry = pack[digest];
      assert.equal(entry?.id, id);
      assert.ok(await verifyPackedPreview(entry), id);
      if (item.type === "html" || item.examplePages === 1) continue;
      assert.equal(entry.inside.page, selected, id);
      const res = await fetch(
        h.url +
          "/api/templates/" +
          id +
          "/thumbnail?format=" +
          item.type +
          "&size=card&side=inside",
        { headers: { authorization: "Bearer " + h.store.adminToken } },
      );
      assert.ok(res.ok, id);
      assert.equal(
        hash(Buffer.from(await res.arrayBuffer())),
        entry.inside.sha256,
        id,
      );
      if (item.type === "pptx")
        assert.equal(entry.rehearsal.length, entry.pages, id);
      report.academicInside.push({
        id,
        page: selected,
        sha256: entry.inside.sha256,
      });
    }
    assert.equal(report.academicInside.length, 15);
    await page.locator('[data-purpose-choice="defense"]').click();
    await page.locator('[data-filter="format"]').selectOption("pptx");
    assert.ok(await cards.count());
    assert.equal(
      await page
        .locator('.vn-sheet:not([data-purpose="defense"][data-medium="pptx"])')
        .count(),
      0,
    );
    await measure("filtered");
    await page.locator('.vn-lib-image[data-key="study-spectral"]').click();
    await checkZoom("pptx");
    const map = page.locator("#vnLibraryInspector .vn-layout-map");
    await map.locator("summary").click();
    const source = h.store.template("study-spectral");
    const total = source.examplePages;
    assert.equal(await map.locator("li").count(), total);
    assert.match(await map.innerText(), /对象动画/);
    assert.match(await map.innerText(), /深浅对应绝对值/);
    const tryButton = page.getByRole("button", { name: "试放", exact: true });
    await tryButton.click();
    const dialog = page.locator("dialog.vn-rehearsal");
    const step = async (p, s) => {
      await dialog
        .locator(`.vn-rehearsal-page[data-page="${p}"][data-step="${s}"]`)
        .waitFor();
    };
    await step(1, 0);
    assert.equal(await dialog.locator("[data-object]").count(), 0);
    await page.keyboard.press("ArrowRight");
    await step(2, 0);
    await dialog.locator(".vn-rehearsal-page").click();
    await step(2, 1);
    await dialog.locator("[data-previous]").click();
    await step(2, 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await dialog.locator("[data-next]").click();
    await step(2, 1);
    await dialog
      .locator('canvas[data-object="table"][data-effect="right"]')
      .waitFor();
    await dialog.evaluate(async (el) => {
      await Promise.all(
        el.getAnimations({ subtree: true }).map((a) => a.finished),
      );
    });
    await page.screenshot({ path: out + "/rehearsal.png" });
    const jump = dialog.locator("[data-slide]");
    await jump.selectOption("5");
    await step(6, 0);
    await dialog
      .locator('canvas[data-object="chart"][data-effect="up"]')
      .waitFor();
    await jump.selectOption("3");
    await step(4, 0);
    await dialog.locator("[data-next]").click();
    await step(4, 1);
    const movingShapes = dialog.locator(
      'canvas[data-object="shape"][data-effect="move"]',
    );
    await movingShapes.first().waitFor();
    assert.equal(await movingShapes.count(), 7); // axis and six per-task markers
    await dialog.locator("[data-replay]").click();
    await step(4, 0);
    await dialog
      .locator('canvas[data-object="text"][data-effect="move"]')
      .first()
      .waitFor();
    await jump.selectOption("1");
    await step(2, 0);
    await dialog
      .locator('canvas[data-object="picture"][data-effect="scale"]')
      .waitFor();
    await page.keyboard.press("End");
    const layout = JSON.parse(
      await fs.readFile(
        "qa/foundation/verified/study-spectral.layout.json",
        "utf8",
      ),
    );
    assert.equal(layout.effects.length, total);
    const endStep = layout.effects.at(-1).steps;
    assert.ok(endStep > 0);
    await step(total, endStep);
    assert.equal(await dialog.locator("[data-next]").innerText(), "从头试放");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    report.rehearsal = {
      template: "study-spectral",
      pages: total,
      endStep,
      observed: ["text", "picture", "chart", "shape", "table"],
      selectAndReplay: true,
      reducedMotion: true,
      keyboard: true,
    };
    await page.getByRole("button", { name: "下载放映稿" }).click();
    await page.locator("#vnExportLocation").selectOption("browser");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#vnExportConfirm").click(),
    ]);
    const downloaded = await fs.readFile(await download.path());
    assert.ok(
      downloaded.equals(
        await fs.readFile("qa/foundation/verified/study-spectral.pptx"),
      ),
    );
    report.slideshow = downloaded.length;
    await page.locator(".vn-lib-detail-head > button").first().click();
    // From filtered academic results, enter the dedicated PPTX shelf. A
    // global PPTX format search also includes business and academic decks.
    await page.locator('[data-style-choice="pptx"]').click();
    assert.equal(await cards.count(), 8);
    assert.equal(
      await page.locator('[data-filter="format"] option').count(),
      1,
    );
    assert.equal(
      await page.locator('[data-filter="format"]').inputValue(),
      "pptx",
    );
    assert.equal(
      await page.locator('.vn-sheet:not([data-medium="pptx"])').count(),
      0,
    );
    assert.deepEqual(
      new Set(
        await cards.evaluateAll((items) =>
          items.map((t) => t.querySelector("button").dataset.key),
        ),
      ),
      new Set(folioFocus.keys()),
    );
    await measure("pptx");
    await page.locator('[data-side="cover"]').click();
    await snap("pptx-group");
    await page.locator('[data-side="inside"]').click();
    await snap("pptx-group-insides");
    report.pptxInside = [];
    for (const [id, selected] of folioFocus) {
      const item = h.store.template(id);
      const entry = pack[libraryDigest(item, "pptx", false, version)];
      assert.equal(entry?.id, id);
      assert.equal(entry.pages, 10);
      assert.ok(await verifyPackedPreview(entry), id);
      assert.equal(entry.inside.page, selected, id);
      assert.equal(entry.rehearsal.length, 10);
      const res = await fetch(
        h.url +
          "/api/templates/" +
          id +
          "/thumbnail?format=pptx&size=card&side=inside",
        {
          headers: { authorization: "Bearer " + h.store.adminToken },
        },
      );
      assert.ok(res.ok, id);
      assert.equal(
        hash(Buffer.from(await res.arrayBuffer())),
        entry.inside.sha256,
        id,
      );
      report.pptxInside.push({
        id,
        page: selected,
        sha256: entry.inside.sha256,
      });
    }
    for (const use of purposesByStyle.pptx) {
      const filter = page.locator('[data-purpose-choice="' + use + '"]');
      await filter.click();
      assert.equal(await cards.count(), 2, use);
      assert.equal(
        await page.locator('.vn-sheet[data-purpose="' + use + '"]').count(),
        2,
      );
      await filter.click();
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await snap("pptx-laptop");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.locator('.vn-lib-image[data-key="deck-form"]').click();
    await page.locator("#vnLibraryInspector .vn-layout-map summary").click();
    assert.equal(await map.locator("li").count(), 10);
    assert.match(await map.innerText(), /十二栏模数分布图/);
    assert.match(await map.innerText(), /起始、结束、负责人/);
    await page.screenshot({ path: out + "/pptx-detail.png" });
    await tryButton.click();
    await step(1, 0);
    await jump.selectOption("4");
    await step(5, 0);
    await dialog.locator('canvas[data-object="chart"]').first().waitFor();
    await page.keyboard.press("End");
    await dialog.locator('.vn-rehearsal-page[data-page="10"]').waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "使用模板", exact: true }).click();
    assert.equal(await page.locator("#newFormat").inputValue(), "pptx");
    assert.equal(
      await page.locator('input[name="vnNewTemplate"]:checked').inputValue(),
      "deck-form",
    );
    assert.equal(await page.locator("#newUseExample").isChecked(), false);
    await page.locator("#newTitle").fill("城市建筑摄影展");
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/visit") && r.ok()),
      page.locator("#vnCreateNote").click(),
    ]);
    const deck = h.store
      .listNotes(project.id)
      .find((n) => n.templateId === "deck-form");
    assert.equal(
      h.store.note(project.id, deck.id).content,
      h.store.template("deck-form").starter,
    );
    report.pptxStarter = deck.templateId;
    await page.setViewportSize({ width: 1560, height: 1020 });
    await page.goto(h.url + "/?view=templates");
    await page.locator("html[data-ready]").waitFor();
    await page.locator('[data-filter="format"]').selectOption("pptx");
    assert.equal(await cards.count(), 22);
    await page.locator('[data-style-choice="posters"]').click();
    assert.equal(
      await page.locator(".vn-poster-wall [data-medium=pdf]").count(),
      16,
    );
    assert.equal(await cards.count(), 16);
    assert.equal(
      await page.locator('[data-filter="format"] option').count(),
      1,
    );
    assert.equal(
      await page.locator('[data-filter="format"]').inputValue(),
      "pdf",
    );
    assert.ok(await page.locator(".vn-switch-side").isHidden());
    await snap("poster-wall");
    await measure("posters");
    await page.locator(".vn-current-list [data-clear]").click();
    await page.locator('[data-side="cover"]').click();
    const search = page.locator('[type="search"][aria-label="搜索模板"]');
    await search.fill("pai0");
    assert.equal(
      await page.locator('.vn-lib-image[data-key="paper-pi"]').count(),
      1,
    );
    await search.fill("");
    await page
      .locator('[type="search"][aria-label="搜索模板"]')
      .fill("罗马万神殿 pdf");
    assert.equal(await cards.count(), 1);
    await page.locator('.vn-lib-image[data-key="edition-space"]').click();
    await checkZoom("pdf");
    assert.ok(
      (await page.locator("#vnLibraryInspector .vn-layout-map li").count()) >=
        2,
    );
    await page.getByRole("button", { name: "使用模板", exact: true }).click();
    assert.equal(
      await page.locator('input[name="vnNewTemplate"]:checked').inputValue(),
      "edition-space",
    );
    assert.ok(!(await page.locator("#newUseExample").isChecked()));
    await page.locator("#newTitle").fill("万神殿几何分析");
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/visit") && r.ok()),
      page.locator("#vnCreateNote").click(),
    ]);
    const copy = h.store
      .listNotes(project.id)
      .find((n) => n.templateId === "edition-space");
    assert.equal(
      h.store.note(project.id, copy.id).content,
      h.store.template(copy.templateId).starter,
    );
    report.starter = copy.templateId;
    assert.deepEqual(errors, []);
    await fs.writeFile(
      out + "/templates.json",
      JSON.stringify(report, null, 2) + "\n",
    );
  } catch (e) {
    console.log(errors);
    await page.screenshot({ path: "/tmp/vn-template-error.png" });
    throw e;
  } finally {
    await page.close();
  }
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
