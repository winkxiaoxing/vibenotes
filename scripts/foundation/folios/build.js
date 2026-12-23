// Run from the app root. Like the other catalog entries each edition is a
// native, portable source template: no staged PPTX or project data needed.
import assert from "node:assert/strict";
import { writeEdition, json } from "../academic/source.js";
import {
  folioMasters,
  folioLayouts,
  folioGuide,
  folioMedia,
} from "../../../shared/folio-layouts.js";
import { editions } from "./editions.js";
import { stories } from "./stories.js";
import { filename, measure, method } from "./measure.js";

const heading = {
  boundary: ["TITLE", "THE", "摄影主题"],
  atlas: ["PROJECT", "Edition", "作品名称"],
  form: ["主题 / TITLE", "01", "展览名称"],
  revival: ["ARTWORK", "STUDIO", "印刷主题"],
  graphic: ["ART", "PORTFOLIO", "分镜名称"],
  hush: ["影集名称", "A letter", "写给谁"],
  vow: ["Title", "Book", "日期与场地"],
  stage: ["MY", "SHOW", "舞作名称"],
};
const neutralToc = ["序章", "第一节", "第二节", "第三节", "终章"];
const serial = (n) => String(n).padStart(2, "0");
function startData(evidence, layout) {
  if (!evidence) return;
  if (folioMedia[layout] === "chart") {
    const { labels, series } = evidence;
    return {
      title: "示例数值，发布前替换",
      unit: "份",
      labels: labels.map((_, j) => "项" + (j + 1)),
      series: series.map((_, i) => ({
        name: "组" + (i + 1),
        values: labels.map((_, k) => ((i + k * 2) % 5) + 1),
      })),
    };
  }
  const { data } = folioLayouts[layout];
  return evidence.map((row, i) => {
    if (!i) return row;
    if (data === "gantt" || data === "span")
      return ["项" + i, i, Math.min(i + 1, 12), "待填"];
    return row.map((_, j) =>
      j === 0 ? "项" + i : data === "matrix" ? (i + j) % 4 : "待填",
    );
  });
}

// A starter keeps the art direction, page roles, and valid chart dimensions
// but never attributes the example's work, people or observations to a user.
function draft(e, [kind, , motif, , images = [], points = [], evidence], i) {
  const layout = "folio-" + kind;
  const first = i === 0,
    last = i === 9;
  const toc = ["veil", "catalogue", "contents", "index"].includes(kind);
  const [title, caption, lead] = first
    ? heading[e.id]
    : last
      ? ["END", "Thank you", "写下结束语或联系方式"]
      : kind === "date"
        ? ["00", "Month", "填写日期和地点"]
        : [
            kind === "contents"
              ? "Contents"
              : toc
                ? "目录"
                : evidence
                  ? "数据小标题"
                  : "小标题 " + serial(i),
            kind === "chronicle"
              ? "DURATION"
              : kind === "layers"
                ? "STEPS"
                : motif,
            evidence
              ? "替换下方示例值，写清单位与来源。"
              : toc
                ? "写下阅读顺序。"
                : "写下这一页的重点。",
          ];
  return [
    kind,
    title,
    caption,
    lead,
    images,
    points.map((_, j) => [
      toc ? neutralToc[j] : "要点" + (j + 1),
      kind === "contents"
        ? "章节主题　" + points[j][1].split("　")[1]
        : toc
          ? "章节主题"
          : "补充说明",
    ]),
    startData(evidence, layout),
  ];
}

function markdownTable(rows) {
  return [rows[0], rows[0].map(() => "---"), ...rows.slice(1)]
    .map((r) => "| " + r.join(" | ") + " |")
    .join("\n");
}
function page(e, item, index, starter) {
  const [kind, title, motif, lead, images = [], points = [], evidence] = item;
  const layout = "folio-" + kind;
  const def = folioLayouts[layout];
  assert.ok(def, layout);
  assert.equal(images.length, def.images, layout);
  assert.equal(points.length, def.points, layout);
  assert.equal(!!evidence, !!def.data, layout);
  const motion = [
    "cuts",
    "story",
    "strip",
    "route",
    "grid",
    "gantt",
    "rehearsal",
    "run",
    "cues",
    "ribbon",
    "chronicle",
    "sweep",
  ].includes(kind)
    ? "wipe"
    : "fade";
  const chapter =
    kind === "module" ? (starter ? "展览主题" : "公共空间") : serial(index + 1);
  const output = [
    "<!-- layout: " +
      layout +
      " -->\n<!-- section: " +
      (starter ? "MY PROJECT" : e.section) +
      " -->\n" +
      "<!-- chapter: " +
      chapter +
      " -->\n<!-- motion: " +
      motion +
      "+objects -->\n" +
      "<!-- citation: " +
      (starter ? "TITLE   /   AUTHOR" : e.subtitle) +
      " -->\n" +
      (index ? "## " : "# ") +
      title,
    lead,
    "### " + motif,
    ...images.map(
      (n) =>
        "![" +
        (starter ? "图版 " + serial(n) : e.labels[n - 1]) +
        "](assets/" +
        filename(e.id, n) +
        ")",
    ),
  ];
  if (evidence)
    output.push(
      folioMedia[layout] === "chart"
        ? "```chart\n" +
            JSON.stringify({ type: def.data, ...evidence }, null, 2) +
            "\n```"
        : markdownTable(evidence),
    );
  points.forEach(([a, b]) => output.push("#### " + a + "\n\n" + b));
  const note = starter
    ? def.role +
      "。" +
      (evidence
        ? "先改原始数据，再更新题目、导语和批注。"
        : "替换标题和图注，按自己的讲述顺序增删页面。")
    : [lead, ...points.map(([, b]) => b), evidence ? e.source : ""]
        .join(" ")
        .trim();
  output.push("<!-- notes: " + note + " -->");
  return output.join("\n\n");
}

