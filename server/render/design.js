// S02/S03/S04. Resolve once per frozen input. V1 artifacts keep their old engine.
import { z } from "zod";
import { fail } from "../core/utils.js";
import {
  properties,
  media as formats,
  checkOverrides,
  resolveProperties,
  invalid,
  nested,
  contrast,
} from "./standards.js";
export { properties, DesignOverrides } from "./standards.js";

import {foundationCSS} from "./foundation-css.js";
const version = "2.0.0";

const color = z.string().regex(/^#[\da-f]{6}$/i);
const role = z.enum(["serif", "sans"]);
const table = z.enum(["three-line", "ruled", "tinted"]);
const base = {
  typography: {
    serif: '"Noto Serif CJK SC", "Songti SC", Georgia, serif',
    sans: '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif',
    mono: '"Liberation Mono", Consolas, monospace',
  },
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
  bodyPt: z.number().min(9).max(16),
  titlePt: z.number().min(19).max(48),
  sectionPt: z.number().min(12).max(26),
  lineHeight: z.number().min(1.1).max(2.3),
});
export const ThemeSpec = z.object({
  ...identity,
  extends: z.string(),
  description: z.string().min(1),
  media: z
    .partialRecord(
      z.enum(formats),
      z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    )
    .optional(),
  tokens: z.object({
    color: z.object({ accent: color, background: color, text: color }),
    typography,
    style: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional(),
    table: z.object({ variant: table }),
  }),
});
export const DesignTokens = z.object({
  semantic: z.record(
    z.string(),
    z.union([
      z.string(),
      z.boolean(),
      z.number(),
      z.array(z.string()),
      z.array(z.number()),
    ]),
  ),

  typography: typography.extend({
    serif: z.string(),
    sans: z.string(),
    mono: z.string(),
    captionPt: z.number().min(8),
    minLabelPt: z.number().min(8.5),
    slideBodyPt: z.number().min(16),
    slideTitlePt: z.number().min(22),
  }),
  color: z.object({
    accent: color,
    background: color,
    text: color,
    muted: color,
    rule: color,
    wash: color,
    dark: z.boolean(),
    data: z.array(color).min(2),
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
    size: z.enum(["A3", "A4", "A5", "Legal", "Letter", "custom"]),
    widthMm: dimension.optional(),
    heightMm: dimension.optional(),
    orientation: z.enum(["portrait", "landscape"]).optional(),
    bindingMm: z.number().nonnegative().optional(),
    columnGapMm: dimension.optional(),
    safeAreaMm: z
      .object({ width: dimension, height: dimension, columnWidth: dimension })
      .optional(),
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
    aspect: z.enum(["16:9", "4:3", "custom"]),
    widthIn: dimension.optional(),
    heightIn: dimension.optional(),
    columns: dimension.optional(),
    gutterIn: dimension.optional(),
    safeIn: z.object({
      left: dimension,
      right: dimension.optional(),
      top: dimension,
      bottom: dimension,
    }),
  }),
  z.object({
    ...identity,
    kind: z.literal("flow"),
    measurePx: dimension,
    columns: dimension.optional(),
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
    media: {
      pptx: {
        "type.size.title": id === "editorial" ? 42 : 38,
        "type.size.h1": id === "modern" ? 34 : 32,
      },
      vnote: {
        "type.size.title": id === "editorial" ? 40 : 36,
        "type.lineHeight.body": id === "editorial" ? 1.8 : 1.7,
      },
    },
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
      style: {
        "space.density":
          id === "business"
            ? "compact"
            : id === "editorial"
              ? "relaxed"
              : "standard",
        "graphic.radius": ["academic", "scientific"].includes(id)
          ? 0
          : id === "modern"
            ? 6
            : 3,
        "graphic.stroke.normal": id === "technical" ? 1.5 : 1,
      },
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
      safeIn: { left: 0.63, right: 0.63, top: 2.04, bottom: 0.9 },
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
const allowed = {
  standard: [],
  flexible: ["accent"],
  creative: ["accent", "text", "background", "font"],
};
export function resolveDesign(c = {}, type) {
  if (
    c.designVersion === undefined &&
    (c.overrides !== undefined || c.templateOverrides !== undefined)
  )
    invalid(
      "DESIGN_VERSION",
      "designVersion",
      null,
      "覆盖项需要设计版本 2.0.0",
      "请明确声明 designVersion",
    );
  if (c.designVersion === undefined)
    return { version: "1", config: structuredClone(c), diagnostics: [] };
  if (c.designVersion !== version || !formats.includes(type))
    fail("DESIGN_VERSION", "设计版本或目标格式不受支持", 422, {
      rule: "S02-R03",
    });
  const target = type === "html" && c.syntax === "markdown" ? "vnote" : type;
  const mode = c.mode ?? (target === "html" ? "creative" : "standard");
  const select = (key, raw, def) =>
    c.overrides?.[key] ?? c.templateOverrides?.[key] ?? raw ?? def;
  const themeId = select("theme.id", c.themeId, defaultTheme(c, type)),
    layoutId = select("layout.id", c.layoutId, defaultLayout(c, type));
  if (typeof mode !== "string" || !Object.hasOwn(allowed, mode))
    fail("DESIGN_MODE", "未注册的设计模式", 422, { rule: "S02-R03" });
  checkOverrides(c.templateOverrides, target, mode, "template");
  checkOverrides(c.overrides, target, mode);
  if (
    c.publicationStyle &&
    [c.templateOverrides, c.overrides].some((o) => Object.keys(o ?? {}).length)
  )
    invalid(
      "DESIGN_CONFLICT",
      "publicationStyle",
      c.publicationStyle,
      "论文兼容模式固定纸面和编号，无法叠加标准属性",
      "请先取消论文版式或恢复覆盖项",
    );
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
        file: "render.json",
        field: registry === themes ? "theme.id" : "layout.id",
        actual: key,
        suggestion: "选择已注册且支持当前媒介的" + name,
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
  const legacy = {};
  for (const key of Object.keys(resolved)) {
    if (c[key] === undefined || c[key] === resolved[key]) continue;
    if (allowed[mode].includes(key)) {
      if (!(key === "font" ? role : color).safeParse(c[key]).success)
        fail("DESIGN_OVERRIDE", "覆盖值无效：" + key, 422, { rule: "S02-R03" });
      resolved[key] = c[key];
      legacy[
        {
          text: "color.text",
          accent: "color.accent",
          background: "color.paper",
          font: "type.family.body.cjk",
        }[key]
      ] = c[key];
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
  if (
    c.publicationStyle &&
    (contrast(text, background) < 4.5 || contrast(accent, background) < 3)
  )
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
  const {
    values: v,
    sources,
    layout: page,
    dark,
  } = resolveProperties(c, target, theme, layout, legacy, mode);
  const pt = (key) =>
    target === "pdf" && v[key] !== undefined
      ? v[key]
      : properties[key].defaults.pdf;
  const slide = (key) =>
    target === "pptx" ? v[key] : properties[key].defaults.pptx;
  const tokens = DesignTokens.parse({
    semantic: v,
    typography: {
      ...base.typography,
      bodyRole: v["type.family.body.cjk"] ?? font,
      headingRole:
        v["type.family.heading"] ?? theme.tokens.typography.headingRole,
      mono: v["type.family.mono"]
        ? '"' + v["type.family.mono"] + '", Consolas, monospace'
        : base.typography.mono,
      bodyPt: pt("type.size.body"),
      titlePt: pt("type.size.title"),
      sectionPt: pt("type.size.h1"),
      lineHeight:
        v["type.lineHeight.body"] ?? theme.tokens.typography.lineHeight,
      captionPt: pt("type.size.caption"),
      minLabelPt: properties["chart.label.size"].rules.pdf.minimum,
      slideBodyPt: slide("type.size.body"),
      slideTitlePt: slide("type.size.h1"),
    },
    color: {
      accent: v["color.accent"],
      text: v["color.text"],
      background: v["color.paper"],
      dark,
      muted: v["color.text.muted"],
      rule: v["color.line"],
      wash: v["color.surface"],
      data:
        v["data.palette.categorical"] ??
        properties["data.palette.categorical"].defaults.pdf,
    },
    table: { variant: v["table.style"] ?? theme.tokens.table.variant },
    spacing: {
      paragraphPt: pt("space.paragraph.after"),
      sectionPt: pt("space.heading.before"),
      figurePt: pt("space.figure.block"),
      columnMm: pt("paper.columns.gap"),
    },
    geometry: {
      rulePt: pt("graphic.stroke.thin"),
      radiusPx:
        v["graphic.radius"] ?? properties["graphic.radius"].defaults.vnote,
      focusPx:
        v["interaction.focus"] ??
        properties["interaction.focus"].defaults.vnote,
    },
  });
  const config = {
    ...structuredClone(c),
    themeId,
    layoutId,
    mode,
    accent: tokens.color.accent,
    text: tokens.color.text,
    background: tokens.color.background,
    font: tokens.typography.bodyRole,
    columns: type === "pdf" ? page.columns : 1,
  };
  if (type === "pdf" || type === "pptx") config.chrome = nested(v, "chrome");
  if (
    target === "html" &&
    ["template", "document"].includes(sources["nav.progress"])
  )
    config.chrome = {
      ...config.chrome,
      pageNumbers: {
        ...config.chrome?.pageNumbers,
        enabled: v["nav.progress"],
      },
    };
  if (type === "pdf" || target === "vnote")
    config.numbering = nested(v, "numbering");
  if (
    !themeId.startsWith("style-") ||
    Object.keys(legacy).length ||
    Object.keys(v).some(
      (k) =>
        k.startsWith("color.") && ["template", "document"].includes(sources[k]),
    )
  )
    config.appearance = "custom";
  return {
    version,
    target,
    theme: structuredClone(theme),
    layout: LayoutSpec.parse(page),
    mode,
    tokens,
    config,
    sources,
    diagnostics,
    rules: {
      locked: Object.keys(v).filter((k) => !properties[k].modes.includes(mode)),
      bounded: Object.keys(v).filter((k) => properties[k].modes.includes(mode)),
      defaults: ["chrome", "themeId", "layoutId"],
      guidance: ["caption", "source"],
    },
  };
}

// Restrict the discovery schema to installed, compatible IDs. The very same
// projection also feeds the offline inventory, so examples can't drift from it.
export function listDesignProperties({ target, system, key, mode } = {}) {
  for (const [field, value, choices] of [
    ["target", target, formats],
    ["system", system, ["S01", "S02", "S03", "S04"]],
    ["mode", mode, Object.keys(allowed)],
  ])
    if (value !== undefined && !choices.includes(value))
      invalid(
        field === "target" ? "DESIGN_TARGET" : "DESIGN_FILTER",
        field,
        value,
        "未知的属性筛选条件",
        "请选择 " + choices.join(" / "),
      );
  if (
    key !== undefined &&
    (typeof key !== "string" || !Object.hasOwn(properties, key))
  )
    fail("DESIGN_UNKNOWN", "未注册的属性", 404, { field: key });
  const design = target
    ? resolveDesign({ designVersion: version }, target)
    : null;
  return Object.values(properties)
    .filter(
      (p) =>
        (!target || p.targets.includes(target)) &&
        (!system || p.system === system) &&
        (!key || p.key === key) &&
        (!mode || p.modes.includes(mode)),
    )
    .map((p) => {
      const catalog =
        p.key === "theme.id" ? themes : p.key === "layout.id" ? layouts : null;
      const rules = catalog
        ? Object.fromEntries(
            p.targets.map((t) => [
              t,
              {
                ...p.rules[t],
                enum: Object.values(catalog)
                  .filter((s) => s.targets.includes(t))
                  .map((s) => s.id),
              },
            ]),
          )
        : p.rules;
      return {
        ...p,
        rules,
        ...(design
          ? {
              effectiveDefault: design.tokens.semantic[p.key],
              source: design.sources[p.key],
            }
          : {}),
      };
    });
}

// Shared semantic roles, calibrated with physical points for print and CSS pixels for reading.
function proseCSS(tokens, print, root = print
  ? "html body main.m-doc-stack article.m-paper[data-mature-style][data-vn-appearance]"
  : "main.vn-article") {
  const { typography: t, semantic: v, color: c } = tokens;
  const unit = print ? "pt" : "px",
    u = (key) => v[key] + unit;
  const latin = v["type.family.body.latin"];
  const body =
    (latin === "inherit"
      ? ""
      : latin === "serif"
        ? "Georgia, 'Liberation Serif', "
        : "'Liberation Sans', Arial, ") + t[t.bodyRole];
  const gap = u("space.paragraph.after"),
    title = u("type.size.title"),
    bodySize = u("type.size.body");
  const variant = v["table.style"],
    rule = u("table.rule.width");
  return `
${root}{
 --vn-heading:${v["color.heading"]};--vn-muted:${c.muted};--vn-quote:${v["quote.background"]};--vn-code:${v["code.background"]};
 --vn-info:${v["color.info"]};--vn-error:${v["color.error"]};--vn-warning:${v["color.warning"]};--vn-success:${v["color.success"]};
 color:var(--m-ink);font-family:${body}!important;font-size:${bodySize};font-weight:${v["type.weight.body"]};line-height:${v["type.lineHeight.body"]};
 letter-spacing:${v["type.letterSpacing"]}em;text-autospace:${v["type.autospace"]};line-break:${v["type.break.cjk"]};hyphens:${v["type.break.latin"]};word-break:normal;overflow-wrap:anywhere
}
${root} :is(h1,h2,h3,h4,h5,h6){
 color:var(--m-ink)!important;font-family:${t[t.headingRole]}!important;font-weight:${v["type.weight.heading"]}!important;
 line-height:${v["type.lineHeight.heading"]}!important;text-wrap:balance;
 margin:${u("space.heading.before")} 0 ${u("space.heading.after")}!important;break-after:avoid;break-inside:avoid;overflow-wrap:anywhere
}
${root} h1{font-size:${print ? title : "clamp(1.6rem,5.5vw," + title + ")"}!important;letter-spacing:-.018em!important;margin-block:0 .35em!important;max-width:none!important;width:auto!important}
${root} h2{font-size:${u("type.size.h1")}!important;color:var(--vn-heading)!important;margin-top:${u("space.section")}!important}
${root} h3{font-size:${u("type.size.h2")}!important}
${root} h4{font-size:${u("type.size.h3")}!important}
${root} :is(h5,h6){font-size:${bodySize}!important}
${root} h6{font-weight:${v["type.weight.medium"]}!important}
${root} .vn-subtitle{font-size:${u("type.size.subtitle")};color:var(--vn-muted);margin:.35em 0;font-weight:${v["type.weight.medium"]}}
${root} :is(.vn-byline,.vn-keywords,.vn-figure-note,.vn-table-note){font-size:${u("type.size.note")}!important;line-height:1.55;color:var(--vn-muted)!important;display:block}
${root} tr.vn-table-note{display:table-row;break-before:avoid}
${root} .vn-table-tail{break-inside:avoid}
${root} .vn-table-tail tr:has(+.vn-table-note){break-after:avoid}
${root} .vn-abstract{margin-block:${gap};padding:${u("space.component.inner")};border-left:${u("graphic.stroke.strong")} solid var(--m-accent);background:var(--m-wash);white-space:pre-line}
${root} :is(p,li){
 font-size:${bodySize}!important;font-weight:${v["type.weight.body"]};line-height:${v["type.lineHeight.body"]}!important;
 margin:${u("space.paragraph.before")} 0 ${gap}!important;orphans:${v["pagination.orphans"] ?? 2};widows:${v["pagination.widows"] ?? 2}
}
${root} :is(p,li):not([data-vn-align]){text-align:${v["type.align.body"]}}
${root} p{text-wrap:pretty}
${root} .m-paper-body>p:not(:has(img),.vn-reference){text-indent:${v["type.paragraph.indent"]}em}
${root} strong{font-weight:${v["type.weight.strong"]}!important}
${root} a{color:var(--m-accent);text-underline-offset:.18em}
${root} .vn-short-ref{white-space:nowrap}
${root} .vn-inline-toc{margin-block:${gap};column-span:all}
${root} .vn-inline-toc a{display:flex;align-items:baseline;gap:.5em;padding-block:.2em;text-decoration:none;white-space:normal;break-inside:avoid}
${root} .vn-toc-page{font-variant-numeric:tabular-nums;min-width:4em;text-align:end;flex:1;display:flex;gap:.5em;align-items:baseline}
${root} .vn-inline-toc:before{content:"目录";display:block;font-weight:${v["type.weight.heading"]};color:var(--vn-heading);margin-bottom:.4em}
${root} .vn-toc-page:before{content:"";flex:1;border-bottom:1px dotted var(--m-rule)}
${root} :is(ul,ol){padding-inline-start:${u("list.indent")};margin-block:.5em .8em}
${root} ul{list-style-type:${v["list.marker"]}}
${root} ol{list-style-type:${v["list.number"]}}
${root} li{margin:0 0 ${u("list.gap")}!important}
${root} li li{list-style-type:revert}
${root} :is(blockquote,aside.vn-side-note){
 margin:1em 0;background:var(--vn-quote);border-inline-start:${u("quote.rule")} solid var(--m-accent);padding:${u("quote.padding")};color:var(--m-ink)
}
${root} blockquote p:last-child{margin:0!important}
${root} pre{
 font:${u("code.size")}/${v["code.lineHeight"]} ${t.mono}!important;white-space:${v["code.wrap"] === false ? "pre" : "pre-wrap"}!important;hyphens:none;
 overflow-wrap:anywhere;background:var(--vn-code)!important;padding:${u("code.padding")}!important;border-radius:${u("graphic.radius")}!important;
 break-inside:auto;overflow:${v["code.wrap"] === false ? "auto" : "visible"};tab-size:4;text-align:left
}
${root} code{font-family:${t.mono};font-size:${u("code.size")};hyphens:none}
${root} pre.vn-numbered-code{padding:${u("code.padding")}!important;text-indent:0!important}
${root} .vn-numbered-code code{display:block;font-size:${u("code.size")}!important;line-height:${v["code.lineHeight"]}!important;white-space:inherit}
${root} .vn-code-line{display:block;position:relative;min-height:${v["code.lineHeight"]}em;line-height:inherit;padding-inline-start:4.3em}
${root} .vn-code-line:before{content:attr(data-line);position:absolute;inset-inline-start:0;width:3.1em;text-align:right;color:var(--vn-muted);user-select:none;white-space:pre;font-weight:400}
${root} :is(.hljs-keyword,.hljs-title,.hljs-attr){color:var(--vn-info);font-weight:${v["type.weight.strong"]}}
${root} :is(.hljs-string,.hljs-literal){color:var(--vn-success)}
${root} :is(.hljs-number,.hljs-type){color:var(--vn-warning)}
${root} .hljs-comment{color:var(--vn-muted)}
${root} .hljs-deletion{color:var(--vn-error)}
${root} :is(figure,table){margin:${u("space.figure.block")} 0!important;max-width:100%}
${root} img{max-width:100%;height:auto;object-fit:contain}
${root} figure{break-inside:avoid;min-width:0;text-align:${v["figure.align"]}}
${root} figure>img{display:block;max-width:${v["figure.width"] + "%"}!important;margin-inline:${v["figure.align"] === "left" ? "0 auto" : v["figure.align"] === "right" ? "auto 0" : "auto"}}
${root} figure[data-vn-align=left]>img{margin-inline:0 auto}
${root} figure[data-vn-align=right]>img{margin-inline:auto 0}
${root} figure[data-vn-align=center]>img{margin-inline:auto}
${root} figure>svg{display:block;margin-inline:auto;max-width:100%}
${root} :is(caption,figcaption,figcaption span,.m-source){font:${u("type.size.caption")}/1.5 ${t.sans}!important;color:var(--m-ink);font-variant-numeric:tabular-nums}
${root} :is(caption,figcaption){margin:${u("figure.caption.gap")} 0;break-after:avoid;text-align:${v["figure.caption.align"]}}
${root} figure>:not(:first-child):is(figcaption,.m-source){break-before:avoid;break-after:auto}
${root} .m-source{display:block;color:var(--vn-muted)}
${root} .m-chart figcaption{display:flex;align-items:baseline;flex-wrap:wrap;gap:.5em}
${root} .m-chart figcaption span:last-child{margin-inline-start:auto}
${root} .m-chart svg{max-height:none!important;height:auto;width:100%}
${root} table{
 width:100%;border-collapse:collapse;border-block:${u("graphic.stroke.normal")} solid var(--m-ink)!important;break-inside:auto;
 font-size:${u("table.fontSize")}!important;line-height:1.5!important
}
${root} :is(th,td){padding:${u("table.cellPadding")}!important;text-align:left;vertical-align:top;
 font-size:inherit!important;font-variant-numeric:tabular-nums;line-height:1.5;overflow-wrap:anywhere;
 border-bottom:${variant === "three-line" ? "none" : rule + " solid var(--m-rule)"}!important}
${root} th{font-family:${t.sans}!important;color:var(--m-ink)!important;font-weight:${v["table.header.weight"]}!important;
 border-bottom:${rule} solid var(--m-ink)!important;background:${variant === "three-line" ? "transparent" : "var(--m-wash)"}!important}
${variant === "tinted" ? root + " tbody tr:nth-child(even){background:var(--m-wash)}" : ""}
${root} thead{display:${v["table.repeatHeader"] === false ? "table-row-group" : "table-header-group"};break-after:avoid}
${root} tr{break-inside:avoid}
${root} :is(eqn,eq,.vn-equation){max-width:100%;min-width:0;break-inside:avoid}
${root} .vn-equation{margin-block:${u("math.block.gap")}}
${root} .vn-equation-number{order:${v["math.number.align"] === "left" ? -1 : 1};white-space:nowrap;font-variant-numeric:tabular-nums}
${root} .katex-display{margin:0}
${root} .katex-display>.katex{white-space:normal;text-align:${v["math.display.align"]}}
${root} .katex{font-size:${v["math.size"]}em;hyphens:none}
${root} .katex svg{height:inherit!important;min-height:0!important;max-height:none!important;width:100%!important;fill:currentColor!important;stroke:currentColor!important}
${root} .katex svg path{stroke:none!important}
${root} [data-vn-width=full]{column-span:all;clear:both}
${root} figure[data-vn-width=full]>img.p1-asset-image{width:100%;height:auto;max-height:${print ? "145mm" : "none"}!important;object-fit:contain}
${root} figure:is([data-vn-wrap=left],[data-vn-wrap=right]){width:42%;float:left;margin:0 1em .6em 0!important}
${root} figure[data-vn-wrap=right]{float:right;margin:0 0 .6em 1em!important}
${root} .vn-columns{column-count:var(--vn-columns);column-gap:${print ? tokens.spacing.columnMm + "mm" : "1.5em"}}
${root} .vn-group{clear:both}
${root} .vn-keep{break-inside:avoid}
${root} .vn-break{break-before:page}
${root} p.vn-reference{font-size:${u("bibliography.size")}!important;padding-left:${u("bibliography.indent")};text-indent:-${u("bibliography.indent")};margin:0 0 ${u("bibliography.gap")}!important}
${root} :is(.footnotes p,.footnotes li,.vn-endnote,.vn-term){font-size:${u("note.size")}!important;line-height:${v["note.lineHeight"]}!important;margin:0 0 ${u("note.gap")}!important}
${foundationCSS(root,tokens,print)}
${root} hr{border:none;border-top:${u("graphic.stroke.thin")} solid var(--m-rule)}
`;
}
// The calibrated focus and touch geometry is shared by both HTML paths.
// The raw HTML adapter scopes it to the opted-in reading canvas.
export function readingControlsCSS(root, v) {
  return `
${root} :focus-visible{outline:${v["interaction.focus"]}px solid var(--m-accent,var(--accent));outline-offset:4px}
${root} ::selection{background:${v["color.selected"]};color:var(--m-ink,var(--ink))}
${root} :is(button,input,select){min-height:${v["interaction.target"]}px;min-width:${v["interaction.target"]}px;accent-color:var(--scene-accent,var(--m-accent,var(--accent)));touch-action:manipulation}
${root} :disabled{color:${v["color.disabled"]};cursor:not-allowed}
${root} :is([data-stage],[data-vn-timeline]){max-width:100%;width:100%;display:grid;place-items:center;min-height:${v["interaction.container.minHeight"]}px;aspect-ratio:${v["interaction.container.ratio"].replace(":", " / ")}}
${root} [data-vn-scene] [data-stage]:has(>svg[width="365"]){aspect-ratio:auto}
${root} :is([data-vn-scene],[data-vn-timeline]){box-shadow:${v["graphic.shadow"] ? "0 8px 24px #09142618" : "none"}}
${root} :is([data-vn-scene],[role=group]) :is(label,div:has(>button)){gap:${v["interaction.controls.gap"]}px!important}
${root} output{overflow-wrap:anywhere}`;
}
// An embedded declaration shares the article's type and figure rules, but
// must never replace the surrounding HTML document's margins or colours.
export function embeddedComponentCSS(tokens) {
  const { color: c, semantic: v } = tokens;
  const root = ".vn-embedded-case";
  return `
${root}{
  --m-bg:${c.background};--m-ink:${c.text};--m-accent:${c.accent};--m-rule:${c.rule};--m-wash:${c.wash};
  background:var(--m-bg);max-width:100%;min-width:0;overflow-x:auto;
}
${root},${root} *{box-sizing:border-box}
${proseCSS(tokens, false, root)}
${root} figure{margin-inline:0}
${root} :is(figure>svg,.m-diagram>svg,[data-vn-timeline] svg){width:100%;height:auto}
${root} :is([data-vn-scene],[data-vn-timeline]){max-width:100%;text-align:left}
${root} .vn-narrow-plot{display:none}
@media(max-width:${v["flow.breakpoint.tablet"] - 1}px){
  ${root} :is(table,.m-chart,.m-diagram){display:block;overflow-x:auto}
  ${root} .m-chart:has(.vn-narrow-plot)>svg{display:none}
  ${root} .vn-narrow-plot{display:block}
}`;
}

export function articleCSS(design) {
  if (!design?.tokens) return "";
  const { color: c, semantic: v } = design.tokens;
  const { measurePx, visualPx } = design.layout;
  const tablet = v["flow.breakpoint.tablet"],
    desktop = v["flow.breakpoint.desktop"];
  const paired = design.layout.id === "infographic";
  const dark =
    "--m-bg:#15212c;--m-ink:#e3ecf4;--m-accent:#92cafe;--m-rule:#435262;--m-wash:#213544;--vn-muted:#b8c7d7;--vn-info:#92cafe;--vn-warning:#fbd57b;--vn-success:#87e2ba;--vn-error:#ffac9b";
  const light =
    "--m-bg:#fff;--m-ink:#202832;--m-accent:#205a91;--m-rule:#dce1e8;--m-wash:#edf2f7;--vn-muted:#566575;--vn-info:#205a91;--vn-warning:#9a6820;--vn-success:#25805c;--vn-error:#b42318";
  const scheme = (target) =>
    `html,html main.vn-article{${target === "dark" ? dark : light};--vn-heading:var(--m-accent);--vn-code:var(--m-wash);--vn-quote:var(--m-wash);color-scheme:${target}}`;
  const mode = v["flow.scheme"];
  return `
:root{--m-bg:${c.background};--m-ink:${c.text};--m-accent:${c.accent};--m-rule:${c.rule};--m-wash:${c.wash};
  --vn-reading-width:${measurePx}px;--vn-visual-width:${visualPx}px;--vn-gutter:${v["flow.padding.desktop"]}px}
body{background:var(--m-bg);color:var(--m-ink);margin:0}
main.vn-article{box-sizing:content-box;max-width:var(--vn-reading-width);margin:auto;padding:clamp(1.25rem,6vw,4.5rem) var(--vn-gutter);min-width:0}
main.vn-article *{box-sizing:border-box}
main.vn-article :is(h1,h2,h3,h4,h5,h6,[id]){scroll-margin-block:3rem}
main.vn-article :is(h1,h2,h3,h4):first-child{margin-top:0!important}
main.vn-article .m-paper-body>:is(p,ul,ol,blockquote){max-width:${v["type.measure"]}ch}
main.vn-article .m-paper-body>header{column-span:all;border-bottom:1px solid var(--m-rule);padding-bottom:1.35em}
main.vn-article .vn-index{column-span:all;border-block:1px solid var(--m-rule);padding:.6em 0;margin:1.5em 0}
main.vn-article summary{cursor:pointer}
main.vn-article .vn-index a{display:block;padding:.25em}
main.vn-article footer{margin-top:3rem;padding-block:1em;border-top:1px solid var(--m-rule);color:var(--vn-muted)}
${readingControlsCSS("main.vn-article", v)}
main.vn-article :is(.katex-display,eqn){overflow-x:auto;overflow-y:hidden;padding-block:.2em}
main.vn-article :is(figure>svg,.m-diagram>svg,[data-vn-timeline] svg){width:100%;height:auto}
main.vn-article :is([data-vn-scene],[data-vn-timeline]){text-align:left;max-width:100%;border-radius:${v["graphic.radius"]}px}
main.vn-article [data-vn-scene]>div:last-child{padding:${v["space.component.inner"]}px!important}
main.vn-article .vn-side-note{float:right;max-width:33%;margin-left:1.2em!important}
main.vn-article .vn-reading{font-weight:700;font-variant-numeric:tabular-nums;color:var(--m-accent);padding-inline:.18em;border-bottom:1px dotted currentColor}
main.vn-article .vn-narrow-plot{display:none}
main.vn-article .vn-narrow-plot svg{width:100%;height:auto;display:block}
main.vn-article .footnotes{clear:both;border-top:${v["note.rule"]}px solid var(--m-rule);padding-top:1em}
@media(min-width:${measurePx + 80}px){
 main.vn-article .m-paper-body>[data-vn-width=full]{width:min(var(--vn-visual-width),calc(100vw - 5rem));max-width:none;
 margin-inline:calc((100% - min(var(--vn-visual-width),100vw - 5rem))/2)!important}
}
@media(max-width:${desktop - 1}px){:root{--vn-gutter:${v["flow.padding.tablet"]}px}}
@media(max-width:${tablet - 1}px){
 :root{--vn-gutter:${v["flow.padding.mobile"]}px}
 main.vn-article .vn-side-note,main.vn-article figure[data-vn-wrap]{float:none!important;width:auto!important;max-width:none;margin-inline:0!important}
 main.vn-article .vn-columns{column-count:1!important}
 main.vn-article table{display:block;overflow:auto}
 main.vn-article :is(.m-chart,.m-diagram){overflow-x:auto}
 main.vn-article .m-diagram>svg{min-width:490px}
 main.vn-article .m-chart:has(.vn-narrow-plot)>svg{display:none}
 main.vn-article .vn-narrow-plot{display:block}
}
${proseCSS(design.tokens, false)}
${mode === "auto" ? "@media(prefers-color-scheme:" + (c.dark ? "light" : "dark") + "){" + scheme(c.dark ? "light" : "dark") + "}" : mode === "theme" || c.dark === (mode === "dark") ? "" : scheme(mode)}
${
  v["nav.progress"]
    ? `@supports (animation-timeline:scroll()){
 @keyframes vn-read{from{transform:scaleX(0)}to{transform:scaleX(1)}}
 body:before{content:"";position:fixed;inset:0 0 auto;height:3px;z-index:2;pointer-events:none;background:var(--m-accent);transform-origin:left;animation:vn-read linear both;animation-timeline:scroll(root block)}
}`
    : ""
}
@media(min-width:${desktop}px){main.vn-article .m-paper-body{column-count:${v["flow.columns"]};column-gap:calc(var(--vn-gutter) * 1.25)}}
@media print{
 @page{margin:18mm}
 ${scheme("light")}
 body:before,main.vn-article [data-vn-scene] :is(button,input,label),main.vn-article .vn-composition :is([data-tools],canvas){display:none!important}
 main.vn-article .vn-composition [data-frame]>svg{display:block!important}
 main.vn-article{max-width:none;padding:0}
 main.vn-article .m-paper-body>[data-vn-width=full]{width:auto!important;margin-inline:0!important}
 main.vn-article pre{white-space:pre-wrap;overflow:visible}
 main.vn-article table{display:table;overflow:visible}
 main.vn-article :is(.m-diagram,.m-chart,eqn,.katex-display){overflow:visible}
 main.vn-article .m-diagram>svg{min-width:0}
 main.vn-article [data-stage]{aspect-ratio:auto;min-height:0}
}
${
  paired
    ? `
@media(min-width:${tablet}px){
  main.vn-article .m-paper-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:2rem;align-items:start}
  main.vn-article .m-paper-body>*{grid-column:1/-1;min-width:0}
  main.vn-article .m-paper-body>figure[data-vn-width=column]{grid-column:auto}
  main.vn-article .m-paper-body>figure[data-vn-width=column]:not(figure[data-vn-width=column]+figure):not(:has(+figure[data-vn-width=column])){grid-column:1/-1}
  main.vn-article .m-paper-body>:is(p,ul,ol,blockquote){max-width:${v["type.measure"]}ch}
  main.vn-article .m-paper-body>.m-chart[data-vn-width=column]:has(.vn-narrow-plot)>svg{display:none}
  main.vn-article .m-paper-body>.m-chart[data-vn-width=column] .vn-narrow-plot{display:block;max-width:420px;margin:auto}
}`
    : ""
}`;
}

export function paperCSS(design, { cover = false } = {}) {
  if (!design?.tokens) return "";
  const { color, spacing, semantic: v } = design.tokens,
    { top, right, bottom, left } = design.layout.marginMm;
  const root = "html body main.m-doc-stack article.m-paper[data-mature-style]";
  return `
@page{size:${design.layout.widthMm}mm ${design.layout.heightMm}mm;margin:${top}mm ${right}mm ${bottom}mm ${left}mm;background:${color.background}}
html,body{background:${color.background}!important}
.m-doc-stack{zoom:1;width:${design.layout.safeAreaMm.width}mm}
${root}{
  box-sizing:border-box;display:block!important;break-after:page;
  padding:0!important;min-width:0!important;max-width:100%!important;border:0!important;outline:none!important;
  width:100%!important;min-height:0!important;border-top:0!important
}
${root}:last-child{break-after:auto}
${root} :is(.m-brand,.m-paper-kicker,.m-foot){display:none!important}
${root} .m-paper-title{padding:0 0 ${v["space.component.inner"]}pt;margin:0 0 ${v["space.figure.block"]}pt;break-after:avoid;border-bottom:${v["graphic.stroke.normal"]}pt solid var(--m-accent)}
${root} .m-paper-title:empty{display:none}
/* A journal opens on the article. Only split the abstract when the author
   supplies a keyword index, with no fixed heights for multilingual metadata. */
${root}.m-layout-journal .m-paper-title:has(.vn-abstract):has(.vn-keywords){
  display:grid;grid-template-columns:minmax(0,23fr) minmax(0,77fr);column-gap:5.5mm;border-top:1.8pt solid var(--m-accent);
  padding-top:9pt;padding-bottom:9pt;border-bottom:.8pt solid var(--m-accent)}
${root}.m-layout-journal .m-paper-title>:is(h1,.vn-byline,.vn-subtitle){grid-column:1/-1}
${root}.m-layout-journal .m-paper-title>h1{font-family:"Noto Serif CJK SC",serif;letter-spacing:-.024em}
${root}.m-layout-journal .m-paper-title>.vn-subtitle{color:var(--m-accent)}
${root}.m-layout-journal .m-paper-title:has(.vn-keywords)>.vn-abstract{grid-column:2;order:2;margin:7pt 0 0;padding:0;background:none;border:none;line-height:1.5;text-align:justify}
${root}.m-layout-journal .m-paper-title:has(.vn-abstract)>.vn-keywords{grid-column:1;order:1;margin:7pt 0 0;line-height:1.8}
${root}.m-layout-journal .m-paper-title:has(.vn-keywords)>.vn-abstract::before,
${root}.m-layout-journal .m-paper-title:has(.vn-abstract)>.vn-keywords::before{
  display:block;padding:5pt 0 3pt;border-top:.65pt solid var(--m-accent);color:var(--m-accent);
  font:700 8.7pt/1.3 "Noto Sans CJK SC",sans-serif;letter-spacing:.13em}
${root}.m-layout-journal .m-paper-title:has(.vn-abstract)>.vn-keywords>span{display:block}
${root}.m-layout-journal .m-paper-title:has(.vn-abstract)>.vn-keywords>.vn-keyword-sep{display:none}
${root}.m-layout-journal .m-paper-title:has(.vn-keywords)>.vn-abstract::before{content:"ABSTRACT"}
${root}.m-layout-journal .m-paper-title:has(.vn-abstract)>.vn-keywords::before{content:"KEYWORDS"}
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
${root} .m-paper-body>h2:first-child{margin-top:0!important}
${root} .m-paper-body.m-columns>:is(figure,table,.vn-full)+h2{margin-top:${v["space.heading.after"]}pt!important}
${root} .m-paper-body>h2:not(:first-child){break-before:${v["paper.chapter.start"] === "page" ? "page" : "auto"}}
${root}.m-layout-cover:has(.vn-frontispiece) .m-paper-title{padding-top:1.7em;border-block:0;margin-bottom:1.6em}
${root}.m-layout-cover:has(.vn-frontispiece) .vn-byline{margin-top:1.65em;padding-top:1em;border-top:${v["graphic.stroke.thin"]}pt solid var(--m-rule);font-weight:${v["type.weight.medium"]}}
${root}.m-layout-cover:has(.vn-frontispiece) .vn-subtitle{font-family:${design.tokens.typography.sans};color:var(--m-accent);margin-top:.85em}
${root}.m-layout-cover:has(.vn-frontispiece) .vn-panel-name{border-top:${v["graphic.stroke.thin"]}pt solid var(--m-rule);padding-top:.85em;color:var(--vn-muted);margin-top:1.3em}
${root} .vn-frontispiece{break-inside:avoid;column-span:all}
${root}.m-layout-cover:has(.vn-frontispiece) .m-paper-body>p{font-family:${design.tokens.typography.sans};font-size:${v["type.size.caption"]}pt!important;color:var(--vn-muted)}
${root} .vn-section-number{color:var(--m-accent);font-family:${design.tokens.typography.sans};font-variant-numeric:tabular-nums}
${root}.vn-cover{padding-top:${Math.round(design.layout.safeAreaMm.height * 0.23)}mm!important}
${root}.vn-cover h1{font-size:${Math.min(54, v["type.size.title"] * 1.32)}pt!important}
${root}.vn-cover .m-paper-title{border-bottom:0;border-top:${v["graphic.stroke.strong"]}pt solid var(--m-accent);padding-top:12pt}
${root}.vn-cover .vn-byline{margin-top:2em;font-size:${v["type.size.body"]}pt!important}
${root} .m-paper-body>figure>img{max-height:${Math.min(165, design.layout.safeAreaMm.height * 0.72)}mm!important}
${
  cover
    ? `
@page :first{background:#173b34}
html,body{background:transparent!important}
${root}.m-layout-book-cover{padding-top:40mm!important}
${root}.m-layout-book-cover h1{font-size:36pt!important}
`
    : ""
}
`;
}
