// JSON Schema conditions mirror the semantic checks. Bindings are resolved
// before table shape checks, so do not assume a table has inline rows.
const match = (variant, then) => ({
  if: { required: ["variant"], properties: { variant: { const: variant } } },
  then: { required: ["data"], properties: { data: then } },
});
const fields = (...required) => ({ required });
const entries = (...names) => ({
  properties: { items: { items: fields(...names) } },
});
const panel = (name) => ({
  anyOf: [
    fields(name),
    {
      required: ["panels"],
      properties: { panels: { contains: fields(name) } },
    },
  ],
});
const notes = {
  "text-image":
    "单幅用 variant=image 和顶层 source。多图用 variant=plate，至少两个 data.panels，每项给出 source 与 caption。preset=plate 只决定外观。region 是左、上、宽、高四个百分数，宽高至少 2%，取景不得越界。",
  "text-table":
    "列序和正文行号从 1 开始。grouped 需 groups 或 groupStarts。分组跨度之和等于列数，widths 总和为 100。numbers 的单位写在 unit，数值栏不混排文字。",
  "shared-metrics":
    "single 只含一项。target 逐项填目标，change 逐项填变化量和比较期。scale 以零为起点，共用单位，mark 是参考线，max 是刻度上限。",
  comparison:
    "每行 values 与 options 等长，超过两个选项时使用 options 变体。focus 从 1 开始。",
  algorithm:
    "annotated 同时提供 input、output、complexity，其他变体可省。indent 是缩进级数。每条指令独占一行。",
  timeline:
    "plan 接受 YYYY-MM-DD。结束日不得早于开始日。current 是从 1 开始的事件序号。",
  steps:
    "io 逐项提供 input 与 output，phases 逐项提供 group，current 从 1 开始。",
  "diagram-flow":
    "结构化关系图由 nodes、edges 组成，端点引用已声明节点。tree 需要单根。sequence 使用带 label 的消息，不写 group 或 direction。",
  "asset-scene":
    "variant 与 data.kind 必须一致。composition 最多十个图层，时间窗相对整段时长。state.time、cues.at 以秒为单位。公式为逆波兰式。",
};
const rules = {
  "text-image": [
    match("plate", {
      required: ["panels"],
      properties: { panels: { minItems: 2 } },
    }),
    match("annotated", panel("labels")),
    match("detail", panel("region")),
    match("explained", fields("explanation")),
  ],
  "shared-metrics": [
    match("single", { properties: { items: { maxItems: 1 } } }),
    match("change", entries("change", "period")),
    match("target", entries("target")),
  ],
  algorithm: [match("annotated", fields("input", "output", "complexity"))],
  timeline: [match("plan", entries("time", "end"))],
  collection: [match("illustrated", entries("source"))],
  steps: [
    match("io", entries("input", "output")),
    match("phases", entries("group")),
  ],
  "diagram-flow": [
    match("sequence", {
      required: ["nodes", "edges"],
      properties: {
        edges: { items: fields("label") },
        direction: false,
        nodes: { items: { properties: { group: false } } },
      },
    }),
  ],
};
export function describeVariants(id, schema) {
  if (notes[id]) schema.description = notes[id];
  if (rules[id]) schema.allOf = rules[id];
  return schema;
}
