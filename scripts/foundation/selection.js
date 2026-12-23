// A portable index for the local QA folder. All illustrations and full
// pages come from the published exports. No additional rendering path.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import sharp from "sharp";
import JSZip from "jszip";
import { hash } from "../../server/core/utils.js";
import { engineInfo } from "../../server/render/index.js";
import { folioLayouts } from "../../shared/folio-layouts.js";
import { exhibitFloors } from "./academic/exhibit-floors.js";
import { focusPages } from "./academic/reading-list.js";
import { folioFocus } from "./folios/focus.js";

const output = "qa/foundation/selection";
const verified = "qa/foundation/verified/";
const json = async (path) => JSON.parse(await fs.readFile(path));
const two = (n) => String(n).padStart(2, "0");
const archives = ["PPTX-8.zip", "Academic-17.zip"];
const groups = ["PPTX", "学术 PPTX", "学术 PDF"];
const entries = [];
await fs.mkdir(output + "/thumbs", { recursive: true });

async function pack(ids, bundle) {
  const zip = new JSZip();
  const hashes = new Map();
  const add = (name, bytes, expected) => {
    assert.equal(hash(bytes), expected, name);
    assert(!hashes.has(name));
    zip.file(name, bytes);
    hashes.set(name, expected);
  };
  for (const [i, id] of ids.entries()) {
    const base = verified + id;
    const { name, description, type, version } = await json(
      "templates/" + id + "/template.json",
    );
    const report = await json(base + ".report.json");
    const proof = await json(base + ".layout.json");
    assert.equal(report.engine, engineInfo.sourceHash, id);
    assert.equal(report.version, version, id);
    assert.equal(
      report.sourceHash,
      hash(await fs.readFile("templates/" + id + "/example.md")),
      id,
    );
    assert.equal(report.pages, proof.slides || proof.pages.length, id);
    assert.equal(report.type, type);
    assert.equal(report.preview, "ready");
    const group = !bundle ? 0 : type === "pptx" ? 1 : 2;
    const subject = two(i + 1) + " " + name;
    assert(!/[\\/:*?"<>|]/.test(name));
    add(
      type.toUpperCase() + "/" + subject + "." + type,
      await fs.readFile(base + "." + type),
      report.sha256,
    );
    add(
      "VibeNotes/" + subject + ".zip",
      await fs.readFile(base + "-template.zip"),
      report.packageHash,
    );
    const pages = [];
    for (let p = 1; p <= report.pages; p++) {
      const label = report.pages < 10 ? String(p) : two(p);
      const file = id + "-" + label;
      const bytes = await fs.readFile(verified + file + ".png");
      const photo = sharp(bytes);
      const { width, height } = await photo.metadata();
      assert(
        width > 400 && height > 400 && width > height === (type === "pptx"),
        file,
      );
      await photo
        .resize({ width: 256, height: 204, fit: "inside" })
        .jpeg({ quality: 87, mozjpeg: true })
        .toFile(output + "/thumbs/" + file + ".jpg");
      const role = proof.roles?.[p - 1];
      const title =
        folioLayouts[role?.layout]?.role ||
        role?.title ||
        proof.pages?.[p - 1]?.section ||
        "第 " + p + " 页";
      pages.push({ file, title, sha256: hash(bytes), width, height });
    }
    const focus = (bundle ? focusPages : folioFocus).get(id);
    assert.ok(pages[focus - 1], id + " focus");
    entries.push({
      id,
      group,
      name,
      description,
      version,
      type,
      focus,
      pages,
      hash: report.sha256,
      archive: archives[bundle],
    });
  }
  zip.file(
    "使用说明.txt",
    [
      "VibeNotes  /  " + (bundle ? "学术 PDF 与 PPTX" : "PPTX 风格模板"),
      "",
      "可直接打开成品。PPTX 在 PowerPoint 中可修改文字、表格及原生图表数据。",
      "在 VibeNotes 里导入时，请先解压外层文件，再从 VibeNotes 文件夹中选择单套模板 ZIP。",
      bundle
        ? "学术成品包含注明出处的论文节选、原图和再分析。引用、发表或分发前请核实原作的许可与署名要求。"
        : "插画与摄影为生成素材。提案中的项目、活动与数值为编排示例。",
      "",
      ...ids.map(
        (id, i) =>
          two(i + 1) +
          "  " +
          entries.find((e) => e.id === id).name +
          "  (" +
          id +
          ")",
      ),
    ].join("\r\n"),
  );
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "STORE",
  });
  const unpack = await JSZip.loadAsync(bytes, { checkCRC32: true });
  for (const [name, digest] of hashes)
    assert.equal(
      hash(await unpack.file(name).async("nodebuffer")),
      digest,
      name,
    );
  await fs.writeFile(output + "/" + archives[bundle], bytes);
  console.log(
    archives[bundle],
    hashes.size,
    "verified files",
    bytes.length,
    "bytes",
  );
}

async function sheet(name, group, cols, cover = false) {
  const docs = entries.filter((e) => e.group === group);
  const w = group === 2 ? 506 : 742,
    h = group === 2 ? 717 : 418;
  const gap = 15,
    background = "#E0E1DE",
    rows = Math.ceil(docs.length / cols);
  const images = [];
  for (const [i, e] of docs.entries()) {
    const file = e.pages[cover ? 0 : e.focus - 1].file;
    const input = await sharp(verified + file + ".png")
      .resize(w, h, { fit: "contain", background: "#FFFFFF" })
      .png()
      .toBuffer();
    images.push({
      input,
      left: gap + (i % cols) * (w + gap),
      top: gap + Math.floor(i / cols) * (h + gap),
    });
  }
  await sharp({
    create: {
      width: cols * (w + gap) + gap,
      height: rows * (h + gap) + gap,
      channels: 3,
      background,
    },
  })
    .composite(images)
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
    .toFile(output + "/" + name + ".jpg");
}
await pack([...folioFocus.keys()], 0);
await pack(Object.keys(exhibitFloors), 1);
await sheet("pptx", 0, 2, true);
await sheet("pptx-insides", 0, 2);
await sheet("academic-insides", 1, 2);
await sheet("academic-pdf", 2, 5);
const source = await fs.readFile(
  new URL("./selection.html", import.meta.url),
  "utf8",
);
const index = { groups, entries };
await fs.writeFile(
  output + "/index.json",
  JSON.stringify(index, null, 2) + "\n",
);
await fs.writeFile(
  output + "/index.html",
  source.replace('"__SELECTION__"', () =>
    JSON.stringify(index).replaceAll("<", "\\u003c"),
  ),
);
console.log(
  entries.length,
  "templates",
  entries.flatMap((e) => e.pages).length,
  "pages",
);
