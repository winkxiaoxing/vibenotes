import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import { config, fail, hash, textField } from "./utils.js";
import {
  properties,
  resolveDesign,
  defaultTheme,
  defaultLayout,
} from "../render/design.js";

export const version = "2.0.0";
export const isArticle = (n) =>
  n.type === "html" && n.renderConfig?.syntax === "markdown";
export const outputs = (n) => (isArticle(n) ? ["html", "vnote"] : [n.type]);
const marker = "<!-- vn:effective -->";
const end = "<!-- /vn:effective -->";
const skillSet = [
  "vibenotes-design",
  "document-design",
  "writing",
  "visual-review",
  "illustration",
  "data-visualization",
];
export function skillsFor(n) {
  return [
    ...skillSet,
    ...(n.type === "pptx" ? ["presentation"] : []),
    ...(n.type === "html" ? ["interaction"] : []),
  ];
}
export function designDefaults(c, type) {
  if (c.designVersion || c.publicationStyle) return config(c);
  const {
    accent,
    background,
    text,
    font,
    columns,
    appearance,
    originalAppearance,
    ...base
  } = c;
  return config({
    ...base,
    designVersion: version,
    themeId: defaultTheme(c, type),
    layoutId: defaultLayout(c, type),
    mode: type === "html" && c.syntax !== "markdown" ? "creative" : "standard",
    ...(type === "pdf"
      ? { numbering: c.numbering ?? { figures: true, tables: true } }
      : {}),
  });
}
export function inheritConfig(defaults, patch) {
  if (patch === undefined) return structuredClone(defaults);
  const candidate = { ...defaults, ...patch };
  // Fixed manuscript profiles own their page geometry and numbering. A client
  // may send a minimal patch or echo an unchanged copy of the template. Never
  // silently discard an override authored by the client.
  const switchingPaper = patch?.publicationStyle && !defaults.publicationStyle;
  for (const key of [
    "chrome",
    "numbering",
    "html",
    "overrides",
    "templateOverrides",
  ]) {
    const value = patch?.[key];
    if (
      switchingPaper &&
      (key === "overrides" || key === "templateOverrides") &&
      (value === undefined ||
        isDeepStrictEqual(value, defaults[key]) ||
        isDeepStrictEqual(value, {}))
    ) {
      delete candidate[key];
      continue;
    }
    if (
      !defaults[key] ||
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    )
      continue;
    candidate[key] = { ...defaults[key], ...value };
    if (key === "chrome")
      for (const edge of ["header", "footer", "pageNumbers"])
        if (
          value[edge] &&
          typeof value[edge] === "object" &&
          !Array.isArray(value[edge])
        )
          candidate[key][edge] = { ...defaults.chrome[edge], ...value[edge] };
  }
  const merged = config(candidate);
  if (defaults.designVersion && !merged.designVersion)
    fail("DESIGN_DOWNGRADE", "模板必须保留有效的设计版本", 422);
  return merged;
}
const enabled = (v) => (v ? "开" : "关");
function describePage(d, n) {
  const { layout, tokens, config } = d;
  if (n.type === "pdf") {
    const { top, right, bottom, left } = layout.marginMm;
    return `纸面 ${layout.size} · ${layout.widthMm} × ${layout.heightMm} mm · 上右下左边距 ${[top, right, bottom, left].join(" / ")} mm · 正文 ${tokens.typography.bodyPt} pt · ${config.columns} 栏 · 自然分页，表头重复，标题随文。`;
  }
  if (n.type === "pptx")
    return `${layout.aspect} 画布 · ${layout.widthIn} × ${layout.heightIn} in · 正文 ${tokens.typography.slideBodyPt} pt · 以单页结论组织，超长内容续页。`;
  if (layout.id === "infographic")
    return "并排呈现相邻图版，窄屏顺序阅读。layout.width 为 full 时通栏显示。";
  return isArticle(n)
    ? `响应式连续阅读，正文 / 宽幅 ${layout.measurePx} / ${layout.visualPx} px，按需挂载场景。`
    : "隔离 HTML · " +
        (config.html?.mode === "pages" ? "按章节翻页" : "连续阅读");
}
function describeChrome(flat) {
  const { header, footer, pageNumbers, showOnFirstPage } = flat.chrome ?? {};
  const edge = (v) =>
    v?.enabled
      ? [v.left, v.center, v.right].filter(Boolean).join(" / ") || "开"
      : "关";
  return [
    ...(flat.chrome
      ? [
          `- 页眉 ${edge(header)} · 页脚 ${edge(footer)} · 页码 ${enabled(pageNumbers?.enabled)} · 首页显示 ${enabled(showOnFirstPage)}`,
        ]
      : []),
    ...(flat.numbering
      ? [
          `- 自动编号 · 章节 ${enabled(flat.numbering.headings)} · 插图 ${enabled(flat.numbering.figures)} · 表格 ${enabled(flat.numbering.tables)}`,
        ]
      : []),
  ];
}
export function guidance(format) {
  if (!format.includes(marker)) return format;
  if (
    !format.startsWith(marker) ||
    !format.includes(end) ||
    format.split(marker).length !== 2
  )
    fail(
      "FORMAT_REGION",
      "有效配置区域不完整，请恢复格式规范并仅编辑专业指导。",
      422,
    );
  return format.slice(format.indexOf(end) + end.length).replace(/^\n{1,2}/, "");
}
export function effectiveFormat(n) {
  const c = n.renderConfig;
  if (!c.designVersion) return n.format;
  const d = resolveDesign(c, n.type),
    flat = d.config;
  const t = n.templateId || n.id,
    tv = n.templateVersion || n.version;
  const guide = guidance(n.format);
  if (!d.tokens)
    return [
      marker,
      "## 有效设计配置（自动生成）",
      "论文兼容排版 " +
        c.publicationStyle +
        "，按原版纸面约束和编号出版。取消论文版式可重新应用 V2 主题。",
      end,
      "",
      guide,
    ].join("\n");
  const generated = [
    marker,
    "## 有效设计配置（自动生成，请在渲染设置中修改）",
    "",
    "- 模板 " +
      (tv ? t + " @ " + tv : "自由文档") +
      " · " +
      outputs(n).join(" / ").toUpperCase() +
      " · " +
      d.mode,
    "- 主题 " +
      d.theme.id +
      " @ " +
      d.theme.version +
      " · 布局 " +
      d.layout.id +
      " @ " +
      d.layout.version,
    "- 字体 " +
      (flat.font === "serif" ? "衬线" : "无衬线") +
      " · 正文 " +
      flat.text +
      " · 背景 " +
      flat.background +
      " · 强调 " +
      flat.accent,
    "- " + describePage(d, n),
    ...describeChrome(flat),
    ...(d.target === "html"
      ? []
      : [
          `- 正文 ${d.tokens.semantic["type.size.body"]} ${properties["type.size.body"].units[d.target]} · 行高 ${d.tokens.semantic["type.lineHeight.body"]} · 密度 ${d.tokens.semantic["space.density"]} · 表格 ${d.tokens.table.variant}`,
        ]),
    ...Object.keys(d.sources)
      .filter((k) => ["template", "document"].includes(d.sources[k]))
      .map(
        (k) =>
          "- " +
          (d.sources[k] === "template" ? "模板" : "当前 Note") +
          " · " +
          properties[k].name +
          " (" +
          k +
          ") " +
          JSON.stringify(d.tokens.semantic[k]).replaceAll("<", "&lt;") +
          " " +
          properties[k].units[d.target],
      ),
    "- 完整属性及范围见 GET /api/design/properties?target=" +
      d.target +
      "，当前值及来源见 design_resolve。使用 design_patch 预检，获授权后保存；reset 恢复继承。",
    n.type === "html" && !isArticle(n)
      ? "- HTML 在隔离环境运行，遵循主题变量，仅使用获准的项目资源。"
      : "- 正文以语义标记和组件数据为主，禁止覆盖全局版式或插入活动代码。",
    "- 按需读取 " + skillsFor(n).join("、") + "。",
    end,
    "",
    guide,
  ].join("\n");
  return textField(generated);
}
export function templateDelta(
  note,
  t,
  { assetChanges = [], renamedAssets = {} } = {},
) {
  if (note.type !== t.type || isArticle(note) !== isArticle(t))
    fail("TEMPLATE_INCOMPATIBLE", "模板的输出类型或正文语言不兼容", 422);
  const next = {
    ...note,
    templateId: t.id,
    templateVersion: t.version,
    renderConfig: t.renderConfig,
    format: t.format,
  };
  next.format = effectiveFormat(next);
  const snapshot = (x) => ({
    templateId: x.templateId,
    templateVersion: x.templateVersion,
    format: x.format,
    renderConfig: x.renderConfig,
  });
  const before = resolveDesign(note.renderConfig, note.type);
  const after = resolveDesign(next.renderConfig, next.type);
  const changes = [];
  function compare(path, oldValue, newValue) {
    if (JSON.stringify(oldValue) === JSON.stringify(newValue)) return;
    const isMap = (v) => v && typeof v === "object" && !Array.isArray(v);
    if (isMap(oldValue) || isMap(newValue)) {
      const left = isMap(oldValue) ? oldValue : {},
        right = isMap(newValue) ? newValue : {};
      for (const k of new Set([...Object.keys(left), ...Object.keys(right)]))
        compare(path ? path + "." + k : k, left[k], right[k]);
    } else
      changes.push({
        field: path,
        before: oldValue ?? null,
        after: newValue ?? null,
      });
  }
  compare("", before.config, after.config);
  const change = {
    changes,
    assetChanges,
    renamedAssets,
    previousVersion: before.version,
    nextVersion: after.version,
    removedOverrides: Object.keys(note.renderConfig).filter(
      (k) => !Object.hasOwn(next.renderConfig, k),
    ),
    diagnostics: [...before.diagnostics, ...after.diagnostics],
    affectsPagination: changes.some(({ field }) =>
      /^(layoutId|font|themeId|columns|chrome|publicationStyle|overrides|templateOverrides|designVersion)/.test(
        field,
      ),
    ),
    from: snapshot(note),
    to: snapshot(next),
    preserved: ["content", "instructions", "assets"],
    message:
      "仅替换格式指导和设计契约，并补齐新契约引用的模板资源。保留正文、任务说明与已有项目资产，可通过历史版本回滚。",
  };
  return { ...change, digest: hash(JSON.stringify(change)) };
}

