// Assemble a portable reading room from completed Core exports. No remote
// images or cached placeholder artwork. The archive has its own relative links.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import { pressFiles } from "./press.js";
import sharp from "sharp";
import { hash } from "../../../server/core/utils.js";
import {
  templateFacets,
  templatePurposes,
} from "../../../shared/library-taxonomy.js";
import { slidesKit, slidesName, highlightsName } from "./slides-kit.js";
import { indexName } from "./slide-index.js";
import { issues } from "./reading-list.js";
import { sources, datasets, exportTable, csv } from "./datasets.js";
import { readingRoom, references, logPage } from "./room.js";

const root = "qa/foundation";
const dest = root + "/academic";
const readJSON = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
const directory = path.dirname(fileURLToPath(import.meta.url));
const published = await readJSON(root + "/verified/catalog.json");
const readers = await readJSON(dest + "/readers.json");
const zip = new JSZip(),
  checksums = [];
const add = (name, raw) => {
  const bytes = Buffer.from(raw);
  assert.ok(
    !zip.file(name) && !name.startsWith("/") && !name.includes(".."),
    name,
  );
  zip.file(name, bytes);
  checksums.push(hash(bytes) + "  " + name);
};
const create = async (file, raw) => {
  await fs.mkdir(path.dirname(dest + "/" + file), { recursive: true });
  await fs.writeFile(dest + "/" + file, raw);
  add(file, raw);
};
const editions = [],
  counts = { pdf: 0, pptx: 0, html: 0 },
  pageCounts = { ...counts };
const coverChecks = [];
const two = (i) => String(i).padStart(2, "0");
const archive = "VibeNotes-学术模板与成品.zip";
const dataCount = datasets.reduce((n, t) => n + t.rows.length, 0);
const used = new Set();
const localPath = (file) => path.relative(dest, file);

const press = await pressFiles();
const logTemplates = {};
const kit = new JSZip();
const kitName = "工作日志-四种空稿.zip";

