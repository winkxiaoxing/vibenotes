import { z } from "zod";
import { config, fail, hash, textField } from "./utils.js";
import {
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
  const merged = config({ ...defaults, ...patch });
  if (defaults.designVersion && !merged.designVersion)
    fail("DESIGN_DOWNGRADE", "模板必须保留有效的设计版本", 422);
  return merged;
}
const enabled = (v) => (v ? "开" : "关");
function describePage(d, n) {
  const { layout, tokens, config } = d;
  if (n.type === "pdf") {
    const { top, right, bottom, left } = layout.marginMm;
    return `纸面 ${layout.size} · 上右下左边距 ${[top, right, bottom, left].join(" / ")} mm · 正文 ${tokens.typography.bodyPt} pt · ${config.columns} 栏 · 自然分页，表头重复，标题随文。`;
  }
  if (n.type === "pptx")
    return `16∶9 画布 · 正文 ${tokens.typography.slideBodyPt} pt · 以单页结论组织，超长内容续页。`;
  if (layout.id === "infographic")
    return "并排呈现相邻图版，窄屏顺序阅读。layout.width 为 full 时通栏显示。";
  return isArticle(n)
    ? "响应式连续阅读，按需挂载场景。"
    : "隔离 HTML · " +
        (config.html?.mode === "pages" ? "按章节翻页" : "连续阅读");
}
function describeChrome(flat) {
  const { header, footer, pageNumbers, showOnFirstPage } = flat.chrome ?? {};
  const edge = (v) =>
    v?.enabled ? [v.left, v.right].filter(Boolean).join(" / ") || "开" : "关";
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
      /^(layoutId|font|themeId|columns|chrome|publicationStyle|designVersion)/.test(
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

export const TemplateSpec = z.object({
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