const guideSpec = z.object({
  code: z.string().regex(/^[A-Z][0-9]{2}$/),
  section: z.enum(["writing", "learning", "delivery", "showcase"]),
  title: z.string().min(1).max(240),
  summary: z.string().min(1).max(2000),
  scenarios: z.array(z.string().min(1).max(240)).min(1).max(40),
  boundary: z.string().min(1).max(2000),
  recommendedFormat: z.enum(["pdf", "pptx", "vnote", "html"]),
  components: z.array(z.string().regex(/^C[0-9]{2}$/)).max(64),
  previousName: z.string().max(240).optional(),
  previousVersion: z.string().max(64).optional(),
});
const editorialMetadata = z.object({
  audience: z.string().max(2000).optional(),
  capabilities: z.array(z.string().max(500)).max(100).optional(),
  foundation: guideSpec.optional(),
  showcase: guideSpec.optional(),
});

// Retain only the public editorial fields. A portable copy never inherits
// built-in privileges, catalog placement, or the source template's identity.
export function templateMetadata(source) {
  const parsed = editorialMetadata.safeParse(source);
  if (!parsed.success)
    fail("TEMPLATE_INVALID", "模板定位、场景或能力说明无效", 422, {
      field: parsed.error.issues[0].path.join("."),
    });
  return parsed.data;
}