const entryTitles = {
  boundary: "用一束光串起四个地点，先展示相片，再比较用光。",
  atlas: "把每一幅小图当作一件标本，从图版和颜色两条线索展开。",
  form: "从建筑的开间到展墙栏宽，再安排参观路线与工日。",
  revival: "先展示纸和油墨的关系，再解释套色、装订与时间安排。",
  graphic: "用四个镜头讲完一个小故事，再把时长、明暗与声音分开看。",
  hush: "先给单幅照片一页空间，再用双联和时间轴建立联系。",
  vow: "先给来宾读仪式手册，后半段给现场人员核对数量。",
  stage: "沿着乐句切换动作，灯光师和舞者用同一套拍号。",
};
async function write(e, i) {
  const pages = [e.open, ...stories[e.id](await measure(e.id)), e.close];
  const layouts = pages.map(([kind]) => "folio-" + kind);
  assert.equal(new Set(layouts).size, 10, e.id);
  for (const name of layouts) {
    assert.ok(!used.has(name), "重复版式 " + name);
    used.add(name);
  }
  const content = (start) =>
    pages
      .map((p, j) => page(e, start ? draft(e, p, j) : p, j, start))
      .join("\n\n---\n\n");
  const m = folioMasters[e.master];
  const render = await json("templates/edition-pitch/render.json");
  Object.assign(render.overrides, {
    "slide.master.label": e.master,
    "color.paper": "#" + m.paper,
    "color.text": "#" + m.ink,
    "color.accent": "#" + m.accent,
    "data.palette.categorical": [m.accent, m.ink, m.other, m.wash].map(
      (v) => "#" + v,
    ),
    "chrome.footer.enabled": false,
  });
  const map = layouts.map((layout, j) => {
    const def = folioLayouts[layout];
    return (
      "- " +
      serial(j + 1) +
      "　" +
      pages[j][1] +
      "　·　" +
      def.role +
      "　\u0060" +
      layout +
      "\u0060"
    );
  });
  const instructions = [
    "# " + e.name,
    "适用对象为" + e.audience + "。" + entryTitles[e.id],
    m.note,
    "## 选页",
    map.join("\n"),
    "## 换成自己的内容",
    "选择“使用模板”新建十页工作稿，或从样例创建副本。按整页复制、删减或调序，页间保留独占一行的三个短横线。请同步修改目录、题签、讲者备注和数据单位。",
    "四张图版保存在本地。替换图像时保留图片语法与次序，建议使用方形或接近方形的原图。调整裁切可在 PowerPoint 的图片格式中完成。图表以数字为准，修改之后还需复核导语与图注。",
    "演示采用对象分步出现，导出的静态预览展示最后一步。删除 motion 注释即可保留构图并关闭动效。",
    "## 样例依据",
    e.source,
    "本套项目使用为此模板生成的图像。图版文件位于 " +
      e.labels
        .map(
          (_, j) =>
            "\u0060templates/_assets/" + filename(e.id, j + 1) + "\u0060",
        )
        .join("、") +
      "。图像生成说明见 docs/PPTX_ARTWORK.md。",
    "页面方案和编辑数据见 \u0060scripts/foundation/folios/stories.js\u0060。" +
      (["stage", "vow"].includes(e.id)
        ? "数量是方案中的排期与配额，可按现场条件调整。"
        : "图像读数由 \u0060scripts/foundation/folios/measure.js\u0060 在生成样例时计算。" +
          method +
          "替换图片后须更新表格和图表。"),
  ].join("\n\n");
  const format = [
    "# " + e.name + "的页面结构",
    "使用 16∶9 宽屏。每页保留 layout、section、chapter、citation、motion 注释。首页一级标题，其后每页二级标题。标题下依次放导语、三级题签、图版、数据和四级说明组。每组应含小标题和一段正文。末尾的 notes 用于演讲者备注。",
    "主标题至多 28 字，导语 60 字，题签 22 字，批注标题和正文各 16 与 46 字。实际字数还受字宽影响，窄栏宜短。内容过长请分成两页。工作稿内的示例数字用于保持图表可见，发布前请换成自己的数值。",
    "## 本套可选页型",
    layouts
      .map((layout, j) => {
        const def = folioLayouts[layout];
        return (
          "### " +
          serial(j + 1) +
          "　" +
          layout +
          "\n\n" +
          folioGuide(def).join("。") +
          "。需要 " +
          def.images +
          " 幅图和 " +
          def.points +
          " 组说明。"
        );
      })
      .join("\n\n"),
    "## 数据",
    "表格使用标准 Markdown 表头、分隔行和数据行。图表使用 chart 代码块，title 是图题，unit 是单位，labels 是分类名，series 中每条曲线或色带都有 name 和等长数值数组 values。输入百分数时写 35 表示 35%。",
    "## 字体",
    "正文使用 Noto 中文字体。标题按版面选用 " +
      m.font +
      "，手写题签使用 " +
      (m.hand || "Z003") +
      "。其他设备缺字时可替换为当地可用的同类字体，或用导出预览固定展示效果。",
  ].join("\n\n");
  await writeEdition({
    id: "deck-" + e.id,
    type: "pptx",
    name: e.name,
    english: e.subtitle,
    description: e.description,
    pages: pages.length,
    capabilities: ["原生动效", "可编辑图表", ...e.tags],
    order: 420 + i,
    audience: e.audience,
    example: content(false),
    starter: content(true),
    instructions,
    format,
    render,
    synthetic: false,
    version: "1.0.0",
  });
}
const used = new Set();
for (const [i, e] of editions.entries()) await write(e, i);
assert.deepEqual(used, new Set(Object.keys(folioLayouts)));
