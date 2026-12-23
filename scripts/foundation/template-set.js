// Produce the portable shelf from the real gallery records. Each inner ZIP is
// the exact Core export, including the two bodies, guidance and linked assets.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import JSZip from "jszip";
import { folioFocus } from "./folios/focus.js";
import { focusPages } from "./academic/reading-list.js";
import { hash } from "../../server/core/utils.js";
import { readLayoutGuide } from "../../server/core/layout-guide.js";
import {
  templateFacets,
  templateStyles,
  templatePurposes,
  purposesByStyle,
} from "../../shared/library-taxonomy.js";
const root = "qa/foundation",
  gallery = root + "/gallery";
await fs.mkdir(gallery, { recursive: true });
const json = async (path) => JSON.parse(await fs.readFile(path, "utf8"));
const templates = (await fs.readdir("templates", { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
  .map(({ name: id }) => ({
    id,
    template: root + "/verified/" + id + "-template.zip",
  }));
// Pick real second or later pages, including an Office-rendered slide.
// Each row follows the publication order in the workbench.
const selected = [
  ["edition-methods", "slides", "style-signal", 2, 5, "#126174"],
  ["edition-decision", "edition-pitch", "studio-forecast", 2, 3, "#00583d"],
  ["edition-campaign", "edition-launch", "style-kinetic", 2, 4, "#bd3319"],
  ["edition-identity", "edition-brand", "studio-type", 3, 3, "#6740a6"],
  ["edition-space", "edition-walk", "studio-space", 3, 5, "#803c24"],
  ["edition-product", "style-clarity", "tpl-interactive", 2, 5, "#143ec1"],
  [
    "edition-engineering",
    "style-meridian",
    "style-observatory",
    2,
    6,
    "#066784",
  ],
  ["edition-portfolio", "edition-artist", "style-folio", 2, 5, "#8b4322"],
];
const entries = await Promise.all(
  templates.map(async (t) => {
    const meta = await json("templates/" + t.id + "/template.json");
    const src = t.template.slice(0, -"-template.zip".length);
    const { visualStyle, purpose } = templateFacets(meta);
    const format = meta.type.toUpperCase();
    const data = await fs.readFile(t.template);
    const body = await json(src + ".report.json");
    assert.equal(body.packageHash, hash(data), t.id);
    const pack = await JSZip.loadAsync(data),
      payload = JSON.parse(await pack.file("payload.json").async("string"));
    assert.equal(payload.template.visualStyle, visualStyle);
    assert.equal(payload.template.purpose, purpose);
    assert.equal(payload.template.name, meta.name);
    const guide = readLayoutGuide(await pack.file("FORMAT.md").async("string"));
    assert.equal(guide?.target, meta.type, t.id);
    assert.ok(guide.pages.length, t.id);
    const count = meta.exampleSections || body.pages;
    return {
      data,
      src,
      format,
      visualStyle,
      purpose,
      id: t.id,
      title: meta.name,
      count,
    };
  }),
);
const byId = (id) => entries.find((e) => e.id === id);
const archive = new JSZip();
const intro = [
  "VibeNotes  /  文档模板",
  "十个分组，" + entries.length + " 套可导入模板　/　33 PDF　22 PPTX　10 HTML",
  "",
  "学术有 7 个用途、20 套模板。海报有 16 款单页 PDF。PPTX 分组有 8 套演示稿，每套 10 页。其余七个领域各有 PDF、PPTX 和 HTML。",
  "PPTX 生成后在支持切换和动画的应用中放映。PDF 预览显示每页完成态。",
  "先解压外层文件。在工作台点「文档模板 → 导入模板」，选择所需的单个 ZIP 文件。",
  "内层文件保留成品源稿、起稿正文、双规范、样式和关联资源，无需再次解压。",
  "新建文档时默认从起稿正文开始，勾选「使用模板中的预览内容」可带入范稿。",
  "来源见各模板的「资料来源」。文献原文、图表和示意图不随软件使用 MIT 许可。此包仅供本机核对，公开分发前请先确认第三方权利。",
];
const sums = [];
for (const [key, name] of Object.entries(templateStyles)) {
  const files = entries.filter((t) => t.visualStyle === key);
  intro.push("", name + "    /    " + files.length + " 套");
  for (const purpose of purposesByStyle[key]) {
    const group = files.filter((e) => e.purpose === purpose);
    for (const t of group) {
      const file = `${name}/${templatePurposes[purpose]}/${t.title} · ${t.format}.zip`;
      archive.file(file, t.data);
      sums.push(hash(t.data) + "  " + file);
      intro.push(
        `   ${templatePurposes[purpose]}    ${t.title}   /   ${t.format}`,
      );
    }
  }
}
assert.equal(sums.length, entries.length);
assert.equal(entries.length, 65);
assert.equal(new Set(sums.map((s) => s.slice(66))).size, entries.length);
const xml = (s) =>
  String(s).replace(
    /[&<>]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c],
  );
const text = (
  x,
  y,
  copy,
  size,
  weight = 500,
  color = "#142433",
  face = "Noto Sans CJK SC",
  anchor = "start",
) =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" font-family="${face}" text-anchor="${anchor}">${xml(copy)}</text>`;
const mono = "Liberation Mono",
  sans = "DejaVu Sans";
const filenameOf = (t, page) =>
  t.src +
  (page === 1
    ? "-cover.png"
    : t.format === "HTML"
      ? "-inside.png"
      : "-" + String(page).padStart(String(t.count).length, "0") + ".png");
async function board(mode) {
  const edition = mode === "prints",
    inside = mode !== "covers";
  const W = 2112,
    margin = 56,
    cols = edition ? 4 : 2,
    gutter = edition ? 30 : 64;
  const col = (W - margin * 2 - gutter * (cols - 1)) / cols;
  const portrait = edition ? 477 : 504,
    height = Math.round(portrait * Math.SQRT2);
  const pitch = height + 130,
    H = 151 + Math.ceil(8 / cols) * pitch;
  const label = edition ? "印刷内页" : inside ? "内页选读" : "八个行业";
  const layers = [];
  let vectors = `<rect width="100%" height="100%" fill="#eeede8"/><path d="M56 126H2056" stroke="#334049" stroke-width="1.6"/>`;
  vectors +=
    text(120, 90, "VibeNotes", 51, 700, "#122237", sans) +
    text(480, 89, label, 36, 700) +
    text(
      W - margin,
      86,
      edition ? "PDF    /    08  PLATES" : "PDF     ·     PPTX     ·     HTML",
      26,
      500,
      "#37434c",
      mono,
      "end",
    );
  layers.push({
    input: await sharp("web/vibenotes-mark.svg")
      .resize(47, 47)
      .png()
      .toBuffer(),
    left: margin,
    top: 50,
  });
  const place = async (t, x, y, w, h, p) => {
    const page = inside ? p : 1;
    const im = await sharp(filenameOf(t, page))
      .resize({ width: w, height: h, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    const left = Math.round(x + (w - im.info.width) / 2),
      top = Math.round(y + (h - im.info.height) / 2);
    layers.push({ input: im.data, left, top });
    vectors += `<rect x="${left - 1}" y="${top - 1}" width="${im.info.width + 2}" height="${im.info.height + 2}" fill="#c5c6c2"/>`;
  };
  for (const [i, [pdf, deck, html, p, d, color]] of selected.entries()) {
    const [print, slides, article] = [pdf, deck, html].map(byId);
    const field = print.visualStyle,
      x = Math.round(margin + (i % cols) * (col + gutter)),
      y = 148 + Math.floor(i / cols) * pitch;
    assert.ok([print, slides, article].every((t) => t.visualStyle === field));
    vectors +=
      text(x, y + 43, "0" + (i + 1), 26, 700, color, mono) +
      text(x + 50, y + 44, templateStyles[field], 31, 700);
    vectors += text(
      x + col,
      y + 43,
      templatePurposes[print.purpose] +
        (inside ? "　 P." + String(p).padStart(2, "0") : ""),
      22,
      500,
      "#3e4952",
      "Noto Sans CJK SC",
      "end",
    );
    await place(print, x, y + 73, portrait, height, p);
    if (!edition) {
      const l = x + portrait + 23,
        w = col - portrait - 23,
        h = Math.round((w * 9) / 16);
      for (const [k, t, page] of [
        [0, slides, d],
        [1, article, 2],
      ]) {
        const top = y + 73 + k * (height - h - 52);
        await place(t, l, top, w, h, page);
        vectors += text(l, top + h + 36, t.title, 22, 600);
        vectors += text(
          l + w,
          top + h + 36,
          t.format + (inside ? "  /  0" + page : ""),
          20,
          700,
          color,
          mono,
          "end",
        );
      }
    }
  }
  const sheet = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${vectors}</svg>`,
  );
  const bytes = await sharp(sheet)
    .composite(layers)
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
    .toBuffer();
  const file = "eight-" + mode + ".jpg";
  await fs.writeFile(gallery + "/" + file, bytes);
  archive.file(
    (edition ? "03" : inside ? "02" : "01") + " " + label + ".jpg",
    bytes,
  );
}
for (const mode of ["covers", "insides", "prints"]) await board(mode);
// Comparison sheets contain actual printed pages and browser viewports.
// The contact sheet supplies only the folios, names and section headings.
async function collection(file, label, index, style, inside = false) {
  const W = 2112,
    margin = 56,
    gap = 32,
    content = W - 2 * margin;
  const ink = "#1a2736",
    accent = style === "grid" ? "#214679" : "#9c3b27";
  const available = entries.filter((e) => e.visualStyle === style);
  const used = new Set(),
    images = [];
  const addText = (...args) => {
    vectors += text(...args);
  };
  let vectors = "",
    cursor = 145;
  addText(120, 90, "VibeNotes", 51, 700, ink, sans);
  addText(480, 89, label, 36, 700);
  addText(
    W - margin,
    86,
    { grid: "ACADEMIC", pptx: "SLIDE EDITIONS", posters: "POSTERS" }[style] +
      "    /    " +
      String(available.length).padStart(2, "0"),
    26,
    500,
    accent,
    mono,
    "end",
  );
  images.push({
    input: await sharp("web/vibenotes-mark.svg")
      .resize(47, 47)
      .png()
      .toBuffer(),
    left: margin,
    top: 50,
  });
  const section = (l, x, y, w, side) => {
    addText(x, y + 40, l, 27, 700, ink);
    if (side) addText(x + w, y + 40, side, 21, 500, accent, mono, "end");
    vectors += `<path d="M${x} ${y + 55}h${w}" stroke="#74818e" stroke-width="1.4"/>`;
  };
  const cell = async (id, p, x, y, w, h) => {
    const entry = byId(id);
    assert.ok(available.includes(entry) && !used.has(id), id);
    used.add(id);
    const page = inside && entry.count > 1 ? p || 2 : 1;
    const result = await sharp(filenameOf(entry, page))
      .resize({ width: w, height: h, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    const left = Math.round(x + (w - result.info.width) / 2),
      top = Math.round(y + (h - result.info.height) / 2);
    images.push({ input: result.data, left, top });
    vectors += `<rect x="${left - 1}" y="${top - 1}" width="${result.info.width + 2}" height="${result.info.height + 2}" fill="#bec3c5"/>`;
    addText(x, y + h + 36, entry.title, 22, 600);
    const folio =
      entry.count === 1
        ? "01 / 01"
        : String(page).padStart(2, "0") +
          " / " +
          String(entry.count).padStart(2, "0");
    addText(x + w, y + h + 36, folio, 20, 500, accent, mono, "end");
  };
  const row = async (label, ids, portrait = true) => {
    const w = Math.floor((content - gap * (ids.length - 1)) / ids.length),
      h = Math.round(w * (portrait ? Math.SQRT2 : 9 / 16));
    section(label, margin, cursor, content, portrait ? "PDF" : "PPTX");
    cursor += 80;
    for (const [i, id] of ids.entries())
      await cell(
        id,
        folioFocus.get(id) ?? focusPages.get(id),
        margin + i * (w + gap),
        cursor,
        w,
        h,
      );
    cursor += h + 80;
  };
  if (style === "grid") {
    await row("学术论文    /    单栏与双栏", [
      "paper-rdt",
      "paper-pi",
      "edition-methods",
      "style-paper",
    ]);
    await row(
      "论文成果汇报",
      ["study-spectral", "slides", "research-briefing"],
      false,
    );
    await row(
      "述职汇报    /    年终总结",
      ["role-service", "role-curator", "annual-city", "annual-network"],
      false,
    );
    await row("工作日志", ["record", "daily", "test", "style-brief"]);
    const w = 713,
      h = Math.round(w * Math.SQRT2),
      x = margin + (w + gap) * 2,
      wide = W - margin - x;
    const height = Math.round((wide * 9) / 16);
    section("论文海报", margin, cursor, 2 * w + gap, "PDF");
    section("成果宣传", x, cursor, wide, "HTML");
    cursor += 80;
    await cell("study-robot", 1, margin, cursor, w, h);
    await cell("study-acoustics", 1, margin + w + gap, cursor, w, h);
    for (const [i, id] of [
      "research-board",
      "study-sound",
      "style-signal",
    ].entries())
      await cell(
        id,
        2,
        x,
        cursor + Math.round(((h - height) / 2) * i),
        wide,
        height,
      );
    cursor += h + 80;
  } else if (style === "pptx") {
    for (const purpose of purposesByStyle.pptx)
      await row(
        templatePurposes[purpose],
        available.filter((t) => t.purpose === purpose).map((t) => t.id),
        false,
      );
  } else {
    await row("版画馆藏    /    数字展馆    /    海洋保护    /    编程音乐", [
      "poster-wave",
      "poster-palace",
      "poster-ocean",
      "poster-sonic",
    ]);
    await row("经典阅读    /    三维创作    /    星际探测    /    自然观察", [
      "poster-alice",
      "poster-blender",
      "poster-voyager",
      "poster-merlin",
    ]);
    await row("建筑导览    /    国际舞蹈日    /    梨饮配方    /    漆器馆藏", [
      "poster-court",
      "poster-dance",
      "poster-pear",
      "poster-crane",
    ]);
    await row("木活字博物馆    /    登月史    /    攀岩回顾    /    音乐实验", [
      "poster-type",
      "poster-orbit",
      "poster-climb",
      "poster-synth",
    ]);
  }
  assert.equal(available.length, used.size);
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${cursor}"><rect width="100%" height="100%" fill="#f0eee9"/>${vectors}</svg>`,
  );
  const bytes = await sharp(svg)
    .composite(images)
    .jpeg({ quality: 94, chromaSubsampling: "4:4:4" })
    .toBuffer();
  await fs.writeFile(gallery + "/" + file + ".jpg", bytes);
  archive.file(index + " " + label + ".jpg", bytes);
}
await collection("academic", "学术模板", "04", "grid");
await collection("academic-insides", "学术内页", "05", "grid", true);
await collection("posters", "海报设计", "06", "posters");
await collection("pptx", "PPTX 设计选集", "07", "pptx");
await collection("pptx-insides", "PPTX 内页", "08", "pptx", true);
archive.file("使用说明.txt", "\uFEFF" + intro.join("\r\n") + "\r\n");
archive.file("SHA256SUMS", sums.sort().join("\n") + "\n");
const bytes = await archive.generateAsync({
  type: "nodebuffer",
  compression: "STORE",
});
const filename = "VibeNotes-文档模板.zip";
await fs.writeFile(root + "/" + filename, bytes);
console.log(filename, entries.length, "templates", bytes.length, "bytes");
