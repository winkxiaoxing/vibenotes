// Normalized plot coordinates on a 1000-unit artboard. A study is a set of
// portable RPN expressions. The UI, the signed reader and PDF share this data.
const ink = "#123638",
  red = "#a43822",
  cream = "#f8f4e8";
const study = (id, name, collection, caption, data) => ({
  id: "case-" + id,
  name,
  collection,
  declaration: {
    variant: "composition",
    preset: "laboratory",
    caption,
    layout: { width: "full" },
    data: {
      kind: "composition",
      seed: 1426,
      label: name,
      duration: 10,
      aspect: 2.06,
      interaction: "none",
      fps: 28,
      ...data,
    },
  },
});
const label = (text, cx, cy, ink = 0, align = "start", size = 25) => ({
  type: "text",
  text,
  ink,
  cx,
  cy,
  align,
  size,
  weight: "medium",
});
const line = (x, y, options = {}) => ({
  type: "curve",
  x,
  y,
  samples: 205,
  stroke: 2.2,
  ...options,
});
const horizontal = (v = "u") => [v, 0.5, "-", 3.98, "*"];
const phase = (v, offset) => [
  v,
  "tau",
  "*",
  ...(offset ? ["k", 180, "/", "pi", "*", "+"] : []),
];
const amplitude = (v, offset) => [...phase(v, offset), "sin", 0.56, "*"];
const ribbons = (flip) => [
  line(
    horizontal(),
    [
      ...phase("u", flip),
      "v",
      0.5,
      "-",
      1.03,
      "*",
      "+",
      "sin",
      0.56,
      "*",
      "v",
      0.5,
      "-",
      0.36,
      "*",
      "+",
    ],
    { count: 19, opacity: 0.37, stroke: 1.25, ink: flip ? 1 : 0 },
  ),
  line(horizontal(), amplitude("u", flip), { stroke: 4.7, ink: flip ? 1 : 0 }),
  line(horizontal("t"), amplitude("t", flip), {
    samples: 2,
    mode: "points",
    radius: 11.3,
    ink: flip ? 1 : 0,
  }),
];
export const phaseStudy = study(
  "phase-lock",
  "双臂动作的相位差",
  "科学与推演",
  "同频正弦信号的教学示意。滑块改变第二条信号的相位。两点同步穿过时间窗，比较同相、相差四分之一周期和反相时的间距。曲线由公式生成，未使用实机轨迹。",
  {
    background: "#0a3033",
    palette: ["#9ce7ce", "#ff9263", "#f4eedb", "#8baea8"],
    state: { time: 3.65 },
    autoplay: true,
    duration: 9,
    parameter: {
      label: "相位差",
      min: 0,
      max: 180,
      value: 115,
      unit: "°",
      step: 5,
    },
    layers: [
      line(horizontal(), [0], {
        stroke: 1.4,
        samples: 2,
        opacity: 0.56,
        ink: 3,
      }),
      line(horizontal("t"), ["u", 0.5, "-", 1.55, "*"], {
        samples: 2,
        stroke: 1.6,
        ink: 2,
        opacity: 0.73,
      }),
      ...ribbons(false),
      ...ribbons(true),
      label("A    /    sin θ", 0.057, 0.094),
      label("B    /    sin ( θ + φ )", 0.943, 0.906, 1, "end"),
    ],
  },
);

