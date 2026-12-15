// S02/S03/S04. Resolve once per frozen input. V1 artifacts keep their old engine.
import { z } from "zod";
import { fail } from "../core/utils.js";
import { mix } from "./theme.js";

const version = "2.0.0";
const formats = ["pdf", "pptx", "html", "vnote"];
const color = z.string().regex(/^#[\da-f]{6}$/i);
const role = z.enum(["serif", "sans"]);
const table = z.enum(["three-line", "ruled", "tinted"]);
const base = {
  typography: {
    serif: '"Noto Serif CJK SC", "Songti SC", Georgia, serif',
    sans: '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    mono: '"Liberation Mono", Consolas, monospace',
    captionPt: 9.5,
    minLabelPt: 8.5,
    slideBodyPt: 19,
    slideTitlePt: 34,
  },
  spacing: { paragraphPt: 6, sectionPt: 14, figurePt: 10, columnMm: 7 },
  geometry: { rulePt: 0.65, radiusPx: 4, focusPx: 3 },
};
const identity = {
  id: z.string().regex(/^[a-z-]+$/),
  version: z.literal(version),
  name: z.string().min(1),
  targets: z.array(z.enum(formats)).nonempty(),
};
const typography = z.object({
  bodyRole: role,
  headingRole: role,
  bodyPt: z.number().min(10.5).max(11),
  titlePt: z.number().min(24).max(28),
  sectionPt: z.number().min(15).max(17),
  lineHeight: z.number().min(1.5).max(1.65),
});
export const ThemeSpec = z.object({
  ...identity,
  extends: z.string(),
  description: z.string().min(1),
  tokens: z.object({
    color: z.object({ accent: color, background: color, text: color }),
    typography,
    table: z.object({ variant: table }),
  }),
});
export const DesignTokens = z.object({
  typography: typography.extend({
    serif: z.string(),
    sans: z.string(),
    mono: z.string(),
    captionPt: z.number().min(9),
    minLabelPt: z.number().min(8.5),
    slideBodyPt: z.number().min(16),
    slideTitlePt: z.number().min(24),
  }),
  color: z.object({
    accent: color,
    background: color,
    text: color,
    muted: color,
    rule: color,
    wash: color,
    dark: z.boolean(),
    data: z.array(color).min(4),
  }),
  spacing: z.object({
    paragraphPt: z.number(),
    sectionPt: z.number(),
    figurePt: z.number(),
    columnMm: z.number(),
  }),
  geometry: z.object({
    rulePt: z.number(),
    radiusPx: z.number(),
    focusPx: z.number(),
  }),
  table: z.object({ variant: table }),
});
const dimension = z.number().positive();
export const LayoutSpec = z.discriminatedUnion("kind", [
  z.object({
    ...identity,
    kind: z.literal("paper"),
    size: z.literal("A4"),
    columns: z.union([z.literal(1), z.literal(2)]),
    marginMm: z.object({
      top: dimension,
      bottom: dimension,
      left: dimension,
      right: dimension,
    }),
  }),
  z.object({
    ...identity,
    kind: z.literal("canvas"),
    aspect: z.literal("16:9"),
    safeIn: z.object({ left: dimension, top: dimension, bottom: dimension }),
  }),
  z.object({
    ...identity,
    kind: z.literal("flow"),
    measurePx: dimension,
    visualPx: dimension,
  }),
]);
function theme(
  id,
  name,
  description,
  accent,
  text,
  background,
  bodyRole,
  headingRole,
  bodyPt,
  titlePt,
  sectionPt,
  lineHeight,
  variant,
) {
  return ThemeSpec.parse({
    id,
    name,
    version,
    description,
    targets: formats,
    extends: "base",
    tokens: {
      color: { accent, text, background },
      typography: {
        bodyRole,
        headingRole,
        bodyPt,
        titlePt,
        sectionPt,
        lineHeight,
      },
      table: { variant },
    },
  });
}
const families = [
  theme(
    "academic",
    "学术",
    "论文、复现与方法研究",
    "#27465A",
    "#242424",
    "#ffffff",
    "serif",
    "sans",
    11,
    26,
    16,
    1.6,
    "three-line",
  ),
  theme(
    "scientific",
    "科学",
    "实验、计算与数据分析",
    "#086960",
    "#18383b",
    "#ffffff",
    "sans",
    "sans",
    10.5,
    25,
    15,
    1.55,
    "three-line",
  ),
  theme(
    "technical",
    "技术",
    "工程规范与系统文档",
    "#205a91",
    "#182f45",
    "#ffffff",
    "sans",
    "sans",
    10.5,
    24,
    15,
    1.55,
    "ruled",
  ),
  theme(
    "editorial",
    "编辑",
    "长篇图文、专题与科普",
    "#99442c",
    "#332c26",
    "#fffaf0",
    "serif",
    "serif",
    11,
    28,
    17,
    1.65,
    "tinted",
  ),
  theme(
    "business",
    "商务",
    "结论与决策依据",
    "#284e84",
    "#202e42",
    "#ffffff",
    "sans",
    "sans",
    11,
    26,
    16,
    1.6,
    "tinted",
  ),
  theme(
    "modern",
    "现代",
    "产品、演示与动态讲解",
    "#126d6a",
    "#173730",
    "#f7fbfa",
    "sans",
    "sans",
    11,
    28,
    17,
    1.6,
    "ruled",
  ),
];
const byFamily = Object.fromEntries(families.map((t) => [t.id, t]));
// V1 palettes are inherited variants. They do not introduce new document types.
const variants = [
  ["paper", "academic", "素笺", "#333333", "#242424", "#ffffff", "pdf"],
  ["field", "editorial", "晨笺", "#a44a32", "#332c26", "#fffaf0", "pdf"],
  ["monograph", "editorial", "经纬", "#235b51", "#23342e", "#fffefa", "pdf"],
  ["brief", "business", "清衡", "#284e84", "#202e42", "#ffffff", "pdf"],
  ["daily", "technical", "日报", "#216667", "#24344a", "#ffffff", "pdf"],
  ["weekly", "business", "周报", "#354b79", "#24344a", "#ffffff", "pdf"],
  ["clarity", "modern", "澄明", "#c74d31", "#2c2926", "#fffaf5", "pptx"],
  ["prism", "modern", "棱镜", "#147b79", "#193633", "#f1f6f5", "pptx"],
  ["meridian", "business", "远见", "#62d2cd", "#edf4f6", "#13243b", "pptx"],
  ["folio", "editorial", "折页", "#9f4f35", "#342d25", "#fffaf1", "html"],
  ["kinetic", "modern", "知行", "#187f70", "#233b36", "#f4f9f6", "html"],
  ["signal", "technical", "见微", "#326d91", "#263646", "#ffffff", "html"],
  [
    "observatory",
    "scientific",
    "观测",
    "#61dfc9",
    "#e1edf2",
    "#14263a",
    "html",
  ],
].map(([id, parent, name, accent, text, background, target]) => {
  const family = byFamily[parent];
  return ThemeSpec.parse({
    ...family,
    id: "style-" + id,
    extends: parent,
    name,
    targets: target === "html" ? ["html", "vnote"] : [target],
    tokens: { ...family.tokens, color: { accent, text, background } },
  });
});
export const themes = Object.fromEntries(
  [...families, ...variants].map((t) => [t.id, t]),
);
const paper = (id, name, columns = 1, left = 20, top = 24, bottom = 22) => ({
  id,
  name,
  kind: "paper",
  version,
  targets: ["pdf"],
  size: "A4",
  columns,
  marginMm: { left, right: left, top, bottom },
});
export const layouts = Object.fromEntries(
  [
    paper("article", "单栏文章"),
    paper("journal", "双栏期刊", 2, 18, 22, 20),
    paper("report", "专业报告", 1, 18, 20, 20),
    paper("book", "图文专著", 1, 22, 26, 24),
    {
      id: "presentation",
      name: "宽屏演示",
      kind: "canvas",
      version,
      targets: ["pptx"],
      aspect: "16:9",
      safeIn: { left: 0.63, top: 2.04, bottom: 0.9 },
    },
    {
      id: "infographic",
      name: "图文并列",
      kind: "flow",
      version,
      targets: ["vnote"],
      measurePx: 1080,
      visualPx: 1080,
    },
    {
      id: "interactive",
      name: "响应式阅读",
      kind: "flow",
      version,
      targets: ["html", "vnote"],
      measurePx: 760,
      visualPx: 1020,
    },
  ].map((spec) => [spec.id, LayoutSpec.parse(spec)]),
);
export function defaultTheme(c, type) {
  const style = c.style === "balance" ? "brief" : c.style;
  if (themes["style-" + style]?.targets.includes(type)) return "style-" + style;
  if (type === "pdf" && c.accent === "#216667") return "style-daily";
  if (type === "pdf" && c.accent === "#354b79") return "style-weekly";
  return type === "pdf" ? "academic" : type === "pptx" ? "modern" : "technical";
}
export function defaultLayout(c, type) {
  if (type === "pptx") return "presentation";
  if (type !== "pdf") return "interactive";
  if (c.columns === 2 || c.style === "paper") return "journal";
  if (c.style === "monograph") return "book";
  return c.style === "field" || c.style === "balance" ? "report" : "article";
}
const luma = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) =>
      c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
    );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) =>
  (Math.max(luma(a), luma(b)) + 0.05) / (Math.min(luma(a), luma(b)) + 0.05);
