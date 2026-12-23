// S06 adapters. The same readers feed the HTML/PDF publisher and the slide adapter.
import { knowledgeAdapters, knowledgeStyles } from "./knowledge.js";
import { z } from "zod";
import { escape as e, fail } from "../core/utils.js";
const str = z.string().trim().min(1).max(2000),
  short = str.max(120),
  val = z.union([str, z.number().finite()]);
const file = z.string().regex(/^assets\/[^/?#\\\x00-\x1f]{1,640}$/);
const invalid = (message, field = "data") =>
  fail("COMPONENT_INVALID", message, 422, { field });
const col = z.number().int().min(1).max(24);
const pos = z.number().min(0).max(100),
  point = z.tuple([pos, pos]);
const guide = z.strictObject({ point, to: point, text: short.max(32) });
const viewFields = {
  alt: str.optional(),
  region: z.tuple([pos, pos, pos, pos]).optional(),
  labels: z.array(guide).min(1).max(12).optional(),
};
export const illustrationData = z.strictObject({
  ...viewFields,
  credit: str.optional(),
  notes: str.optional(),
  explanation: str.optional(),
  columns: z.number().int().min(1).max(3).optional(),
  panels: z
    .array(z.strictObject({ ...viewFields, source: file, caption: short }))
    .min(1)
    .max(6)
    .optional(),
});
export const tableFields = {
  groups: z
    .array(z.strictObject({ title: short, span: col }))
    .min(1)
    .max(24)
    .optional(),
  groupStarts: z.array(z.number().int().min(2).max(299)).max(298).optional(),
  numbers: z
    .array(
      z.strictObject({
        column: col,
        precision: z.number().int().min(0).max(8).optional(),
        unit: short.optional(),
        best: z.enum(["min", "max"]).optional(),
      }),
    )
    .min(1)
    .max(24)
    .optional(),
  highlights: z
    .array(
      z.strictObject({
        row: z.number().int().positive().max(299),
        column: col,
      }),
    )
    .max(256)
    .optional(),
  widths: z.array(z.number().positive().max(100)).max(24).optional(),
};
// All author-facing row and column indices are one-based and exclude headers.
export function professionalTable(data, variant, preset, caption) {
  const {
      headers,
      rows,
      groups,
      numbers = [],
      highlights = [],
      groupStarts = [],
      widths,
    } = data,
    columns = headers.length;
  if (rows.some((r) => r.length !== columns))
    invalid("表格数据与表头列数不同", "data.rows");
  if (variant === "parameters" && columns !== 2)
    invalid("参数表必须有键、值两列", "data.headers");
  if (variant === "grouped" && !groups && !groupStarts.length)
    invalid("分组表需提供 groups 或 groupStarts", "data.groups");
  if (groups && groups.reduce((s, g) => s + g.span, 0) !== columns)
    invalid("分组表头的跨度之和应等于列数", "data.groups");
  if (groups && rows.length > 298)
    invalid("双层表头最多容纳 298 行", "data.rows");
  if (
    widths &&
    (widths.length !== columns ||
      Math.abs(widths.reduce((a, b) => a + b, 0) - 100) > 0.01)
  )
    invalid("列宽需与列数一致且合计 100%", "data.widths");
  if (
    groupStarts.some((n) => n > rows.length) ||
    highlights.some((p) => p.row > rows.length || p.column > columns)
  )
    invalid("分组或强调位置超过表格范围");
  const num = new Map(),
    best = new Map();
  for (const rule of numbers) {
    const i = rule.column - 1;
    if (i >= columns || num.has(i))
      invalid("数值列序号越界或重复", "data.numbers");
    const vs = rows
      .map((r) => r[i])
      .filter((x) => x !== "—" && x !== "–" && x !== "");
    if (
      vs.some(
        (x) => typeof x !== "number" && !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(x),
      )
    )
      invalid("数值列需使用数字，单位可放在表头", "data.numbers");
    if (rule.best && vs.length) best.set(i, Math[rule.best](...vs.map(Number)));
    num.set(i, rule);
  }
  const options = {
    preset,
    variant,
    groupStarts,
    widths,
    numeric: [...num.keys()].map((i) => i + 1),
    highlights: [...highlights],
  };
  const head = headers.map((text, i) => ({
    text: text + (num.get(i)?.unit ? " / " + num.get(i).unit : ""),
  }));
  const body = rows.map((r, j) => ({
    header: false,
    cells: r.map((value, i) => {
      const spec = num.get(i);
      if (spec && value !== "" && value !== "—" && value !== "–") {
        if (best.has(i) && Number(value) === best.get(i))
          options.highlights.push({ row: j + 1, column: i + 1 });
        if (spec.precision !== undefined)
          value = Number(value).toFixed(spec.precision);
      }
      return { text: String(value) };
    }),
  }));
  return {
    caption,
    columns,
    unit: data.unit,
    source: data.source,
    notes: data.notes,
    compact: variant === "compact",
    presentation: options,
    rows: [
      ...(groups
        ? [
            {
              header: true,
              cells: groups.map((g) => ({ text: g.title, colspan: g.span })),
            },
          ]
        : []),
      { header: true, cells: head },
      ...body,
    ],
  };
}
export const foundationAdapters = {
  ...knowledgeAdapters,
  "info-block": {
    about: { name: "信息块", description: "突出结论、证据、限制和补充说明。" },
    kind: "information",
    variants: ["finding", "conclusion", "tip", "risk", "note"],
    data: z.strictObject({
      title: short.optional(),
      text: str.max(8000),
      evidence: str.optional(),
      source: str.optional(),
    }),
  },
};
export const strategies = {
  ...knowledgeStyles,
  "text-table": {
    academic: "三线与组界",
    technical: "精密网格",
    analytical: "重点对照",
  },
  "chart-line": {
    scientific: "线型与标记",
    analytical: "重点序列",
    editorial: "就近标注",
  },
  "info-block": { editorial: "无框排印", rule: "侧线强调", wash: "轻底提示" },
  "text-image": {
    plate: "独立图版",
    annotated: "引线与图号",
    editorial: "图文并读",
  },
};
const meanings = {
  finding: "研究发现",
  conclusion: "结论",
  tip: "操作提示",
  risk: "风险与限制",
  note: "补充说明",
};
export function informationHTML(instance, attrs) {
  const { variant, caption, preset, data: d } = instance;
  return `<aside${attrs} role="note" class="vn-information" data-meaning="${variant}" data-preset="${preset}">
 <div class="vn-info-label">${e(caption || meanings[variant])}</div>
 ${d.title ? "<strong>" + e(d.title) + "</strong>" : ""}<div class="vn-prose">${e(d.text)}</div>
 ${d.evidence ? '<div class="vn-proof">' + e(d.evidence) + "</div>" : ""}
 ${d.source ? '<small class="m-source">' + e(d.source) + "</small>" : ""}</aside>`;
}
export function checkPanels(instance, lookup) {
  const { variant, source, data, dependencies } = instance;
  if (data.panels && (source || data.region || data.labels))
    invalid("多图请在 panels 内逐项提供 source、region 或 labels");
  if (!source && !data.panels) invalid("插图需指定 source 或 panels");
  if (variant === "plate" && !(data.panels?.length > 1))
    invalid("组合图需要至少两个 panels", "data.panels");
  if (variant === "explained" && !data.explanation)
    invalid("图文组合需要配套说明", "data.explanation");
  const panels = data.panels || [{ ...data, source }];
  if (variant === "detail" && !panels.some((p) => p.region))
    invalid("放大图需指定 region", "data.region");
  if (variant === "annotated" && !panels.some((p) => p.labels))
    invalid("标注图需指定 labels", "data.labels");
  for (const panel of panels) {
    const file = lookup(panel.source);
    if (!/^image\/(svg\+xml|png|jpeg|gif|webp)$/.test(file.mime))
      invalid("插图必须为已校验的图像资源");
    if (!dependencies.includes(file.reference))
      dependencies.push(file.reference);
    const [x, y, w, h] = panel.region || [0, 0, 100, 100];
    if (w < 2 || h < 2 || x + w > 100 || y + h > 100)
      invalid(
        "局部取景 [左,上,宽,高] 需在原图 0–100% 内，宽高至少 2%",
        "data.region",
      );
  }
}
const letter = (i) => String.fromCharCode(97 + i);
export function imageURI(a) {
  return "data:" + a.mime + ";base64," + a.data.toString("base64");
}
export function plateHTML(instance, lookup) {
  const { data: d, caption, source, preset } = instance;
  const panels = d.panels || [{ ...d, source }];
  const items = panels
    .map((p, i) => {
      const asset = lookup(p.source);
      const [x, y, w, h] = p.region || [0, 0, 100, 100];
      const ratio = ((asset.width || 800) * w) / ((asset.height || 480) * h);
      const marks = (p.labels || [])
        .map(({ point: [x, y], to: [tx, ty], text }) => {
          const anchor = tx > 50 ? "right" : "left";
          return `<svg class="vn-leader" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${x} ${y} L${tx} ${ty}" vector-effect="non-scaling-stroke"/></svg><i class="vn-tip-point" style="left:${x}%;top:${y}%"></i><span class="vn-tip-text" style="${anchor}:${tx > 50 ? 100 - tx : tx}%;top:${ty}%;transform:translateY(${ty > 87 ? -100 : ty < 13 ? 0 : -50}%)">${e(text)}</span>`;
        })
        .join("");
      const resize = p.region ? `aspect-ratio:${ratio};` : "";
      const crop = p.region
        ? `style="position:absolute;width:${10000 / w}%!important;max-width:none!important;left:${(-x * 100) / w}%;top:${(-y * 100) / h}%;height:${10000 / h}%!important"`
        : "";
      return `<div class="vn-plate-cell"><div class="vn-plate-view" style="${resize}"><img ${crop} alt="${e(p.alt || p.caption || caption)}" src="${imageURI(asset)}">${marks}</div>${p.caption ? '<div class="vn-panel-name"><b>(' + letter(i) + ")</b> " + e(p.caption) + "</div>" : ""}</div>`;
    })
    .join("");
  return `<div class="vn-plate" data-preset="${preset}" style="--vn-count:${Math.min(d.columns || 2, panels.length)}"><div class="vn-plate-grid">${items}</div>${d.explanation ? '<div class="vn-explanation">' + e(d.explanation) + "</div>" : ""}</div>`;
}
export function plateSlides(instance, literal) {
  const { data, source, caption } = instance;
  return [
    ...(data.panels || [{ ...data, source }]).map(
      (p, i) =>
        `![${literal(p.alt || p.caption || caption)}](${p.source})` +
        (p.caption ? "\n\n(" + letter(i) + ") " + literal(p.caption) : "") +
        (p.labels?.length
          ? "\n\n" + p.labels.map((x) => literal(x.text)).join(" · ")
          : ""),
    ),
    caption,
    data.explanation,
    data.notes,
    data.credit,
  ]
    .filter(Boolean)
    .map((s, i) => (i < (data.panels?.length || 1) ? s : literal(s)))
    .join("\n\n");
}