const tone = (k) => ["u", ...k, "*", "t", "+", "tau", "*", "sin", 0.59, "*"];
const alias = ["k", "k", 12, "/", 0.5, "+", "floor", 12, "*", "-"];
const sampling = study(
  "alias",
  "同一组采样点的两条波形",
  "科学与推演",
  "每个时间窗取 12 个等距间隔，首尾共享周期边界。深色原波与红色折叠频率波在样点相遇。把原频率调到每窗 6 周以上，观察相邻样点之间丢失的变化。",
  {
    palette: [ink, red, "#948571", "#d7cdb9"],
    background: cream,
    autoplay: false,
    duration: 8,
    state: { time: 1.2 },
    parameter: { label: "原信号周期数", min: 1, max: 11, step: 1, value: 9 },
    layers: [
      line(["v", 0.5, "-", 3.98, "*"], ["u", 0.5, "-", 1.5, "*"], {
        samples: 2,
        count: 13,
        ink: 3,
        stroke: 1.6,
      }),
      line(horizontal(), [0], { samples: 2, ink: 2, stroke: 1.5 }),
      line(horizontal(), tone(["k"]), { samples: 451, stroke: 3 }),
      line(horizontal(), tone(alias), { samples: 351, ink: 1, stroke: 4.9 }),
      line(horizontal(), tone(["k"]), {
        samples: 13,
        mode: "points",
        radius: 9,
      }),
      label("SAMPLING     /     12 INTERVALS", 0.055, 0.088),
      label("采样点    ·    折叠频率", 0.947, 0.915, 1, "end"),
    ],
  },
);
// A ruled, parametrically folded surface, projected into the page. Dragging
// moves the fold rather than applying a global 2-D image transform.
const fold = (u, v) => [u, 0.5, "-", 3.17, "*", v, 0.5, "-", 0.76, "*", "+"];
const altitude = (u, v) => [
  v,
  0.5,
  "-",
  0.83,
  "*",
  u,
  "px",
  "-",
  2.05,
  "*",
  "t",
  "+",
  v,
  0.32,
  "*",
  "+",
  "tau",
  "*",
  "sin",
  u,
  "pi",
  "*",
  "sin",
  "*",
  "k",
  "*",
  "py",
  0.5,
  "-",
  0.33,
  "*",
  "+",
  "+",
];
const pleats = study(
  "pleats",
  "铜版纸的折线与投影",
  "空间与粒子",
  "横向线和纵向线使用同一张参数曲面。拖拽可以移走折峰，调节振幅观察纵横线怎样共同界定曲率。适合工业设计章节和材料说明。",
  {
    background: "#ede8d9",
    palette: ["#183734", "#193d37", "#235146", "#963922", "#183734", "#59746b"],
    interaction: "drag",
    state: { time: 2.05, px: 0.53, py: 0.48 },
    autoplay: true,
    speed: 0.53,
    parameter: {
      label: "折峰振幅",
      min: 0,
      max: 0.63,
      value: 0.52,
      step: 0.01,
    },
    layers: [
      line(fold("u", "v"), altitude("u", "v"), {
        samples: 122,
        count: 55,
        stroke: 1.45,
      }),
      line(fold("v", "u"), altitude("v", "u"), {
        samples: 56,
        count: 52,
        stroke: 1.15,
        opacity: 0.54,
      }),
      label("PAPER    /    03", 0.047, 0.092, 3),
      label("折面研究", 0.95, 0.91, 0, "end", 30),
    ],
  },
);
export const pressStudies = [phaseStudy, sampling, pleats];

// Two plate separations move on different screen angles. The alignment and
// line width depend on the parameter, never on a captured video frame.
const orbit = ["u", "tau", "*"];
const ripple = [...orbit, "v", "k", "*", "+", "t", "tau", "*", "+"];
const sinus = (op) => [...ripple, op];
const disc = (offset) =>
  line(
    [...sinus("cos"), 0.87, "v", 0.29, "*", "-", "*", "v", 0.24, "*", "-"],
    [
      ...sinus("sin"),
      0.73,
      "v",
      0.32,
      "*",
      "-",
      "*",
      ...orbit,
      3,
      "*",
      "t",
      "tau",
      "*",
      "+",
      "sin",
      0.165,
      "*",
      "+",
    ],
    {
      cx: 0.745 + offset * 0.016,
      cy: 0.49,
      count: 39,
      samples: 148,
      stroke: 1.66,
      ink: offset,
      opacity: offset ? 0.48 : 0.89,
    },
  );
