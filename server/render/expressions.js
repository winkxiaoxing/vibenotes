import { mix } from "./theme.js";
// S06. Library examples stay in the catalog. Only these bounded data adapters
// can become document instances. Never execute snippet HTML or example code.
import { z } from "zod";
import katex from "katex";
import { readComponentCatalog } from "../component-catalog.js";
import { escape, fail, hash } from "../core/utils.js";
import { chartSpec, chartTypes, chartFigure, chartSVG } from "./charts.js";
import { tableSpec, tableMarkup } from "./tables.js";
import { motionSpec, motionOptions } from "../../shared/motion-spec.js";
import { publicationFigure } from "../../shared/motion-figure.js";
import { scenes } from "../../shared/motion.js";
import { sceneSchema, sceneMarkup } from "./scenes.js";
import { styleIds } from "../../shared/motion-styles.js";

const { families, byId } = await readComponentCatalog();
const all = ["pdf", "pptx", "html", "vnote"];
const version = "2.0.0";
const text = z.string().trim().min(1).max(2000);
const short = text.max(100);
const numeric = z.number().finite();
const labels = z.array(short).min(1).max(60);
const values = z.array(numeric).min(1).max(60);
const cell = z.union([z.string().max(2000), numeric]);
const source = z.string().regex(/^assets\/[^?#\\\x00-\x1f]{1,640}$/);
const chartData = z.strictObject({
  type: z.enum(chartTypes).optional(),
  title: text.max(200).optional(),
  unit: short.optional(),
  source: text.max(1000).optional(),
  rows: labels.optional(),
  labels: labels.optional(),
  values: z.union([values, z.array(values).min(1).max(60)]).optional(),
  series: z
    .array(z.strictObject({ name: short.max(80), values }))
    .min(1)
    .max(8)
    .optional(),
  points: z
    .array(z.tuple([numeric, numeric]))
    .min(1)
    .max(2000)
    .optional(),
  xLabel: short.optional(),
  yLabel: short.optional(),
});
const table = z.strictObject({
  headers: z.array(short).min(1).max(24),
  rows: z.array(z.array(cell).min(1).max(24)).min(1).max(299),
});
const adapters = {
  "chart-line": {
    kind: "chart",
    variants: ["line", ...chartTypes.filter((t) => t !== "line")],
    data: chartData,
  },
  "text-image": {
    kind: "image",
    variants: ["image"],
    data: z.strictObject({ alt: text.optional() }),
  },
  "text-math": {
    kind: "equation",
    variants: ["display"],
    data: z.strictObject({ tex: text.max(12000) }),
  },
  "text-headings": {
    kind: "text",
    variants: ["paragraph", "quote", "code"],
    data: z.strictObject({ text: text.max(16000) }),
  },
  "text-table": {
    kind: "table",
    variants: ["standard", "compact"],
    data: table,
  },
  "shared-metrics": {
    kind: "metrics",
    variants: ["metrics", "timeline"],
    data: z.strictObject({
      headers: z.array(short).length(3).optional(),
      items: z
        .array(z.strictObject({ label: short, value: cell, detail: short }))
        .min(1)
        .max(8),
    }),
  },
  "diagram-flow": {
    kind: "diagram",
    variants: ["mermaid"],
    data: z.strictObject({ mermaid: text.max(32000) }),
  },
  "pdf-toc": {
    kind: "toc",
    variants: ["toc"],
    targets: ["pdf", "html", "vnote"],
    data: z.strictObject({}),
  },
  "pdf-page": {
    kind: "layout",
    variants: ["article", "research", "research-wide", "journal", "book-cover"],
    targets: ["pdf"],
    data: z.strictObject({}),
  },
  "html-controls": {
    kind: "disclosure",
    variants: ["disclosure"],
    targets: ["html", "vnote"],
    data: z.strictObject({ summary: short, detail: text }),
  },
  "asset-scene": {
    kind: "scene",
    variants: ["vector", "arm"],
    data: z.record(z.string(), z.unknown()),
  },
};
for (const family of families.filter((f) => f.group === "advanced")) {
  const variants = [
    ...new Set(
      [family, ...family.variants]
        .map((r) => byId.get(r.id).motion)
        .filter(Boolean),
    ),
  ];
  adapters[family.id] = {
    kind: "motion",
    variants,
    data: z.strictObject({
      title: short.optional(),
      subtitle: text.max(140).optional(),
      unit: z.string().trim().max(100).optional(),
      items: z
        .array(
          z.strictObject({
            id: short.max(40),
            label: short.max(36),
            detail: short.max(70).optional(),
            shape: z.enum(["box", "plate", "cylinder"]).optional(),
            value: numeric.min(0.1).max(120).optional(),
            color: z
              .string()
              .regex(/^#[0-9a-f]{6}$/i)
              .optional(),
          }),
        )
        .min(1)
        .max(8)
        .optional(),
      links: z
        .array(
          z.strictObject({
            from: short,
            to: short,
            label: short.max(24).optional(),
          }),
        )
        .max(24)
        .optional(),
      parameters: z
        .record(
          z.string(),
          z.union([numeric, z.array(numeric), z.array(short)]),
        )
        .optional(),
      duration: numeric.min(1).max(12).optional(),
      fps: z.number().int().min(4).max(12).optional(),
    }),
  };
}
const mount = {
  id: "asset-scene",
  name: "场景挂载",
  description: "项目专属交互场景，支持向量和关节。",
  variants: [],
};
// Presets carry timing and scalar display parameters only. They never
// silently inject labels, model data, captions or measurements into a Note.
function motionPresets(examples, variants) {
  return examples.flatMap((id) => {
    const item = byId.get(id);
    const match = item.snippets.pdf?.match(/^```motion\s*\n([\s\S]*?)\n```/);
    if (!match) return [];
    const { style, parameters = {}, duration, fps } = JSON.parse(match[1]);
    if (!variants.includes(style)) return [];
    const scalar = Object.fromEntries(
      Object.entries(parameters).filter(([, v]) => Number.isFinite(v)),
    );
    return [
      {
        id,
        name: item.name,
        variant: style,
        parameters: scalar,
        ...(duration ? { duration } : {}),
        ...(fps ? { fps } : {}),
      },
    ];
  });
}
const definitions = new Map();
export const componentManifests = [...families, mount].map((family) => {
  const { id } = family,
    adapter = adapters[id];
  const { kind, variants, targets = all } = adapter;
  const examples =
    family === mount ? [] : [id, ...family.variants.map((v) => v.id)];
  const presets = kind === "motion" ? motionPresets(examples, variants) : [];
  const output = Object.fromEntries(
    targets.map((t) => [
      t,
      kind === "motion"
        ? t === "pdf"
          ? "snapshot"
          : t === "pptx"
            ? "gif"
            : "animation"
        : kind === "scene"
          ? t === "pdf" || t === "pptx"
            ? "snapshot"
            : "interactive"
          : kind === "disclosure"
            ? "interactive"
            : "static",
    ]),
  );
  const schema = z.strictObject({
    component: z.literal(id),
    version: z.enum([version, "2.0"]).optional(),
    id: z
      .string()
      .regex(/^[A-Za-z][\w.-]{0,79}$/)
      .optional(),
    variant: z.enum(variants).optional(),
    ...(presets.length
      ? { preset: z.enum(presets.map((p) => p.id)).optional() }
      : {}),
    ...(!["layout", "toc"].includes(kind)
      ? {
          data: adapter.data.optional(),
          source: source.optional(),
          caption: text.max(500).optional(),
          layout: z
            .strictObject({ width: z.enum(["full", "column"]) })
            .optional(),
          appearance: z
            .strictObject({ theme: z.literal("inherit") })
            .optional(),
        }
      : {}),
    ...(["motion", "scene", "disclosure"].includes(kind)
      ? { interaction: z.strictObject({ enabled: z.literal(true) }).optional() }
      : {}),
    output: z
      .strictObject(
        Object.fromEntries(
          Object.entries(output).map(([k, v]) => [k, z.literal(v).optional()]),
        ),
      )
      .optional(),
  });
  const manifest = {
    id,
    name: family.name,
    description: family.description,
    version,
    kind,
    variants,
    examples,
    presets,
    targets,
    output,
    theme: "inherit",
    ...(kind === "motion"
      ? {
          parameters: Object.fromEntries(
            variants.map((v) => [v, scenes.find((s) => s.id === v).parameter]),
          ),
        }
      : {}),
    capabilities:
      kind === "scene"
        ? ["L3", "L4", "L5"]
        : kind === "motion"
          ? ["L1"]
          : kind === "disclosure"
            ? ["L2"]
            : ["L0"],
    sizing: { width: ["column", "full"], maxWidth: "100%" },
    schema: z.toJSONSchema(schema),
  };
  definitions.set(id, { manifest, schema });
  return manifest;
});
definitions.get("asset-scene").manifest.schema.properties.data = sceneSchema;
const invalid = (message, details = {}) =>
  fail("COMPONENT_INVALID", message, 422, details);
function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    invalid((path.join(".") || "component") + " · " + message, {
      field: path.join("."),
    });
  }
  return result.data;
}
function findAsset(input, ref) {
  const a = input.assets.find(
    (a) => a.reference === ref || "assets/" + a.name === ref,
  );
  if (!a) fail("ASSET_MISSING", "找不到项目资产 " + ref, 422, { asset: ref });
  return a;
}
export function tokens(input) {
  const color = input.design?.tokens?.color,
    config = input.note.renderConfig;
  return {
    accent: color?.accent ?? config.accent,
    text: color?.text ?? config.text,
    background: color?.background ?? config.background,
  };
}
export function displayChart(chart, input) {
  const color = input.design?.tokens?.color;
  const dark = color?.dark ?? input.note.renderConfig.style === "meridian";
  const svg = chartSVG(chart, dark, color?.accent, input.design?.layout?.id);
  // Re-layout axes for narrow screens without client-side ECharts or CDN calls.
  const narrow =
    input.note.type === "html"
      ? '<div class="vn-narrow-plot">' +
        chartSVG(chart, dark, color?.accent, "mobile") +
        "</div>"
      : "";
  return chartFigure(chart, svg + narrow);
}
export async function resolveExpression(value, input) {
  const entry = definitions.get(value?.component);
  if (!entry)
    invalid(
      "未注册组件 " + String(value?.component) + "，请使用组件注册表主 ID",
    );
  const instance = parse(entry.schema, value);
  const { kind, targets, variants } = entry.manifest;
  if (!targets.includes(input.note.type))
    invalid("组件 " + value.component + " 不支持 " + input.note.type);
  const dependencies = [];
  let data = instance.data;
  if (instance.source) {
    const file = findAsset(input, instance.source);
    dependencies.push(file.reference);
    if (kind === "image") {
      if (!/^image\/(svg\+xml|png|jpeg|gif|webp)$/.test(file.mime))
        invalid("图片格式不支持");
    } else {
      if (data) invalid("source 和 data 只能提供一项");
      if (
        file.mime !== "application/json" ||
        file.data.length > 2 * 1024 * 1024
      )
        invalid("组件数据需要 2 MiB 以内的 JSON 资产");
      try {
        data = JSON.parse(file.data.toString("utf8"));
      } catch {
        invalid("组件 JSON 资产解析失败", { asset: instance.source });
      }
    }
  }
  data = parse(adapters[value.component].data, data || {});
  const requested =
    kind === "chart" ? data.type : kind === "scene" ? data.kind : undefined;
  const preset = entry.manifest.presets.find((p) => p.id === instance.preset);
  if (preset) {
    if (instance.variant && instance.variant !== preset.variant)
      invalid("预设与组件变体不一致");
    data = {
      ...data,
      duration: data.duration ?? preset.duration,
      fps: data.fps ?? preset.fps,
      parameters: { ...preset.parameters, ...data.parameters },
    };
  }
  const variant =
    instance.variant ?? preset?.variant ?? requested ?? variants[0];
  if (!variants.includes(variant) || (requested && requested !== variant))
    invalid("参数与组件变体不一致");
  const caption = instance.caption ?? "";
  const result = { ...instance, data, variant, kind, dependencies, caption };
  switch (kind) {
    case "image":
      if (!instance.source) invalid("图片组件需要 source");
      break;
    case "chart":
      result.data = chartSpec(
        { ...data, type: variant, title: caption || data.title },
        input.assets,
      );
      break;
    case "table":
    case "metrics": {
      const { headers, rows } =
        kind === "table"
          ? data
          : {
              headers:
                data.headers ??
                (variant === "metrics"
                  ? ["指标", "数值", "说明"]
                  : ["阶段", "时间", "说明"]),
              rows: data.items.map((i) => [i.label, i.value, i.detail]),
            };
      if (rows.some((r) => r.length !== headers.length))
        invalid("数据行与表头列数不一致");
      result.data = {
        caption,
        columns: headers.length,
        compact: variant === "compact",
        rows: [headers, ...rows].map((r, i) => ({
          header: i === 0,
          cells: r.map((v) => ({ text: String(v) })),
        })),
      };
      tableSpec(result.data);
      break;
    }
    case "equation":
      if (data.tex.includes("$$")) invalid("tex 字段无需 $$ 定界符");
      katex.renderToString(data.tex, {
        trust: false,
        maxExpand: 1000,
        displayMode: true,
        throwOnError: true,
      });
      break;
    case "scene": {
      if (data.model) dependencies.push(findAsset(input, data.model).reference);
      result.data = { ...data, kind: variant };
      // The scene grid uses a fixed light reading surface. Derive a darker
      // ink for luminous accents selected by a dark document theme.
      const ink = tokens(input).accent;
      const sceneInk = input.design?.tokens?.color?.dark
        ? mix(ink, "#0d2130", 0.5)
        : ink;
      result.markup = sceneMarkup(result.data, {
        interactive: input.note.type === "html" || input.note.type === "vnote",
        accent: sceneInk,
        assets: input.assets,
      });
      break;
    }
    case "motion": {
      const { parameters, duration, fps, ...content } = data;
      if (styleIds.has(variant)) {
        if (!content.items?.length)
          invalid("可填充动画需要 items，不能自动使用示例数据");
        content.title ??= caption || entry.manifest.name;
        content.subtitle ??= "";
        content.unit ??= "";
      } else if (Object.keys(content).length)
        invalid("旧计算场景只接受 parameters、duration、fps");
      result.data = motionSpec({
        style: variant,
        content,
        parameters,
        duration,
        fps,
        theme: Object.fromEntries(
          Object.entries(tokens(input)).filter(([, v]) => v),
        ),
      });
      break;
    }
  }
  return result;
}

// The reader receives static SVG fallbacks even if scripting is unavailable.
// JSON is escaped into attributes, never interpolated into script text.
export function motionPoster(spec) {
  const scene = scenes.find((s) => s.id === spec.style);
  const t = Math.min(spec.duration, scene.snapshotTime || spec.duration / 2);
  return publicationFigure(spec.style, t, motionOptions(spec));
}
export function timelineMarkup(spec, live) {
  const svg = motionPoster(spec);
  const attr = live
    ? ' data-vn-timeline="' + escape(JSON.stringify(spec)) + '"'
    : "";
  return "<div" + attr + ">" + svg + "</div>";
}
export async function expressionMarkup(instance, input, ctx, inline) {
  const { kind, data, id, variant, caption, dependencies, line } = instance;
  const live = input.note.type === "html" || input.note.type === "vnote";
  const attrs =
    ' id="' +
    escape(id) +
    '" data-vn-width="' +
    (instance.layout?.width || "column") +
    '" data-vn-line="' +
    line +
    '"';
  const title = escape(caption);
  for (const ref of dependencies) ctx.used.add(findAsset(input, ref).id);
  const figure = (body) =>
    "<figure" +
    attrs +
    ">" +
    body +
    "<figcaption>" +
    title +
    "</figcaption></figure>";
  switch (kind) {
    case "chart":
      return displayChart(data, input).replace("<figure", "<figure" + attrs);
    case "metrics":
    case "table":
      return tableMarkup(tableSpec(data), inline).replace(
        "<table",
        "<table" + attrs,
      );
    case "diagram":
      return figure(await ctx.diagram(data.mermaid));
    case "motion":
      return figure(timelineMarkup(data, live));
    case "scene":
      return figure(instance.markup);
    case "image": {
      const asset = findAsset(input, instance.source);
      return figure(
        '<img alt="' +
          escape(data.alt || caption) +
          '" class="p1-asset-image" src="data:' +
          asset.mime +
          ";base64," +
          asset.data.toString("base64") +
          '">',
      );
    }
    case "equation":
      return (
        "<section" +
        attrs +
        "><eqn>" +
        katex.renderToString(data.tex, {
          trust: false,
          maxExpand: 1000,
          displayMode: true,
          throwOnError: true,
        }) +
        "</eqn>" +
        (title ? "<small>" + title + "</small>" : "") +
        "</section>"
      );
    case "text": {
      const tag = { code: "pre", quote: "blockquote", paragraph: "p" }[variant];
      return (
        "<" +
        tag +
        attrs +
        ">" +
        escape(data.text) +
        "</" +
        tag +
        ">" +
        (title ? "<small>" + title + "</small>" : "")
      );
    }
    case "disclosure":
      return (
        "<details" +
        attrs +
        "><summary>" +
        escape(data.summary) +
        "</summary><p>" +
        escape(data.detail) +
        "</p></details>" +
        (title ? "<small>" + title + "</small>" : "")
      );
    case "toc":
      return '<nav class="vn-inline-toc"' + attrs + "></nav>";
    default:
      invalid("未知组件类型 " + kind);
  }
}
function fence(kind, body) {
  const longest = Math.max(
    2,
    ...(body.match(/`+/g) || []).map((s) => s.length),
  );
  const mark = "`".repeat(longest + 1);
  return mark + kind + "\n" + body + "\n" + mark;
}
export function literal(value) {
  return value.replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, "\\$&");
}
// Preserve native slide objects where possible. Scene snapshots live only
// inside this frozen render and are never inserted into the user's project.
export function slideSource(instance, input) {
  const { kind, data, variant, caption } = instance;
  const annotation = caption ? "\n\n" + literal(caption) : "";
  switch (kind) {
    case "table":
    case "metrics":
      return fence("table", JSON.stringify(data));
    case "chart":
      return fence("chart", JSON.stringify(data));
    case "motion":
      return fence("motion", JSON.stringify(data)) + annotation;
    case "diagram":
      if (/^---\s*$/m.test(data.mermaid)) invalid("图示不允许幻灯片分隔符");
      return fence("mermaid", data.mermaid) + annotation;
    case "equation":
      if (/^---\s*$/m.test(data.tex)) invalid("公式不允许幻灯片分隔符");
      return "$$\n" + data.tex + "\n$$" + annotation;
    case "text":
      return (
        (variant === "code"
          ? fence("text", data.text)
          : literal(data.text)
              .split("\n")
              .map((s) => (variant === "quote" ? "> " : "") + s)
              .join("\n")) + annotation
      );
    case "image":
      return (
        "![" +
        literal(data.alt || caption) +
        "](" +
        findAsset(input, instance.source).reference +
        ")" +
        annotation
      );
    case "scene": {
      const data = Buffer.from(instance.markup);
      const sha256 = hash(data);
      const name = "vn-" + sha256 + ".svg";
      const reference = "assets/" + name;
      const other = input.assets.find((a) => a.name === name);
      if (other && other.sha256 !== sha256) invalid("静态场景导出文件名冲突");
      if (!other)
        input.assets.push({
          id: "a_" + sha256.slice(0, 24),
          name,
          reference,
          mime: "image/svg+xml",
          data,
          sha256,
          size: data.length,
          transient: true,
        });
      return "![](" + reference + ")" + annotation;
    }
    default:
      invalid("组件没有幻灯片适配器 " + kind);
  }
}

// Build declarations from the existing examples. Never store a second copy of
// their data, or turn a raw HTML example into an executable Markdown fragment.
export function exampleDeclaration(id) {
  const item = byId.get(id);
  const entry = componentManifests.find((m) => m.examples.includes(id));
  if (!item || !entry) return null;
  const source = item.snippets.pdf ?? "";
  const block = source.match(/^```(motion|chart|mermaid)\s*\n([\s\S]*?)\n```/);
  const component = entry.id;
  if (block?.[1] === "motion" && entry.kind === "motion") {
    const { style, parameters, content, duration } = JSON.parse(block[2]);
    return {
      component,
      variant: style,
      caption: item.exampleTitle || item.name,
      data: { ...content, parameters, duration },
    };
  }
  if (block?.[1] === "chart" && entry.kind === "chart") {
    const { type, title, ...data } = JSON.parse(block[2]);
    return {
      component,
      variant: type,
      caption: title.replace(/^图\s*\d+[.．、\s]*/, ""),
      data,
    };
  }
  if (block?.[1] === "mermaid" && entry.kind === "diagram")
    return { component, caption: item.name, data: { mermaid: block[2] } };
  if (entry.kind === "image") {
    const match = source.match(/^!\[([^\]]*)\]\((assets\/[^)]+)\)/);
    if (match)
      return {
        component,
        source: match[2],
        caption: match[1],
        data: { alt: match[1] },
      };
  }
  if (entry.kind === "equation") {
    const match = source.match(/^\$\$\s*([\s\S]*?)\s*\$\$/);
    if (match) return { component, data: { tex: match[1] } };
  }
  if (entry.kind === "metrics") {
    const match = source.match(
      /^<!-- layout: (metrics|timeline) -->\s*\n((?:\|[^\n]+(?:\n|$))+)/,
    );
    if (match) {
      const [headers, , ...rows] = match[2]
        .trim()
        .split("\n")
        .map((s) =>
          s
            .slice(1, -1)
            .split("|")
            .map((c) => c.trim()),
        );
      if (
        headers.length === 3 &&
        rows.length > 0 &&
        rows.every((r) => r.length === 3)
      )
        return {
          component,
          variant: match[1],
          data: {
            headers,
            items: rows.map(([label, value, detail]) => ({
              label,
              value,
              detail,
            })),
          },
        };
    }
  }
  if (
    entry.kind === "table" &&
    /^(?:<!-- layout: comparison -->\s*)?\|/.test(source)
  ) {
    const rows = source
      .split("\n")
      .filter((l) => l.startsWith("|"))
      .map((s) =>
        s
          .slice(1, -1)
          .split("|")
          .map((v) => v.trim()),
      );
    if (rows.length > 2 && rows.every((r) => r.length === rows[0].length))
      return { component, data: { headers: rows[0], rows: rows.slice(2) } };
  }
  return null;
}
export function exampleSnippet(item, note) {
  const article = note.renderConfig.syntax === "markdown";
  if (note.renderConfig.designVersion && (article || note.type !== "html")) {
    const example = exampleDeclaration(item.id);
    if (example) {
      const layout = item.snippets[note.type]?.match(
        /^<!-- layout: (metrics|timeline|comparison) -->/,
      );
      return (
        (layout ? layout[0] + "\n\n" : "") +
        fence("component", JSON.stringify(example, null, 2))
      );
    }
    if (article) {
      if (!item.snippets.pdf)
        invalid("此样例仅提供独立 HTML，不能作为 Markdown 插入");
      return item.snippets.pdf;
    }
  }
  return item.snippets[note.type];
}
