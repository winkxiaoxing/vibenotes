// Run after publish-catalog. All objects come from the actual publication,
// the layout proof of its final DOM, or the workbook attached to the slide.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import JSZip from "jszip";
import sharp from "sharp";
import { engineInfo } from "../../../server/render/index.js";
import { hash } from "../../../server/core/utils.js";
import { templateFacets } from "../../../shared/library-taxonomy.js";
import { checkOffice, checkPrint, unique } from "./check-exhibits.js";
import { exhibitFloors } from "./exhibit-floors.js";
import { auditText } from "./check-type.js";

const exec = promisify(execFile);
const read = (file) => fs.readFile(file, "utf8");
const json = async (file) => JSON.parse(await read(file));
const output = "qa/foundation/academic";
const ids = [];
for (const d of await fs.readdir("templates", { withFileTypes: true })) {
  if (!d.isDirectory() || d.name.startsWith("_")) continue;
  const meta = await json("templates/" + d.name + "/template.json");
  if (
    templateFacets(meta).visualStyle === "grid" &&
    ["pptx", "pdf"].includes(meta.type)
  )
    ids.push(meta.id);
}
assert.deepEqual(
  ids.sort(),
  Object.keys(exhibitFloors).sort(),
  "Update the academic catalogue floors",
);

const entries = [];
for (const [id, floor] of Object.entries(exhibitFloors)) {
  const root = "templates/" + id + "/",
    base = "qa/foundation/verified/" + id;
  const t = await json(root + "template.json"),
    report = await json(base + ".report.json"),
    layout = await json(base + ".layout.json");
  const md = await read(root + "example.md"),
    bytes = await fs.readFile(base + "." + t.type);
  assert.equal(report.sourceHash, hash(md), id + " source");
  assert.equal(report.engine, engineInfo.sourceHash, id + " engine");
  assert.equal(report.version, t.version, id + " version");
  assert.equal(report.sha256, hash(bytes), id + " publication");
  assert.equal(
    report.packageHash,
    hash(await fs.readFile(base + "-template.zip")),
    id + " template",
  );
  assert.equal(report.pages, floor.pages, id + " pages");
  const source = {
    figures: [
      ...md.matchAll(
        /!\[|^component: (?:text-image|diagram)$|^\x60\x60\x60(?:mermaid|chart)/gm,
      ),
    ].length,
    tables: [
      ...md.matchAll(
        /^component: text-table$|^\| *:?-{2}|^\x60\x60\x60table/gm,
      ),
    ].length,
  };
  for (const key of ["figures", "tables"])
    assert.ok(source[key] >= floor[key], id + " source " + key);

  const images = Array.from(
    md
      .replace(/<!--[\s\S]*?-->/gu, "")
      .matchAll(/assets\/([\w.-]+\.(?:svg|webp|png|jpg|jpeg))/giu),
    (m) => m[1],
  );
  unique(images, id + " image reference");
  const pixels = [];
  for (const name of images) {
    const img = await fs.readFile("templates/_assets/" + name);
    assert.equal(
      hash(img),
      report.assets.find((a) => a.name === name)?.sha256,
      id + " " + name,
    );
    // A changed filename or SVG title alone should never create a new exhibit.
    const thumbnail = await sharp(img)
      .flatten({ background: "#fff" })
      .resize(192, 192, { fit: "fill" })
      .greyscale()
      .raw()
      .toBuffer();
    pixels.push(hash(thumbnail));
  }
  unique(pixels, id + " rendered illustration");

  let stats;
  if (t.type === "pptx") {
    const deck = await JSZip.loadAsync(bytes, { checkCRC32: true });
    const pdf = base + "-preview.pdf";
    assert.equal(
      report.previewHash,
      hash(await fs.readFile(pdf)),
      id + " Office preview",
    );
    stats = await checkOffice(deck, layout, floor, id);
    stats.text = await auditText(pdf, deck, report.pages);
  } else {
    const exhibits = layout.exhibits;
    const counts = checkPrint(exhibits, floor, id);
    const { stdout } = await exec(
      "/usr/bin/pdftotext",
      ["-raw", base + ".pdf", "-"],
      { maxBuffer: 8 * 1024 * 1024 },
    );
    const sheets = stdout.split("\f").slice(0, -1);
    assert.equal(sheets.length, report.pages, id + " actual pages");
    stats = {
      ...counts,
      charts: 0,
      pages: layout.pages.map((p, i) => ({
        page: i + 1,
        layout: p.layout || "journal",
        exhibits: exhibits.filter((e) => e.section === i + 1),
      })),
    };
    if (["paper-pi", "paper-rdt"].includes(id)) {
      for (const text of [md, await read(root + "starter.md"), ...sheets])
        assert.doesNotMatch(text, /\p{Script=Han}/u, id + " language");
      const floats = layout.pages.flatMap((p) => p.floats);
      const plates = floats.filter((f) => f.pictures).map((f) => f.plate);
      unique(plates, id + " picture composition");
      assert.equal(
        floats.reduce((s, p) => s + p.pictures, 0),
        counts.pictures,
      );
      assert.equal(floats.filter((f) => f.register).length, counts.tables);
      stats.plates = plates;
      stats.hanCharacters = 0;
    }
  }
  assert.equal(stats.pictures, images.length, id + " visible pictures");
  const record = {
    id,
    name: t.name,
    format: t.type,
    sha256: report.sha256,
    source,
    ...stats,
  };
  entries.push(record);
  console.log(
    id,
    stats.pages.length,
    "pages,",
    stats.pictures,
    "pictures,",
    stats.charts,
    "native charts,",
    stats.tables,
    "tables",
  );
}

const totals = {};
for (const e of entries) {
  const total = (totals[e.format] ??= {
    documents: 0,
    pages: 0,
    pictures: 0,
    tables: 0,
    charts: 0,
    points: 0,
    zeros: 0,
    cells: 0,
  });
  total.documents++;
  total.pages += e.pages.length;
  for (const key of [
    "pictures",
    "tables",
    "charts",
    "points",
    "zeros",
    "cells",
  ])
    total[key] += e[key] || 0;
}
const rows = [
  [
    "模板",
    "格式",
    "页数",
    "原图",
    "现图",
    "原生图表原数",
    "当前原生图表",
    "原表",
    "现表",
    "绘图数值",
    "原稿 SHA-256",
  ],
];
for (const e of entries) {
  const f = exhibitFloors[e.id];
  rows.push([
    e.name,
    e.format,
    e.pages.length,
    f.release?.pictures.length ?? f.figures,
    e.pictures,
    f.release?.charts.length ?? "",
    e.charts || "",
    f.release?.tables.length ?? f.tables,
    e.tables,
    e.points ?? "",
    e.sha256,
  ]);
}
await fs.mkdir(output, { recursive: true });
await fs.writeFile(
  output + "/exhibits.json",
  JSON.stringify({ totals, entries }, null, 2) + "\n",
);
await fs.writeFile(
  output + "/图表清单.csv",
  "\uFEFF" +
    rows
      .map((row) =>
        row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n") +
    "\r\n",
);
console.log(totals);
