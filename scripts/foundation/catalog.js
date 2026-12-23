// Build the public reading list directly from the executable registry.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import { componentManifests } from "../../server/render/expressions.js";
import { foundation, caseById } from "../../server/foundation-catalog.js";
import { hash } from "../../server/core/utils.js";
import { engineInfo } from "../../server/render/index.js";
import {
  loadPreviewPack,
  verifyPackedPreview,
} from "../../server/library-preview-pack.js";
const root = "docs/foundation",
  qa = "qa/foundation";
const write = (name, text) => fs.writeFile(root + "/" + name, text + "\n");
const load = async (p) => JSON.parse(await fs.readFile(p, "utf8"));
const pack = await loadPreviewPack();
const codes = (s) => s.map((x) => "`" + x + "`").join("、");
const lines = [
  "# 十二项表达能力与真实案例",
  "",
  "工作台的「表达组件」中，基础组件按六类组织，创意编程集中展示可操作的画面，原有分类保留既有入口。下表与详细参数来自相同的数据源。按编号查询时用 C01 等代码，写入正文时用第二列中的组件标识。",
  "",
  "[调用与复用](API.md) · [完整组件声明与范围](components.json) · [实际作品](README.md) · [动态写作方法](../../agent-skills/vibenotes-author/interaction.md)",
  "",
  "## 媒介支持和降级",
  "",
  "| 类别 | 编号与语义 | PDF | PPTX | HTML |",
  "|---|---|---|---|---|",
  ...foundation.map(
    (f) =>
      "| " +
      [
        f.category,
        f.code + " " + f.name + " · `" + f.id + "`",
        f.media.pdf,
        f.media.pptx,
        f.media.html,
      ].join(" | ") +
      " |",
  ),
  "",
  "HTML 列列出浏览器中的呈现方式。独立 HTML 模板使用隔离环境加载本地资源。PPTX 的图像对象可在幻灯片中移动，数据和逐个节点需回到源文修改。各条记录链接到主媒介的实际成品，支持矩阵来自适配器契约，每个案例展示一种主要格式。",
  "",
  "## 独立调用",
  "",
  "每个案例的源码是可以插入 Markdown 的完整围栏，数据均为说明用途。遇到带素材的案例，先按 [API](API.md) 准备引用。使用 PPTX 时读取 get_component 返回的 snippets.pptx，里面含页型和标题。样例封面只取实际页面或画面的像素，完整阅读以原件为准。",
];
const catalog = [];
let crops = 0;
const verify = async (meta, prefix) => {
  const row = pack[meta.digest];
  assert.equal(meta.engine, engineInfo.sourceHash);
  assert.ok(await verifyPackedPreview(row), prefix);
  assert.equal(row.originalThumbnailSha256, meta.thumbnail);
  const artifact = await fs.readFile(prefix + "." + (meta.type || meta.format));
  assert.equal(hash(artifact), meta.sha256);
  assert.equal(row.artifactSha256, meta.previewHash || meta.sha256);
  if (meta.crop) {
    const { left, top, width, height, sourceSha256, source } = meta.crop;
    const origin = await fs.readFile(
      prefix.slice(0, prefix.lastIndexOf("/") + 1) + source,
    );
    assert.equal(hash(origin), sourceSha256);
    const pixels = await sharp(origin)
      .extract({ left, top, width, height })
      .removeAlpha()
      .raw()
      .toBuffer();
    const thumb = await sharp(prefix + "-cover.png")
      .removeAlpha()
      .raw()
      .toBuffer();
    assert.ok(pixels.equals(thumb), prefix + " crop");
    crops++;
  }
};
for (const family of foundation) {
  const { code, name, id, category, description, boundary, cases } = family;
  const m = componentManifests.find((m) => m.id === id);
  const examples = [];
  const presets = m.presets.map((p) => "`" + p.id + "` " + p.name).join("、");
  lines.push(
    "",
    "### " + code + " · " + name + "　/　" + category,
    "",
    description + " " + boundary,
    "",
    "结构可选 " + codes(m.variants) + "。局部预设有 " + presets + "。",
    "",
    ...(m.schema.description ? [m.schema.description, ""] : []),
    "| 案例 | 结构及预设 | 主媒介出版 | 复用 |",
    "|---|---|---|---|",
  );
  for (const c of cases) {
    const {
      declaration: d,
      formats: [type],
    } = caseById.get(c.id);
    const file = qa + "/cases/" + c.id;
    const meta = await load(file + ".report.json");
    await verify(meta, file);
    const prefix = "../../" + file;
    const media =
      type === "html"
        ? "[HTML](" + prefix + ".html)"
        : "[PDF · " + meta.pages + " 页](" + prefix + ".pdf)";
    lines.push(
      "| [" +
        c.name +
        "](" +
        prefix +
        "-cover.png) | " +
        codes([d.variant, d.preset]) +
        " | " +
        media +
        " | [源稿](" +
        prefix +
        ".md) · `" +
        c.id +
        "` |",
    );
    examples.push({
      id: c.id,
      name: c.name,
      declaration: d,
      output: file + "." + type,
      receipt: file + ".report.json",
    });
  }
  catalog.push({
    code,
    id,
    name,
    description,
    category,
    boundary,
    variants: m.variants,
    presets: m.presets,
    schema: m.schema,
    media: family.media,
    examples,
  });
}
const records = [],
  professional = [],
  samples = [];
