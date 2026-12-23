// Smaller download for presenting. Copy the finished slides from the
// corresponding Office printouts; no rescaling, rasterization or recaptioning.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { hash } from "../../../server/core/utils.js";
import { csv, datasets, exportTable, sources } from "./datasets.js";
import { indexName, slideRecord, slideIndex } from "./slide-index.js";
export const slidesName = "VibeNotes-学术演示7套.zip";
export const highlightsName = "图表精选.pdf";
export const selection = {
  "study-spectral": [5, 6],
  slides: [5, 10],
  "research-briefing": [7, 9],
  "role-service": [6, 8],
  "role-curator": [6, 7],
  "annual-city": [6, 11],
  "annual-network": [6, 12],
};
export async function slidesKit(dir, editions) {
  const archive = new JSZip(),
    subset = await PDFDocument.create();
  const volumes = editions.filter((t) => t.type === "pptx");
  const checks = [],
    outline = [],
    decks = [];
  subset.setTitle("语言模型与机器人学习 · 图表精选");
  subset.setAuthor("VibeNotes");
  subset.setLanguage("zh-CN");
  const add = (name, bytes) => {
    assert.ok(!archive.file(name));
    archive.file(name, bytes);
    checks.push(hash(Buffer.from(bytes)) + "  " + name);
  };
  for (const [i, t] of volumes.entries()) {
    const index = String(i + 1).padStart(2, "0");
    const stem = index + " " + t.name.replace(/[<>:"/\\|?*]/g, " ");
    const pick = selection[t.id];
    assert.ok(pick && new Set(pick).size === 2);
    const load = async (label) => {
      const file = t.files.find((f) => f.label === label);
      const bytes = await fs.readFile(path.resolve(dir, file.href));
      assert.equal(file.sha256, hash(bytes), t.id);
      return bytes;
    };
    const deck = await load("放映稿"),
      proof = await load("静态 PDF");
    decks.push(await slideRecord(dir, t, deck));
    add("演示稿/" + stem + ".pptx", deck);
    add("静态预览/" + stem + ".pdf", proof);
    const doc = await PDFDocument.load(proof);
    assert.equal(doc.getPageCount(), t.pages, t.id);
    const copies = await subset.copyPages(
      doc,
      pick.map((n) => n - 1),
    );
    for (const p of copies) subset.addPage(p);
    outline.push(
      stem + "   /   " + t.pages + " 页   /   精选原页 " + pick.join("、"),
    );
  }
  const selected = await subset.save();
  assert.equal(subset.getPageCount(), 14);
  add(highlightsName, selected);
  const keys = new Set(volumes.flatMap((e) => e.keys));
  const data = datasets.filter((t) => keys.has(t.key));
  const guide = await slideIndex(decks, data);
  add(indexName, guide.bytes);
  for (const t of data) add("图表数据/" + t.id + ".csv", exportTable(t));
  add(
    "文献目录.csv",
    csv([
      ["代号", "作者", "标题", "出版信息", "链接", "引用位置"],
      ...[...keys].map((k) => [k, ...sources[k]]),
    ]),
  );
  add(
    "阅读说明.txt",
    [
      "VibeNotes    /    语言模型与机器人学习",
      "",
      "演示稿文件夹收录 7 份 16∶9 PPTX，共 82 页。每页的讲者备注附有原始论文或模型卡链接。",
      "双击按页查数.html，可在离线浏览器中检索页码、指标或模型，分别查看原页表格、图表工作簿和相关文献数据，下载 CSV。左右键翻页，F 放大，Esc 退出。",
      "图表精选.pdf 按下列顺序每份摘取两页。页码沿用对应演示稿。静态预览文件夹中是完整的 PDF。",
      "",
      ...outline,
      "",
      "图中实验均取自原作者公开材料。重绘与换算请沿用出处，不要将文献研读写作本人的履职成果或来年目标。",
      "如需改动数据，建议先在 VibeNotes 同步修改源表、图版、注释和结论，再导出。直接在 PowerPoint 修改图表工作簿时，独立的表格和图注不会跟着改变。",
      "统计图中含可编辑的 Office 图表，也含由绘图对象组成的点阵、坐标轴及独立 SVG 图版。PDF 显示动画全部展开后的画面。",
      "",
      "图表数据   /   " +
        data.length +
        " 张表，单位、计算说明与出处附在每个 CSV 内。",
      ...data.map((t) => t.id + ".csv   /   " + t.title),
      "",
    ].join("\n"),
  );
  archive.file("SHA256SUMS", checks.sort().join("\n") + "\n");
  const payload = await archive.generateAsync({
    type: "nodebuffer",
    compression: "STORE",
  });
  await fs.writeFile(path.join(dir, slidesName), payload);
  return {
    selected,
    guide: guide.bytes,
    reader: guide.stats,
    files: checks.length,
    tables: data.length,
    hash: hash(payload),
  };
}