const imprint = study(
  "imprint",
  "套印偏移的光谱封面",
  "视觉与品牌",
  "两版曲线以略有偏移的圆心套印。调节扭转量，看内缘如何产生细密的干涉纹。标题、栏目名和图版序号可分别替换。",
  {
    background: "#f6eedb",
    palette: ["#00383c", "#bd3e1e", "#e46a27", "#154647"],
    duration: 19,
    autoplay: true,
    speed: 0.48,
    state: { time: 3.6 },
    interaction: "none",
    parameter: { label: "扭转量", min: 0.15, max: 3.5, step: 0.05, value: 1.7 },
    layers: [
      disc(0),
      disc(1),
      label("FORM    /    FIELD", 0.058, 0.115, 0, "start", 25),
      { ...label("Vibe", 0.052, 0.401, 0, "start", 111), weight: "bold" },
      { ...label("Notes", 0.052, 0.622, 1, "start", 111), weight: "bold" },
      label("文档设计研究     ·     01", 0.058, 0.889, 0, "start", 24),
      line([0], ["u", 0.5, "-", 1.76, "*"], {
        cx: 0.466,
        stroke: 1.3,
        samples: 2,
        opacity: 0.58,
      }),
    ],
  },
);
const metal = study(
  "enamel",
  "旋转体的明暗边界",
  "视觉与品牌",
  "在同一光源下对照两个不同倾角的环面。拖动改变视点，或增大管径观察内缘消失的过程。暗面和高光都由面片法线计算。",
  {
    background: "#0d1b29",
    palette: ["#eba453", "#85aeb6", "#f8eed4", "#db7045", "#9edccd", "#204363"],
    duration: 18,
    autoplay: true,
    speed: 0.55,
    interaction: "drag",
    state: { time: 4.7 },
    parameter: {
      label: "截面半径系数",
      min: 0.2,
      max: 1.5,
      step: 0.05,
      value: 1.16,
    },
    layers: [
      {
        type: "surface",
        form: "torus",
        cx: 0.272,
        cy: 0.51,
        scale: 0.775,
        columns: 80,
        rows: 24,
        tilt: 22,
        ink: 0,
      },
      {
        type: "surface",
        form: "torus",
        cx: 0.728,
        cy: 0.5,
        scale: 0.775,
        columns: 80,
        rows: 24,
        tilt: 54,
        ink: 4,
      },
      label("A    /    22°", 0.05, 0.095, 2),
      label("B    /    54°", 0.95, 0.905, 2, "end"),
      label("同一曲面     /     两种倾角", 0.052, 0.905, 1, "start", 22),
    ],
  },
);
const flare = ["px", 0.5, "-", 0.44, "*", "u", 0.5, "-", "-"];
const grating = study(
  "grating",
  "移过字面的光栅",
  "视觉与品牌",
  "等间距网格被移动的波峰局部压紧，产生一列流动的深色条纹。横向拖动改变光栅中心，纵向拖动改变波峰高度，滑块控制间距的起伏。",
  {
    background: "#f8efda",
    palette: ["#1b3546", "#155968", "#213242", "#c63822"],
    duration: 13,
    autoplay: true,
    speed: 0.65,
    state: { time: 2.4, px: 0.4, py: 0.36 },
    interaction: "drag",
    parameter: {
      label: "光栅起伏",
      min: 0.08,
      max: 0.33,
      value: 0.23,
      step: 0.01,
    },
    layers: [
      line(
        horizontal(),
        [
          "v",
          0.5,
          "-",
          1.34,
          "*",
          ...flare,
          8,
          "*",
          "t",
          "tau",
          "*",
          "+",
          "v",
          7,
          "*",
          "+",
          "sin",
          "k",
          "*",
          "py",
          0.4,
          "+",
          "*",
          "+",
        ],
        { cy: 0.47, count: 86, samples: 121, stroke: 1.75, opacity: 0.92 },
      ),
      { ...label("MOTION", 0.5, 0.46, 3, "middle", 143), weight: "bold" },
      label("VIBENOTES", 0.054, 0.912, 0, "start", 23),
      label("光栅实验   /   06", 0.948, 0.912, 0, "end", 24),
    ],
  },
);
pressStudies.push(imprint, metal, grating);

