import { stringify } from "yaml";
import { foundationCases, categories } from "../shared/foundation-cases.js";

const native = "可编辑文字，沿用所在幻灯片的字号和布局";
const slides = {
  C01: "原生表格，长表自动分段，合并表头与正文强调按演示布局适配",
  C02: "基础柱、线、饼图优先原生图表，带区间、标注、黑白纹理和复杂图形嵌为静态图，数据留在声明中",
  C03: native,
  C04: "原生读数，metrics 页可放大关键数值并按相同单位显示共用刻度",
  C05: "原生对照表，可配 comparison 页",
  C06: "按顺序展开图像和文字，较长集合分到多页",
  C07: "步骤表，合并说明与交接物",
  C08: "阶段时间表，日期与内容可编辑，省略比例条",
  C09: "关系图按整图嵌入，修改节点需重新生成",
  C10: "保留原图与分图说明，局部取景还原全图，引线改为文字，精确细节请提供单独图像",
  C11: "等宽代码及说明，保留缩进与行号，简化强调",
  C12: "作者指定帧或初始状态的静态图，可附读数说明",
};
const print = {
  C01: "数值对齐，跨页重复表头，保留表尾口径",
  C02: "静态矢量图，黑白可用线型或纹理",
  C03: "按正文栏宽排印",
  C04: "按列排布，窄栏纵排",
  C05: "共用维度列，长行换行",
  C06: "图文、目录或等宽网格",
  C07: "短步骤可横排，长流程按步分段",
  C08: "按日期计算相对跨度，行间允许分页",
  C09: "矢量图随栏宽缩放，复杂拓扑建议通栏",
  C10: "整图、分图、局部放大、引线与图文对读",
  C11: "按行分页，行号与内容同行",
  C12: "按 state 或初值绘制矢量图，保留标注与读数",
};
// The preview pipeline reads Markdown snippets. Standalone HTML notes
// instead carry a non-executable JSON block and keep the same data schema.
export function standaloneComponentSnippet({ declaration }) {
  const program = declaration.data?.kind === "composition";
  const key = program ? "data-vn-composition" : "data-vn-component";
  const json = JSON.stringify(program ? declaration.data : declaration, null, 2);
  return '<script type="application/json" ' + key + '>' +
    json.replaceAll("<", "\\u003c") + "</script>";
}
export const caseById = new Map();
export const foundation = foundationCases.map(({ group, cases, ...item }) => {
  const { code, id } = item;
  const web =
    code === "C12"
      ? "离线运行内置交互。按声明支持指针、键盘、参数、关键帧、滚动及读数联动"
      : "连续阅读，窄屏重排或横向查看较宽内容";
  const media = {
    pdf: print[code],
    pptx: slides[code],
    html: "Markdown → HTML。" + web,
    vnote: web + "，全部依赖随包交付",
  };
  const formats =
    code === "C12" ? ["html", "pdf", "pptx"] : ["pdf", "pptx", "html"];
  const examples = cases.map((c) => {
    const snippet =
      "```component\n" + stringify(c.declaration, { lineWidth: 0 }) + "```";
    const layout =
      {
        C02: "visual",
        C04: "metrics",
        C05: "comparison",
        C07: "timeline",
        C08: "timeline",
        C09: "visual",
        C10: "visual",
        C12: "visual",
      }[code] || "content";
    const slideSnippet =
      "<!-- layout: " + layout + " -->\n## " + c.name + "\n\n" + snippet;
    const spec = {
      ...(c.collection ? { collection: c.collection } : {}),
      id: c.id,
      name: c.name,
      description: c.declaration.caption,
      exampleTitle: c.name,
      exampleStyle: c.declaration.preset,
      formats,
      expressionId: id,
      code,
      category: categories[group],
      group: "foundation",
      foundation: true,
    };
    if (caseById.has(c.id)) throw Error("重复的基础案例 " + c.id);
    caseById.set(c.id, {
      ...spec,
      snippets: { pdf: snippet, pptx: slideSnippet, html: snippet },
      declaration: c.declaration,
    });
    return { ...spec, snippet, slideSnippet, declaration: c.declaration };
  });
  return {
    ...item,
    group,
    category: categories[group],
    media,
    cases: examples,
  };
});
export const caseSummary = Object.fromEntries(
  foundation.map(({ id, code, cases, category, name }) => [
    id,
    { code, name, category, examples: cases.map((c) => c.id) },
  ]),
);
export function caseConfig(item, format) {
  const variant = item.declaration.variant,
    mode = "flexible",
    designVersion = "2.0.0";
  if (format === "html")
    return {
      syntax: "markdown",
      themeId: "scientific",
      layoutId: "interactive",
      designVersion,
      mode,
    };
  if (format === "pptx")
    return { themeId: "modern", layoutId: "presentation", designVersion, mode };
  const engineering = ["technical", "manual", "schedule", "ledger"].includes(
    item.declaration.preset,
  );
  return {
    themeId: engineering ? "technical" : "academic",
    layoutId: "article",
    mode,
    designVersion,
    numbering: { tables: true, figures: true },
    overrides: {
      "chrome.header.enabled": false,
      "chrome.pageNumbers.enabled": variant === "long",
      "type.size.title": 21,
      "chrome.footer.enabled": false,
      "chrome.showOnFirstPage": false,
      "type.size.body": 11.8,
      "type.size.note": 9.5,
      "type.size.caption": 10,
      "space.figure.block": 9,
      "table.fontSize": variant === "long" ? 10 : 10.5,
    },
  };
}