const allowed = {
  standard: [],
  flexible: ["accent"],
  creative: ["accent", "text", "background", "font"],
};
export function resolveDesign(c = {}, type) {
  if (c.designVersion === undefined)
    return { version: "1", config: structuredClone(c), diagnostics: [] };
  if (c.designVersion !== version || !formats.includes(type))
    fail("DESIGN_VERSION", "设计版本或目标格式不受支持", 422, {
      rule: "S02-R03",
    });
  const target = type === "html" && c.syntax === "markdown" ? "vnote" : type;
  const mode = c.mode ?? "standard",
    themeId = c.themeId ?? defaultTheme(c, type),
    layoutId = c.layoutId ?? defaultLayout(c, type);
  if (typeof mode !== "string" || !Object.hasOwn(allowed, mode))
    fail("DESIGN_MODE", "未注册的设计模式", 422, { rule: "S02-R03" });
  for (const [registry, key, name] of [
    [themes, themeId, "主题"],
    [layouts, layoutId, "布局"],
  ]) {
    if (
      typeof key !== "string" ||
      !Object.hasOwn(registry, key) ||
      !registry[key].targets.includes(target)
    )
      fail("DESIGN_TARGET", name + "未注册或与 " + type + " 不兼容", 422, {
        rule: "S03-R03",
        target: type,
      });
  }
  const theme = themes[themeId],
    layout = layouts[layoutId],
    diagnostics = [];
  const paperColumns =
    type === "pdf" && c.publicationStyle
      ? ["cvpr", "robotics"].includes(c.publicationStyle)
        ? 2
        : 1
      : undefined;
  const resolved = {
    ...theme.tokens.color,
    font: theme.tokens.typography.bodyRole,
    columns: paperColumns ?? layout.columns ?? 1,
  };
  for (const key of Object.keys(resolved)) {
    if (c[key] === undefined || c[key] === resolved[key]) continue;
    if (allowed[mode].includes(key)) {
      if (!(key === "font" ? role : color).safeParse(c[key]).success)
        fail("DESIGN_OVERRIDE", "覆盖值无效：" + key, 422, { rule: "S02-R03" });
      resolved[key] = c[key];
    } else
      diagnostics.push({
        code: "DESIGN_LOCKED",
        severity: "warning",
        rule: "S02-R03",
        field: key,
        actual: c[key],
        effective: resolved[key],
        message: key + " 由主题或布局控制，已忽略覆盖",
        suggestion: "通过格式规范切换主题或布局",
      });
  }
  const { text, background, accent, font } = resolved;
  if (contrast(text, background) < 4.5 || contrast(accent, background) < 3)
    fail("DESIGN_CONTRAST", "正文或强调色与纸面的对比度过低", 422, {
      rule: "S02-R03",
      suggestion: "恢复主题配色，正文对比度至少 4.5，强调色至少 3",
    });
  // A manuscript selects its own physical page and numbering rules. It
  // still consumes V2 Markdown and goes through the same override checks.
  if (c.publicationStyle && type === "pdf") {
    const { designVersion, themeId, layoutId, mode, numbering, ...legacy } = c;
    diagnostics.push({
      severity: "info",
      rule: "S03-R03",
      code: "LEGACY_PAPER",
      message: "已选择兼容论文版式，使用原有纸面规则和编号。",
    });
    return {
      version: "1",
      authoringVersion: designVersion,
      config: { ...legacy, ...resolved },
      diagnostics,
    };
  }
  const dark = luma(background) < 0.25;
  const tokens = DesignTokens.parse({
    ...base,
    typography: {
      ...base.typography,
      ...theme.tokens.typography,
      bodyRole: font,
    },
    color: {
      text,
      background,
      accent,
      dark,
      muted: mix(text, background, 0.77),
      rule: mix(text, background, 0.24),
      wash: mix(accent, background, 0.08),
      data: [
        accent,
        ...(dark
          ? ["#ffaf78", "#aeb6ff", "#f6d274", "#efa4d2"]
          : ["#b96842", "#5c69b1", "#38835d", "#a45283"]),
      ],
    },
    table: theme.tokens.table,
  });
  const chrome =
    type === "pdf"
      ? {
          header: { enabled: true, left: "{project}", right: "{title}" },
          footer: { enabled: false, left: "{title}", right: "" },
          pageNumbers: { enabled: true },
          showOnFirstPage: false,
        }
      : type === "pptx"
        ? {
            header: { enabled: true, left: "{project}", right: "{title}" },
            footer: { enabled: true, left: "{project}", right: "" },
            pageNumbers: { enabled: true },
            showOnFirstPage: true,
          }
        : null;
  const config = { ...c, themeId, layoutId, mode, ...resolved };
  if (chrome) config.chrome = { ...chrome, ...c.chrome };
  if (type === "pdf")
    config.numbering = { figures: true, tables: true, ...c.numbering };
  if (
    !themeId.startsWith("style-") ||
    Object.keys(c).some(
      (k) => allowed[mode].includes(k) && c[k] !== theme.tokens.color[k],
    )
  )
    config.appearance = "custom";
  return {
    version,
    theme,
    layout,
    mode,
    tokens,
    config,
    diagnostics,
    rules: {
      locked: ["marginMm", "bodyPt", "minLabelPt", "contrast", "safeIn"],
      bounded: allowed[mode],
      defaults: ["chrome", "themeId", "layoutId"],
      guidance: ["caption", "source"],
    },
  };
}

