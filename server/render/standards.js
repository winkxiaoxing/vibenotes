// S02–S04. One typed dictionary drives validation, inheritance, Schema and FORMAT.
// Names are stable public keys, units refer to the selected medium (not CSS pixels everywhere).
import { z } from "zod";
import { fail } from "../core/utils.js";
import { mix } from "./theme.js";

export const media = ["pdf", "pptx", "html", "vnote"];
const print = ["pdf"],
  deck = ["pptx"],
  flow = ["vnote"],
  web = ["vnote", "html"],
  prose = [...print, ...flow],
  structured = [...prose, ...deck],
  paged = [...print, ...deck];
const S = "standard",
  F = "flexible",
  C = "creative",
  modes = [S, F, C];
const range = (a, b) => z.number().min(a).max(b);
const integer = (a, b) => range(a, b).int();
const one = (...values) => z.enum(values);
const color = z.string().regex(/^#[\da-f]{6}$/i);
const colors = z.array(color).min(2).max(16);
const flag = z.boolean();
const label = z
  .string()
  .max(500)
  .regex(/^[^\x00-\x1f]*$/);
const role = one("serif", "sans");
const weights = z.union([400, 500, 600, 700].map((n) => z.literal(n)));
const records = new Map();
const per = (pdf, pptx, web) => ({ pdf, pptx, html: web, vnote: web });
const size = per("pt", "pt", "px"),
  space = per("pt", "in", "px");
const forTarget = (value, t) =>
  value && Object.hasOwn(value, t) ? value[t] : value;
const dispatch = {
  type: "design.proseCSS / pptx.text",
  space: "design.proseCSS / pptx.renderSlides",
  color: "design / theme / pptx / charts / visual-assets",
  data: "charts.chartOption / pptx.addChart",
  graphic: "design.proseCSS / visual-assets / pptx.shape",
  list: "design.proseCSS / pptx.slideBlocks",
  quote: "design.proseCSS",
  chart: "charts.chartOption / pptx.addChart",
  figure: "publication / design.proseCSS",
  table: "publication / design.proseCSS / pptx.addTable",
  math: "publication / design.proseCSS / layout-audit",
  code: "markdown / design.proseCSS / pptx.slideBlocks",
  note: "footnotes / design.proseCSS",
  bibliography: "publication / design.proseCSS",
  quality: "resolveDesign / layout-audit / semantics",
  paper: "design.paperCSS / pdf.renderPDF",
  pagination: "design.paperCSS / layout-audit",
  slide: "pptx.renderSlides",
  chrome: "page-furniture / pptx.renderSlides",
  flow: "design.articleCSS",
  interaction: "design.articleCSS / scenes",
  nav: "publication / article / pdf",
  numbering: "content / publication",
  theme: "resolveDesign",
  layout: "resolveDesign",
};
function define(
  key,
  name,
  value,
  schema,
  unit = "",
  targets = structured,
  mode = F,
) {
  const group = key.split(".")[0];
  const system =
    group === "theme"
      ? "S03"
      : group === "numbering"
        ? "S01"
        : [
              "layout",
              "chrome",
              "paper",
              "slide",
              "flow",
              "interaction",
              "pagination",
              "nav",
            ].includes(group)
          ? "S04"
          : "S02";
  const levels = mode === null ? [] : modes.slice(modes.indexOf(mode));
  const defaults = Object.fromEntries(
    targets.map((t) => [t, forTarget(value, t)]),
  );
  const units = Object.fromEntries(targets.map((t) => [t, forTarget(unit, t)]));
  const validators = Object.fromEntries(
    targets.map((t) => [t, forTarget(schema, t)]),
  );
  const rules = Object.fromEntries(
    targets.map((t) => {
      const { $schema, ...rule } = z.toJSONSchema(validators[t]);
      validators[t].parse(defaults[t]);
      return [t, rule];
    }),
  );
  const info = {
    key,
    name,
    system,
    targets,
    units,
    defaults,
    rules,
    modes: levels,
    inheritance: [
      "system",
      "media",
      system === "S04" ? "layout" : "theme",
      ...(levels.length ? ["template", "document"] : []),
    ],
    override: levels.length ? ["template", "document"] : [],
    constraint: mode === null ? "required" : "bounded",
    renderer:
      dispatch[group] +
      (targets.includes("html") &&
      !["theme", "layout", "color", "quality"].includes(group)
        ? " / html.packageHTML"
        : ""),
    diagnostics: levels.length
      ? ["DESIGN_OVERRIDE", "DESIGN_LOCKED", "DESIGN_CONFLICT", "DESIGN_TARGET"]
      : ["DESIGN_LOCKED"],
  };
  records.set(key, { info, validators });
}
const id = z.string().regex(/^[a-z][a-z-]{0,40}$/);
define(
  "theme.id",
  "主题标识",
  per("academic", "modern", "technical"),
  id,
  "",
  media,
  S,
);
define(
  "layout.id",
  "布局标识",
  per("article", "presentation", "interactive"),
  id,
  "",
  media,
  S,
);
define("type.family.body.cjk", "中文正文字族", "serif", role, "", media, C);
define(
  "type.family.body.latin",
  "西文正文字族",
  "inherit",
  one("inherit", "serif", "sans"),
  "",
  prose,
  C,
);
define("type.family.heading", "标题字族", "sans", role, "", structured, C);
define(
  "type.family.mono",
  "代码字族",
  "Liberation Mono",
  one("Liberation Mono", "Consolas", "Courier New"),
  "",
  structured,
  C,
);
define(
  "type.family.math",
  "数学排印字族",
  "KaTeX",
  z.literal("KaTeX"),
  "",
  structured,
  null,
);
define(
  "type.family.fallback",
  "字形回退",
  "Noto CJK SC → 系统字体",
  z.string(),
  "",
  structured,
  null,
);
const scale = [
  ["title", "文档主标题", 26, 38, 36, 19, 48, 26, 60, 26, 64],
  ["subtitle", "副标题", 14, 24, 20, 10, 26, 16, 36, 15, 36],
  ["h1", "一级章节标题", 16, 32, 26, 12, 26, 22, 46, 20, 42],
  ["h2", "二级章节标题", 13, 24, 21, 10, 24, 16, 38, 16, 36],
  ["h3", "三级章节标题", 11.5, 20, 18, 9, 22, 16, 32, 14, 32],
  ["body", "正文", 11, 20, 16, 9, 16, 16, 30, 14, 24],
  ["caption", "图题与图注", 9.5, 13, 13, 8, 14, 11, 20, 12, 20],
  ["note", "辅助说明", 8.5, 12, 13, 8, 14, 10, 20, 12, 20],
];
for (const [key, name, p, d, w, p0, p1, d0, d1, w0, w1] of scale)
  define(
    "type.size." + key,
    name + "字号",
    per(p, d, w),
    per(range(p0, p1), range(d0, d1), range(w0, w1)),
    size,
    ["h2", "h3"].includes(key) ? prose : key === "body" ? media : structured,
  );
for (const [key, name, n] of [
  ["body", "正文", 400],
  ["medium", "辅助标题", 500],
  ["strong", "强调", 600],
  ["heading", "标题", 700],
])
  define("type.weight." + key, name + "字重", n, weights, "", prose);
define(
  "type.lineHeight.body",
  "正文行高",
  per(1.6, 1.25, 1.7),
  per(range(1.25, 2.2), range(1.1, 1.65), range(1.4, 2.3)),
  "×",
  media,
);
define("type.lineHeight.heading", "标题行高", 1.3, range(1.1, 1.8), "×", prose);
define("type.letterSpacing", "字间距", 0, range(-0.02, 0.12), "em", prose);
define(
  "type.align.body",
  "段落对齐",
  "left",
  one("left", "center", "right", "justify"),
  "",
  structured,
  S,
);
define("type.paragraph.indent", "首行缩进", 0, range(0, 4), "em", prose, S);
define(
  "type.break.latin",
  "西文断字",
  "manual",
  one("manual", "auto", "none"),
  "",
  prose,
);
define(
  "type.break.cjk",
  "中文标点禁则",
  "strict",
  one("strict", "normal"),
  "",
  prose,
);
define(
  "type.autospace",
  "中西文混排间距",
  "normal",
  one("normal", "no-autospace"),
  "",
  prose,
);
define("type.measure", "连续阅读最大行长", 75, integer(38, 98), "ch", web);
for (const [key, name, base, mode, targets] of [
  ["paper", "纸面与画布背景", "#ffffff", C, media],
  ["text", "正文", "#202832", C, media],
  ["accent", "强调与链接", "#365ecb", F, media],
  ["text.muted", "辅助文字", "#64748b", F, media],
  ["line", "边框与分隔线", "#dce1e8", F, media],
  ["surface", "组件底色", "#f3f5f8", F, media],
  ["heading", "章节标题", "#365ecb", F, prose],
  ["success", "成功", "#25805c", F, prose],
  ["warning", "警告", "#9a6820", F, prose],
  ["error", "错误", "#b42318", F, prose],
  ["info", "提示", "#365ecb", F, prose],
  ["selected", "选中底色", "#dfe9ff", F, web],
  ["disabled", "禁用文字", "#74808e", F, web],
])
  define("color." + key, name + "色", base, color, "", targets, mode);
export const lightPalette = [
  "#b96842",
  "#167d84",
  "#5c69b1",
  "#b58c31",
  "#38835d",
  "#a45283",
];
export const darkPalette = [
  "#ffaf78",
  "#6ae0d0",
  "#aeb6ff",
  "#f6d274",
  "#a2da9b",
  "#efa4d2",
];
define(
  "data.palette.categorical",
  "分类数据色板",
  lightPalette,
  colors,
  "",
  structured,
);
export const fixedScale = ["#edf4fa", "#245a90"];
define(
  "data.palette.sequential",
  "连续色标",
  fixedScale,
  colors,
  "",
  structured,
);
define(
  "data.palette.diverging",
  "发散色标",
  ["#b75d48", "#f5f5f0", "#346fa0"],
  colors,
  "",
  structured,
);
define(
  "data.color.fixed",
  "保留科学色标与固定色资产",
  true,
  z.literal(true),
  "",
  media,
  null,
);
define(
  "space.base",
  "基础间距单位",
  per(4, 0.08, 4),
  per(range(2, 8), range(0.04, 0.2), range(2, 10)),
  space,
);
define(
  "space.density",
  "内容密度",
  "standard",
  one("compact", "standard", "relaxed"),
  "",
  structured,
  S,
);
for (const [key, name, p, d, w] of [
  ["paragraph.before", "段前距", 0, 0, 0],
  ["paragraph.after", "段后距", 6, 8, 12],
  ["heading.before", "标题上方留白", 16, 16, 28],
  ["heading.after", "标题下方留白", 8, 8, 12],
  ["figure.block", "图文间距", 12, 0.16, 24],
  ["component.inner", "组件内边距", 8, 0.16, 16],
  ["section", "章节间距", 24, 0.32, 48],
]) {
  const pt = key.startsWith("paragraph") || key.startsWith("heading");
  define(
    "space." + key,
    name,
    per(p, d, w),
    per(range(0, 48), range(0, pt ? 32 : 0.6), range(0, 96)),
    pt ? size : space,
    key.startsWith("heading") ? prose : structured,
  );
}
define(
  "list.indent",
  "每级列表缩进",
  per(14, 0.23, 22),
  per(range(8, 36), range(0.12, 0.6), range(12, 48)),
  space,
);
define("list.gap", "项目间距", per(3, 5, 6), range(0, 20), size);
define(
  "list.marker",
  "无序项目符号",
  "disc",
  one("disc", "circle", "square"),
  "",
  prose,
);
define(
  "list.number",
  "有序列表编号",
  "decimal",
  one("decimal", "lower-alpha", "upper-roman"),
  "",
  prose,
);
define("quote.rule", "引用标识线宽", per(1.2, 1, 2), range(0, 6), size, prose);
define("quote.padding", "引文内边距", per(8, 8, 12), range(2, 36), size, prose);
define("quote.background", "引用背景色", "#f3f5f8", color, "", prose);
define(
  "graphic.stroke.thin",
  "装饰细线",
  per(0.5, 0.6, 1),
  range(0.25, 3),
  size,
);
define(
  "graphic.stroke.normal",
  "图形线宽",
  per(0.9, 1, 1.5),
  range(0.4, 6),
  size,
);
define(
  "graphic.stroke.strong",
  "重点标注线宽",
  per(1.5, 2, 2.5),
  range(0.75, 8),
  size,
);
define(
  "graphic.dash",
  "虚线相对间隔",
  [4, 3],
  z.array(range(1, 12)).length(2),
  "×",
  structured,
);
define(
  "graphic.arrow",
  "箭头风格",
  "filled",
  one("filled", "open"),
  "",
  structured,
);
define("graphic.radius", "圆角半径", per(2, 0, 4), range(0, 18), size, prose);
define("graphic.shadow", "浮层阴影", false, flag, "", web);
define("figure.width", "插图宽度上限", 100, range(20, 100), "%", prose, S);
define(
  "figure.align",
  "插图对齐",
  "center",
  one("left", "center", "right"),
  "",
  prose,
  S,
);
define(
  "figure.caption.position",
  "图题位置",
  "bottom",
  one("top", "bottom"),
  "",
  prose,
);
define(
  "figure.caption.align",
  "图注对齐",
  "left",
  one("left", "center", "right"),
  "",
  prose,
);
define(
  "figure.caption.gap",
  "图与题注间距",
  per(6, 6, 8),
  range(1, 24),
  size,
  prose,
);
define(
  "table.style",
  "表格样式",
  "ruled",
  one("three-line", "ruled", "tinted"),
  "",
  structured,
  F,
);
define(
  "table.fontSize",
  "表格字号",
  per(10, 16, 14),
  per(range(8, 15), range(12, 22), range(12, 22)),
  size,
);
define(
  "table.cellPadding",
  "单元格内边距",
  per(5, 0.08, 10),
  per(range(1, 14), range(0.02, 0.2), range(3, 24)),
  space,
);
define("table.header.weight", "表头字重", 600, weights, "", prose);
define("table.rule.width", "表格线宽", per(0.5, 0.5, 1), range(0.25, 3), size);
define(
  "table.numeric.align",
  "数值列默认对齐",
  "right",
  one("left", "center", "right"),
  "",
  structured,
);
define("table.repeatHeader", "跨页重复表头", true, flag, "", paged, S);
define("chart.axis.line", "坐标轴色", "#64748b", color);
define("chart.grid", "显示网格线", true, flag);
define("chart.legend", "图例策略", "auto", one("auto", "always", "none"));
define(
  "chart.label.size",
  "图表标签字号",
  per(9.5, 12, 13),
  per(range(8.5, 16), range(10, 20), range(12, 20)),
  size,
);
define("chart.series.stroke", "数据线宽", per(1.4, 2, 2), range(0.5, 5), size);
define("chart.marker", "数据标记", "auto", one("auto", "always", "none"));
define("math.size", "公式相对字号", 1, range(0.9, 1.4), "em", prose);
define(
  "math.display.align",
  "独立公式对齐",
  "center",
  one("left", "center", "right"),
  "",
  prose,
  S,
);
define(
  "math.number.align",
  "公式编号位置",
  "right",
  one("left", "right"),
  "",
  prose,
);
define(
  "math.block.gap",
  "公式上下间距",
  per(8, 8, 16),
  range(2, 36),
  size,
  prose,
);
define(
  "code.size",
  "代码字号",
  per(9.5, 16, 14),
  per(range(8.5, 15), range(14, 22), range(12, 20)),
  size,
);
define("code.lineHeight", "代码行高", 1.45, range(1.2, 2.2), "×", prose);
define("code.background", "代码背景", "#f3f5f8", color, "", prose);
define("code.padding", "代码内边距", per(8, 8, 14), range(2, 32), size, prose);
define("code.highlight", "语法高亮", true, flag, "", prose, S);
define("code.wrap", "自动折行", true, flag, "", web, S);
define("code.lineNumbers", "显示行号", false, flag, "", structured, S);
for (const [key, name, p, w, lo, hi] of [
  ["note.size", "脚注字号", 8.5, 13, 8, 18],
  ["note.rule", "脚注分隔线", 0.5, 1, 0, 3],
  ["note.gap", "脚注条目间距", 3, 6, 0, 20],
  ["bibliography.size", "文献字号", 9.5, 14, 8, 18],
  ["bibliography.indent", "文献悬挂缩进", 12, 20, 0, 48],
  ["bibliography.gap", "文献间距", 3, 6, 0, 24],
])
  define(
    key,
    name,
    per(p, p, w),
    per(
      range(lo, hi),
      range(lo, hi),
      range(key.endsWith("size") ? 12 : lo, hi),
    ),
    size,
    prose,
  );
define("note.lineHeight", "脚注行高", 1.4, range(1.15, 2), "×", prose);
define(
  "bibliography.style",
  "引文格式",
  "numeric",
  one("numeric", "author-year"),
  "",
  structured,
  S,
);
for (const [k, name, value] of [
  ["headings", "章节", false],
  ["figures", "插图", true],
  ["tables", "表格", true],
  ["equations", "公式", true],
])
  define("numbering." + k, name + "编号", value, flag, "", prose, S);
define(
  "paper.size",
  "纸型",
  "A4",
  one("A3", "A4", "A5", "Letter", "Legal", "custom"),
  "",
  print,
  S,
);
define(
  "paper.orientation",
  "纸张方向",
  "portrait",
  one("portrait", "landscape"),
  "",
  print,
  S,
);
define("paper.width", "自定义纸张宽度", 210, range(120, 500), "mm", print, S);
define("paper.height", "自定义纸张高度", 297, range(140, 650), "mm", print, S);
for (const [edge, name, n] of [
  ["top", "上", 24],
  ["right", "右", 20],
  ["bottom", "下", 22],
  ["left", "左", 20],
])
  define("paper.margin." + edge, name + "边距", n, range(10, 80), "mm", print);
define("paper.binding", "左装订边", 0, range(0, 30), "mm", print);
define("paper.columns.count", "正文栏数", 1, integer(1, 2), "栏", print, S);
define("paper.columns.gap", "栏间距", 7, range(4, 20), "mm", print);
define("paper.cover.enabled", "独立扉页", false, flag, "", print, S);
define("paper.cover.chrome", "封面页装饰", false, flag, "", print, S);
define(
  "paper.chapter.start",
  "一级章节起页",
  "auto",
  one("auto", "page"),
  "",
  print,
  S,
);
define(
  "paper.note.maxHeight",
  "脚注区高度上限",
  60,
  range(18, 90),
  "mm",
  print,
);
define(
  "pagination.widows",
  "页首最少段落行数",
  3,
  integer(2, 5),
  "行",
  print,
  S,
);
define(
  "pagination.orphans",
  "页尾最少段落行数",
  3,
  integer(2, 5),
  "行",
  print,
  S,
);
define(
  "pagination.keepHeading",
  "标题与下文保持相邻",
  true,
  z.literal(true),
  "",
  print,
  null,
);
define(
  "nav.toc.enabled",
  "生成目录",
  per(false, false, true),
  flag,
  "",
  prose,
  S,
);
define("nav.toc.depth", "目录层级", 3, integer(1, 5), "级", prose, S);
define("nav.toc.pageNumber", "显示目录页码", true, flag, "", print, S);
define(
  "nav.progress",
  "阅读进度",
  { html: false, vnote: true },
  flag,
  "",
  web,
  S,
);
for (const [part, name] of [
  ["header", "页眉"],
  ["footer", "页脚"],
]) {
  const prefix = "chrome." + part + ".";
  define(
    prefix + "enabled",
    name + "开关",
    part === "header" ? true : per(false, true, false),
    flag,
    "",
    paged,
    S,
  );
  for (const [key, side] of [
    ["left", "左"],
    ["center", "中"],
    ["right", "右"],
  ])
    define(
      prefix + key,
      name + side + "侧绑定",
      key === "left"
        ? "{project}"
        : key === "right" && part === "header"
          ? "{title}"
          : "",
      label,
      "",
      paged,
      S,
    );
  define(prefix + "rule", name + "分隔线宽", 0.5, range(0, 2), "pt", paged, S);
  define(
    prefix + "height",
    name + "高度",
    per(7, 0.24, 0),
    per(range(5, 20), range(0.2, 0.38), range(0, 1)),
    per("mm", "in", ""),
    paged,
    S,
  );
  define(
    prefix + "offset",
    name + "距纸边",
    per(6, 0.13, 0),
    per(range(2, 35), range(0.08, 0.28), range(0, 1)),
    per("mm", "in", ""),
    paged,
    S,
  );
}
define(
  "chrome.showOnFirstPage",
  "首页页装饰",
  per(false, true, false),
  flag,
  "",
  paged,
  S,
);
define("chrome.pageNumbers.enabled", "页码开关", true, flag, "", paged, S);
define(
  "chrome.pageNumbers.start",
  "起始编号",
  1,
  integer(1, 9999),
  "",
  paged,
  S,
);
define(
  "chrome.pageNumbers.position",
  "页码位置",
  "footer-right",
  one(
    ...["header", "footer"].flatMap((p) =>
      ["left", "center", "right"].map((s) => p + "-" + s),
    ),
  ),
  "",
  paged,
  S,
);
define(
  "chrome.pageNumbers.format",
  "页码格式",
  "fraction",
  one("arabic", "fraction", "roman", "Roman", "chapter"),
  "",
  paged,
  S,
);
define(
  "slide.size",
  "演示画幅",
  "16:9",
  one("16:9", "4:3", "custom"),
  "",
  deck,
  S,
);
define("slide.width", "自定义画布宽度", 13.333333, range(8, 24), "in", deck, S);
define("slide.height", "自定义画布高度", 7.5, range(5.5, 14), "in", deck, S);
for (const [key, name, n, min, max] of [
  ["margin.left", "左安全边距", 0.63, 0.25, 2],
  ["margin.right", "右安全边距", 0.63, 0.25, 2],
  ["content.top", "正文起点", 2.04, 1.5, 3.5],
  ["content.bottom", "底部安全区", 0.9, 0.65, 2],
  ["title.top", "标题起点", 1.22, 0.55, 1.6],
  ["gutter", "栏间距", 0.32, 0.12, 0.8],
  ["text.margin", "文本框内边距", 0, 0, 0.12],
])
  define("slide." + key, name, n, range(min, max), "in", deck);
define("slide.columns", "默认正文栏数", 1, integer(1, 3), "栏", deck, S);
define("slide.master.label", "母版标识", "", label, "", deck, S);
for (const [key, name, n, min, max] of [
  ["readingWidth", "正文容器宽度", 760, 460, 1440],
  ["visualWidth", "宽幅容器宽度", 1020, 460, 1920],
  ["padding.desktop", "桌面边距", 32, 12, 84],
  ["padding.tablet", "平板边距", 24, 12, 64],
  ["padding.mobile", "手机边距", 16, 10, 36],
  ["breakpoint.tablet", "平板断点", 768, 480, 1024],
  ["breakpoint.desktop", "桌面断点", 1200, 900, 1600],
])
  define("flow." + key, name, n, integer(min, max), "px", web);
define("flow.columns", "桌面正文栏数", 1, integer(1, 3), "栏", web, S);
define(
  "flow.scheme",
  "阅读配色",
  "theme",
  one("theme", "auto", "light", "dark"),
  "",
  flow,
  S,
);
define("flow.footer", "页尾说明", "", label, "", web, S);
define(
  "interaction.container.ratio",
  "交互画布比例",
  "16:9",
  one("16:9", "4:3", "1:1", "auto"),
  "",
  web,
);
define(
  "interaction.container.minHeight",
  "交互画布最小高度",
  240,
  integer(160, 640),
  "px",
  web,
);
define("interaction.controls.gap", "控件间距", 8, integer(4, 32), "px", web);
define("interaction.target", "触控目标下限", 44, integer(36, 64), "px", web);
define("interaction.focus", "焦点轮廓宽度", 3, range(2, 6), "px", web);
define(
  "quality.contrast.body",
  "正文最低对比度",
  4.5,
  z.literal(4.5),
  ":1",
  media,
  null,
);
define(
  "quality.contrast.large",
  "强调色最低对比度",
  3,
  z.literal(3),
  ":1",
  media,
  null,
);
define(
  "quality.contentIntegrity",
  "内容完整性",
  true,
  z.literal(true),
  "",
  media,
  null,
);

export const properties = Object.fromEntries(
  [...records].map(([key, r]) => [key, r.info]),
);
export const DesignOverrides = z.strictObject(
  Object.fromEntries(
    [...records]
      .filter(([, r]) => r.info.modes.length)
      .map(([k, r]) => {
        const choices = [...new Set(Object.values(r.validators))];
        return [
          k,
          (choices.length === 1 ? choices[0] : z.union(choices))
            .describe(r.info.name)
            .optional(),
        ];
      }),
  ),
);
export const activeSchema = (target) =>
  z.strictObject(
    Object.fromEntries(
      [...records]
        .filter(([, r]) => r.info.targets.includes(target))
        .map(([k, r]) => [k, r.validators[target]]),
    ),
  );
const validators = Object.fromEntries(media.map((t) => [t, activeSchema(t)]));
export function invalid(code, key, actual, message, suggestion, extra = {}) {
  fail(code, message, 422, {
    file: "render.json",
    field: key,
    actual,
    rule: properties[key]?.system === "S04" ? "S04-R01" : "S02-R03",
    suggestion,
    ...extra,
  });
}
export function checkOverrides(values, target, mode, layer = "document") {
  if (values === undefined) return;
  if (!values || Array.isArray(values) || typeof values !== "object")
    invalid(
      "DESIGN_OVERRIDE",
      "overrides",
      values,
      "覆盖项应为键值对象",
      "使用 /api/design/properties 中的标准键",
    );
  for (const [k, value] of Object.entries(values)) {
    const rec = records.get(k);
    if (!rec)
      invalid(
        "DESIGN_UNKNOWN",
        k,
        value,
        "未注册的属性 " + k,
        "从 /api/design/properties 读取可用键",
      );
    if (!rec.info.targets.includes(target))
      invalid(
        "DESIGN_TARGET",
        k,
        value,
        k + " 不适用于 " + target,
        "移除此项或更换兼容媒介",
        { target },
      );
    if (
      !rec.info.modes.length ||
      (layer === "document" && !rec.info.modes.includes(mode))
    )
      invalid(
        "DESIGN_LOCKED",
        k,
        value,
        k + " 不允许在当前层级或模式下覆盖",
        rec.info.modes.length
          ? "请由工作台选择 " + rec.info.modes[0] + " 模式或恢复继承"
          : "这是不可覆盖的约束",
        { mode, layer },
      );
    if (!rec.validators[target].safeParse(value).success)
      invalid(
        "DESIGN_OVERRIDE",
        k,
        value,
        k + " 的取值不合法",
        "按合法范围调整或恢复继承",
        { expected: rec.info.rules[target], unit: rec.info.units[target] },
      );
  }
}
export const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) =>
      c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
    );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) =>
  (Math.max(luminance(a), luminance(b)) + 0.05) /
  (Math.min(luminance(a), luminance(b)) + 0.05);