for (const [i, [id, focus, keys, note]] of issues.entries()) {
  const metadata = await readJSON("templates/" + id + "/template.json");
  const { visualStyle, purpose } = templateFacets(metadata);
  assert.equal(visualStyle, "grid", id);
  assert.ok(!editions.some((e) => e.id === id));
  const p = published.find((t) => t.id === id);
  assert.equal(p.type, metadata.type, id);
  const src = root + "/verified/" + id,
    n = two(i + 1);
  const report = await readJSON(src + ".report.json");
  const { pages, type } = report;
  assert.equal(report.template, id);
  assert.equal(p.publicationSha256, report.sha256, id);
  assert.equal(p.packageSha256, report.packageHash, id);
  assert.equal(report.version, metadata.version);
  assert.equal(metadata.examplePages, pages);
  assert.equal(metadata.exampleIsSynthetic, false);
  assert.ok(focus >= 1 && focus <= pages);
  const example = await fs.readFile(
    "templates/" + id + "/example." + (type === "html" ? "html" : "md"),
  );
  assert.equal(hash(example), report.sourceHash, id + " source");
  assert.equal(
    hash(await fs.readFile(src + "-cover.png")),
    report.thumbnail,
    id + " cover",
  );
  for (const key of keys) {
    assert.ok(sources[key], key);
    used.add(key);
  }
  const unit = type === "html" ? "节" : "页";
  const title = metadata.editionTitle;
  // Avoid platform-specific filename restrictions while keeping the human title in the index.
  const stem = n + " " + metadata.name.replace(/[<>:"/\\|?*]/g, " ");
  const folder = "作品/" + stem + "/";
  const files = [];
  const include = async (label, file, name, expected, download = false) => {
    const data = await fs.readFile(file);
    if (expected) assert.equal(hash(data), expected, id + " " + label);
    add(folder + name, data);
    if (purpose === "daily") kit.file(metadata.name + "/" + name, data);
    files.push({
      label,
      href: localPath(file),
      portable: folder + name,
      download,
      sha256: hash(data),
    });
    return data;
  };
  await include(
    { pdf: "阅读全文", pptx: "放映稿", html: "交互阅读" }[type],
    src + "." + type,
    stem + "." + type,
    report.sha256,
    type === "pptx",
  );
  const reader = readers.find((r) => r.id === id);
  if (type === "pptx")
    await include(
      "静态 PDF",
      src + "-preview.pdf",
      "放映预览.pdf",
      report.previewHash,
    );
  if (type === "html") {
    assert.equal(reader.sha256, report.sha256);
    assert.equal(reader.views.length, pages);
    await include(
      "打印版",
      dest + "/" + id + "-print.pdf",
      "打印版.pdf",
      reader.printHash,
    );
  }
  if (purpose === "exhibit") {
    const file = id + "-A0.pdf";
    const enlarged = press[id];
    await fs.writeFile(dest + "/" + file, enlarged);
    await include("A0 壁报", dest + "/" + file, "A0 壁报.pdf", hash(enlarged));
  }
  if (purpose === "daily") {
    const starter = "templates/" + id + "/starter.md";
    logTemplates[id] = (
      await include("空稿 MD", starter, "单日空稿.md", undefined, true)
    ).toString("utf8");
    await include(
      "空稿 PDF",
      dest + "/logs/" + id + "-blank.pdf",
      "单日空稿.pdf",
    );
  }
  await include(
    "模板 ZIP",
    src + "-template.zip",
    stem + " · 模板.zip",
    report.packageHash,
    true,
  );
  const pagesData = [];
  const paper = type === "pdf";
  // All PDF/PPTX pages use the publisher's original physical-page renders.
  for (let page = 1; page <= pages; page++) {
    const file = "pages/" + id + "-" + page + ".webp";
    let capture, webp;
    if (type === "html") {
      const r = reader.views[page - 1];
      assert.equal(file, "pages/" + r.file);
      capture = r.capture;
      webp = await fs.readFile(dest + "/" + file);
      assert.equal(hash(webp), r.sha256);
      add(file, webp);
    } else {
      const suffix = String(page).padStart(String(pages).length, "0");
      const source = await fs.readFile(src + "-" + suffix + ".png");
      capture = hash(source);
      webp = await sharp(source)
        .resize({ width: paper ? 1200 : 1600, withoutEnlargement: true })
        .webp({ quality: 92, smartSubsample: true })
        .toBuffer();
      await create(file, webp);
    }
    const { width, height } = await sharp(webp).metadata();
    assert.ok(width > 400 && height > 300);
    pagesData.push({ file, width, height, sha256: hash(webp), capture });
  }
  counts[type]++;
  pageCounts[type] += pages;
  const edition = {
    id,
    n,
    category: templatePurposes[purpose],
    purpose,
    type,
    source: src,
    title,
    name: metadata.name,
    unit,
    pages,
    focus,
    keys,
    note,
    files,
    pagesData,
  };
  editions.push(edition);
  coverChecks.push({
    id,
    pages,
    format: type,
    focus,
    source: report.sourceHash,
    files: files.map(({ label, sha256, href }) => ({ label, sha256, href })),
    views: pagesData,
  });
}
assert.deepEqual(counts, { pdf: 10, pptx: 7, html: 3 });
assert.deepEqual(pageCounts, { pdf: 47, pptx: 82, html: 13 });
assert.deepEqual(used, new Set(Object.keys(sources)));
assert.equal(new Set(editions.map((e) => e.purpose)).size, 7);
for (const t of datasets) await create("data/" + t.id + ".csv", exportTable(t));
await create(
  "data/sources.csv",
  csv([
    ["代号", "作者", "标题", "出版信息", "链接", "引用位置"],
    ...Object.entries(sources).map(([k, v]) => [k, ...v]),
  ]),
);
const { selected, guide, ...selectionDetails } = await slidesKit(
  dest,
  editions,
);
await create(highlightsName, selected);
await create(indexName, guide);
const intro = [
  "VibeNotes    /    学术作品集",
  "",
  "解压后打开 index.html，可在本地浏览 20 套范稿和全部 142 页或章节。按左右方向键翻页，按 Esc 返回。",
  "按页查数.html 可独立打开。搜索任务、指标或模型，按页对照演示稿、讲者备注和来源。点表格、图表或资料可查数和下载 CSV。文献网站需要联网。",
  "图表精选.pdf 共 14 页，每份演示稿各选两页，保留原有页码。",
  "每个作品目录都附有可单独导入的模板 ZIP。请在 VibeNotes 的「文档模板」页选择「导入模板」。",
  "新建文档默认使用起稿。勾选「使用模板中的预览内容」可导入成品源稿和图表。",
  "演示稿含逐步展开与讲者备注。静态 PDF 为 LibreOffice 转换的完成态，离线 HTML 请在浏览器中打开。",
  "工作日志一天一页。在工作台使用日志模板时可直接选择起始日期和天数。离线时，在目录的「工作日志」下也可下载带日期的 Markdown，作为同款新稿的正文。分页符请独占一行。",
  "日志按同日的文献核对顺序记录。述职与年报按公开材料复盘，不能作为个人履历或团队承诺。合集供本机核对，公开传播前需确认论文原图和节选的许可。",
  "两张壁报另附中英双语 A0 竖版，841 × 1189 毫米。文字可选，图表为矢量。双臂操作的原始相机序列在 A0 上约为 154 ppi。页脚二维码指向原论文。",
  "文献研读保留原始署名。公开实验、译注和按表换算均不能署为使用者独立实验。替换为自己的研究时，请同步更新脚注、图版、表格和讲者备注。",
  "具体会场的纸幅、匿名要求及素材授权需按会议规定核对。",
  "",
  "图表数据位于 data 目录，使用 UTF-8 编码。pp 表示百分点，GiB 按 2 的 30 次方字节计算。",
  ...datasets.map((t) => t.id + ".csv  /  " + t.title + "。" + t.description),
  "",
  ...editions.map(
    (t) =>
      t.n +
      "  " +
      t.title +
      "  ·  " +
      t.type.toUpperCase() +
      "  ·  " +
      t.pages +
      " " +
      t.unit,
  ),
].join("\n");
await create("阅读说明.txt", intro + "\n");
const config = {
  editions,
  counts,
  pageCounts,
  sources,
  datasets,
  dataCount,
  archive,
  logTemplates,
  kitName,
  slidesName,
  highlightsName,
  indexName,
  css: await fs.readFile(directory + "/room.css", "utf8"),
  script: await fs.readFile(directory + "/room-controls.js", "utf8"),
};
assert.equal(Object.keys(logTemplates).length, 4);
const generator = logPage(config);
kit.file("按日期生成日志.html", generator);
await fs.writeFile(dest + "/按日期生成日志.html", generator);
kit.file(
  "开始记录.txt",
  [
    "选择一种工作日志。每个目录里都有单日空稿（Markdown 和可打印的 PDF）、多页研读记录和一份可导入 VibeNotes 的模板 ZIP。",
    "VibeNotes 工作台也可以直接生成多日空稿。在文档模板中选择一款工作日志，点使用模板，选择起始日期和页数。文档名可留空，系统会按日期自动命名。",
    "在浏览器中打开「按日期生成日志.html」可选择起始日期，生成带星期的单日、连续七天或五个工作日的空稿。五天模式只跳过周六与周日。",
    "用 VibeNotes 的同款模板新建文档，将下载的 Markdown 作为正文。每个日期前的版面指令和两天之间的 <!-- pagebreak --> 请保留，正文按自己的行程填写。",
    "范稿顺序对应同日的多次文献复核。实验读数来自各页所引论文，自用日志按实际工作填写。",
  ].join("\n") + "\n",
);
await fs.writeFile(
  dest + "/" + kitName,
  await kit.generateAsync({ type: "nodebuffer", compression: "STORE" }),
);
await fs.writeFile(dest + "/index.html", readingRoom(config, false));
add("index.html", readingRoom(config, true));
await fs.writeFile("docs/foundation/ACADEMIC.md", references(config));
const manifest = {
  counts,
  pageCounts,
  templates: editions.length,
  sources: used.size,
  datasets: datasets.length,
  records: dataCount,
  presentations: selectionDetails,
  entries: coverChecks,
};
await fs.writeFile(
  dest + "/collection.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
zip.file("SHA256SUMS", checksums.sort().join("\n") + "\n");
const bytes = await zip.generateAsync({
  type: "nodebuffer",
  compression: "STORE",
});
await fs.writeFile(dest + "/" + archive, bytes);
const sums = [
  archive,
  slidesName,
  highlightsName,
  indexName,
  kitName,
  "index.html",
  "collection.json",
  "按日期生成日志.html",
  "阅读说明.txt",
  ...checksums
    .filter((x) => /  (pages|data)\//.test(x))
    .map((x) => x.slice(66)),
  ...editions.flatMap((e) => e.files.map((f) => f.href)),
];
const totals = [];
for (const file of sums)
  totals.push(hash(await fs.readFile(dest + "/" + file)) + "  " + file);
await fs.writeFile(dest + "/SHA256SUMS", totals.join("\n") + "\n");
console.log("Academic reading room", counts, pageCounts, {
  dataCount,
  bytes: bytes.length,
  hash: hash(bytes),
});