// Shared hierarchy, different physical units. Keep the CSS scoped to the document.
function proseCSS(tokens, print) {
  const { typography: t, spacing: s, geometry: g, table } = tokens,
    root = print
      ? "html body main.m-doc-stack article.m-paper[data-mature-style][data-vn-appearance]"
      : "main.vn-article",
    size = (pt) => (print ? pt + "pt" : +(pt / t.bodyPt).toFixed(3) + "rem"),
    line = print ? g.rulePt + "pt" : "1px";
  return `
${root}{
  color:var(--m-ink);font-family:${t[t.bodyRole]}!important;
  font-size:${size(t.bodyPt)};line-height:${t.lineHeight};
  overflow-wrap:anywhere;line-break:strict;word-break:normal;
}
${root} :is(h1,h2,h3,h4,h5,h6){
  color:var(--m-ink)!important;font-family:${t[t.headingRole]}!important;
  font-weight:700;line-height:1.35!important;text-wrap:balance;
  margin:${size(s.sectionPt)} 0 ${size(s.paragraphPt)}!important;
  break-after:avoid;break-inside:avoid
}
${root} h1{
  font-size:${print ? size(t.titlePt) : "clamp(1.7rem,5vw," + size(t.titlePt) + ")"}!important;
  letter-spacing:-.018em!important;margin-block:0 .35em!important;
  max-width:none!important;width:auto!important;
  line-height:1.28!important
}
${root} h2{font-size:${size(t.sectionPt)}!important;color:var(--m-accent)!important}
${root} h3{font-size:${size(t.sectionPt - 3)}!important}
${root} :is(p,li){
  font-size:${size(t.bodyPt)}!important;line-height:${t.lineHeight}!important;
  margin:0 0 ${size(s.paragraphPt)}!important;orphans:3;widows:3
}
${root} a{color:var(--m-accent);text-underline-offset:.18em}
${root} p{text-wrap:pretty}
${root} .vn-short-ref{white-space:nowrap}
${root} :is(ul,ol){padding-inline-start:1.5em;margin-block:.5em .8em}
${root} :is(blockquote,aside.vn-side-note){
  margin:1em 0;background:var(--m-wash);border-inline-start:3px solid var(--m-accent);
  padding:.75em 1em;color:var(--m-ink)
}
${root} blockquote p:last-child{margin:0!important}
${root} pre{
  font:${size(9.5)}/1.55 ${t.mono};white-space:pre-wrap;
  overflow-wrap:anywhere;background:var(--m-wash);padding:.8em;
  border-radius:${g.radiusPx}px;break-inside:auto;overflow:visible
}
${root} code{font-family:${t.mono}}
${root} :is(figure,table){
  margin:${size(s.figurePt)} 0!important;max-width:100%
}
${root} img{max-width:100%;height:auto;object-fit:contain}
${root} figure{break-inside:avoid}
${root} :is(figure>img,figure>svg){display:block;margin-inline:auto;max-width:100%}
${root} :is(caption,figcaption,figcaption span,.m-source){
  font:${size(t.captionPt)}/1.5 ${t.sans}!important;color:var(--m-ink);
  font-variant-numeric:tabular-nums
}
${root} :is(caption,figcaption){margin:.5em 0;break-after:avoid}
${root} figure>:not(:first-child):is(figcaption,.m-source){break-before:avoid}
${root} .m-source{display:block;opacity:.85}
${root} .m-chart figcaption{display:flex;align-items:baseline;flex-wrap:wrap;gap:.5em}
${root} .m-chart figcaption span:last-child{margin-inline-start:auto}
${root} .m-chart svg{max-height:none!important;height:auto;width:100%}
${root} table{
  width:100%;border-collapse:collapse;
  border-block:1.3pt solid var(--m-ink)!important;break-inside:auto;
  font-size:${size(t.captionPt)}!important;line-height:1.5!important
}
${root} :is(th,td){
  padding:.46em .6em!important;text-align:left;vertical-align:top;
  font-size:inherit!important;font-variant-numeric:tabular-nums;
  line-height:1.5;overflow-wrap:anywhere;
  border-bottom:${table.variant === "three-line" ? "none" : line + " solid var(--m-rule)"}!important
}
${root} :is(th,td)[data-vn-align=right]{text-align:right!important}
${root} :is(th,td)[data-vn-align=center]{text-align:center!important}
${root} th{
  font-family:${t.sans}!important;color:var(--m-ink)!important;
  border-bottom:${line} solid var(--m-ink)!important;
  background:${table.variant === "three-line" ? "transparent" : "var(--m-wash)"}!important
}
${table.variant === "tinted" ? root + " tbody tr:nth-child(even){background:var(--m-wash)}" : ""}
${root} thead{display:table-header-group;break-after:avoid}
${root} tr{break-inside:avoid}
${root} :is(eqn,eq,.vn-equation){max-width:100%;min-width:0;break-inside:avoid}
${root} .katex-display>.katex{white-space:normal}
${root} .katex svg{height:inherit!important;min-height:0!important;max-height:none!important;width:100%!important;fill:currentColor!important;stroke:currentColor!important}
${root} .katex svg path{stroke:none!important}
${root} [data-vn-width=full]{column-span:all}
${root} figure[data-vn-width=full] > img.p1-asset-image{width:100%;height:auto;max-height:${print ? "145mm" : "none"}!important;margin-inline:auto;object-fit:contain}
`;
}