function flatten(obj, prefix = "") {
  const result = {};
  for (const [key, value] of Object.entries(obj || {})) {
    if (value && typeof value === "object" && !Array.isArray(value))
      Object.assign(result, flatten(value, prefix + key + "."));
    else result[prefix + key] = value;
  }
  return result;
}
export function nested(values, prefix) {
  const result = {};
  for (const [key, value] of Object.entries(values)) {
    if (!key.startsWith(prefix + ".")) continue;
    const path = key.slice(prefix.length + 1).split("."),
      last = path.pop();
    let obj = result;
    for (const part of path) obj = obj[part] ??= {};
    obj[last] = value;
  }
  return result;
}
export function resolveProperties(c, target, theme, layout, legacy, mode) {
  const values = {},
    sources = {};
  const put = (key, value, source) => {
    if (value === undefined || !properties[key]?.targets.includes(target))
      return;
    values[key] = structuredClone(value);
    sources[key] = source;
  };
  const apply = (obj, source) => {
    for (const [k, v] of Object.entries(obj || {})) put(k, v, source);
  };
  for (const rec of Object.values(properties)) {
    put(
      rec.key,
      rec.defaults[target],
      new Set(Object.values(rec.defaults).map((v) => JSON.stringify(v))).size >
        1
        ? "media:" + target
        : "system",
    );
  }
  const fromTheme = "theme:" + theme.id,
    fromLayout = "layout:" + layout.id;
  const t = theme.tokens.typography,
    colors = theme.tokens.color;
  const parent =
    theme.extends === "base" ? fromTheme : "theme:" + theme.extends;
  apply(
    {
      "type.family.body.cjk": t.bodyRole,
      "type.family.heading": t.headingRole,
      "table.style": theme.tokens.table.variant,
      ...theme.tokens.style,
      ...theme.media?.[target],
    },
    parent,
  );
  if (target === "pdf")
    apply(
      {
        "type.size.title": t.titlePt,
        "type.size.h1": t.sectionPt,
        "type.size.h2": t.sectionPt - 3,
        "type.size.body": t.bodyPt,
        "type.lineHeight.body": t.lineHeight,
      },
      parent,
    );
  apply(
    {
      "color.accent": colors.accent,
      "color.paper": colors.background,
      "color.text": colors.text,
    },
    fromTheme,
  );
  if (layout.kind === "paper") {
    apply(flatten(layout.marginMm, "paper.margin."), fromLayout);
    apply(
      { "paper.size": layout.size, "paper.columns.count": layout.columns },
      fromLayout,
    );
  } else if (layout.kind === "canvas") {
    apply(
      {
        "slide.size": layout.aspect,
        "slide.margin.left": layout.safeIn.left,
        "slide.margin.right": layout.safeIn.right,
        "slide.content.top": layout.safeIn.top,
        "slide.content.bottom": layout.safeIn.bottom,
      },
      fromLayout,
    );
  } else
    apply(
      {
        "flow.readingWidth": layout.measurePx,
        "flow.visualWidth": layout.visualPx,
      },
      fromLayout,
    );
  put("theme.id", theme.id, "media:" + target);
  put("layout.id", layout.id, "media:" + target);
  if (c.layoutId) put("layout.id", c.layoutId, "render.json");
  if (c.themeId) put("theme.id", c.themeId, "render.json");
  apply(c.templateOverrides, "template");
  if (paged.includes(target))
    checkOverrides(flatten(c.chrome, "chrome."), target, mode);
  apply(flatten(c.chrome, "chrome."), "render.json");
  apply(flatten(c.numbering, "numbering."), "render.json");
  if (target === "html")
    put("nav.progress", c.chrome?.pageNumbers?.enabled, "render.json");
  apply(legacy, "render.json");
  apply(c.overrides, "document");
  const v = values;
  const derived = (key, value, ref) => {
    if (!["template", "document", "render.json"].includes(sources[key]))
      put(key, value, "derived:" + ref);
  };
  const bg = v["color.paper"],
    text = v["color.text"],
    accent = v["color.accent"],
    dark = luminance(bg) < 0.25;
  derived("color.text.muted", mix(text, bg, 0.77), "color.text");
  derived("color.line", mix(text, bg, 0.24), "color.text");
  derived("color.surface", mix(accent, bg, 0.08), "color.accent");
  derived("color.heading", accent, "color.accent");
  derived("color.info", accent, "color.accent");
  if (dark) {
    derived("color.warning", "#ffc678", "color.paper");
    derived("color.error", "#ff9e9e", "color.paper");
    derived("color.success", "#6bdfa3", "color.paper");
    derived("color.selected", mix(accent, bg, 0.28), "color.accent");
  }
  derived(
    "data.palette.categorical",
    [
      accent,
      ...(dark ? darkPalette : lightPalette).filter((x) => x !== accent),
    ],
    "color.accent",
  );
  for (const k of ["quote.background", "code.background"])
    derived(k, v["color.surface"], "color.surface");
  derived("chart.axis.line", v["color.text.muted"], "color.text.muted");
  derived(
    "chart.label.size",
    Math.max(8.5, v["type.size.caption"]),
    "type.size.caption",
  );
  derived("note.size", v["type.size.note"], "type.size.note");
  if (v["space.base"]) {
    const factor =
      (v["space.base"] / properties["space.base"].defaults[target]) *
      { compact: 0.8, standard: 1, relaxed: 1.18 }[v["space.density"]];
    if (factor !== 1)
      for (const key of Object.keys(v).filter((k) =>
        /^space\.(paragraph|heading|section|figure|component)/.test(k),
      )) {
        const { maximum } = properties[key].rules[target];
        derived(
          key,
          Math.min(maximum, +(v[key] * factor).toFixed(3)),
          "space.base / space.density",
        );
      }
  }
  for (const [key, min] of [
    ["color.text", v["quality.contrast.body"]],
    ["color.accent", v["quality.contrast.large"]],
    ["color.heading", 3],
    ["color.text.muted", 3],
  ]) {
    if (v[key] && contrast(v[key], bg) < min)
      invalid(
        "DESIGN_CONTRAST",
        key,
        v[key],
        "文字与背景对比度不足",
        "调整 " + key + " 或背景色，对比度须达到 " + min,
        { ratio: +contrast(v[key], bg).toFixed(2), background: bg },
      );
  }
  for (const key of ["code.background", "quote.background", "color.surface"]) {
    if (v[key] && contrast(text, v[key]) < 3)
      invalid(
        "DESIGN_CONTRAST",
        key,
        v[key],
        "组件文字与底色对比度不足",
        "恢复组件底色或调整正文色",
      );
  }
  const conflict = (key, message) =>
    invalid("DESIGN_CONFLICT", key, v[key], message, "调整相关属性或恢复继承");
  if (
    v["type.size.title"] < v["type.size.h1"] ||
    v["type.size.h1"] < v["type.size.body"]
  )
    conflict("type.size.h1", "标题层级须满足主标题 ≥ 一级标题 ≥ 正文");
  const actual = structuredClone(layout);
  const explicit = (k) => ["template", "document"].includes(sources[k]);
  if (layout.kind === "paper") {
    const size = v["paper.size"];
    if (
      size !== "custom" &&
      (explicit("paper.width") || explicit("paper.height"))
    )
      conflict("paper.size", "指定宽高时请使用 custom 纸型");
    if (
      size === "custom" &&
      (!explicit("paper.width") || !explicit("paper.height"))
    )
      conflict("paper.size", "自定义纸型需同时声明宽高");
    let [w, h] = {
      A3: [297, 420],
      A4: [210, 297],
      A5: [148, 210],
      Letter: [215.9, 279.4],
      Legal: [215.9, 355.6],
    }[size] || [v["paper.width"], v["paper.height"]];
    if ((v["paper.orientation"] === "landscape") !== w > h) [w, h] = [h, w];
    const margins = nested(v, "paper.margin");
    margins.left += v["paper.binding"];
    for (const [part, edge] of [
      ["header", "top"],
      ["footer", "bottom"],
    ]) {
      const key = "chrome." + part + ".";
      if (
        v[key + "enabled"] ||
        (v["chrome.pageNumbers.enabled"] &&
          v["chrome.pageNumbers.position"].startsWith(part))
      ) {
        const min = v[key + "offset"] + v[key + "height"] + 2;
        if (margins[edge] < min) {
          if (explicit("paper.margin." + edge))
            conflict(
              "paper.margin." + edge,
              "边距不足以容纳页装饰及 2 mm 间隔，至少需要 " + min + " mm",
            );
          margins[edge] = min;
          put("paper.margin." + edge, min, "derived:chrome." + part);
        }
      }
    }
    const cols = v["paper.columns.count"],
      width = w - margins.left - margins.right,
      height = h - margins.top - margins.bottom;
    const columnWidth = (width - (cols - 1) * v["paper.columns.gap"]) / cols;
    if (columnWidth < Math.max(44, v["type.size.body"] * 4.2) || height < 72)
      conflict("paper.size", "纸张、边距和栏数组合没有足够的正文安全区");
    Object.assign(actual, {
      size,
      widthMm: w,
      heightMm: h,
      orientation: v["paper.orientation"],
      marginMm: margins,
      columns: cols,
      safeAreaMm: { width, height, columnWidth },
      bindingMm: v["paper.binding"],
      columnGapMm: v["paper.columns.gap"],
    });
  }
  if (layout.kind === "canvas") {
    const aspect = v["slide.size"];
    if (
      aspect !== "custom" &&
      (explicit("slide.width") || explicit("slide.height"))
    )
      conflict("slide.size", "指定宽高时请使用 custom 画布");
    if (
      aspect === "custom" &&
      (!explicit("slide.width") || !explicit("slide.height"))
    )
      conflict("slide.size", "自定义画布需同时声明宽高");
    const [widthIn, heightIn] = { "16:9": [13.333333, 7.5], "4:3": [10, 7.5] }[
      aspect
    ] || [v["slide.width"], v["slide.height"]];
    const safeIn = {
      left: v["slide.margin.left"],
      right: v["slide.margin.right"],
      top: v["slide.content.top"],
      bottom: v["slide.content.bottom"],
    };
    const cols = v["slide.columns"],
      gutter = v["slide.gutter"];
    if (
      (widthIn - safeIn.left - safeIn.right - (cols - 1) * gutter) / cols <
        2.2 ||
      heightIn - safeIn.top - safeIn.bottom < 2.4 ||
      v["slide.title.top"] + 0.45 > safeIn.top ||
      v["slide.title.top"] <
        v["chrome.header.height"] + v["chrome.header.offset"] + 0.08 ||
      safeIn.bottom <
        v["chrome.footer.height"] + v["chrome.footer.offset"] + 0.06
    )
      conflict("slide.size", "标题、页装饰、正文或各栏安全区不足");
    Object.assign(actual, {
      aspect,
      widthIn,
      heightIn,
      safeIn,
      columns: cols,
      gutterIn: gutter,
    });
  }
  if (web.includes(target)) {
    if (layout.id === "infographic" && v["flow.columns"] > 1)
      conflict("flow.columns", "图文并列布局已使用图版网格，请保留单栏正文");
    if (v["flow.visualWidth"] < v["flow.readingWidth"])
      conflict("flow.visualWidth", "宽幅区域不能窄于正文");
    if (v["flow.breakpoint.tablet"] >= v["flow.breakpoint.desktop"])
      conflict("flow.breakpoint.desktop", "桌面断点必须大于平板断点");
    Object.assign(actual, {
      measurePx: v["flow.readingWidth"],
      visualPx: v["flow.visualWidth"],
      columns: v["flow.columns"],
    });
  }
  const valid = validators[target].safeParse(values);
  if (!valid.success) {
    const issue = valid.error.issues[0];
    conflict(issue.path[0], issue.message);
  }
  return { values, sources, layout: actual, dark };
}
