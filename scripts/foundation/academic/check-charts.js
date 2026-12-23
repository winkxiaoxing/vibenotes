// Audit the delivered OOXML, not renderer inputs. A graph can look correct
// in a viewer that uses the chart cache and change on "Edit Data" in Office.
import assert from "node:assert/strict";
import path from "node:path";
import JSZip from "jszip";
import { DOMParser } from "linkedom";
const elements = (node, name) => Array.from(node.getElementsByTagName(name));
const xml = async (zip, name) => {
  const entry = zip.file(name);
  assert.ok(entry, name + " is missing");
  return new DOMParser().parseFromString(
    await entry.async("string"),
    "text/xml",
  );
};
async function dataCells(bytes) {
  const book = await JSZip.loadAsync(bytes, { checkCRC32: true });
  const strings = elements(await xml(book, "xl/sharedStrings.xml"), "si").map(
    (s) => s.textContent,
  );
  const sheet = await xml(book, "xl/worksheets/sheet1.xml");
  const cells = new Map();
  for (const cell of elements(sheet, "c")) {
    const value = elements(cell, "v")[0]?.textContent;
    if (value == null) continue;
    const isText = cell.getAttribute("t") === "s";
    if (!isText) {
      assert.ok(!cell.getAttribute("t") || cell.getAttribute("t") === "n");
      assert.ok(
        value.trim() && Number.isFinite(+value),
        "Blank or nonnumeric chart cell " + cell.getAttribute("r"),
      );
    }
    const reading = isText ? strings[+value] : value;
    cells.set(cell.getAttribute("r"), reading);
  }
  return cells;
}

export async function chartSheet(deck, file, dest = new Set()) {
  const rels = await xml(
    deck,
    "ppt/charts/_rels/" + path.posix.basename(file) + ".rels",
  );
  const workbook = elements(rels, "Relationship").find((r) =>
    r.getAttribute("Type").endsWith("/package"),
  );
  assert.ok(
    workbook && !workbook.hasAttribute("TargetMode"),
    file + " embedded workbook",
  );
  const name = path.posix.join("ppt/charts", workbook.getAttribute("Target"));
  assert.match(name, /^ppt\/embeddings\/[^/]+\.xlsx$/);
  assert.ok(!dest.has(name), "Separate charts must not overwrite one another");
  dest.add(name);
  return dataCells(await deck.file(name).async("nodebuffer"));
}

export async function auditCharts(deck, title) {
  const counts = { charts: 0, series: 0, points: 0, labels: 0, zeros: 0 };
  const dest = new Set();
  for (const file of deck.file(/^ppt\/charts\/chart\d+\.xml$/)) {
    const sheet = await chartSheet(deck, file.name, dest);
    const obj = await xml(deck, file.name);
    counts.charts++;
    const series = elements(obj, "c:ser");
    assert.ok(series.length > 0, title + " " + file.name);
    for (const s of series) {
      counts.series++;
      const refs = elements(s, "c:f");
      assert.equal(
        refs.length,
        3,
        "Each series must reference its name, categories or X, and values",
      );
      for (const source of refs) {
        const id = title + " " + file.name + " " + source.textContent;
        const range = /^Sheet1!\$([A-Z]+)\$(\d+)(?::\$([A-Z]+)\$(\d+))?$/.exec(
          source.textContent,
        );
        assert.ok(range, id);
        const [, col, row, endCol = col, endRow = row] = range;
        assert.equal(col, endCol, id);
        const cache = source.parentElement;
        const points = elements(cache, "c:pt");
        assert.equal(points.length, 1 + Number(endRow) - Number(row), id);
        const numeric = cache.tagName === "c:numRef";
        points.forEach((pt, i) => {
          assert.equal(+pt.getAttribute("idx"), i, id);
          const addr = col + (Number(row) + i);
          assert.ok(sheet.has(addr), id + " " + addr);
          const display = elements(pt, "c:v")[0].textContent;
          if (numeric) {
            assert.ok(
              display.trim() && Number.isFinite(+display),
              id + " " + addr,
            );
            assert.ok(sheet.get(addr).trim(), id + " " + addr + " missing");
            assert.equal(+display, +sheet.get(addr), id + " " + addr);
            if (cache.parentElement.tagName !== "c:xVal") {
              counts.points++;
              if (+display === 0) counts.zeros++;
            }
          } else {
            assert.equal(display, sheet.get(addr), id + " " + addr);
            counts.labels++;
          }
        });
      }
    }
  }
  assert.equal(
    deck.file(/^ppt\/embeddings\/.*\.xlsx$/).length,
    counts.charts,
    title + " Excel count",
  );
  return counts;
}
