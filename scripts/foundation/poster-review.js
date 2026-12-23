// Assemble reviewed exports. Every page and tile comes from the real PDF.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import JSZip from "jszip";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { hash } from "../../server/core/utils.js";
import { engineInfo } from "../../server/render/index.js";
const run = promisify(execFile);
const dir = "qa/foundation/review/";
await fs.mkdir(dir, { recursive: true });
const ids = [
  "wave",
  "palace",
  "ocean",
  "sonic",
  "alice",
  "blender",
  "voyager",
  "merlin",
];
const pack = new JSZip(),
  volume = await PDFDocument.create();
const width = 550,
  height = Math.round(width * Math.SQRT2),
  gap = 22;
const images = [],
  citations = [],
  facts = [];
volume.setTitle("VibeNotes · 八张海报");
volume.setAuthor("VibeNotes");
for (const [i, key] of ids.entries()) {
  const id = "poster-" + key,
    root = "templates/" + id + "/",
    out = "qa/foundation/verified/" + id;
  const read = (file) => fs.readFile(root + file, "utf8");
  const t = JSON.parse(await read("template.json"));
  const example = await read("example.md");
  const basis = (await read("INSTRUCTIONS.md")).split("## 样例依据")[1].trim();
  const url = example.match(/\]\((https:\/\/[^)]+)\)/)?.[1];
  assert.ok(url && basis.includes(url), id);
  const [pdf, bytes, shot, json] = await Promise.all(
    [".pdf", "-template.zip", "-1.png", ".report.json"].map((s) =>
      fs.readFile(out + s),
    ),
  );
  const report = JSON.parse(json);
  assert.equal(report.sourceHash, hash(example));
  assert.equal(report.engine, engineInfo.sourceHash);
  assert.equal(report.sha256, hash(pdf));
  assert.equal(report.packageHash, hash(bytes));
  const source = await PDFDocument.load(pdf);
  assert.equal(source.getPageCount(), 1);
  const [page] = await volume.copyPages(source, [0]);
  volume.addPage(page);
  images.push({
    input: await sharp(shot)
      .resize(width, height, { fit: "contain", background: "#ffffff" })
      .png()
      .toBuffer(),
    left: gap + (i % 4) * (width + gap),
    top: gap + Math.floor(i / 4) * (height + gap),
  });
  const title =
    String(i + 1).padStart(2, "0") + " " + t.name.replace(/[/:*?"<>|]/g, " ");
  pack.file("可导入模板/" + title + ".zip", bytes);
  pack.file("单页 PDF/" + title + ".pdf", pdf);
  citations.push(title + "\n" + basis);
  facts.push({ id, title, url, pdf: hash(pdf), template: hash(bytes) });
}
const overview = await sharp({
  create: {
    width: 4 * (width + gap) + gap,
    height: 2 * (height + gap) + gap,
    channels: 3,
    background: "#eae8e3",
  },
})
  .composite(images)
  .png()
  .toBuffer();
const combined = await volume.save();
const name = "新增海报-8张.pdf";
await fs.writeFile(dir + name, combined);
await fs.writeFile(dir + "新增海报总览.png", overview);
const { stdout } = await run("/usr/bin/pdfinfo", ["-url", dir + name]);
for (const [i, { url }] of facts.entries()) {
  const lines = stdout
    .split("\n")
    .filter((s) => Number(s.trim().split(/\s/)[0]) === i + 1);
  assert.ok(lines.length && lines.every((s) => s.trim().endsWith(url)), url);
}
pack.file("总览.png", overview);
pack.file(
  "使用与来源.txt",
  "\uFEFF" +
    [
      "先解压外层压缩包，在工作台「文档模板」导入任一单独的模板 ZIP。也可以直接打开单页 PDF。",
      "勾选预览内容可带入完整范稿。更换最后一个段落的 HTTPS 链接后重新生成，二维码随正文改变。",
      "独立设计的宣传导读，未受相关机构委托。插图除注明的馆藏原图外均为创作性表现。",
      "《神奈川冲浪里》原图来自大都会艺术博物馆 Open Access（CC0）。Sonic Pi 与旅行者号画面由程序绘制，其余五幅为生成插画。",
      "请在公开发行前核查素材权利。",
      ...citations,
    ].join("\n\n"),
);
await fs.writeFile(
  dir + "新增海报-8套模板.zip",
  await pack.generateAsync({ type: "nodebuffer" }),
);
await fs.writeFile(
  dir + "poster-links.json",
  JSON.stringify(facts, null, 2) + "\n",
);
console.log("Pages and linked destinations", facts.length);
