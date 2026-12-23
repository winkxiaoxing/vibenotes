import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { harness } from "./harness.js";
import {
  splitPages,
  md,
  transformBody,
  tableAlignments,
} from "../server/render/markdown.js";
import { parseHTML } from "linkedom";
import { getBrowser } from "../server/render/browser.js";
import { validate } from "../server/render/index.js";
import { id } from "../server/core/utils.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { publication } from "../server/render/publication.js";
import { Store } from "../server/core/store.js";
import { restoreBackup } from "../server/core/backup.js";
import {
  exportPackage,
  readPackage,
  importPackage,
} from "../server/core/packages.js";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
let h, p;
test.before(async () => {
  h = await harness();
  p = await h.store.createProject({ name: "真实产物验收" });
  await h.store.templateAssets(p.id);
  await fs.mkdir("qa/artifacts", { recursive: true });
});
test.after(async () => h.close());
test("top-level separators do not split code, indented blocks or blockquotes", () => {
  const source = "# 封面\n\n```text\n---\n```\n\n> ---\n\n---\n\n## 正文";
  assert.equal(splitPages(source, "pptx").length, 2);
});
test("research manuscript profiles reflow editable Markdown on Letter and keep physical footnotes", async () => {
  const content = [
    "# A measurement protocol for robot trials",
    "**Research Methods Group**",
    "## Abstract",
    "We report a controlled evaluation of repeated trials. The protocol fixes the denominator before comparison and documents the first failure separately.[^trials]",
    "## 1. Evaluation",
    "Each group uses the same camera position and matches the observation interval. A change in trial count changes the smallest detectable difference in success rate.",
    "## 2. Results",
    "| Statistic | Observed value |",
    "| --- | ---: |",
    "| Successes | 5 |",
    "| Attempts | 8 |",
    "",
    "[^trials]: Trials are counted separately for each condition.",
  ]
    .join("\n\n")
    .replace(/\|\n\n(?=\|)/g, "|\n");
  for (const publicationStyle of ["iclr", "robotics"]) {
    const n = await h.store.createNote(p.id, {
      title: "Manuscript " + publicationStyle,
      templateId: "style-paper",
      content,
      renderConfig: { style: "paper", font: "serif", publicationStyle },
    });
    const artifact = await h.renderer.render(p.id, n.id, {
      expectedRevision: n.revision,
    });
    const file = path.join(h.dir, artifact.file);
    const doc = await PDFDocument.load(await fs.readFile(file));
    assert.equal(doc.getPageCount(), 1);
    assert.deepEqual(doc.getPage(0).getSize(), { width: 612, height: 792 });
    assert.ok(
      artifact.diagnostics.some((item) => item.code === "FOOTNOTES_PLACED"),
    );
    const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
      "-layout",
      file,
      "-",
    ]);
    assert.match(stdout, /Trials are counted separately for each condition/);
  }
});
test("publication tables retain every column and inline markup outside exact compact compositions", () => {
  const source =
    "| 项目 | 数值 | 口径 | 限制 |\n| --- | --- | --- | --- |\n| **指标** | 28.4 | [来源](https://example.test/source) | `必须保留第四列` |";
  for (const layout of [
    "metrics",
    "executive",
    "journal",
    "timeline",
    "summary",
    "comparison",
    "article",
  ]) {
    const result = transformBody(md.render(source), layout),
      { document } = parseHTML(result);
    assert.equal(document.querySelectorAll("tbody td").length, 4, layout);
    assert.equal(
      document.querySelector("td code").textContent,
      "必须保留第四列",
      layout,
    );
    assert.equal(
      document.querySelector("td strong").textContent,
      "指标",
      layout,
    );
    assert.equal(
      document.querySelector("td a").getAttribute("href"),
      "https://example.test/source",
      layout,
    );
  }
  const compact =
    "| 项目 | 数值 | 口径 |\n| --- | --- | --- |\n| **指标** | *28.4* | [来源](https://example.test/source) |";
  for (const layout of [
    "metrics",
    "executive",
    "journal",
    "timeline",
    "summary",
    "comparison",
  ]) {
    const result = transformBody(md.render(compact), layout);
    assert.ok(!result.includes("<table"), layout);
    assert.match(result, /<em>28.4<\/em>/);
    assert.match(result, /href="https:\/\/example.test\/source"/);
  }
  const empty = "| 项目 | 数值 | 口径 |\n| --- | --- | --- |";
  assert.match(transformBody(md.render(empty), "metrics"), /<table>/);
  assert.deepEqual(
    tableAlignments([
      ["名称", "延迟", "版本"],
      ["A", "28.4 ms", "v2"],
      ["B", "—", "v3"],
    ]),
    ["left", "right", "left"],
  );
  assert.deepEqual(tableAlignments([["数值"], ["28.4"]], ["center"]), [
    "center",
  ]);
});
test("publication tables in real PDF preserve four columns and honor numeric and explicit alignment", async () => {
  const content =
      "<!-- layout: metrics -->\n# 表格完整性\n\n| 指标 | 延迟 | 人数 | 限制 |\n| --- | --- | :---: | --- |\n| **方案甲** | 28.4 ms | 120 | FourthColumnMustSurvive |\n| 方案乙 | — | 240 | 第二行末列 |",
    note = await h.store.createNote(p.id, {
      title: "出版表格四列",
      type: "pdf",
      content,
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    html = await fs.readFile(
      path.join(h.dir, path.dirname(receipt.file), "rendered.html"),
      "utf8",
    ),
    page = await (await getBrowser()).newPage();
  try {
    await page.setContent(html);
    const table = await page.evaluate(() => ({
      cells: document.querySelectorAll("tbody td").length,
      numeric: getComputedStyle(document.querySelector("tbody td:nth-child(2)"))
        .textAlign,
      explicit: getComputedStyle(
        document.querySelector("tbody td:nth-child(3)"),
      ).textAlign,
      digits: getComputedStyle(document.querySelector("tbody td:nth-child(2)"))
        .fontVariantNumeric,
    }));
    assert.deepEqual(table, {
      cells: 8,
      numeric: "right",
      explicit: "center",
      digits: "tabular-nums",
    });
  } finally {
    await page.close();
  }
  const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
    "-raw",
    h.dir + "/" + receipt.file,
    "-",
  ]);
  assert.match(stdout, /FourthColumnMustSurvive/);
  assert.match(stdout, /第二行末列/);
  await fs.copyFile(
    h.dir + "/" + receipt.file,
    "qa/artifacts/publication-tables.pdf",
  );
});
test("publication tables in native PPTX keep rich text, column widths, repeated headers and numeric alignment", async () => {
  const rows = Array.from(
      { length: 16 },
      (_, index) =>
        `| ${index === 0 ? "**保留粗体** 与 *斜体* 及 [来源](https://example.test/source)" : "足够详细的中文解释条目" + index} | ${(28.4 + index).toFixed(1)} | ${index === 0 ? "~~旧版~~ `code`" : "v" + index} | 尾列_${index} |`,
    ).join("\n"),
    content =
      "<!-- layout: metrics -->\n# 表格数据不丢失\n\n| 解释与来源 | 延迟 | 版本 | 限制 |\n| --- | --- | :---: | --- |\n" +
      rows,
    note = await h.store.createNote(p.id, {
      title: "原生表格出版",
      type: "pptx",
      content,
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    zip = await JSZip.loadAsync(await fs.readFile(h.dir + "/" + receipt.file)),
    slideNames = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(name),
    ),
    xml = (
      await Promise.all(
        slideNames.map((name) => zip.file(name).async("string")),
      )
    ).join("\n");
  assert.ok(receipt.pages > 1);
  assert.equal(receipt.previewStatus, "ready");
  const tableXML = [...xml.matchAll(/<a:tbl>[\s\S]*?<\/a:tbl>/g)].map(
    (match) => match[0],
  );
  assert.ok(tableXML.length > 1);
  for (const table of tableXML) {
    assert.match(table, /解释与来源/);
    const widths = [...table.matchAll(/<a:gridCol w="(\d+)"/g)].map((match) =>
      Number(match[1]),
    );
    assert.equal(widths.length, 4);
    assert.ok(
      widths[0] > widths[1],
      "explanation column receives more width than measurements",
    );
    const firstRow = table.match(/<a:tr\b[\s\S]*?<\/a:tr>/)[0],
      cells = [...firstRow.matchAll(/<a:tc>[\s\S]*?<\/a:tc>/g)].map(
        (match) => match[0],
      );
    assert.match(cells[1], /algn="r"/);
    assert.match(cells[2], /algn="ctr"/);
  }
  for (let index = 0; index < 16; index++)
    assert.equal(xml.split(`>尾列_${index}<`).length - 1, 1);
  assert.match(xml, /b="1"[^>]*><a:solidFill[\s\S]*?<a:t>保留粗体<\/a:t>/);
  assert.match(xml, /i="1"/);
  assert.match(xml, /strike="sngStrike"/);
  assert.match(xml, /typeface="Liberation Mono"/);
  const rels = (
    await Promise.all(
      Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/_rels\/slide\d+\.xml.rels$/.test(name))
        .map((name) => zip.file(name).async("string")),
    )
  ).join("\n");
  assert.match(rels, /https:\/\/example.test\/source/);
  await fs.copyFile(
    h.dir + "/" + receipt.file,
    "qa/artifacts/publication-tables.pptx",
  );
  await fs.copyFile(
    h.dir + "/" + receipt.preview,
    "qa/artifacts/publication-tables-pptx.pdf",
  );
});
test("publication tables preserve editable math, image descriptions and footnote markers with explicit diagnostics", async () => {
  const content =
      "<!-- layout: content -->\n# 单元格兼容\n\n| 内容 | 说明 |\n| --- | --- |\n| $x^2$ | 数学源串 |\n| ![示意图](assets/architecture.svg) | 图片替代文字 |\n| 观测[^note] | 引用标记 |\n\n[^note]: 脚注正文保留。",
    note = await h.store.createNote(p.id, {
      title: "表内复杂内容兼容",
      type: "pptx",
      content,
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    zip = await JSZip.loadAsync(await fs.readFile(h.dir + "/" + receipt.file)),
    xml = (
      await Promise.all(
        Object.keys(zip.files)
          .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
          .map((name) => zip.file(name).async("string")),
      )
    ).join("\n");
  assert.match(xml, /x\^2/);
  assert.match(xml, /图片：示意图/);
  assert.match(xml, /脚注 1/);
  assert.match(xml, /脚注正文保留/);
  assert.ok(
    receipt.diagnostics.some(
      (diagnostic) => diagnostic.code === "PPTX_TABLE_INLINE_FALLBACK",
    ),
  );
});
test("publication chart labels preserve decimal source values in editable PPTX charts", async () => {
  const note = await h.store.createNote(p.id, {
      title: "图表标签精度",
      type: "pptx",
      content:
        '<!-- layout: evidence -->\n# 保留数值精度\n\n```chart\n{"type":"bar","labels":["基线","改进"],"values":[28.4,41.8],"source":"合成测试","unit":"分"}\n```\n\n- 数值保留一位小数。\n- 图表下方保留来源与解释空间。',
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    zip = await JSZip.loadAsync(await fs.readFile(h.dir + "/" + receipt.file)),
    chart = await zip.file("ppt/charts/chart1.xml").async("string");
  assert.match(chart, /formatCode="0\.#"/);
  assert.match(chart, /<c:v>28\.4<\/c:v>/);
  assert.match(chart, /<c:v>41\.8<\/c:v>/);
  assert.ok(
    Object.keys(zip.files).some((name) =>
      /^ppt\/embeddings\/.*\.xlsx$/.test(name),
    ),
  );
  const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
    "-raw",
    h.dir + "/" + receipt.preview,
    "-",
  ]);
  assert.match(stdout, /28\.4/);
  assert.match(stdout, /41\.8/);
  assert.equal(
    receipt.pages,
    1,
    "chart, caption and two short points fit together",
  );
  await fs.copyFile(
    h.dir + "/" + receipt.preview,
    "qa/artifacts/publication-chart-labels.pdf",
  );
});
test("publication pie labels retain percentages in editable PPTX charts", async () => {
  const note = await h.store.createNote(p.id, {
      title: "饼图百分比兼容",
      type: "pptx",
      content:
        '<!-- layout: content -->\n# 任务构成\n\n```chart\n{"type":"pie","title":"任务构成","labels":["规划","执行","反馈"],"values":[20,50,30],"source":"合成测试","unit":"%"}\n```',
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    zip = await JSZip.loadAsync(await fs.readFile(h.dir + "/" + receipt.file)),
    name = Object.keys(zip.files).find((entry) =>
      /^ppt\/charts\/chart\d+\.xml$/.test(entry),
    ),
    chart = await zip.file(name).async("string");
  assert.match(chart, /formatCode="0%"/);
  assert.match(chart, /<c:showPercent val="1"\/>/);
  assert.ok(
    Object.keys(zip.files).some((entry) =>
      /^ppt\/embeddings\/.*\.xlsx$/.test(entry),
    ),
  );
  const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
    "-raw",
    h.dir + "/" + receipt.preview,
    "-",
  ]);
  for (const value of [20, 50, 30])
    assert.match(stdout, new RegExp(value + "\\s*%"));
  await fs.copyFile(
    h.dir + "/" + receipt.preview,
    "qa/artifacts/publication-pie-labels.pdf",
  );
});
test("publication comparison headings keep their own size and color when rich text is reused", async () => {
  const note = await h.store.createNote(p.id, {
      title: "对比标题样式隔离",
      type: "pptx",
      content:
        "<!-- layout: comparison -->\n# 从模糊状态到明确反馈\n\n| 体验 | 旧交互 | 拟议交互 |\n| --- | --- | --- |\n| **输入** | *自由*指令 | [明确任务](https://example.test/proposed) |\n| 执行 | 等待结果 | 显示进度 |",
      renderConfig: { style: "clarity" },
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 }),
    zip = await JSZip.loadAsync(await fs.readFile(h.dir + "/" + receipt.file)),
    xml = await zip.file("ppt/slides/slide1.xml").async("string"),
    shapes = [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map(
      (match) => match[0],
    ),
    label = shapes.find(
      (shape) => shape.includes("拟议交互") && shape.includes(" / "),
    ),
    heading = shapes.find(
      (shape) => shape.includes("拟议交互") && !shape.includes(" / "),
    ),
    baseline = shapes.find(
      (shape) => shape.includes("旧交互") && !shape.includes(" / "),
    );
  assert.match(label, /sz="1100"/);
  assert.match(label, /<a:srgbClr val="627383"\/>/);
  assert.match(heading, /<a:rPr[^>]*sz="2700"[^>]*b="1"/);
  assert.match(heading, /<a:srgbClr val="FFFFFF"\/>/);
  assert.doesNotMatch(heading, /sz="1100"|val="627383"/);
  assert.match(baseline, /<a:rPr[^>]*sz="2700"/);
  assert.match(baseline, /<a:srgbClr val="25354a"\/>/i);
  assert.match(xml, /i="1"/);
  const rels = await zip
    .file("ppt/slides/_rels/slide1.xml.rels")
    .async("string");
  assert.match(rels, /https:\/\/example.test\/proposed/);
  await fs.copyFile(
    h.dir + "/" + receipt.preview,
    "qa/artifacts/publication-comparison-heading.pdf",
  );
});
test("publication numbers headings and figures, resolves forward links and rejects broken targets", () => {
  const input =
    '<html><head></head><body><article data-layout="article"><div class="m-paper-title"><h1>方法</h1></div><div class="m-paper-body"><p><a href="#figure-1"></a> 与 <a href="#结果"></a></p><h2 id="结果">结果</h2><figure><svg></svg><figcaption>数据图</figcaption></figure><table><tr><td>12</td></tr></table></div></article></body></html>';
  const result = publication(input, {
    numbering: { headings: true, figures: true, tables: true },
  });
  assert.match(result.html, /1 方法/);
  assert.match(result.html, /1\.1 /);
  assert.match(result.html, />图 1<\/a>/);
  assert.match(result.html, /表 1 · /);
  assert.throws(
    () => publication(input.replace("#figure-1", "#missing")),
    (error) => error.code === "REFERENCE_MISSING",
  );
});
test("real PDF has automatic section references, global footnote definitions and embedded Unicode glyph fonts", async () => {
  const n = await h.store.createNote(p.id, {
    title: "出版结构验证",
    type: "pdf",
    content:
      '# 实验方法\n\n查看 [](#结果) 与 [](#figure-1)。\n\n这里引用跨章节脚注[^global]。\n\n<!-- pagebreak -->\n\n# 结果\n\n```chart\n{"type":"bar","labels":["A","B"],"values":[2,3],"source":"测试"}\n```\n\n[^global]: 统一定义的跨章节脚注内容。',
    renderConfig: {
      numbering: { headings: true, figures: true, tables: true },
    },
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 });
  const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
    "-raw",
    h.dir + "/" + e.file,
    "-",
  ]);
  const pages = stdout.split("\f");
  assert.match(pages[0], /统一定义的跨章节脚注内容/);
  assert.match(pages[0], /2\s*结果/);
  assert.match(stdout, /图 1/);
  const fonts = await promisify(execFile)("/usr/bin/pdffonts", [
    h.dir + "/" + e.file,
  ]);
  const embedded = fonts.stdout
    .split("\n")
    .map((line) =>
      line.match(/\s+(yes|no)\s+(yes|no)\s+(yes|no)\s+\d+\s+\d+\s*$/),
    )
    .filter(Boolean);
  assert.ok(embedded.length > 0);
  assert.ok(
    embedded.every((row) => row[1] === "yes" && row[3] === "yes"),
    "glyph fonts must be embedded with Unicode maps; Chromium may use Type 3 for CFF outlines",
  );
  assert.equal(e.engine.fonts.length, 4);
  await fs.writeFile("qa/artifacts/publication-fonts.txt", fonts.stdout);
  await fs.copyFile(h.dir + "/" + e.file, "qa/artifacts/publication.pdf");
});
test("book-cover background fills the reserved footnote zone without a white print band", async () => {
  const note = await h.store.createNote(p.id, {
    title: "书封与正文脚注",
    templateId: "style-monograph",
    content:
      "<!-- layout: book-cover -->\n# 技术专著\n\n内容导读。\n\n<!-- pagebreak -->\n\n# 正文\n\n带脚注的正文[^note]。\n\n[^note]: 物理页脚注验证内容。",
  });
  const receipt = await h.renderer.render(p.id, note.id, {
    expectedRevision: 1,
  });
  const { stdout: png } = await promisify(execFile)(
    "/usr/bin/pdftoppm",
    [
      "-f",
      "1",
      "-singlefile",
      "-scale-to",
      "600",
      "-png",
      h.dir + "/" + receipt.file,
    ],
    { encoding: "buffer", maxBuffer: 8 * 1024 * 1024 },
  );
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let y = info.height - 45; y < info.height - 2; y++) {
    const offset =
      (y * info.width + Math.floor(info.width / 2)) * info.channels;
    assert.ok(
      Math.abs(data[offset] - 0x17) <= 2 &&
        Math.abs(data[offset + 1] - 0x3b) <= 2 &&
        Math.abs(data[offset + 2] - 0x34) <= 2,
      `cover background must continue through physical row ${y}`,
    );
  }
  await fs.writeFile("qa/artifacts/book-cover.png", png);
  await fs.copyFile(h.dir + "/" + receipt.file, "qa/artifacts/book-cover.pdf");
});
test("book-cover layout outside Monograph keeps readable text contrast", async () => {
  const note = await h.store.createNote(p.id, {
    title: "默认主题书封对比度",
    type: "pdf",
    content:
      "<!-- layout: book-cover -->\n# 工程研究报告\n\n## 验证方法\n\n封面文字必须保持可读。",
    renderConfig: { style: "field" },
  });
  const receipt = await h.renderer.render(p.id, note.id, {
    expectedRevision: 1,
  });
  const page = await (await getBrowser()).newPage();
  try {
    await page.setContent(
      await fs.readFile(
        path.join(h.dir, path.dirname(receipt.file), "rendered.html"),
        "utf8",
      ),
    );
    const colors = await page.evaluate(() => [
      getComputedStyle(document.querySelector(".m-paper h1")).color,
      getComputedStyle(document.querySelector(".m-paper")).backgroundColor,
    ]);
    const luminance = (color) =>
      color
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number)
        .map((value) => {
          const channel = value / 255;
          return channel <= 0.04045
            ? channel / 12.92
            : ((channel + 0.055) / 1.055) ** 2.4;
        })
        .reduce(
          (sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index],
          0,
        );
    const [text, background] = colors.map(luminance);
    assert.ok(
      (Math.max(text, background) + 0.05) /
        (Math.min(text, background) + 0.05) >=
        7,
      "book-cover typography must retain strong contrast in the selected theme",
    );
  } finally {
    await page.close();
  }
});
test("PDF GFM side notes stay beside the paragraph and preserve actual selectable text", async () => {
  const note = await h.store.createNote(p.id, {
    title: "脚注与旁注",
    type: "pdf",
    content:
      "# 旁注排版\n\n> [!NOTE]\n> 旁注用于说明版本边界与额外依据。\n\n" +
      "正文从左侧流过注释，保持可阅读的行宽与完整文字。".repeat(6),
  });
  const receipt = await h.renderer.render(p.id, note.id, {
    expectedRevision: 1,
  });
  const { stdout } = await promisify(execFile)("/usr/bin/pdftotext", [
    "-raw",
    h.dir + "/" + receipt.file,
    "-",
  ]);
  assert.match(stdout.replace(/\s/g, ""), /旁注用于说明版本边界与额外依据/);
  assert.match(stdout.replace(/\s/g, ""), /正文从左侧流过注释/);
  const page = await (await getBrowser()).newPage();
  try {
    await page.setContent(
      await fs.readFile(
        path.join(h.dir, path.dirname(receipt.file), "rendered.html"),
        "utf8",
      ),
    );
    const geometry = await page.evaluate(() => {
      const body = document
          .querySelector(".m-paper-body")
          .getBoundingClientRect(),
        note = document
          .querySelector("aside[role=note]")
          .getBoundingClientRect();
      return {
        body: { left: body.left, right: body.right, width: body.width },
        note: { left: note.left, right: note.right, width: note.width },
      };
    });
    assert.ok(
      geometry.note.left > geometry.body.left + geometry.body.width / 2,
    );
    assert.ok(
      geometry.note.right <= geometry.body.right + 1 &&
        geometry.note.width < geometry.body.width * 0.4,
    );
  } finally {
    await page.close();
  }
  await fs.copyFile(h.dir + "/" + receipt.file, "qa/artifacts/side-notes.pdf");
});
test("real running and queued renders cancel through scoped API without publishing; next render succeeds", async () => {
  const slow = await h.store.createNote(p.id, {
    title: "可取消的真实异步文档",
    type: "html",
    content:
      "<html><body><section data-page><h1>等待数据</h1></section><script>window.cancelProbe=true;window.__VIBENOTES_READY__=new Promise(resolve=>setTimeout(resolve,20000));</script></body></html>",
  });
  const queued = await h.store.createNote(p.id, {
    title: "排队任务",
    type: "pdf",
    content: "# 排队正文",
  });
  const firstId = id("j"),
    secondId = id("j");
  const first = h.renderer
    .render(p.id, slow.id, { expectedRevision: 1, jobId: firstId })
    .then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
  const browser = await getBrowser();
  let active = false;
  for (let i = 0; i < 150 && !active; i++) {
    const states = await Promise.all(
      browser
        .contexts()
        .flatMap((c) => c.pages())
        .map((page) =>
          page.evaluate(() => window.cancelProbe === true).catch(() => false),
        ),
    );
    active = states.some(Boolean);
    if (!active) await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.equal(
    active,
    true,
    "render must actually reach the isolated HTML runtime",
  );
  const second = h.renderer
    .render(p.id, queued.id, { expectedRevision: 1, jobId: secondId })
    .then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
  assert.equal(h.renderer.listJobs(p.id, queued.id)[0].status, "queued");
  const cancel = (nid, jid) =>
    fetch(`${h.url}/api/projects/${p.id}/notes/${nid}/render/${jid}/cancel`, {
      method: "POST",
      headers: { Authorization: "Bearer " + h.store.adminToken },
    });
  assert.equal((await cancel(queued.id, firstId)).status, 404);
  assert.equal((await cancel(queued.id, secondId)).status, 200);
  assert.equal((await second).error.code, "RENDER_CANCELLED");
  assert.equal((await cancel(slow.id, firstId)).status, 200);
  assert.equal((await first).error.code, "RENDER_CANCELLED");
  await h.renderer.tail;
  assert.equal(h.store.listExports(p.id, slow.id).length, 0);
  assert.equal(h.store.listExports(p.id, queued.id).length, 0);
  assert.equal(h.renderer.waiting, 0);
  const next = await h.renderer.render(p.id, queued.id, {
    expectedRevision: 1,
  });
  assert.equal(next.previewStatus, "ready");
  assert.equal(browser.isConnected(), true);
});
test("real PDF retains selectable text, formulas, ECharts, Mermaid, assets and actual page chrome", async () => {
  const n = await h.store.createNote(p.id, {
    title: "PDF 完整验证",
    type: "pdf",
    content:
      '# 可选择的真实文档\n\n中英混排 / Source Evidence\n\n$$\\bar{x}=\\frac{1}{n}\\sum_{i=1}^{n}x_i$$\n\n```chart\n{"type":"bar","labels":["A","B"],"values":[-2,5],"title":"数据","unit":"ms","source":"合成测试"}\n```\n\n```mermaid\nflowchart LR\n A[输入] --> B[验证]\n```\n\n<!-- pagebreak -->\n\n# 第二页\n\n![插图](assets/architecture.svg)',
    renderConfig: {
      style: "field",
      chrome: {
        header: { enabled: true, left: "{project}", right: "{title}" },
        footer: { enabled: true, left: "内部资料", right: "" },
        pageNumbers: { enabled: true },
        showOnFirstPage: false,
      },
    },
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 });
  assert.ok(e.pages >= 2);
  assert.equal(e.previewStatus, "ready");
  const file = await fs.readFile(h.dir + "/" + e.file);
  assert.equal((await PDFDocument.load(file)).getPageCount(), e.pages);
  const text = await fs.readFile(
    h.dir + "/exports/" + e.id + "/text.txt",
    "utf8",
  );
  assert.match(text, /Source Evidence/);
  assert.match(text, /第二页/);
  assert.ok(
    e.assetHashes.some((a) => a.reference === "assets/architecture.svg"),
  );
  await fs.copyFile(h.dir + "/" + e.file, "qa/artifacts/validation.pdf");
});
test("PPTX native text/table/chart, 10 slides and real converted preview", async () => {
  const n = await h.store.createNote(p.id, {
    title: "PPTX 完整验证",
    templateId: "style-meridian",
    useExample: true,
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 });
  assert.ok(e.pages >= 10);
  assert.equal(e.previewStatus, "ready");
  const file = await fs.readFile(h.dir + "/" + e.file),
    zip = await JSZip.loadAsync(file);
  assert.ok(zip.file("ppt/slides/slide1.xml"));
  const xml = await zip.file("ppt/slides/slide1.xml").async("string");
  assert.match(xml, /128 帧，能说明延迟吗/);
  assert.ok(
    Object.keys(zip.files).some((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f)),
  );
  assert.ok(
    Object.keys(zip.files).some(
      (f) => f.startsWith("ppt/embeddings/") && f.endsWith(".xlsx"),
    ),
  );
  const table = await zip.file("ppt/slides/slide2.xml").async("string");
  assert.match(table, /<a:tbl>/);
  assert.match(table, /<a:t>384<\/a:t>/);
  assert.match(table, /<a:t>8\.000<\/a:t>/);
  await fs.copyFile(h.dir + "/" + e.file, "qa/artifacts/validation.pptx");
  await fs.copyFile(
    h.dir + "/" + e.preview,
    "qa/artifacts/validation-pptx.pdf",
  );
});
test("offline HTML interaction changes actual computed result, CSP, literal asset inlining and restart receipt", async () => {
  const n = await h.store.createNote(p.id, {
    title: "HTML 完整验证",
    templateId: "style-kinetic",
    useExample: true,
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 });
  assert.equal(e.previewStatus, "ready");
  const html = await fs.readFile(h.dir + "/" + e.file, "utf8");
  assert.ok(
    e.diagnostics.find((d) => d.code === "HTML_FONT_BUNDLE").bytes <
      2 * 1024 * 1024,
    "offline font subsets should stay bounded for the known sample text",
  );
  assert.match(html, /Content-Security-Policy/);
  const previewUrl = h.url + e.previewUrl,
    authorization = "Bearer " + h.store.adminToken;
  const compressed = await fetch(previewUrl, {
    headers: { authorization, "accept-encoding": "br" },
  });
  assert.equal(compressed.status, 200);
  assert.equal(compressed.headers.get("content-encoding"), "br");
  assert.match(compressed.headers.get("vary"), /Accept-Encoding/i);
  assert.ok(Number(compressed.headers.get("content-length")) < e.size);
  assert.equal(await compressed.text(), html);
  const identity = await fetch(previewUrl, {
    headers: { authorization, "accept-encoding": "identity" },
  });
  assert.equal(identity.headers.get("content-encoding"), null);
  assert.equal(await identity.text(), html);
  const partial = await fetch(previewUrl, {
    headers: {
      authorization,
      "accept-encoding": "br",
      range: "bytes=0-14",
    },
  });
  assert.equal(partial.status, 206);
  assert.deepEqual(
    Buffer.from(await partial.arrayBuffer()),
    Buffer.from(html).subarray(0, 15),
  );
  const browser = await getBrowser(),
    page = await browser.newPage();
  await page.setContent(html);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await window.__VIBENOTES_READY__;
  });
  const headline = page.locator("#actHeadline");
  const line = page.locator("#line1");
  const original = await line.inputValue();
  await line.fill("换一行落笔");
  assert.equal(await headline.textContent(), "换一行落笔");
  await page.locator('.scene-button[value="0"]').click();
  assert.notEqual(await headline.textContent(), "换一行落笔");
  await page.locator('.scene-button[value="1"]').click();
  assert.equal(await headline.textContent(), "换一行落笔");
  await page.locator("#restore-copy").click();
  assert.equal(await line.inputValue(), original);
  assert.equal(await headline.textContent(), await page.locator("#line0").inputValue());
  await page.close();
  await fs.writeFile("qa/artifacts/validation.html", html);
  const chapterImage = await h.renderer.previewPage(e.id, 2),
    imageBytes = await fs.readFile(chapterImage);
  assert.equal(imageBytes.subarray(1, 4).toString(), "PNG");
  assert.ok(imageBytes.length > 10000);
  await fs.copyFile(chapterImage, "qa/artifacts/html-chapter-2.png");
  const receipt = h.store.export(e.id);
  assert.equal(receipt.revision, 1);
});
test("offline animation labels and declared serif text use the artifact's embedded glyphs", async () => {
  const note = await h.store.createNote(p.id, {
    title: "Font check",
    type: "html",
    content: `<!doctype html><html><head><style>body{font-family:"Noto Serif CJK SC",serif}</style>
<script src="vibenotes:motion"></script></head><body><section data-vn-page="one">
<h1>峰谷分析</h1><div id="diagram"></div></section>
<script>VibeNotesMotion.mount("#diagram","crank",{autoplay:false,theme:"document"});</script></body></html>`,
  });
  const receipt = await h.renderer.render(p.id, note.id, {
    expectedRevision: 1,
  });
  const page = await (await getBrowser()).newPage();
  try {
    await page.setContent(
      await fs.readFile(h.dir + "/" + receipt.file, "utf8"),
    );
    await page
      .locator("svg text")
      .filter({ hasText: /^教学示例$/ })
      .evaluate((label) => label.setAttribute("data-font-check", ""));
    await page.evaluate(() => document.fonts.ready);
    const session = await page.context().newCDPSession(page);
    await session.send("DOM.enable");
    await session.send("CSS.enable");
    const { root } = await session.send("DOM.getDocument");
    for (const selector of ["h1", "[data-font-check]"]) {
      const { nodeId } = await session.send("DOM.querySelector", {
        nodeId: root.nodeId,
        selector,
      });
      const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
        nodeId,
      });
      assert.ok(
        fonts.length &&
          fonts.every(
            (font) => font.isCustomFont && /Noto.*Serif/i.test(font.familyName),
          ),
        `${selector} should use the embedded Noto Serif face: ${JSON.stringify(fonts)}`,
      );
    }
  } finally {
    await page.close();
  }
});
test("invalid charts, formulas, missing assets and scripts produce actionable errors", async () => {
  for (const [type, content, code] of [
    ["pdf", "# 失败\n\n![缺少](assets/missing.png)", "ASSET_MISSING"],
    [
      "pdf",
      '```chart\n{"type":"pie","labels":["A"],"values":[-1]}\n```',
      "CHART_INVALID",
    ],
    [
      "html",
      '<html><body><script>throw Error("real failure")</script></body></html>',
      "HTML_SCRIPT_ERROR",
    ],
    [
      "html",
      '<html><body><div style="width:9000px">无法适配的正文</div></body></html>',
      "HTML_OVERFLOW",
    ],
    [
      "html",
      '<html><style>body{background:url("unregistered.png")}</style><body>缺少 CSS 资源</body></html>',
      "HTML_RESOURCE_DENIED",
    ],
    [
      "pdf",
      "# 无法适配的公式\n\n$$" + "A".repeat(1000) + "$$",
      "CONTENT_WIDTH",
    ],
  ]) {
    const n = await h.store.createNote(p.id, {
      title: "错误 " + Math.random(),
      type,
      content,
    });
    await assert.rejects(
      () => h.renderer.render(p.id, n.id, { expectedRevision: 1 }),
      (e) =>
        e.code === code || e.details?.diagnostics?.some((d) => d.code === code),
    );
  }
});
test("offline asset JSON and help strings containing import words remain valid data", async () => {
  const data = await h.store.uploadAsset(
      p.id,
      "说明 数据.json",
      Buffer.from(
        JSON.stringify({ label: "@import 与 import() 可以是普通说明数据。" }),
      ),
    ),
    script = await h.store.uploadAsset(
      p.id,
      "说明脚本.js",
      Buffer.from(
        `const help="import('a') and @import are words";window.__VIBENOTES_READY__=fetch('${data.reference}').then(response=>response.json()).then(data=>document.getElementById('actual-data').textContent=data.label);`,
      ),
    ),
    note = await h.store.createNote(p.id, {
      title: "导入词法边界",
      type: "html",
      content: `<html><style>body::before{content:"@import is explanatory text"}</style><body><p id="actual-data"></p><script src="${script.reference}"></script></body></html>`,
    }),
    receipt = await h.renderer.render(p.id, note.id, { expectedRevision: 1 });
  assert.ok(
    receipt.assetHashes.some((asset) => asset.reference === data.reference),
  );
  const page = await (await getBrowser()).newPage();
  try {
    await page.setContent(
      await fs.readFile(h.dir + "/" + receipt.file, "utf8"),
    );
    await page.evaluate(() => window.__VIBENOTES_READY__);
    assert.match(
      await page.locator("#actual-data").innerText(),
      /普通说明数据/,
    );
  } finally {
    await page.close();
  }
});
test("HTML actual chapter numbering, first-page chrome policy and sandbox API isolation", async () => {
  const n = await h.store.createNote(p.id, {
    title: "章节与隔离",
    type: "html",
    content: `<html><meta charset="utf-8"><body><section data-page><h1>第一页</h1></section><section data-page><h1>第二页</h1></section><script>window.apiCheck=fetch('${h.url}/api/workspace').then(r=>r.ok?'leaked':'denied').catch(()=> 'blocked');window.parentCheck=(()=>{try{return parent.document.body?'leaked':'no'}catch{return 'blocked'}})();</script></body></html>`,
    renderConfig: {
      html: { mode: "pages" },
      chrome: {
        header: { enabled: true, left: "{title}", right: "" },
        footer: { enabled: false, left: "", right: "" },
        pageNumbers: { enabled: true },
        showOnFirstPage: false,
      },
    },
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 }),
    browser = await getBrowser(),
    page = await browser.newPage();
  await page.goto(h.url);
  await page.evaluate((url) => {
    const iframe = document.createElement("iframe");
    iframe.sandbox = "allow-scripts";
    iframe.src = url;
    iframe.id = "security-frame";
    document.body.append(iframe);
  }, h.url + e.previewUrl);
  const frame = page.frameLocator("#security-frame");
  await frame.locator("h1").first().waitFor();
  assert.equal(
    await frame.locator("body").evaluate(async () => await window.apiCheck),
    "blocked",
  );
  assert.equal(
    await frame.locator("body").evaluate(() => window.parentCheck),
    "blocked",
  );
  assert.ok(
    !(await frame.locator("#vn-document-chrome").innerText()).includes("1 / 2"),
  );
  assert.equal(await frame.locator("#vn-document-chrome button").count(), 2);
  assert.equal(await frame.locator("#vn-document-header").isVisible(), false);
  assert.equal(await frame.locator("#vn-document-footer").isVisible(), false);
  assert.equal(
    await frame.locator("#vn-document-chrome button").first().isDisabled(),
    true,
  );
  await frame.getByRole("button", { name: "→", exact: true }).click();
  assert.ok(
    (await frame.locator("#vn-document-chrome").innerText()).includes("2 / 2"),
  );
  assert.equal(await frame.locator("#vn-document-header").isVisible(), true);
  assert.equal(await frame.locator("[data-vn-page]:not([hidden])").count(), 1);
  await page.close();
});
test("PDF footnotes are placed on the real referencing page and preserve selectable text", async () => {
  const n = await h.store.createNote(p.id, {
    title: "物理页脚注",
    type: "pdf",
    content:
      "# 第一部分\n\n第一页的真实引用[^one]。\n\n[^one]: 第一条脚注应出现在第一页底部。\n\n<!-- pagebreak -->\n\n# 第二部分\n\n第二页的真实引用[^two]。\n\n[^two]: 第二条脚注应出现在第二页底部。",
  });
  const e = await h.renderer.render(p.id, n.id, { expectedRevision: 1 });
  assert.equal(e.pages, 2);
  assert.ok(e.diagnostics.some((d) => d.code === "FOOTNOTES_PLACED"));
  const text = await fs.readFile(
      h.dir + "/exports/" + e.id + "/text-plain.txt",
      "utf8",
    ),
    pages = text.split("\f");
  assert.ok(pages[0].includes("第一条脚注"));
  assert.ok(!pages[0].includes("第二条脚注"));
  assert.ok(pages[1].includes("第二条脚注"));
  await fs.copyFile(
    h.dir + "/" + e.file,
    "qa/artifacts/physical-footnotes.pdf",
  );
});
test("backup waits for active render writes, permits cancellation, and excludes incomplete outputs", async () => {
  const note = await h.store.createNote(p.id, {
      title: "备份写入屏障",
      type: "html",
      content:
        "<html><body>备份测试<script>window.__VIBENOTES_READY__=new Promise(resolve=>setTimeout(resolve,20000))</script></body></html>",
    }),
    jobId = id("j"),
    headers = {
      Authorization: "Bearer " + h.store.adminToken,
      "Content-Type": "application/json",
    };
  const render = fetch(
    `${h.url}/api/projects/${p.id}/notes/${note.id}/render`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ expectedRevision: 1, jobId }),
    },
  );
  for (let i = 0; i < 100 && !h.renderer.listJobs(p.id, note.id).length; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  const backup = fetch(h.url + "/api/backup", { headers });
  for (let i = 0; i < 100 && !h.app.locals.backingUp; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(h.app.locals.backingUp, true);
  assert.equal(
    (
      await fetch(`${h.url}/api/projects/${p.id}/notes`, {
        method: "POST",
        headers,
        body: JSON.stringify({ title: "备份时禁止新写入", type: "pdf" }),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await fetch(
        `${h.url}/api/projects/${p.id}/notes/${note.id}/render/${jobId}/cancel`,
        { method: "POST", headers },
      )
    ).status,
    200,
  );
  assert.equal((await render).status, 409);
  const response = await backup;
  assert.equal(response.status, 200);
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  assert.ok(
    !Object.keys(zip.files).some((file) => file.endsWith("failure.json")),
  );
  assert.equal(h.store.listExports(p.id, note.id).length, 0);
});
test("failed real render directories are excluded from backup and cannot block service restart", async () => {
  await h.renderer.tail;
  const successful = h.store.listExports(
    p.id,
    [...h.store.notes.values()].find((note) => note.title === "物理页脚注").id,
  )[0];
  const bytes = await h.store.backup(),
    destination = await fs.mkdtemp(
      path.join(os.tmpdir(), "vibenotes-render-restore-"),
    );
  await restoreBackup(bytes, destination);
  const restored = await new Store(destination).init();
  try {
    assert.equal(restored.export(successful.id).sha256, successful.sha256);
  } finally {
    await restored.close();
  }
  await h.store.close();
  const reopened = await new Store(h.dir).init();
  try {
    assert.equal(reopened.export(successful.id).pages, 2);
    assert.ok(
      reopened.recoveryDiagnostics.some(
        (diagnostic) => diagnostic.resource === "exports",
      ),
    );
  } finally {
    await reopened.close();
  }
});
test("portable source roundtrip renders real three-format outputs with adapted colors, font and background", async () => {
  const source = await h.store.createProject({
      name: "三格式分享来源",
      instructions: "保持可读性和来源",
    }),
    catalog = JSON.parse(await fs.readFile("shared/components.json", "utf8"));
  await h.store.createNote(source.id, {
    title: "分享封面",
    type: "pdf",
    content:
      "<!-- layout: book-cover -->\n# 主题适配\n\n分享后保留内容与结构。",
    renderConfig: { style: "monograph", font: "serif" },
  });
  await h.store.createNote(source.id, {
    title: "分享演示",
    type: "pptx",
    content: "<!-- layout: content -->\n## 主题适配\n\n可编辑的文字与样式。",
    renderConfig: { style: "meridian" },
  });
  await h.store.createNote(source.id, {
    title: "分享实验",
    type: "html",
    content: catalog.find((c) => c.id === "motion-spring").snippets.html,
  });
  const parsed = await readPackage(
      (await exportPackage(h.store, "project", source.id)).bytes,
    ),
    appearance = {
      appearance: "custom",
      accent: "#8c4435",
      background: "#fff8ec",
      text: "#342b25",
      font: "serif",
    },
    result = await importPackage(h.store, parsed, {
      sha256: parsed.sha256,
      appearance,
    });
  const receipts = [];
  for (const n of result.notes) {
    const e = await h.renderer.render(n.projectId, n.id, {
      expectedRevision: 1,
    });
    receipts.push({ format: n.type, id: e.id, sha256: e.sha256 });
    const output = path.join(h.dir, e.file);
    if (n.type === "pptx") {
      const zip = await JSZip.loadAsync(await fs.readFile(output)),
        xml = await zip.file("ppt/slides/slide1.xml").async("string"),
        theme = await zip.file("ppt/theme/theme1.xml").async("string");
      assert.ok(xml.includes("FFF8EC"));
      assert.ok(xml.includes("342B25"));
      assert.ok(theme.includes("Noto Serif CJK SC"));
    } else {
      const page = await (await getBrowser()).newPage();
      try {
        await page.setContent(
          await fs.readFile(
            path.join(
              path.dirname(output),
              n.type === "pdf" ? "rendered.html" : "document.html",
            ),
            "utf8",
          ),
        );
        if (n.type === "html")
          await page.evaluate(() => window.__VIBENOTES_READY__);
        const observed = await page.evaluate((type) => {
          const el = document.querySelector(
              type === "pdf" ? ".m-paper" : "body",
            ),
            c = getComputedStyle(el);
          return {
            background: c.backgroundColor,
            color: c.color,
            font: c.fontFamily,
            svg: document.querySelector(".vn-motion svg")?.outerHTML,
          };
        }, n.type);
        assert.equal(observed.background, "rgb(255, 248, 236)");
        assert.equal(observed.color, "rgb(52, 43, 37)");
        assert.ok(observed.font.includes("Serif"));
        if (n.type === "html")
          assert.ok(observed.svg.includes('fill="#fff8ec"'));
        await page.screenshot({
          path: `qa/artifacts/sharing-theme-${n.type}.png`,
          fullPage: true,
        });
      } finally {
        await page.close();
      }
    }
    await fs.copyFile(output, `qa/artifacts/sharing-theme.${n.type}`);
  }
  await fs.writeFile(
    "qa/artifacts/sharing-theme.json",
    JSON.stringify({ appearance, receipts }, null, 2),
  );
});
