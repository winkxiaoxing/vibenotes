// Shared by the authoring panel and the publishing service. No DOM or Node APIs.
import { z } from "zod";
const unit = z.number().min(0).max(1),
  color = z.string().regex(/^#[\da-f]{6}$/i);
const fraction = unit.optional(),
  count = (lo, hi) => z.int().min(lo).max(hi);
const bounded = z.number().min(-10000).max(10000);
const string = (n) =>
  z
    .string()
    .trim()
    .min(1)
    .max(n)
    .regex(/^[^\u0000-\u001f\u007f]+$/);
const slot = count(0, 7);
const variables = ["u", "v", "t", "time", "k", "px", "py", "pi", "tau", "seed"];
const unary = [
  "sin",
  "cos",
  "abs",
  "sqrt",
  "floor",
  "fract",
  "neg",
  "exp",
  "log",
];
const binary = ["+", "-", "*", "/", "^", "max", "min", "atan2", "hypot", "mod"];
const formula = z
  .array(z.union([bounded, z.enum([...variables, ...unary, ...binary])]))
  .min(1)
  .max(48)
  .describe(
    "逆波兰式。u 是曲线进度，v 是组内位置，t 是图层进度，time 为秒，k 是参数，px 与 py 是指针位置。",
  );
const common = {
  cx: fraction,
  cy: fraction,
  scale: z.number().min(0.02).max(4).optional(),
  ink: slot.optional(),
  opacity: fraction,
  from: fraction,
  to: fraction,
  fade: z.number().min(0).max(0.5).optional(),
  stroke: z.number().min(0.2).max(20).optional(),
  turns: z.number().min(-20).max(20).optional(),
};
const layer = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.literal("field"),
    count: count(16, 1800).optional(),
    steps: count(4, 60).optional(),
    mode: z.enum(["vortex", "stream"]).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("surface"),
    form: z.enum(["mobius", "torus", "wave"]),
    rows: count(4, 34).optional(),
    columns: count(12, 100).optional(),
    tilt: z.number().min(-89).max(89).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("rays"),
    count: count(5, 300).optional(),
    index: z.number().min(1).max(2).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("glyphs"),
    // A leading space is often the lowest tone of a glyph ramp.
    text: z
      .string()
      .min(1)
      .max(70)
      .regex(/^[^\u0000-\u001f\u007f]*\S[^\u0000-\u001f\u007f]*$/),
    rows: count(1, 46).optional(),
    columns: count(3, 100).optional(),
    mode: z.enum(["wave", "assemble", "matrix"]).optional(),
    size: count(8, 220).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("tiles"),
    columns: count(3, 42).optional(),
    grid: z.boolean().optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("curve"),
    x: formula,
    y: formula,
    count: count(1, 120).optional(),
    samples: count(2, 720).optional(),
    mode: z.enum(["line", "points", "fill", "vector"]).optional(),
    radius: z.number().min(0.4).max(28).optional(),
  }),
  z.strictObject({
    ...common,
    type: z.literal("text"),
    text: string(92),
    size: count(10, 210).optional(),
    weight: z.enum(["regular", "medium", "bold"]).optional(),
    align: z.enum(["start", "middle", "end"]).optional(),
  }),
]);
const parameter = z.strictObject({
  label: string(24),
  min: bounded,
  max: bounded,
  value: bounded,
  step: z.number().min(0.0001).max(10000).optional(),
  unit: string(12).optional(),
});
const seconds = z.number().min(0).max(90);
const program = z.strictObject({
  kind: z.literal("composition"),
  label: string(120),
  duration: z.number().min(1).max(90).optional(),
  fps: count(8, 48).optional(),
  speed: z.number().min(0.1).max(4).optional(),
  density: z.number().min(0.2).max(2).optional(),
  aspect: z.number().min(0.7).max(3.5).optional(),
  seed: count(1, 2147483646).optional(),
  palette: z.array(color).min(1).max(8).optional(),
  background: color.optional(),
  interaction: z.enum(["drag", "hover", "scroll", "none"]).optional(),
  autoplay: z.boolean().optional(),
  loop: z.boolean().optional(),
  parameter: parameter.optional(),
  state: z
    .strictObject({
      time: seconds.optional(),
      value: bounded.optional(),
      px: fraction,
      py: fraction,
    })
    .optional(),
  cues: z
    .array(z.strictObject({ at: seconds, title: string(48) }))
    .max(10)
    .optional(),
  layers: z.array(layer).min(1).max(10),
});
const { $schema, ...spec } = z.toJSONSchema(program);
export const compositionSchema = spec;
const invalid = (message, field = "data.layers") => {
  throw Object.assign(new Error(message), { field, code: "SCENE_INVALID" });
};
function checkFormula(code, field) {
  let depth = 0;
  for (const token of code) {
    if (typeof token === "number" || variables.includes(token)) depth++;
    else if (unary.includes(token)) {
      if (!depth) invalid("公式缺少操作数", field);
    } else if (--depth < 1) invalid("二元运算缺少操作数", field);
  }
  if (depth !== 1) invalid("每个公式必须只留下一个结果", field);
}
export function validateComposition(raw) {
  const parsed = program.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      field = "data." + issue.path.join(".");
    invalid(field + " · " + issue.message, field);
  }
  const d = parsed.data,
    duration = d.duration ?? 10,
    p = d.parameter,
    s = d.state;
  if (
    p &&
    (p.min >= p.max ||
      p.value < p.min ||
      p.value > p.max ||
      (p.step ?? 0) > p.max - p.min)
  )
    invalid("参数需满足 min ≤ value ≤ max，正步长不超过量程", "data.parameter");
  if (
    (s?.time ?? 0) > duration ||
    (s?.value !== undefined && p && (s.value < p.min || s.value > p.max))
  )
    invalid("保存状态超出时长或参数范围", "data.state");
  let last = -1;
  for (const c of d.cues || []) {
    if (c.at <= last || c.at > duration)
      invalid("叙事节点必须按秒递增且不超过总时长", "data.cues");
    last = c.at;
  }
  let work = 0,
    marks = 0;
  const n = (x) => Math.max(1, Math.round(x * (d.density ?? 1)));
  for (const [i, l] of d.layers.entries()) {
    const field = "data.layers." + i;
    if ((l.from ?? 0) >= (l.to ?? 1)) invalid("图层起点须早于终点", field);
    if (
      l.type === "rays" &&
      l.index === undefined &&
      p &&
      (p.min < 1 || p.max > 2)
    )
      invalid("用参数控制折射率时，范围为 1–2。也可单独给出 index", field);
    if (l.type === "curve") {
      checkFormula(l.x, field + ".x");
      checkFormula(l.y, field + ".y");
      const vertices = n(l.count ?? 1) * (l.samples ?? 144);
      work += vertices * (l.x.length + l.y.length);
      marks += l.mode === "points" ? vertices : n(l.count ?? 1) * 3;
    } else if (l.type === "field") {
      marks += n(l.count ?? 600) * 2;
      work += n(l.count ?? 600) * (l.steps ?? 24) * 12;
    } else if (l.type === "surface") {
      marks += n(l.columns ?? 68) * (l.rows ?? 16);
      work += n(l.columns ?? 68) * (l.rows ?? 16) * 24;
    } else if (l.type === "tiles") {
      const cols = n(l.columns ?? 18);
      marks += 3 * (cols + 2) * (Math.ceil(cols / (d.aspect ?? 1.8)) + 2);
    } else if (l.type === "glyphs")
      marks +=
        l.mode === "assemble"
          ? Array.from(l.text).length
          : n(l.columns ?? 48) * (l.rows ?? 14);
    else if (l.type === "rays") marks += n(l.count ?? 88) * 3 + 5;
    else marks++;
  }
  if (work > 880000 || marks > 5400)
    invalid("画面采样过密。减少密度、图层、曲线采样或粒子数");
  const progress = (s?.time ?? 0) / duration;
  if (
    !d.layers.some(
      (l) =>
        progress >= (l.from ?? 0) &&
        progress <= (l.to ?? 1) &&
        l.opacity !== 0 &&
        (!l.fade || (progress > (l.from ?? 0) && progress < (l.to ?? 1))),
    )
  )
    invalid("初始时刻需要至少一个可见图层", "data.state.time");
  return d;
}