export function articleCSS(design) {
  if (!design?.tokens) return "";
  const { color: c, geometry: g } = design.tokens;
  const { measurePx = 760, visualPx = 1020 } = design.layout;
  const paired = design.layout.id === "infographic";
  return `
:root{--m-bg:${c.background};--m-ink:${c.text};--m-accent:${c.accent};
  --m-rule:${c.rule};--m-wash:${c.wash};--vn-reading-width:${measurePx}px;
  --vn-visual-width:${visualPx}px}
body{background:var(--m-bg);color:var(--m-ink);margin:0}
main.vn-article{
  max-width:var(--vn-reading-width);margin:auto;padding:clamp(1.25rem,6vw,4.5rem) clamp(1rem,5vw,2rem);
  min-width:0
}
main.vn-article :is(h1,h2,h3,h4){scroll-margin-block:5rem}
main.vn-article :is(h1,h2,h3,h4):first-child{margin-top:0!important}
main.vn-article :focus-visible{outline:${g.focusPx}px solid var(--m-accent);outline-offset:4px}
main.vn-article :is(.katex-display,eqn){overflow-x:auto;overflow-y:hidden;padding-block:.2em}
main.vn-article :is(figure>svg,.m-diagram>svg){width:100%;height:auto}
main.vn-article .vn-side-note{float:right;max-width:33%;margin-left:1.2em!important}
main.vn-article .vn-byline{font-size:.9em!important;color:var(--m-accent)}
main.vn-article .vn-reading{font-weight:700;font-variant-numeric:tabular-nums;color:var(--m-accent);padding-inline:.18em;border-bottom:1px dotted currentColor}
main.vn-article .vn-narrow-plot{display:none}
main.vn-article .vn-narrow-plot svg{width:100%;height:auto;display:block}
main.vn-article .footnotes{clear:both;border-top:1px solid var(--m-rule);padding-top:1em}
@media(min-width:${measurePx + 80}px){
 main.vn-article [data-vn-width=full]{
  width:min(var(--vn-visual-width),calc(100vw - 5rem));max-width:none;
  margin-inline:calc((100% - min(var(--vn-visual-width),100vw - 5rem))/2)!important
 }
}
@media(max-width:600px){
 main.vn-article .vn-side-note{float:none;max-width:none;margin-left:0!important}
 main.vn-article table{display:block;overflow:auto}
 main.vn-article :is(.m-chart,.m-diagram){overflow-x:auto}
 main.vn-article .m-diagram>svg{min-width:490px}
 main.vn-article .m-chart:has(.vn-narrow-plot)>svg{display:none}
 main.vn-article .vn-narrow-plot{display:block}
}
${proseCSS(design.tokens, false)}
${
  paired
    ? `
@media(min-width:900px){
  main.vn-article .m-paper-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:2rem;align-items:start}
  main.vn-article .m-paper-body>*{grid-column:1/-1;min-width:0}
  main.vn-article .m-paper-body>figure[data-vn-width=column]{grid-column:auto}
  main.vn-article .m-paper-body>figure[data-vn-width=column]:not(figure[data-vn-width=column]+figure):not(:has(+figure[data-vn-width=column])){grid-column:1/-1}
  main.vn-article .m-paper-body>:is(p,ul,ol,blockquote){max-width:75ch}
  main.vn-article .m-paper-body>.m-chart[data-vn-width=column]:has(.vn-narrow-plot)>svg{display:none}
  main.vn-article .m-paper-body>.m-chart[data-vn-width=column] .vn-narrow-plot{display:block;max-width:420px;margin:auto}
}`
    : ""
}`;
}

