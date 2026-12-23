// Test the single-file handout, using only the bytes from the distribution.
// The originating slides, workbook caches, and Office/PDF captures are
// checked separately in check-collection and check-charts.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { hash } from "../../../server/core/utils.js";
import { verifyReadings } from "./check-values.js";
import { indexName } from "./slide-index.js";
import { datasets, exportTable, sources } from "./datasets.js";

async function download(page) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#save").click(),
  ]);
  assert.match(file.suggestedFilename(), /\.csv$/);
  const csv = await fs.readFile(await file.path(), "utf8");
  await file.delete();
  return csv;
}

export async function verifyReader({ browser, dir, collection, preview }) {
  const file = path.join(dir, indexName);
  const bytes = await fs.readFile(file);
  const embedded = bytes
    .toString("utf8")
    .match(
      /<script id="archive" type="application\/json">([\s\S]+?)<\/script>/,
    );
  assert.ok(embedded);
  const { decks, data, refs, stats } = JSON.parse(embedded[1]);
  const readings = verifyReadings(decks);
  assert.equal(readings.checked, stats.points);
  assert.deepEqual(stats, collection.presentations.reader);
  assert.deepEqual(
    [
      stats.decks,
      stats.pages,
      stats.tables,
      stats.cells,
      stats.charts,
      stats.points,
      stats.datasets,
    ],
    [7, 82, 74, 2064, 30, 395, 33],
  );
  const entries = collection.entries.filter((t) => t.format === "pptx");
  assert.deepEqual(
    decks.map((t) => t.id),
    entries.map((t) => t.id),
  );
  for (const [key, ref] of Object.entries(refs)) {
    assert.deepEqual(ref, sources[key]);
    assert.ok(ref[3].startsWith("https://"));
  }
  for (const [id, d] of Object.entries(data)) {
    const t = datasets.find((a) => a.id === id);
    assert.deepEqual(d, { ...t, csv: exportTable(t) });
  }
  const related = new Set();
  let references = 0,
    links = 0;
  for (const [i, deck] of decks.entries()) {
    assert.equal(deck.pages.length, entries[i].pages);
    for (const [j, p] of deck.pages.entries()) {
      assert.ok(p.title && p.citation && p.talk && p.keys.length);
      references += p.keys.length;
      for (const d of p.data) related.add(d);
      links += p.data.length;
      assert.equal(
        hash(Buffer.from(p.src.split(",")[1], "base64")),
        entries[i].views[j].sha256,
      );
    }
  }
  assert.deepEqual(related, new Set(Object.keys(data)));
  const issues = [];
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 980 },
    reducedMotion: "reduce",
  });
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) issues.push(req.url());
  });
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") issues.push(e.text().slice(0, 140));
  });
  page.setDefaultTimeout(6500);
  const img = page.locator("#slide");
  const snap = async (name) =>
    page.screenshot({ path: path.join(preview, "page-data-" + name + ".png") });
  const widths = [
    320, 360, 390, 600, 700, 768, 950, 960, 1100, 1201, 1440, 1920,
  ];
  try {
    await page.goto(pathToFileURL(file).href + "#role-curator/7");
    await page.waitForFunction(() =>
      document.querySelector("#slide").alt.includes("五升三降"),
    );
    await page.evaluate(() => document.fonts.ready);
    await img.evaluate((i) => i.decode());
    await snap("1440");
    const buttons = page.locator("#openTables button");
    await buttons.first().click();
    await page.locator("#viewer").waitFor();
    const native = await download(page);
    assert.ok(
      native.includes("MMLU") &&
        native.includes("37.45") &&
        native.includes("40.4") &&
        native.includes("https://"),
    );
    await page.locator("#switch button").nth(1).click();
    const deltas = await download(page);
    assert.ok(deltas.includes("11.35") && deltas.includes(',"0",'));
    await page.locator("#switch button").nth(2).click();
    const chart = await download(page);
    assert.ok(
      chart.includes("57.35") &&
        chart.includes("FW-Edu") &&
        chart.includes("SIQA"),
    );
    await page.locator("#switch button").last().click();
    assert.equal(await download(page), data["fineweb-endpoints"].csv);
    await snap("source");
    await page.keyboard.press("Escape");
    await page.locator("#viewer").waitFor({ state: "hidden" });
    await page.keyboard.press("/");
    const query = page.locator("#query");
    await query.fill("HumanEval");
    assert.ok((await page.locator("#results button").count()) >= 2);
    await page
      .locator("#results button")
      .filter({ hasText: "在两个规模上均有提升" })
      .click();
    assert.ok(page.url().endsWith("#annual-network/12"));
    await page.keyboard.press("f");
    await page.locator("#full").evaluate((i) => i.decode());
    await page.locator("#fit").click();
    assert.ok(await page.locator("#fit.zoom").count());
    await page.keyboard.press("ArrowRight");
    assert.ok(page.url().endsWith("#annual-network/13"));
    assert.equal(await page.locator("#fit.zoom").count(), 0);
    await page.keyboard.press("Escape");
    await page.locator("#screen").waitFor({ state: "hidden" });
    await page.locator("#search").click();
    await query.fill("第 2 页");
    assert.equal(await page.locator("#results button").count(), 7);
    await query.fill("不可能匹配到的任务");
    assert.equal(await page.locator("#results button").count(), 0);
    await page.keyboard.press("Escape");
    await page.locator("#finder").waitFor({ state: "hidden" });

    // Check every projection and every table switch in the browser. Match
    // exact rendered cells, including signs, newlines, and displayed precision.
    const totals = await page.evaluate(async () => {
      const $ = (id) => document.getElementById(id);
      const { decks, refs, data } = JSON.parse($("archive").textContent);
      let pages = 0,
        tables = 0,
        charts = 0,
        cells = 0,
        related = 0;
      const check = (test, id) => {
        if (!test) throw Error(id);
      };
      for (const [di, d] of decks.entries()) {
        $("shelf").children[di].click();
        check(
          location.hash === "#" + d.id + "/" + d.focus,
          d.id + " selection",
        );
        for (const [i, p] of d.pages.entries()) {
          const title = d.id + " " + (i + 1);
          $("pages").children[i].click();
          await $("slide").decode();
          check(
            $("slide").getAttribute("src") === p.src &&
              $("slide").naturalWidth > 1100,
            title + " bitmap",
          );
          check(
            $("locator").textContent === p.citation &&
              $("talk").textContent === p.talk,
            title + " talk",
          );
          check(
            $("prev").disabled === (i === 0) &&
              $("next").disabled === (i === d.pages.length - 1),
            title + " controls",
          );
          check(
            $("refsList").children.length === p.keys.length,
            title + " source count",
          );
          check(
            new Set(Array.from($("refsList").children, (a) => a.textContent))
              .size === p.keys.length,
            title + " unique source labels",
          );
          check(
            $("alternate").hidden === !p.keys.includes("sc") &&
              $("alternate").href === "https://arxiv.org/abs/2203.11171",
            title + " abstract",
          );
          p.keys.forEach((k, j) =>
            check(
              $("refsList").children[j].getAttribute("href") === refs[k][3],
              title + " source",
            ),
          );
          pages++;
          const rows = [
            ...p.tables,
            ...p.books.map((b) => b.rows),
            ...p.data.map((k) => [data[k].header, ...data[k].rows]),
          ];
          check(
            $("openTables").children.length === rows.length,
            title + " links",
          );
          check($("readings").hidden === !rows.length, title + " visibility");
          if (!rows.length) continue;
          $("openTables").firstElementChild.click();
          check(
            $("switch").children.length === rows.length,
            title + " tab count",
          );
          for (const [j, r] of rows.entries()) {
            $("switch").children[j].click();
            const t = $("viewer").querySelector("table");
            const actual = Array.from(t.rows, (tr) =>
              Array.from(tr.cells, (c) => c.textContent),
            );
            check(
              JSON.stringify(actual) ===
                JSON.stringify(r.map((line) => line.map(String))),
              title + " table " + j,
            );
            const csv = decodeURIComponent(
              $("save").getAttribute("href").split(",")[1],
            );
            check(
              csv.startsWith("\uFEFF") && csv.includes("https://"),
              title + " export " + j,
            );
            const src = j - p.tables.length - p.books.length;
            if (src >= 0) {
              check(csv === data[p.data[src]].csv, title + " raw data");
              related++;
            } else if (j < p.tables.length) {
              cells += r.flat().length;
              tables++;
            } else {
              charts++;
            }
          }
          $("viewer").close();
        }
      }
      return { pages, charts, tables, cells, related };
    });
    assert.deepEqual(totals, {
      pages: stats.pages,
      charts: stats.charts,
      tables: stats.tables,
      cells: stats.cells,
      related: links,
    });
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 620 ? 820 : 950 });
      const over = await page.evaluate(() => {
        const issues = [];
        for (const [i, deck] of JSON.parse(
          document.getElementById("archive").textContent,
        ).decks.entries()) {
          document.getElementById("shelf").children[i].click();
          if (document.documentElement.scrollWidth > innerWidth + 1)
            issues.push(deck.id);
          for (const node of document.querySelectorAll(
            ".folio, #pages, .where, aside section, #openTables button, #shelf button, .mast .wrap",
          )) {
            if (node.clientWidth && node.scrollWidth > node.clientWidth + 2)
              issues.push([
                deck.id,
                node.tagName,
                node.className,
                node.innerText.slice(0, 20),
              ]);
          }
        }
        return issues;
      });
      assert.deepEqual(over, [], width + "px " + JSON.stringify(over));
      if (width === 390) {
        await page.locator("#compact").selectOption("4");
        await page.locator("#jump").selectOption("6");
        assert.ok(page.url().endsWith("#role-curator/7"));
        await img.evaluate((i) => i.decode());
        await page.evaluate(() => window.scrollTo(0, 0));
        await snap("390");
        await buttons.first().click();
        await page.locator("#panHint").waitFor();
        await snap("table-mobile");
        const movement = await page.locator(".scroll").evaluate((node) => {
          const x = () =>
            node.querySelector("tbody td").getBoundingClientRect().left;
          const before = x();
          node.scrollLeft = node.scrollWidth;
          return node.scrollLeft > 0 && Math.abs(x() - before) < 2;
        });
        assert.ok(movement);
        await page.locator("#viewer .close").click();
      }
    }
    assert.deepEqual(issues, []);
    return {
      sha256: hash(bytes),
      ...stats,
      readings,
      links,
      references,
      downloads: 3,
      widths,
      issues,
    };
  } finally {
    await page.close();
  }
}
