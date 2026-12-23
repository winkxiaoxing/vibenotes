// S06 knowledge structures. No document, sample name or template participates in layout.
import { z } from "zod";
import { escape as e, fail } from "../core/utils.js";
const title = z.string().trim().min(1).max(120);
const detail = title.max(2000);
const number = z.number().finite();
const cell = z.union([z.string().max(2000), number]);
const opt = title.optional();
const source = z.string().regex(/^assets\/[^/?#\\\x00-\x1f]{1,640}$/);
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,39}$/);
const safeLabel = title.max(66).regex(/^[^<>#%;"|`\n\r\\\x00-\x1f]+$/);
const index = (max) => z.number().int().min(1).max(max).optional();
const items = (shape, max = 48) =>
  z.array(z.strictObject(shape)).min(1).max(max);
const common = { title, detail, group: opt };
const sequence = { current: index(48), source: detail.optional() };
const invalid = (msg, field = "data") =>
  fail("COMPONENT_INVALID", msg, 422, { field });
const about = (name, description, kind, variants, data) => ({
  about: { name, description },
  kind,
  variants,
  data: z.strictObject(data),
});
export const knowledgeAdapters = {
  comparison: about(
    "对比",
    "按同一组问题比较候选方案，保留每一项的理由与取舍。",
    "comparison",
    ["paired", "options", "before-after", "tradeoffs"],
    {
      options: z.array(title).min(2).max(4),
      focus: index(4),
      rows: items({ label: title, values: z.array(detail).min(2).max(4) }, 30),
      conclusion: detail.optional(),
    },
  ),
  collection: about(
    "信息集合",
    "将同类实体组织成分组列表、网格、图文目录或术语索引。",
    "collection",
    ["groups", "grid", "illustrated", "index"],
    {
      items: items(
        { ...common, meta: opt, source: source.optional(), alt: opt },
        80,
      ),
      columns: z.number().int().min(1).max(4).optional(),
    },
  ),
  steps: about(
    "步骤",
    "解释顺序、阶段、输入输出和当前操作。",
    "steps",
    ["vertical", "horizontal", "phases", "io"],
    {
      ...sequence,
      items: items({
        ...common,
        input: detail.optional(),
        output: detail.optional(),
      }),
    },
  ),
  timeline: about(
    "时间轴",
    "按时间组织事件、里程碑或有起止日期的并行计划。",
    "chronology",
    ["vertical", "horizontal", "milestones", "plan"],
    {
      ...sequence,
      items: items({
        time: title,
        end: opt,
        title,
        detail: detail.optional(),
        milestone: z.boolean().optional(),
      }),
    },
  ),
  algorithm: about(
    "算法",
    "以缩进、行号和契约展示伪代码或分步计算。",
    "algorithm",
    ["pseudocode", "numbered", "steps", "annotated"],
    {
      input: detail.optional(),
      output: detail.optional(),
      complexity: detail.optional(),
      lines: items(
        {
          text: detail,
          indent: z.number().int().min(0).max(8).optional(),
          comment: detail.optional(),
          focus: z.boolean().optional(),
        },
        320,
      ),
    },
  ),
};
export const metricAdapter = {
  kind: "metrics",
  variants: ["metrics", "timeline", "single", "row", "target", "change"],
  data: z.strictObject({
    headers: z.array(title).length(3).optional(),
    scale: z
      .strictObject({
        max: number.positive(),
        mark: number.nonnegative().optional(),
      })
      .optional(),
    items: items(
      {
        label: title,
        value: cell,
        detail: detail.optional(),
        unit: opt,
        target: cell.optional(),
        change: opt,
        period: opt,
      },
      8,
    ),
    columns: z.number().int().min(1).max(4).optional(),
  }),
};
export const diagramAdapter = {
  kind: "diagram",
  variants: [
    "mermaid",
    "process",
    "architecture",
    "tree",
    "network",
    "sequence",
  ],
  data: z.union([
    // Diagram source spans many lines. Chaining max() on the label schema
    // also enforced its 120-character limit on the entire diagram.
    z.strictObject({ mermaid: z.string().trim().min(1).max(32000) }),
    z.strictObject({
      direction: z.enum(["LR", "TB", "BT", "RL"]).optional(),
      nodes: z
        .array(
          z.strictObject({
            id,
            label: safeLabel,
            group: safeLabel.optional(),
            emphasis: z.boolean().optional(),
          }),
        )
        .min(2)
        .max(36),
      edges: items(
        {
          from: id,
          to: id,
          label: safeLabel.optional(),
          dashed: z.boolean().optional(),
        },
        96,
      ),
    }),
  ]),
};
export const knowledgeStyles = {
  "shared-metrics": {
    display: "大字并读",
    ledger: "紧凑行列",
    ruled: "数字基线",
  },
  comparison: {
    parallel: "并列分栏",
    matrix: "逐行核对",
    editorial: "大字与留白",
  },
  collection: {
    directory: "目录点线",
    editorial: "章节序号",
    compact: "紧凑条目",
  },
  steps: { guide: "连续引导", manual: "工程手册", editorial: "大序号" },
  timeline: {
    chronicle: "时间标尺",
    schedule: "计划格线",
    editorial: "重点年份",
  },
  "diagram-flow": {
    technical: "折线路由与分组",
    editorial: "曲线与主节点",
    compact: "短连线与紧凑层级",
  },
  algorithm: {
    academic: "双线算法环境",
    technical: "缩进标尺",
    editorial: "讲解与旁注",
  },
  "asset-scene": {
    laboratory: "图面在上，操作在下",
    compact: "并排观察与控制",
    guided: "读数与操作优先",
  },
};
export function checkMetrics({ data, variant }) {
  const { items, headers, scale } = data;
  if (
    scale &&
    (scale.mark > scale.max ||
      items.some(
        (i) =>
          i.unit !== items[0].unit ||
          typeof i.value !== "number" ||
          i.value < 0 ||
          i.value > scale.max,
      ))
  )
    invalid(
      "共用刻度的单位需一致，读数与参考线应在 0 至 max 之间",
      "data.scale",
    );
  if (headers)
    invalid("headers 仅供旧 metrics、timeline 三列表使用", "data.headers");
  if (variant === "single" && items.length !== 1)
    invalid("single 仅显示一个指标", "data.items");
  if (variant === "target" && items.some((x) => x.target === undefined))
    invalid("目标对照须逐项提供 target");
  if (variant === "change" && items.some((x) => !x.change || !x.period))
    invalid("变化量请同时提供 change 和 period");
}
export function checkKnowledge(instance, lookup) {
  const { data: d, variant: v, kind, dependencies } = instance;
  if (kind === "comparison") {
    if (v !== "options" && d.options.length !== 2)
      invalid("双项对照需要两列，多方案请用 options", "data.options");
    if (
      d.focus > d.options.length ||
      d.rows.some((r) => r.values.length !== d.options.length)
    )
      invalid("对照内容与候选项数量不一致", "data.rows");
  }
  if (kind === "collection") {
    if (v === "illustrated" && d.items.some((x) => !x.source))
      invalid("图文条目需逐项指定图像 source");
    for (const item of d.items)
      if (item.source) {
        const file = lookup(item.source);
        if (!/^image\/(svg\+xml|png|jpeg|gif|webp)$/.test(file.mime))
          invalid("集合只能引用已经校验的图像");
        if (!dependencies.includes(file.reference))
          dependencies.push(file.reference);
      }
  }
  if (kind === "steps" || kind === "chronology") {
    if (d.current > d.items.length)
      invalid("current 超过条目数", "data.current");
    if (v === "io" && d.items.some((i) => !i.input || !i.output))
      invalid("输入输出步骤需逐项填写 input、output");
    if (v === "phases" && d.items.some((i) => !i.group))
      invalid("阶段步骤需逐项填写 group");
    if (v === "plan")
      for (const item of d.items) {
        const valid = (s) =>
          /^\d{4}-\d\d-\d\d$/.test(s) &&
          Number.isFinite(Date.parse(s)) &&
          new Date(s).toISOString().slice(0, 10) === s;
        if (!valid(item.time) || !valid(item.end) || item.end < item.time)
          invalid(
            "计划请填写 YYYY-MM-DD 格式的 time 和 end，结束日期不得早于开始日期",
          );
      }
  }
  if (
    kind === "algorithm" &&
    v === "annotated" &&
    (!d.input || !d.output || !d.complexity)
  )
    invalid("带契约的算法须填写 input、output 与 complexity");
}
export function relationSource({ data: d, variant: v, preset }) {
  if ((v === "mermaid" && !d.mermaid) || (v !== "mermaid" && d.mermaid))
    invalid("mermaid 使用源码，结构化关系使用 nodes 与 edges");
  const tag = "%% vn-relation " + preset + "\n";
  if (d.mermaid) return d.mermaid;
  const ids = new Map(d.nodes.map((n, i) => [n.id, "V" + i]));
  if (ids.size !== d.nodes.length) invalid("节点 id 重复", "data.nodes");
  for (const edge of d.edges)
    if (!ids.has(edge.from) || !ids.has(edge.to))
      invalid("关系端点必须引用已有节点", "data.edges");
  const key = (n) => ids.get(n);
  if (v === "sequence") {
    if (d.edges.some((edge) => !edge.label)) invalid("时序消息需要 label");
    if (d.direction || d.nodes.some((n) => n.group))
      invalid("时序图按 nodes 顺序排列，不设置方向和分组");
    return (
      tag +
      "sequenceDiagram\n" +
      [
        ...d.nodes.map((n) => "participant " + key(n.id) + " as " + n.label),
        ...d.edges.map(
          (a) =>
            key(a.from) +
            (a.dashed ? "-->>" : "->>") +
            key(a.to) +
            ": " +
            a.label,
        ),
      ].join("\n")
    );
  }
  if (v === "tree") {
    const children = new Set(d.edges.map((e) => e.to)),
      root = d.nodes.filter((n) => !children.has(n.id));
    const seen = new Set(root.map((n) => n.id));
    for (const from of seen)
      for (const edge of d.edges) if (edge.from === from) seen.add(edge.to);
    if (
      d.edges.length !== ids.size - 1 ||
      root.length !== 1 ||
      seen.size !== ids.size
    )
      invalid("树需要单根、连通且无环，边从父节点指向子节点");
  }
  const groups = new Map(),
    lines = [
      tag +
        "flowchart " +
        (d.direction || (["architecture", "tree"].includes(v) ? "TB" : "LR")),
    ];
  for (const n of d.nodes) {
    const label =
      key(n.id) + '["' + n.label + '"]' + (n.emphasis ? ":::vnFocus" : "");
    if (!n.group) lines.push(label);
    else {
      if (!groups.has(n.group)) groups.set(n.group, []);
      groups.get(n.group).push(label);
    }
  }
  let i = 0;
  for (const [group, labels] of groups)
    lines.push("subgraph G" + i++ + '["' + group + '"]', ...labels, "end");
  for (const a of d.edges)
    lines.push(
      key(a.from) +
        (a.dashed ? " -.->" : " -->") +
        (a.label ? '|"' + a.label + '"|' : "") +
        " " +
        key(a.to),
    );
  return lines.join("\n");
}

const numberLabel = (i) => String(i + 1).padStart(2, "0");
const label = (value, cls = "vn-meta") =>
  value ? '<div class="' + cls + '">' + e(value) + "</div>" : "";
const flags = (active = false, marker = false) =>
  (active ? ' data-current="true"' : "") +
  (marker ? ' data-milestone="true"' : "");
const chunk = (list, columns, fn) =>
  list
    .map((item, i) =>
      i % columns
        ? ""
        : '<div class="vn-cluster" style="--vn-cols:' +
          columns +
          '">' +
          list
            .slice(i, i + columns)
            .map((x, n) => fn(x, i + n))
            .join("") +
          "</div>",
    )
    .join("");
const periods = (i) => [i.period, i.change].filter(Boolean).join(" ");
const metricValue = (i) => i.value + (i.unit ? " " + i.unit : "");
const target = (i) =>
  i.target === undefined
    ? ""
    : "目标 " + i.target + (i.unit ? " " + i.unit : "");
const heading = (entry, i, list) =>
  entry.group && entry.group !== list[i - 1]?.group
    ? label(entry.group, "vn-group-head")
    : "";
function meter({ scale: s }, i) {
  if (!s) return "";
  const unit = i.unit ? " " + i.unit : "";
  const line =
    s.mark === undefined
      ? ""
      : '<i style="left:' + 100 * (s.mark / s.max) + '%"></i>';
  const text =
    "0–" +
    s.max +
    unit +
    (s.mark === undefined ? "" : " · 参考线 " + s.mark + unit);
  return (
    '<span class="vn-meter" aria-hidden="true"><b style="width:' +
    100 * (i.value / s.max) +
    '%"></b>' +
    line +
    '</span><div class="vn-meta">' +
    e(text) +
    "</div>"
  );
}
function indicators({ data: d, preset, variant }) {
  const cols =
    variant === "single"
      ? 1
      : (d.columns ?? (d.items.length === 4 ? 2 : Math.min(3, d.items.length)));
  return chunk(
    d.items,
    preset === "ledger" ? 1 : cols,
    (i) =>
      '<div class="vn-metric-reading"><div class="vn-key">' +
      e(i.label) +
      '</div><div class="vn-value">' +
      e(i.value) +
      (i.unit ? "<small>" + e(i.unit) + "</small>" : "") +
      "</div><div>" +
      meter(d, i) +
      label(target(i), "vn-delta") +
      label(periods(i), "vn-delta") +
      label(i.detail) +
      "</div></div>",
  );
}
function compare({ data: d, variant: v }) {
  const attr = (i) => (d.focus === i + 1 ? ' class="vn-priority"' : "");
  const prefix = (i) =>
    v === "before-after"
      ? ["改动前", "改动后"][i]
      : v === "tradeoffs"
        ? ["优势", "限制"][i]
        : "";
  return (
    '<div class="vn-matrix-wrap"><table class="vn-matrix"><thead><tr><th scope="col">维度</th>' +
    d.options
      .map(
        (x, i) =>
          '<th scope="col"' +
          attr(i) +
          ">" +
          label(prefix(i), "vn-kicker") +
          e(x) +
          "</th>",
      )
      .join("") +
    "</tr></thead><tbody>" +
    d.rows
      .map(
        (r) =>
          '<tr><th scope="row">' +
          e(r.label) +
          "</th>" +
          r.values
            .map((cell, i) => "<td" + attr(i) + ">" + e(cell) + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    label(d.conclusion, "vn-verdict")
  );
}
function collection({ data: d, variant: v, preset }, uri) {
  const render = (item, i) =>
    '<div class="vn-entry">' +
    (item.source
      ? '<img alt="' +
        e(item.alt || item.title) +
        '" src="' +
        uri(item.source) +
        '">'
      : preset === "editorial"
        ? '<b class="vn-item-index">' + numberLabel(i) + "</b>"
        : "") +
    '<div class="vn-terms"><div class="vn-key">' +
    e(item.title) +
    "</div>" +
    label(item.meta) +
    "</div>" +
    label(item.detail, "vn-item-detail") +
    "</div>";
  const columns = d.columns ?? (v === "grid" ? 2 : 1);
  let start = 0,
    html = "";
  while (start < d.items.length) {
    let end = start + 1;
    while (end < d.items.length && d.items[start].group === d.items[end].group)
      end++;
    html +=
      heading(d.items[start], start, d.items) +
      chunk(d.items.slice(start, end), columns, (x, i) => render(x, start + i));
    start = end;
  }
  return html;
}
const dates = (item) => item.time + (item.end ? " — " + item.end : "");
const io = (item) =>
  [
    item.input && "输入　" + item.input,
    item.output && "输出　" + item.output,
  ].filter(Boolean);
function progress({ kind, data: d, variant: v }) {
  const time = kind === "chronology",
    horizontal = v === "horizontal" && d.items.length <= 5;
  let lo, range;
  if (v === "plan") {
    lo = Math.min(...d.items.map((i) => Date.parse(i.time)));
    range = Math.max(...d.items.map((i) => Date.parse(i.end))) + 86400000 - lo;
  }
  const phase = (item, i) => {
    const tick = time ? dates(item) : numberLabel(i);
    const focus = d.current === i + 1;
    let bar = "";
    if (v === "plan") {
      const left = ((Date.parse(item.time) - lo) * 100) / range,
        width =
          ((Date.parse(item.end) - Date.parse(item.time) + 86400000) * 100) /
          range;
      bar =
        '<div class="vn-span" aria-hidden="true"><div style="margin-left:' +
        left +
        "%;width:" +
        width +
        '%"></div></div>';
    }
    return (
      '<div class="vn-phase"' +
      flags(focus, item.milestone || v === "milestones") +
      '><div class="vn-tick">' +
      e(tick) +
      (focus ? "<span>当前</span>" : "") +
      '</div><div class="vn-events"><div class="vn-key">' +
      e(item.title) +
      "</div>" +
      label(item.detail, "vn-item-detail") +
      io(item)
        .map((val) => label(val))
        .join("") +
      bar +
      "</div></div>"
    );
  };
  return (
    (horizontal
      ? chunk(d.items, d.items.length, phase)
      : d.items.map((x, i) => heading(x, i, d.items) + phase(x, i)).join("")) +
    label(d.source, "m-source")
  );
}
const keywords =
  /^(for each|for|if|else if|else|then|repeat|until|while|do|end|return|break|continue|function|procedure|yield|assert|let|in|output|input)(?=\s|$|\()/i;
function algorithm({ data: d, variant: v }) {
  const numbered = v !== "pseudocode";
  const annotation = (text, name) =>
    text
      ? '<div class="vn-signature"><b>' +
        name +
        "</b><span>" +
        e(text) +
        "</span></div>"
      : "";
  return (
    annotation(d.input, "输入") +
    annotation(d.output, "输出") +
    '<div class="vn-program">' +
    d.lines
      .map(
        (row, i) =>
          '<div class="vn-instruction"' +
          flags(row.focus) +
          ">" +
          (numbered
            ? '<span class="vn-ln">' +
              (v === "steps" ? numberLabel(i) : i + 1) +
              "</span>"
            : "") +
          '<div style="--vn-indent:' +
          (row.indent ?? 0) +
          '"><span class="vn-statement">' +
          e(row.text).replace(keywords, "<b>$1</b>") +
          "</span>" +
          (row.comment
            ? '<span class="vn-comment">' + e(row.comment) + "</span>"
            : "") +
          "</div></div>",
      )
      .join("") +
    "</div>" +
    annotation(d.complexity, "复杂度")
  );
}
const blocks = {
  indicator: indicators,
  collection,
  comparison: compare,
  chronology: progress,
  steps: progress,
  algorithm,
};
export function knowledgeHTML(instance, attrs, uri) {
  const { kind, variant, caption, preset } = instance;
  return (
    "<section" +
    attrs +
    ' class="vn-knowledge vn-' +
    kind +
    '" data-shape="' +
    variant +
    '" data-preset="' +
    preset +
    '">' +
    label(caption, "vn-headline") +
    blocks[kind](instance, uri) +
    "</section>"
  );
}
// Native slide objects. Encode every user string through the same literal
// writer as Markdown, including status labels, units, and secondary remarks.
export function knowledgeSlides(
  { kind, caption, variant: v, data: d },
  literal,
  fence,
) {
  const out = [],
    clean = (s) => literal(String(s)).replaceAll("\n", " ");
  const table = (headers, rows) =>
    fence(
      "table",
      JSON.stringify({
        caption: "",
        columns: headers.length,
        rows: [headers, ...rows].map((r, i) => ({
          header: !i,
          cells: r.map((value) => ({ text: String(value) })),
        })),
      }),
    );
  if (caption) out.push(clean(caption));
  const note = (list) => list.filter(Boolean).join(" · ");
  switch (kind) {
    case "indicator":
      out.push(
        table(
          ["指标", "读数", "口径"],
          d.items.map((x) => [
            x.label,
            metricValue(x),
            note([
              target(x),
              periods(x),
              x.detail,
              d.scale?.mark !== undefined
                ? "参考线 " + d.scale.mark + (x.unit ? " " + x.unit : "")
                : "",
            ]),
          ]),
        ),
      );
      break;
    case "comparison":
      out.push(
        table(
          ["维度", ...d.options],
          d.rows.map((r) => [r.label, ...r.values]),
        ),
      );
      if (d.conclusion) out.push(clean(d.conclusion));
      break;
    case "collection":
      for (const x of d.items) {
        if (x.source)
          out.push("![" + clean(x.alt || x.title) + "](" + x.source + ")");
        out.push(clean(note([x.group, x.title, x.meta, x.detail])));
      }
      break;
    case "chronology":
    case "steps":
      out.push(
        table(
          ["阶段", kind === "steps" ? "步骤" : "时间", "内容"],
          d.items.map((x, i) => [
            note([x.group, x.title]),
            (kind === "steps" ? numberLabel(i) : dates(x)) +
              (d.current === i + 1 ? " · 当前" : ""),
            note([x.detail, ...io(x)]),
          ]),
        ),
      );
      if (d.source) out.push(clean(d.source));
      break;
    case "algorithm":
      if (d.input) out.push(clean("输入　" + d.input));
      out.push(
        fence(
          "text",
          d.lines
            .map(
              (x, i) =>
                (v === "pseudocode" ? "" : numberLabel(i) + "  ") +
                "  ".repeat(x.indent ?? 0) +
                x.text.replaceAll("\n", " ") +
                (x.comment ? "   // " + x.comment.replaceAll("\n", " ") : ""),
            )
            .join("\n"),
        ),
      );
      if (d.output) out.push(clean("输出　" + d.output));
      if (d.complexity) out.push(clean("复杂度　" + d.complexity));
      break;
  }
  return out.join("\n\n");
}