// A finite wave train. Its envelope vanishes at the two ends of the plate.
// Each family is parameterised over the same wave, with independent line ink.
const train = (origin, span, count, ink) => {
  const v = ["v", span, "*", origin, "+"];
  const arg = [
    "u",
    2.1,
    "*",
    ...v,
    0.71,
    "*",
    "+",
    "t",
    "-",
    "px",
    0.45,
    "*",
    "+",
    "tau",
    "*",
  ];
  return line(
    horizontal(),
    [
      ...v,
      0.5,
      "-",
      0.78,
      "*",
      ...arg,
      "sin",
      "k",
      "*",
      "u",
      "pi",
      "*",
      "sin",
      "*",
      "py",
      0.6,
      "+",
      "*",
      "+",
    ],
    { samples: 131, count, ink, stroke: 2 },
  );
};
const pulse = study(
  "voiceprint",
  "行进的声纹",
  "视觉与品牌",
  "用三组等相位线刻画同一个波面。水平拖动让相位提前，垂直拖动放大波峰。可用作音频产品封面，图形为波动示意。",
  {
    background: "#0b182f",
    palette: ["#ffb67c", "#6bf2d1", "#4288aa", "#f8eed4"],
    duration: 12,
    autoplay: true,
    speed: 0.73,
    interaction: "drag",
    state: { time: 4.9, px: 0.57, py: 0.41 },
    parameter: {
      label: "包络振幅",
      min: 0.05,
      max: 0.48,
      step: 0.01,
      value: 0.44,
    },
    layers: [
      train(0.01, 0.216, 20, 0),
      train(0.238, 0.386, 37, 1),
      train(0.635, 0.365, 34, 2),
      label("VOICE     /     07", 0.042, 0.096, 3),
      label("波动示意", 0.957, 0.906, 0, "end"),
    ],
  },
);
// Each section is an ellipse in perspective. Both projected radii are
// evaluated from the same local frame. No frame images are involved.
const theta = ["v", "tau", "*", "t", "tau", "*", "+"];
const radius = [
  0.57,
  ...theta,
  3,
  "*",
  "t",
  "tau",
  "*",
  "+",
  "sin",
  "k",
  "*",
  "+",
  ...orbit,
  "cos",
  0.196,
  "*",
  "+",
];
const resonant = study(
  "resonance",
  "环面的连续剖面",
  "空间与粒子",
  "把一圈截面投影到纸面上，逐渐调大半径起伏，看圆环变成三个相连的波峰。适合对照参数几何、结构设计与动态品牌封面。",
  {
    background: "#f0e9db",
    palette: ["#14403b", "#ac391f", "#5a7167"],
    duration: 23,
    autoplay: true,
    speed: 0.52,
    parameter: {
      label: "半径起伏",
      min: 0,
      max: 0.24,
      value: 0.17,
      step: 0.01,
    },
    state: { time: 3.6 },
    layers: [
      line(
        [...radius, ...theta, "cos", "*", 1.52, "*"],
        [
          ...radius,
          ...theta,
          "sin",
          "*",
          0.61,
          "*",
          ...orbit,
          "sin",
          0.32,
          "*",
          "+",
        ],
        { samples: 72, count: 98, stroke: 1.75, opacity: 0.94, cx: 0.629 },
      ),
      label("RING    /    08", 0.051, 0.098, 2),
      { ...label("回声", 0.047, 0.472, 1, "start", 77), weight: "bold" },
      label("连续剖面", 0.055, 0.61, 0),
      label("KINETIC    STUDIES", 0.051, 0.91, 0, "start", 20),
    ],
  },
);
pressStudies.push(pulse, resonant);
