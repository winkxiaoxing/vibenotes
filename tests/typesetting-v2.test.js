import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { harness } from "./harness.js";
import { validate } from "../server/render/index.js";
import { prepareInput } from "../server/render/pipeline.js";

const h = await harness();
const p = await h.store.createProject({ name: "出版质量" });
test.after(async () => h.close());
const out = "qa/v2";
await fs.mkdir(out, { recursive: true });
const render = async (title, content, options = {}) => {
  const note = await h.store.createNote(p.id, { title, content, ...options });
  const receipt = await h.renderer.render(p.id, note.id, {
    expectedRevision: 1,
  });
  const dir = path.join(h.dir, "exports", receipt.id);
  const pdf = path.join(dir, "document.pdf");
  const layout = JSON.parse(
    await fs.readFile(path.join(dir, "layout.json"), "utf8"),
  );
  const text = execFileSync(
    process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
    ["-layout", pdf, "-"],
    { encoding: "utf8" },
  );
  return { note, receipt, dir, pdf, layout, text };
};
test("S01–04 long headings, narrow columns, equations, span, table and code", async () => {
  const longTitle =
    "窄栏文稿中的公式推导、投影关系与计算误差记录方法：一次涵盖中英混排与长标题的出版检查";
  const formula = Array.from(
    { length: 15 },
    (_, i) => "x_{" + (i + 1) + "}^{2}",
  ).join("+");
  const chart = {
    component: "chart-line",
    id: "narrow",
    variant: "line",
    caption: "重建误差",
    data: {
      source: "教学合成",
      unit: "%",
      labels: ["A", "B", "C", "D", "E"],
      values: [3, 4, 2, 7, 2],
    },
  };
  const content = [
    "---\ntitle: " +
      longTitle +
      "\nshortTitle: 计算误差记录\nauthor: [VibeNotes, 校样]\n---",
    "## 公式与读数",
    "平方和使用下列公式。各分量均采用同一单位。[^u]",
    "$$\nq=" + formula + "\n$$",
    "下表各列呈现同一组数据的不同记录方式，最后一列为绝对误差。",
    "| 样本 | 第一组数据 | 第二组数据 | 绝对误差 |\n|---|---:|---:|---:|\n| A | 1234.567 | 1234.566 | 0.001 |\n| B | 3456.789 | 3456.788 | 0.001 |",
    "## 计算片段",
    "```js\nconst result = samples.map(sample => sample.reduce((sum, measurement) => sum + measurement * measurement, 0));\n```",
    "## 误差分布",
    "本例有五个观测值，最高值在第四组。参见 [](#narrow)。",
    "```component\n" + JSON.stringify(chart) + "\n```",
    "[^u]: 计算结果未作单位换算。",
    "<!-- pagebreak -->",
    "## 结论",
    "条目 D 的 7% 是该组数据的最大值。",
  ].join("\n\n");
  const { receipt, pdf, layout, text } = await render("窄栏出版", content, {
    templateId: "style-paper",
  });
  assert.equal(layout.pages.length, receipt.pages);
  assert.equal(layout.pages.length, 2);
  assert.ok(layout.pages.every((page) => page.contentBottom > 0));
  for (const word of ["误差分布", "单位换算", "计算误差记录", "结论"])
    assert.ok(text.replace(/\s/g, "").includes(word), word);
  assert.equal(
    receipt.report.issues.some((i) => i.severity === "error"),
    false,
  );
  await fs.copyFile(pdf, out + "/journal.pdf");
  await fs.copyFile(
    await h.renderer.previewPage(receipt.id, 1),
    out + "/journal.png",
  );
  await fs.writeFile(
    out + "/journal.json",
    JSON.stringify({ layout, report: receipt.report }, null, 2),
  );
});
test("S01, S04 and S05 structure checks do not consume code or override template contracts", async () => {
  // Test copying a real catalogue template independently of the free
  // Markdown authoring mode, which no longer ships as a template.
  const original = h.store.template("style-kinetic");
  const fromTemplate = await h.store.createNote(p.id, {
    templateId: original.id,
    title: "模板空配置",
    renderConfig: {},
  });
  assert.deepEqual(fromTemplate.renderConfig, original.renderConfig);
  const copied = await h.store.saveTemplate({
    sourceTemplateId: original.id,
    name: "内容实验",
  });
  assert.equal(copied.example, original.example);
  assert.equal(copied.instructions, fromTemplate.instructions);
  assert.deepEqual(copied.renderConfig, original.renderConfig);
  const note = await h.store.createNote(p.id, {
    title: "正文结构",
    type: "vnote",
  });
  assert.equal(note.renderConfig.syntax, "markdown");
  const source =
    "## 开始\n\n```markdown\n<!-- layout: WRONG -->\n{{value:notReal:other}}\n---\n```";
  const input = { note: { ...note, content: source }, assets: [], project: p };
  const doc = await prepareInput(input);
  assert.equal(doc.documentModel.bindings.length, 0);
  assert.equal(doc.documentModel.pages.length, 1);
  for (const content of [
    "<!-- layout: WRONG -->",
    "<!-- layout: made-up -->",
    "<!-- vn-instance:fake -->",
  ]) {
    const check = await validate({ ...input, note: { ...note, content } });
    assert.equal(check.valid, false, content);
    assert.ok(check.report.issues[0].source.line);
  }
});

test("S01/S02: unversioned separators, paper style permissions and contrast", async () => {
  const prepare = (renderConfig, content = "# 标题") =>
    prepareInput({
      note: { title: "原稿", type: "pdf", content, renderConfig },
      project: p,
      assets: [],
    });
  const legacy = "---\ncustom: old-value\n---\n\n# 保留的旧正文";
  assert.equal((await prepare({}, legacy)).note.content, legacy);
  const paper = {
    designVersion: "2.0.0",
    themeId: "academic",
    layoutId: "article",
    publicationStyle: "lncs",
  };
  await assert.rejects(prepare(paper, legacy), { code: "METADATA_INVALID" });
  const lowContrast = {
    ...paper,
    text: "#ffffff",
    background: "#ffffff",
    accent: "#ffffff",
  };
  for (const [publicationStyle, columns] of Object.entries({
    lncs: 1,
    iclr: 1,
    cvpr: 2,
    robotics: 2,
  })) {
    const result = await prepare({
      ...paper,
      layoutId: columns === 1 ? "journal" : "article",
      publicationStyle,
    });
    assert.equal(result.note.renderConfig.columns, columns);
  }
  const standard = await prepare(lowContrast);
  assert.ok(
    standard.design.diagnostics.some((d) => d.code === "DESIGN_LOCKED"),
  );
  assert.notEqual(
    standard.note.renderConfig.text,
    standard.note.renderConfig.background,
  );
  await assert.rejects(prepare({ ...lowContrast, mode: "creative" }), {
    code: "DESIGN_CONTRAST",
  });
  await assert.rejects(prepare({ ...paper, mode: "bad" }), {
    code: "DESIGN_MODE",
  });
  await assert.rejects(prepare(paper, "<style>body{margin:0}</style>"), {
    code: "CONTENT_STYLE_DENIED",
  });
});