export function paperCSS(design, { cover = false } = {}) {
  if (!design?.tokens) return "";
  const { color, spacing } = design.tokens,
    { top, right, bottom, left } = design.layout.marginMm;
  const root = "html body main.m-doc-stack article.m-paper[data-mature-style]";
  return `
@page{size:A4;margin:${top}mm ${right}mm ${bottom}mm ${left}mm;background:${color.background}}
html,body{background:${color.background}!important}
.m-doc-stack{zoom:1;width:${210 - right - left}mm}
${root}{
  box-sizing:border-box;display:block!important;break-after:page;
  padding:0!important;min-width:0!important;max-width:100%!important;border:0!important;outline:none!important;
  width:100%!important;min-height:0!important;border-top:0!important
}
${root}:last-child{break-after:auto}
${root} :is(.m-brand,.m-paper-kicker,.m-foot){display:none!important}
${root} .m-paper-title{padding:0 0 9pt;margin:0 0 12pt;break-after:avoid;border-bottom:1pt solid var(--m-accent)}
${root} .m-paper-title:empty{display:none}
${root} .m-paper-meta{font:9pt/1.45 'Noto Sans CJK SC',sans-serif;color:var(--m-accent);letter-spacing:.02em}
${root} .m-paper-body.m-columns{column-gap:${spacing.columnMm}mm;column-rule:none}
${root} .m-paper-body.m-columns>:is(.m-chart,.m-diagram,figure:has(img[title=wide]),.m-table:has(th:nth-child(5)),.m-table:has(tr:nth-child(10)),.vn-export-motion){column-span:all}
${root} .m-diagram svg{max-height:98mm!important}
${root} .m-paper-body{padding-bottom:0!important;margin-bottom:0!important}
${root} .m-paper-body>:last-child{margin-bottom:0!important}
${root} .m-paper-body :is(.vn-full, .m-metrics,.m-timeline,.m-compare){column-span:all}
${root} .m-paper-body .vn-keep{break-inside:avoid}
${root} .m-paper-body .m-code{break-inside:auto}
${root} .m-paper-body .vn-side-note{margin:0 0 9pt 12pt}
${root} .m-paper-body .m-columns .vn-side-note{float:none;width:auto;margin:8pt 0}
${proseCSS(design.tokens, true)}
${
  cover
    ? `
@page :first{background:#173b34}
${root}.m-layout-book-cover{padding-top:40mm!important}
${root}.m-layout-book-cover h1{font-size:36pt!important}
`
    : ""
}
`;
}
