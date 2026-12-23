// Validate precisely what readers will receive, including a real extraction.
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { getBrowser, closeBrowser } from "../../../server/render/browser.js";
import { hash } from "../../../server/core/utils.js";
import { datasets, sources, exportTable } from "./datasets.js";

import { indexName } from "./slide-index.js";
import { verifyReader } from "./check-slide-index.js";
import { auditCharts } from "./check-charts.js";
import { auditText } from "./check-type.js";
import {
  slidesName,
  highlightsName,
  selection as picks,
} from "./slides-kit.js";
import { datedPages } from "../../../web/log-dates.js";

const exec = promisify(execFile);
// Compare the portable selection to Office's final pages, including both
// accessible text and drawings. Neither check alone detects all regressions.
async function printFingerprint(file, page) {
  const range = ["-f", String(page), "-l", String(page)];
  const { stdout: png } = await exec(
    "/usr/bin/pdftoppm",
    [...range, "-singlefile", "-scale-to", "1400", "-png", file],
    { encoding: "buffer", maxBuffer: 8 * 1024 * 1024 },
  );
  const { stdout: text } = await exec("/usr/bin/pdftotext", [
    ...range,
    "-layout",
    file,
    "-",
  ]);
  assert.ok(text.trim().length > 55 && png.length > 1000, file + " " + page);
  return { image: hash(png), text: hash(Buffer.from(text)) };
}
const dir = path.resolve("qa/foundation/academic");
const file = "VibeNotes-学术模板与成品.zip";
const json = async (name) =>
  JSON.parse(await fs.readFile(path.join(dir, name + ".json")));
