// Collect the real files and verified template packages. The outer container
// is a reading set; import one template ZIP at a time from inside it.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { hash } from "../../server/core/utils.js";
import { caseById } from "../../server/foundation-catalog.js";
const base = "qa/foundation";
const shelf = JSON.parse(await fs.readFile(base + "/verified/catalog.json", "utf8"));
const templates = [], professional = [];
for (const row of shelf) {
  const meta = JSON.parse(await fs.readFile("templates/" + row.id + "/template.json", "utf8"));
  const info = meta.foundation || meta.showcase;
  const item = { id: row.id, title: info?.title || meta.name, type: meta.type, sha256: row.publicationSha256, packageHash: row.packageSha256 };
  if (info) templates.push({ ...item, code: info.code });
  else professional.push(item);
}
templates.sort((a, b) => a.code.localeCompare(b.code));
const zip = new JSZip(),
  manifest = [];
function add(file, data) {
  if (zip.file(file)) throw Error("Duplicate " + file);
  const bytes = Buffer.from(data);
  zip.file(file, bytes);
  manifest.push(hash(bytes) + "  " + file);
}
const read = (file) => fs.readFile(base + "/" + file);
const index = [
  "VibeNotes    /    文档创作作品集",
  "2026-12-20",
  "",
  "解压后打开各目录中的 PDF、PPTX 或 HTML。PPTX 的 -preview.pdf 为实际转换的预览。",
  "HTML 交互作品可以离线阅读，使用浏览器打开。资料出处与计算口径见各模板的「样例依据」。",
  "在文档模板页中单独导入各目录下的 -template.zip。整个合集供本机核对，论文原图、节选和插画的分发权另核。",
  "四款工作日志可按日新建空稿。范稿记录同一天的多次文献复核，实验读数和图表保留出处。",
  "请区分实测、文献原值、推算和视觉示意。论文节选及原图请保留原作者和出处。",
  "学术 PPTX 请用演示软件放映。答辩、述职、年终与研究简报可单击展开。PDF 预览显示全部内容。",
  "在本机 VibeNotes 内置模板的详情页还可以点「试放」，用方向键前进或后退。",
  "agent-skills 目录收录可独立复用的文档设计 Skill。",
  "",
];
for (const t of templates) {
  const root = t.code + " " + t.title + "/",
    source = "verified/" + t.id;
  const report = JSON.parse(await read(source + ".report.json"));
  assert.equal(report.sha256, t.sha256, t.id);
  assert.equal(report.packageHash, t.packageHash, t.id);
  index.push(
    t.code +
      "   " +
      t.title +
      "   /   " +
      report.pages +
      " 页 " +
      report.type.toUpperCase(),
  );
  const files = new Map([
    ["." + report.type, report.sha256],
    ["-template.zip", report.packageHash],
  ]);
  if (report.previewHash) files.set("-preview.pdf", report.previewHash);
  for (const [suffix, digest] of files) {
    const bytes = await read(source + suffix);
    assert.equal(hash(bytes), digest, source + suffix);
    if (suffix === "-template.zip") {
      const archive = await JSZip.loadAsync(bytes);
      assert.equal(
        hash(await archive.file("example.md").async("nodebuffer")),
        report.sourceHash,
      );
      for (const { name, sha256 } of report.assets) {
        assert.equal(
          hash(await archive.file("assets/" + name).async("nodebuffer")),
          sha256,
          name,
        );
      }
    }
    add(root + t.code + suffix, bytes);
  }
  add(
    root + t.code + ".md",
    await fs.readFile("templates/" + t.id + "/example.md"),
  );
  for (const { name, sha256 } of report.assets) {
    const data = await fs.readFile("templates/_assets/" + name);
    assert.equal(hash(data), sha256);
    add(root + "assets/" + name, data);
  }
}
add("选刊/01 八个行业.jpg", await read("gallery/eight-covers.jpg"));
add("选刊/02 内页选读.jpg", await read("gallery/eight-insides.jpg"));
add("选刊/03 印刷内页.jpg", await read("gallery/eight-prints.jpg"));
add("选刊/04 学术模板.jpg", await read("gallery/academic.jpg"));
add("选刊/05 学术内页.jpg", await read("gallery/academic-insides.jpg"));
add("选刊/06 海报设计.jpg", await read("gallery/posters.jpg"));
// Carry the same chart data into the full shelf without duplicating its
// existing PPTX, preview and import packages. Ignore stale files on disk.
const studySums = new Map(
  (await read("academic/SHA256SUMS"))
    .toString("utf8")
    .trim()
    .split("\n")
    .map((line) => [line.slice(66), line.slice(0, 64)]),
);
const studyIndex = JSON.parse(await read("academic/collection.json"));
const rounds = [...studySums.keys()].filter((p) =>
  /^data\/[a-z0-9-]+\.csv$/.test(p),
);
assert.equal(rounds.length, studyIndex.datasets + 1);
for (const f of [
  "图表精选.pdf",
  "按页查数.html",
  "按日期生成日志.html",
  "study-acoustics-A0.pdf",
  "study-robot-A0.pdf",
  ...rounds,
]) {
  const bytes = await read("academic/" + f);
  assert.equal(hash(bytes), studySums.get(f), f);
  add("学术附录/" + f, bytes);
}
index.push(
  "学术附录    /    按页查数、图表精选、两张 A0 壁报、日志日期工具和 " +
    studyIndex.datasets +
    " 张数据表。data/sources.csv 列出原始文献和表号。",
  "图表有独立工作簿。改动源表后重新生成，再核对题名、解释、插图和讲者备注。",
);
// Keep the open skill installable separately, with all relative paths intact.
const skill = new JSZip();
for (const file of [
  "SKILL.md",
  "agents/openai.yaml",
  "references/composition.md",
  "references/formats.md",
  "references/handoff.md",
]) {
  const name = "vibenotes-design/" + file;
  const data = await fs.readFile("agent-skills/" + name);
  add("agent-skills/" + name, data);
  skill.file(name, data);
}
await fs.writeFile(
  base + "/vibenotes-design.zip",
  await skill.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
);
index.push("", "在工作台按行业和用途筛选模板。选刊展示封面和实际内页。");
for (const t of professional) {
  const file = "verified/" + t.id,
    target = "专业模板/" + t.title + "/";
  const report = JSON.parse(await read(file + ".report.json"));
  assert.equal(report.packageHash, t.packageHash, t.id);
  const src = t.type === "html" ? "example.html" : "example.md";
  const pack = await read(file + "-template.zip");
  assert.equal(hash(pack), report.packageHash);
  const content = await JSZip.loadAsync(pack);
  const original = await content.file(src).async("nodebuffer");
  assert.equal(hash(original), report.sourceHash);
  add(target + t.id + "-template.zip", pack);
  add(target + "源稿/" + src, original);
  for (const { name, sha256 } of report.assets) {
    const data = await content.file("assets/" + name).async("nodebuffer");
    assert.equal(hash(data), sha256);
    add(target + "源稿/assets/" + name, data);
  }
  const doc = await read(file + "." + t.type);
  assert.equal(hash(doc), t.sha256);
  add(target + t.id + "." + t.type, doc);
  if (t.type === "pptx") {
    const proof = await read(file + "-preview.pdf");
    assert.equal(hash(proof), report.previewHash);
    add(target + t.id + "-preview.pdf", proof);
  }
  index.push(
    t.title +
      "   /   " +
      report.pages +
      (t.type === "html" ? " 章 " : " 页 ") +
      t.type.toUpperCase(),
  );
}
const art = JSON.parse(await read("plates.json"));
for (const { file, sha256 } of art.posters) {
  const bytes = await read("posters/" + file);
  assert.equal(hash(bytes), sha256, file);
  add("图形研究/品牌海报/" + file, bytes);
}
for (const file of [
  art.booklet,
  "VibeNotes-视觉图册.pdf",
  "VibeNotes-海报选集.png",
  "VibeNotes-SVG.zip",
]) {
  const bytes = await read(file);
  if (file.endsWith(".zip")) assert.equal(hash(bytes), art.sha256);
  if (file.endsWith(".html")) assert.equal(hash(bytes), art.html);
  add("图形研究/" + file, bytes);
}
index.push(
  "",
  "图形研究    /    视觉图册、8 份动态源稿、32 张 SVG 图版与 8 张矢量海报。",
);
const assets = new Set();
for (const c of caseById.values()) {
  const out = "组件案例/" + c.code + " " + c.name + "/";
  const prefix = "cases/" + c.id,
    report = JSON.parse(await read(prefix + ".report.json"));
  const data = await read(prefix + "." + report.format);
  assert.equal(hash(data), report.sha256);
  add(out + c.id + "." + report.format, data);
  add(out + c.id + ".md", await read(prefix + ".md"));
  add(out + c.id + "-slide.md", c.snippets.pptx + "\n");
  for (const { reference, sha256 } of report.assets || []) {
    const name = decodeURIComponent(reference.slice(7));
    assert.ok(!/[\/\\]/.test(name));
    const file = await fs.readFile("templates/_assets/" + name);
    assert.equal(hash(file), sha256, name);
    if (!assets.has(out + reference)) add(out + reference, file);
    assets.add(out + reference);
  }
}
add(
  "组件案例/组件与参数.json",
  await fs.readFile("docs/foundation/components.json"),
);
add("算例复核.json", await read("works/calculations.json"));
index.push(
  "",
  "组件案例    /    " +
    caseById.size +
    " 个独立案例，含 Markdown、幻灯片页型和主媒介成品",
  "算例复核.json    /    演练所用的计算输入和结果。",
  "SHA256SUMS    /    各文件的字节摘要。",
  "",
);
add("从这里开始.txt", "\uFEFF" + index.join("\r\n"));
zip.file("SHA256SUMS", manifest.sort().join("\n") + "\n");
const bytes = await zip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
  compressionOptions: { level: 4 },
});
const name = "VibeNotes-作品与模板.zip";
await fs.writeFile(base + "/" + name, bytes);
const files = [
  name,
  "VibeNotes-文档模板.zip",
  "vibenotes-design.zip",
  "VibeNotes-往期模板.zip",
  "VibeNotes-视觉图册.html",
  "VibeNotes-视觉图册.pdf",
  "VibeNotes-海报选集.png",
  "VibeNotes-SVG.zip",
];
const sums = await Promise.all(
  files.map(async (file) => hash(await read(file)) + "  " + file),
);
await fs.writeFile(base + "/SHA256SUMS", sums.join("\n") + "\n");
console.log(name, manifest.length, "files", bytes.length, "bytes");