for (const id of await fs.readdir("templates")) {
  if (id.startsWith("_")) continue;
  const t = await load("templates/" + id + "/template.json").catch(() => null);
  const info = t?.foundation || t?.showcase;
  if (!t?.builtin) continue;
  if (!info) {
    const file = qa + "/professional/" + id;
    const meta = await load(file + ".report.json");
    const source =
      "templates/" + id + "/example." + (t.type === "html" ? "html" : "md");
    assert.equal(hash(await fs.readFile(source)), meta.sourceHash);
    assert.equal(
      hash(await fs.readFile(file + "-template.zip")),
      meta.packageHash,
    );
    await verify(meta, file);
    professional.push({
      id,
      title: t.name,
      type: t.type,
      pages: meta.pages,
      sha256: meta.sha256,
      output: file + "." + t.type,
      template: file + "-template.zip",
    });
    continue;
  }
  const file = qa + "/works/" + info.code;
  const meta = await load(file + ".report.json");
  assert.equal(
    hash(await fs.readFile("templates/" + id + "/example.md")),
    meta.sourceHash,
  );
  assert.equal(
    hash(await fs.readFile(file + "-template.zip")),
    meta.packageHash,
  );
  await verify(meta, file);
  records.push({
    id,
    ...info,
    output: file + "." + t.type,
    report: file + ".report.json",
    template: file + "-template.zip",
    pages: meta.pages,
    sha256: meta.sha256,
  });
}
assert.equal(records.length, 5);
assert.equal(professional.length, 52);
for (const ref of (await load("examples/research-studio/manifest.json"))
  .notes) {
  const dir = "qa/showcase/" + ref.id;
  const meta = await load(dir + "/report.json");
  const row = pack[meta.digest];
  assert.equal(meta.engine, engineInfo.sourceHash);
  assert.ok(await verifyPackedPreview(row), ref.code);
  assert.equal(row.originalThumbnailSha256, meta.thumbnail);
  assert.equal(row.artifactSha256, meta.previewHash || meta.sha256);
  assert.equal(
    meta.sourceHash,
    hash(await fs.readFile("examples/research-studio/" + ref.source)),
  );
  assert.equal(
    hash(await fs.readFile(dir + "/document." + meta.type)),
    meta.sha256,
  );
  assert.equal(meta.pages, ref.pages);
  samples.push({
    id: ref.id,
    code: ref.code,
    title: ref.title,
    type: meta.type,
    pages: meta.pages,
    sha256: meta.sha256,
    output: dir + "/document." + meta.type,
  });
}
assert.equal(samples.length, 4);
await write("COMPONENTS.md", lines.join("\n"));
await write("components.json", JSON.stringify(catalog, null, 2));
await fs.writeFile(
  qa + "/publications.json",
  JSON.stringify(
    {
      engine: engineInfo.sourceHash,
      templates: records.sort((a, b) => a.code.localeCompare(b.code)),
      professional,
      samples,
      families: catalog.length,
      cases: caseById.size,
      cropsWithMatchingPixels: crops,
      verifiedPreviews:
        caseById.size + records.length + professional.length + samples.length,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  records.length + professional.length,
  "templates",
  samples.length,
  "samples",
  caseById.size,
  "cases",
  crops,
  "matching crops",
);
