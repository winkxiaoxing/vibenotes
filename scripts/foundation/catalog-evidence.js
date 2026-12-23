// Build a portable index of stated sources. Validate its link to actual
// rendered work without copying any project data or third-party publications.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { hash } from "../../server/core/utils.js";
import { engineInfo } from "../../server/render/index.js";
import {
  templateFacets,
  templateStyles,
  templatePurposes,
} from "../../shared/library-taxonomy.js";
import { heldTemplates } from "../release/rights.js";

const rows = [],
  work = "qa/foundation/verified/";
for (const d of await fs.readdir("templates", { withFileTypes: true })) {
  if (!d.isDirectory() || d.name.startsWith("_")) continue;
  const id = d.name,
    root = "templates/" + id + "/";
  const read = (file) => fs.readFile(root + file, "utf8");
  const t = JSON.parse(await read("template.json")),
    { visualStyle, purpose } = templateFacets(t);
  const body = await read("example." + (t.type === "html" ? "html" : "md"));
  const basis = (await read("INSTRUCTIONS.md")).split("## 样例依据")[1]?.trim();
  const report = JSON.parse(
    await fs.readFile(work + id + ".report.json", "utf8"),
  );
  assert.ok(basis, id);
  assert.equal(t.exampleIsSynthetic, false, id);
  assert.equal(report.template, id);
  assert.equal(report.sourceHash, hash(body), id);
  assert.equal(report.engine, engineInfo.sourceHash, id);
  assert.equal(report.pages, t.exampleSections || t.examplePages, id);
  assert.equal(report.preview, "ready", id);
  assert.ok(
    !report.diagnostics.some(
      (d) => d.severity === "error" || d.code === "EDITION_REFLOW",
    ),
    id,
  );
  const assets = [];
  for (const { name, sha256 } of report.assets) {
    assert.equal(
      sha256,
      hash(await fs.readFile("templates/_assets/" + name)),
      name,
    );
    assets.push(name);
  }
  const links = [...basis.matchAll(/\]\((https:\/\/[^\s)]+)\)/g)].map(
    (m) => m[1],
  );
  if (visualStyle === "posters")
    assert.ok(links.includes(body.match(/\]\((https:\/\/[^)]+)\)/)?.[1]), id);
  const paper = assets.some((name) =>
    /^(pi0|rdt)-(original-|method)/.test(name),
  );
  assert.equal(heldTemplates.includes(id), paper, id);
  for (const [suffix, digest] of [
    ["." + t.type, report.sha256],
    ["-template.zip", report.packageHash],
    ["-cover.png", report.thumbnail],
  ])
    assert.equal(
      hash(await fs.readFile(work + id + suffix)),
      digest,
      id + suffix,
    );
  rows.push({
    id,
    name: t.name,
    field: templateStyles[visualStyle],
    purpose: templatePurposes[purpose],
    type: t.type,
    count: report.pages,
    links,
    basis,
    assets,
    paper,
    bodySha256: hash(body),
    publicationSha256: report.sha256,
    packageSha256: report.packageHash,
  });
}
assert.equal(rows.length, 65);
const measures = {};
for (const { type, count } of rows) {
  const total = (measures[type] ??= { works: 0, pages: 0 });
  total.works++;
  total.pages += count;
}
assert.deepEqual(measures, {
  pdf: { works: 33, pages: 84 },
  pptx: { works: 22, pages: 212 },
  html: { works: 10, pages: 27 },
});
const lines = [
  "# 65 套在架模板的资料来源",
  "",
  "按在架版本核对。33 套 PDF 共 84 页，22 套 PPTX 共 212 页，10 套 HTML 共 27 个章节。16 张单页海报已计入 PDF。历史兼容稿、标准样例、个人模板和组件案例分别管理。",
  "",
  "实测、原文读数、按公开参数推算的值和示意图分别标明。独立设计稿只说明本项目实际完成的内容，没有受官方委托的含义。文献资料的可读性与可再分发权分开核对，详见[资产表](release/assets.csv)和[开源前审查](release/PRE_PUBLICATION_REVIEW.md)。",
  "",
  "界面中打开任一模板，选择「资料来源」可看到相同的说明。可导入模板包的 INSTRUCTIONS.md 也保留这些内容。",
  "",
];
for (const field of Object.values(templateStyles)) {
  const group = rows.filter((r) => r.field === field);
  lines.push("## " + field + "（" + group.length + "）", "");
  for (const { id, name, purpose, type, count, basis, paper } of group) {
    const format =
      type.toUpperCase() + " · " + count + (type === "html" ? " 节" : " 页");
    lines.push(
      "### " + name,
      "",
      purpose +
        " · [" +
        format +
        " 源稿](../templates/" +
        id +
        "/example." +
        (type === "html" ? "html" : "md") +
        ")",
      "",
      basis,
      "",
    );
    if (paper) lines.push("> 此稿使用论文原图或节选。再分发许可尚未确认。", "");
  }
}
await fs.writeFile("docs/TEMPLATE_SOURCES.md", lines.join("\n"));
await fs.writeFile(work + "catalog.json", JSON.stringify(rows, null, 2) + "\n");
console.log(
  "Verified outputs",
  rows.length,
  "distinct public URLs",
  new Set(rows.flatMap((r) => r.links)).size,
);