const collection = await json("collection");
const imports = await json("imports");
const drafts = await json("drafts");
const dailyIds = drafts.filter((t) => t.repeatedPages).map((t) => t.id);
assert.equal(dailyIds.length, 4);
const logSamples = {};
const summary = {
  templates: 0,
  printPages: 0,
  logbook: { blank: 0, dates: [], generated: 0 },
  frames: 0,
  presentations: {
    pages: 0,
    steps: 0,
    charts: 0,
    series: 0,
    points: 0,
    zeros: 0,
    labels: 0,
    tables: 0,
    notes: 0,
    textBoxes: 0,
    paragraphs: 0,
    byDeck: [],
  },
  posters: [],
  sources: Object.keys(sources).length,
  tables: datasets.length,
  rows: 0,
  checks: [],
  issues: [],
};
const expect = (ok, context) => {
  if (!ok) summary.issues.push(context);
};
const bundle = await fs.readFile(path.join(dir, file));
summary.archive = hash(bundle);
const archive = await JSZip.loadAsync(bundle, { checkCRC32: true });
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "vn-academic-unpack-"));
const preview = path.join(dir, "checks");
await fs.mkdir(preview, { recursive: true });
try {
  const sums = (await archive.file("SHA256SUMS").async("string"))
    .trim()
    .split("\n");
  for (const line of sums) {
    const sha = line.slice(0, 64),
      name = line.slice(66);
    assert.equal(archive.file(name).unsafeOriginalName, name);
    const target = path.resolve(tmp, name);
    assert.ok(target.startsWith(tmp + path.sep));
    const bytes = await archive.file(name).async("nodebuffer");
    assert.equal(hash(bytes), sha, name);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes);
  }
  assert.equal(archive.file(/\.zip$/i).length, 20);
  assert.equal(archive.file(/\.pptx$/i).length, 7);
  assert.equal(archive.file(/\.pdf$/i).length, 27);
  assert.equal(archive.file(/\.html$/i).length, 5);
  assert.equal(archive.file(/\.webp$/i).length, 142);
  assert.equal(archive.file(/\.csv$/i).length, datasets.length + 1);
  assert.equal(archive.file(/\.md$/i).length, 4);
  summary.files = sums.length;
  const slideKitBytes = await fs.readFile(path.join(dir, slidesName));
  assert.equal(hash(slideKitBytes), collection.presentations.hash);
  const slideKit = await JSZip.loadAsync(slideKitBytes, { checkCRC32: true });
  assert.equal(slideKit.file(/\.pptx$/i).length, 7);
  assert.equal(slideKit.file(/\.pdf$/i).length, 8);
  assert.equal(
    slideKit.file(/\.csv$/i).length,
    collection.presentations.tables + 1,
  );
  const copyHashes = new Set();
  const list = (await slideKit.file("SHA256SUMS").async("string"))
    .trim()
    .split("\n");
  assert.equal(list.length, collection.presentations.files);
  for (const item of list) {
    const file = item.slice(66),
      sum = item.slice(0, 64);
    assert.equal(
      hash(await slideKit.file(file).async("nodebuffer")),
      sum,
      file,
    );
    copyHashes.add(sum);
  }
  for (const entry of collection.entries.filter((e) => e.format === "pptx")) {
    for (const f of entry.files.filter(
      (f) => f.label === "放映稿" || f.label === "静态 PDF",
    ))
      assert.ok(copyHashes.has(f.sha256), f.href);
  }
  assert.equal(slideKit.file(/\.html$/i).length, 1);
  const reader = await fs.readFile(path.join(dir, indexName));
  for (const pack of [archive, slideKit])
    assert.equal(
      hash(reader),
      hash(await pack.file(indexName).async("nodebuffer")),
    );
  assert.ok(copyHashes.has(hash(reader)));
  const selection = await fs.readFile(path.join(dir, highlightsName));
  assert.ok(copyHashes.has(hash(selection)));
  assert.equal(
    hash(selection),
    hash(await archive.file(highlightsName).async("nodebuffer")),
  );
  const proof = await PDFDocument.load(selection);
  assert.equal(proof.getPageCount(), 14);
  for (const p of proof.getPages())
    assert.ok(Math.abs(p.getWidth() / p.getHeight() - 16 / 9) < 0.001);
  summary.presentations.highlights = proof.getPageCount();
  let highlightPage = 0;
  const kit = await JSZip.loadAsync(
    await fs.readFile(path.join(dir, "工作日志-四种空稿.zip")),
    { checkCRC32: true },
  );
  assert.equal(kit.file(/\.zip$/i).length, 4);
  assert.equal(kit.file(/\.pdf$/i).length, 8);
  assert.equal(kit.file(/\.md$/i).length, 4);
  const hashes = new Set(
    await Promise.all(
      kit
        .file(/\.(zip|pdf|md)$/i)
        .map(async (f) => hash(await f.async("nodebuffer"))),
    ),
  );
  const calendarPage = path.join(tmp, "按日期生成日志.html");
  await fs.writeFile(
    calendarPage,
    await kit.file("按日期生成日志.html").async("string"),
  );
  for (const t of datasets) {
    const payload = await fs.readFile(
      path.join(tmp, "data", t.id + ".csv"),
      "utf8",
    );
    assert.equal(payload, exportTable(t));
    summary.rows += t.rows.length;
  }
  for (const entry of collection.entries) {
    const { id, format, pages, files } = entry;
    const imported = imports.find((i) => i.id === id);
    assert.equal(imported.sha256, files.at(-1).sha256, id);
    assert.equal(imported.source, entry.source, id);
    assert.equal(imported.pages, pages, id);
    assert.equal(imported.status, "passed");
    const receipt = path
      .resolve(dir, files[0].href)
      .slice(0, -format.length - 1);
    for (const f of files) {
      const p = path.resolve(dir, f.href);
      const bytes = await fs.readFile(p);
      assert.equal(hash(bytes), f.sha256);
      if (dailyIds.includes(id)) {
        assert.ok(hashes.has(f.sha256), f.href);
        if (f.href.endsWith(".md")) logSamples[id] = bytes.toString("utf8");
      }
      if (!f.href.endsWith(".pdf")) continue;
      const doc = await PDFDocument.load(bytes);
      if (f.href.endsWith("-blank.pdf")) {
        assert.equal(doc.getPageCount(), 1, id);
        const draft = drafts.find((t) => t.id === id);
        assert.equal(draft.sha256, hash(logSamples[id]));
        assert.equal(draft.repeatedPages, 5);
        summary.logbook.blank++;
        continue;
      }
      assert.equal(doc.getPageCount(), pages, id);
      const { stdout } = await exec("/usr/bin/pdftotext", ["-layout", p, "-"], {
        maxBuffer: 16777216,
      });
      const text = stdout.split("\f").slice(0, -1);
      assert.equal(text.length, pages, id);
      for (let i = 0; i < pages; i++) {
        expect(
          text[i].trim().length > 55,
          id + " " + f.label + " short page " + (i + 1),
        );
        expect(
          !/�|\bNaN\b|\bundefined\b/.test(text[i]),
          id + " " + f.label + " invalid glyph " + (i + 1),
        );
      }
      if (dailyIds.includes(id))
        for (const [index, page] of text.entries()) {
          const plain = page.replace(/\s/g, "");
          // Keep spaces between the axis ticks and numeric table cells.
          const dates = page.match(/\b\d{4}-\d\d-\d\d\b/g);
          assert.equal(dates?.length, 1, id);
          const date = dates[0];
          assert.equal(date, "2026-12-20");
          assert.ok(plain.includes("复核" + String(index + 1).padStart(2, "0")), id);
          assert.ok(/小结|本项结果/.test(plain), id);
          summary.logbook.dates.push(date);
        }
      if (f.href.endsWith("-A0.pdf")) {
        const { width, height } = doc.getPage(0).getSize();
        assert.ok(
          Math.abs((width * 25.4) / 72 - 841) < 0.4 &&
            Math.abs((height * 25.4) / 72 - 1189) < 0.4,
        );
        const images = await exec("/usr/bin/pdfimages", ["-list", p]);
        const pixels = images.stdout
          .split("\n")
          .filter((line) => /\simage\s/.test(line))
          .map((line) => line.trim().split(/\s+/))
          .map((fields) =>
            [fields[3], fields[4], fields[12], fields[13]].map(Number),
          );
        const fonts = await exec("/usr/bin/pdffonts", [p]);
        assert.doesNotMatch(fonts.stdout, /Type 3/);
        assert.ok(doc.getPage(0).node.Annots()?.size() >= 1, id);
        assert.match(
          text[0],
          id === "study-robot" ? /arXiv\s*2410\.07864/ : /arXiv\s*2203\.11171/,
        );
        assert.match(text[0], id === "study-robot" ? /room/i : /GSM8K/);
        assert.match(text[0], /图\s*A/);
        if (id === "study-robot")
          assert.ok(
            pixels.some(
              ([w, h, x, y]) => w === 1937 && h === 505 && x >= 150 && y >= 150,
            ),
          );
        else assert.equal(pixels.length, 0);
        summary.posters.push({
          id,
          mm: [width, height].map((pt) => +((pt * 25.4) / 72).toFixed(1)),
          pixels,
        });
      } else summary.printPages += pages;
    }
    for (const view of entry.views)
      assert.equal(
        hash(await fs.readFile(path.join(tmp, view.file))),
        view.sha256,
      );
    if (format === "pptx") {
      const deck = await JSZip.loadAsync(await fs.readFile(receipt + ".pptx"));
      const layouts = JSON.parse(await fs.readFile(receipt + ".layout.json"));
      const get = (p) => deck.file(p).async("string");
      assert.equal(layouts.slides.length || layouts.slides, pages);
      assert.equal(deck.file(/^ppt\/slides\/slide\d+\.xml$/).length, pages);
      summary.presentations.pages += pages;
      summary.presentations.steps += layouts.effects.reduce(
        (s, f) => s + f.steps,
        0,
      );
      const audit = await auditCharts(deck, id);
      assert.ok(audit.charts >= 2, id + " missing native charts");
      for (const [key, n] of Object.entries(audit))
        summary.presentations[key] += n;
      const detail = { id, pages, ...audit, tables: 0, cells: 0, selected: [] };
      const pdf = path.resolve(
        dir,
        files.find((f) => f.label === "静态 PDF").href,
      );
      const type = await auditText(pdf, deck, pages);
      Object.assign(detail, type);
      summary.presentations.textBoxes += type.textBoxes;
      summary.presentations.paragraphs += type.paragraphs;
      for (const original of picks[id]) {
        const sheet = ++highlightPage;
        const expected = await printFingerprint(pdf, original);
        assert.deepEqual(
          await printFingerprint(path.join(tmp, highlightsName), sheet),
          expected,
          id + " " + original + " → " + sheet,
        );
        detail.selected.push({ original, sheet, ...expected });
      }
      for (let i = 1; i <= pages; i++) {
        const slide = await get("ppt/slides/slide" + i + ".xml");
        const notes = await get("ppt/notesSlides/notesSlide" + i + ".xml");
        expect(
          notes.includes("https://"),
          id + " " + i + " missing note source",
        );
        summary.presentations.notes++;
        detail.tables += (slide.match(/<a:tbl>/g) || []).length;
        detail.cells += (slide.match(/<a:tc[\s>]/g) || []).length;
        expect(
          slide.includes("<p:transition"),
          id + " " + i + " missing transition",
        );
      }
      summary.presentations.tables += detail.tables;
      summary.presentations.byDeck.push(detail);
      for (const o of layouts.objects) {
        const eps = 0.011;
        expect(
          [o.x, o.y, o.w, o.h].every(Number.isFinite) &&
            o.x >= -eps &&
            o.y >= -eps &&
            o.x + o.w <= layouts.width + eps &&
            o.y + o.h <= layouts.height + eps,
          id +
            " " +
            o.page +
            " out of bounds " +
            o.kind +
            " " +
            o.x +
            " " +
            o.y,
        );
      }
    }
    summary.templates++;
  }
  assert.equal(highlightPage, summary.presentations.highlights);
  assert.equal(summary.logbook.blank, 4);
  assert.deepEqual(
    summary.logbook.dates.sort(),
    Array(14).fill("2026-12-20"),
  );
  assert.equal(summary.presentations.zeros, 14);
  const browser = await getBrowser();
  summary.presentations.reader = await verifyReader({
    browser,
    dir: tmp,
    collection,
    preview,
  });
  const exerciseLog = async (page, span) => {
    const form = page.locator("#logbook");
    await form.waitFor();
    const date = span === "week" ? "2028-02-28" : "2026-12-31";
    await form.locator("input").fill(date);
    await form.locator('[name="span"]').selectOption(span);
    const caption = { one: "1 页", workweek: "5 页", week: "7 页" }[span];
    for (const id of dailyIds) {
      await form.locator('[name="styleId"]').selectOption(id);
      const status = await form.locator("output").innerText();
      assert.ok(status.includes(caption) && status.includes(date), status);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        form.locator("button").click(),
      ]);
      assert.equal(
        await fs.readFile(await download.path(), "utf8"),
        datedPages(logSamples[id], date, span),
      );
      await download.delete();
      summary.logbook.generated++;
    }
  };
  for (const portable of [false, true]) {
    const base = portable ? tmp : dir;
    const page = await browser.newPage({
      offline: true,
      reducedMotion: "reduce",
      viewport: { width: 1480, height: 980 },
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (err) => summary.issues.push(err.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) summary.issues.push(r.url());
    });
    try {
      await page.goto(pathToFileURL(path.join(base, "index.html")).href, {
        waitUntil: "load",
      });
      const loadImages = () =>
        page.evaluate(async () => {
          await document.fonts.ready;
          const images = [...document.querySelectorAll(".art img")];
          images.forEach((i) => (i.loading = "eager"));
          await Promise.all(images.map((i) => i.decode()));
        });
      await loadImages();
      assert.doesNotMatch(
        await page.locator("body").innerText(),
        /undefined|NaN/,
      );
      const anchors = await page
        .locator("a")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
      const seen = new Set();
      for (const href of anchors) {
        if (href.startsWith("https://")) continue;
        if (href[0] === "#") {
          assert.equal(await page.locator(href).count(), 1, href);
          continue;
        }
        const [target, anchor] = href.split("#");
        if (anchor) {
          assert.equal(target, indexName);
          assert.ok(
            collection.entries.some(
              (e) => e.format === "pptx" && e.id + "/" + e.focus === anchor,
            ),
            href,
          );
        }
        const dest = path.resolve(base, target);
        if (portable) assert.ok(dest.startsWith(tmp + path.sep));
        await fs.access(dest);
        seen.add(href);
      }
      assert.equal(await page.locator(".edition:visible").count(), 20);
      assert.equal(await page.locator(".reference").count(), summary.sources);
      for (const width of [
        320, 390, 600, 768, 860, 960, 1100, 1200, 1440, 1920,
      ]) {
        await page.setViewportSize({ width, height: width < 620 ? 870 : 980 });
        const result = await page.evaluate(() => {
          const bad = [
            ...document.querySelectorAll(
              "article,.caption,.meta,.rowname,.downloads,.controls,.source,.data,h1,h2,h3,#logbook,#logbook form,#logbook label,#logbook button",
            ),
          ].filter(
            (el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2,
          );
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            bad: bad.map((el) => [el.className, el.innerText.slice(0, 20)]),
          };
        });
        expect(
          !result.overflow && !result.bad.length,
          JSON.stringify({ width, ...result }),
        );
        if (!portable && [390, 1440].includes(width))
          await page.screenshot({
            path: path.join(preview, "index-" + width + ".png"),
          });
      }
      await page.setViewportSize({ width: 1440, height: 920 });
      for (const b of await page.locator(".filter button").all()) {
        await b.click();
        const key = await b.getAttribute("data-filter");
        const visible = await page.locator(".shelf:visible").count();
        assert.equal(visible, key === "all" ? 7 : 1);
      }
      await page.locator('[data-filter="daily"]').click();
      await exerciseLog(page, portable ? "week" : "workweek");
      if (!portable)
        await page
          .locator("#group-daily")
          .screenshot({ path: path.join(preview, "logs-desktop.png") });
      await page.locator('[data-filter="all"]').click();
      await page.locator('[data-view="cover"]').click();
      await loadImages();
      assert.ok(
        await page
          .locator(".counter")
          .evaluateAll((ns) => ns.every((el) => el.textContent === "01")),
      );
      await page.locator('[data-view="focus"]').click();
      await loadImages();
      const open = page.locator("#reader");
      if (portable) {
        for (const e of collection.entries) {
          await page.locator("#item-" + e.id + " .art").click();
          await open.waitFor();
          assert.ok(
            (await page.locator("#full").getAttribute("src")).endsWith(
              "-" + e.focus + ".webp",
            ),
          );
          await page.keyboard.press("Home");
          for (const [i, view] of e.views.entries()) {
            if (i) await page.keyboard.press("ArrowRight");
            const img = page.locator("#full");
            assert.equal(await img.getAttribute("src"), view.file);
            if (e.format === "pptx")
              assert.equal(
                await open.locator("[data-lookup]").evaluate((el) => el.hash),
                "#" + e.id + "/" + (i + 1),
              );
            const dims = await img.evaluate(async (el) => {
              await el.decode();
              return [el.naturalWidth, el.naturalHeight];
            });
            assert.deepEqual(dims, [view.width, view.height]);
            summary.frames++;
          }
          await page.keyboard.press("Escape");
          await open.waitFor({ state: "hidden" });
        }
      } else {
        await page.locator("#item-study-spectral .art").click();
        await page.locator("#full").evaluate((el) => el.decode());
        await page.screenshot({ path: path.join(preview, "reader.png") });
        await page.locator("#zoom").click();
        assert.equal(
          await page.locator("#zoom").getAttribute("aria-pressed"),
          "true",
        );
        await page.locator("#close").click();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator("#item-style-paper .art").click();
        await page.locator("#full").evaluate((el) => el.decode());
        await page.screenshot({
          path: path.join(preview, "reader-mobile.png"),
        });
        await page.locator("#close").click();
      }
      if (portable) {
        await page.setViewportSize({ width: 390, height: 860 });
        await page.goto(pathToFileURL(calendarPage).href);
        await exerciseLog(page, "one");
        await page.screenshot({
          path: path.join(preview, "logbook-mobile.png"),
          fullPage: true,
        });
      }
      summary.checks.push({
        portable,
        localLinks: seen.size,
        widths: 10,
        filters: 8,
      });
    } finally {
      await page.close();
    }
  }
  console.log(JSON.stringify(summary).slice(0, 900));
  assert.equal(summary.frames, 142);
  assert.equal(summary.logbook.generated, 12);
  assert.equal(summary.printPages, 142);
  assert.deepEqual(summary.issues, []);
  await fs.writeFile(
    dir + "/verification.json",
    JSON.stringify(summary, null, 2) + "\n",
  );
} finally {
  await closeBrowser();
  await fs.rm(tmp, { recursive: true, force: true });
}