export const TemplateSpec = z.object({
  ...editorialMetadata.shape,
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().min(1),
  type: z.enum(["pdf", "pptx", "html"]),
  targets: z.array(z.enum(["pdf", "pptx", "html", "vnote"])).nonempty(),
  starter: z.string(),
  example: z.string(),
  instructions: z.string().min(1),
  format: z.string().min(1),
  renderConfig: z.record(z.string(), z.unknown()),
});
export function templateContract(t) {
  const v = { ...t, targets: outputs(t) };
  if (t.renderConfig.overrides) {
    const { overrides, ...stored } = t.renderConfig;
    v.renderConfig = {
      ...stored,
      templateOverrides: { ...stored.templateOverrides, ...overrides },
    };
  }
  if (!t.instructions.trim())
    v.instructions =
      "为目标读者说明" +
      (t.description || t.name) +
      "。依次交代背景、关键证据、结论与局限，更新时保留真实来源，复核数值和引用。";
  if (!t.format.trim())
    v.format =
      "按语义标题分节，图表交代来源与单位，使用项目相对路径。生成后逐页检查。";
  v.format = effectiveFormat(v);
  if (!TemplateSpec.safeParse(v).success)
    fail("TEMPLATE_INVALID", "模板缺少有效的创作契约", 422, {
      templateId: t.id,
    });
  return v;
}

// Only the per-Note layer is mutable through the scoped authoring API.
// Keep the copied template layer intact so a reset never consults a newer template.
export function changeDesign(note, { set = {}, reset = [] }) {
  const base = note.renderConfig;
  if (!base.designVersion)
    fail("DESIGN_VERSION", "旧文稿须先由工作台选择版本化设计", 422);
  if (
    !set ||
    typeof set !== "object" ||
    Array.isArray(set) ||
    (reset !== "all" &&
      (!Array.isArray(reset) || reset.some((k) => typeof k !== "string")))
  )
    fail(
      "DESIGN_OVERRIDE",
      "set 应为键值对象，reset 应为属性名数组或 all",
      422,
    );
  const overrides = reset === "all" ? {} : { ...base.overrides };
  if (reset !== "all")
    for (const key of reset) {
      if (!Object.hasOwn(properties, key))
        fail("DESIGN_UNKNOWN", "未注册的属性 " + key, 422, {
          field: key,
          file: "render.json",
        });
      if (Object.hasOwn(set, key))
        fail("DESIGN_CONFLICT", "不能同时设置和恢复 " + key, 422, {
          field: key,
          file: "render.json",
        });
      delete overrides[key];
    }
  const result = { ...base, overrides: { ...overrides, ...set } };
  if (!Object.keys(result.overrides).length) delete result.overrides;
  const next = { ...note, renderConfig: config(result) };
  next.format = effectiveFormat(next);
  return next;
}
