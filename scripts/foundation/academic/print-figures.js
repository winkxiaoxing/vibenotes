import {
  C,
  box,
  ln,
  path,
  pt,
  text,
  label,
  serif,
  grid,
  many,
  gradient,
  group,
  saveArt,
} from "./art.js";
import {
  reasoning,
  palmArithmetic,
  arithmetic,
  robots,
  delta,
  signed,
  retrieval,
  tasks,
  differences,
} from "./evidence.js";
const {
  ink,
  blue,
  sky,
  ice,
  lilac,
  violet,
  amber,
  red,
  pine,
  sea,
  stone,
  line,
  bg,
  white,
} = C;
const centers = (a, b, i, n) => a + ((i + 0.5) * (b - a)) / n;
const axis = (v, lo, hi, a, b) => a + ((v - lo) * (b - a)) / (hi - lo);
const tag = (x, y, k, title, c = blue) =>
  label(x, y, k, 26, c) + text(x + 48, y, title, 27, ink, 700);
const key = (x, y, k, color, shape = "circle") =>
  (shape === "circle"
    ? pt(x, y - 8, 8.8, color)
    : box(x - 8, y - 16, 16, 16, color)) + text(x + 20, y, k, 22, ink, 500);
const subhead = (x, y, t) => text(x, y, t, 22, stone, 500);

function route() {
  // Distances proportional to the actual trip in Wang et al., Table 4.
  const pos = (t) => 45 + 8.9 * t;
  let s = tag(5, 33, "A", "第二次停靠的位置") + subhead(5, 75, "全程 60 英里");
  s +=
    many(3, (i) => {
      const a = [0, 20, 45][i],
        b = [20, 45, 60][i],
        c = i === 1 ? violet : sky;
      return (
        box(pos(a), 164, pos(b) - pos(a), 23, c) +
        label((pos(a) + pos(b)) / 2, 226, b - a, 29, c, "middle")
      );
    }) +
    many(4, (i) => pt(pos([0, 20, 45, 60][i]), 175, 12, white, ink, 4)) +
    text(45, 135, "起点", 21, stone, 500, "middle") +
    text(pos(20), 135, "第一站", 21, blue, 600, "middle") +
    text(pos(45), 135, "第二站", 21, violet, 600, "middle") +
    text(pos(60), 135, "终点", 21, stone, 500, "middle") +
    path(`M${pos(20)} 248 v 11 H${pos(60)} v -11`, blue, 2.5) +
    text(
      (pos(60) + pos(20)) / 2,
      300,
      "误把剩余 40 英里全算入",
      22,
      blue,
      500,
      "middle",
    );
  const y = [400, 467, 534];
  return (
    s +
    ln(0, 340, 623, 340, line, 2) +
    ["贪心", "采样 A", "采样 B"]
      .map(
        (k, i) =>
          text(5, y[i], k, 25, i ? violet : blue, 700) +
          serif(
            183,
            y[i],
            ["60 − 20", "60 − 20 − 15", "(60 − 15) − 20"][i],
            32,
            ink,
          ) +
          label(598, y[i], i ? "25" : "40", 31, i ? violet : blue, "end"),
      )
      .join("")
  );
}
function taskDots() {
  let s =
    tag(0, 33, "B", "算术任务准确率（%）") +
    key(6, 79, "贪心", blue) +
    key(185, 79, "自一致性", violet, "square");
  const [a, b] = reasoning[2].math;
  const x = (v) => axis(v, 0, 100, 159, 582);
  s += many(
    5,
    (i) =>
      ln(x(i * 25), 110, x(i * 25), 504, line, 1.6) +
      label(x(i * 25), 543, i * 25, 22, stone, "middle", 400),
  );
  return (
    s +
    many(6, (i) => {
      const y = centers(110, 504, i, 6),
        l = x(a[i]),
        r = x(b[i]);
      const t = Math.abs(r - l) < 20 ? 9 : 0;
      return (
        label(0, y + 8, arithmetic[i], 22, ink) +
        ln(l, y - t, r, y + t, "#8195B9", 4) +
        pt(l, y - t, 8.5, blue) +
        box(r - 8, y + t - 8, 16, 16, violet) +
        label(694, y + 8, signed(delta(a[i], b[i])), 24, violet, "end")
      );
    }) +
    label(694, 78, "Δ pp", 22, violet, "end")
  );
}
function votePanel() {
  return route() + ln(665, 4, 665, 554, line, 2) + group(705, 0, taskDots());
}
// The article discusses answer extraction. Trace the two equal answers into
// a single node, keeping the independent greedy run outside of that path.
function votePaths() {
  const [greedy, sampled] = reasoning[2].math;
  const H = 284;
  const x = (i) => 772 + 105 * i;
  let s =
    tag(0, 34, "A", "从算式抽取答案") +
    tag(686, 34, "B", "PaLM-540B 准确率（%）") +
    ln(632, 0, 632, 557, line, 2) +
    subhead(0, 93, "对照") +
    subhead(150, 93, "计算路径") +
    subhead(478, 93, "答案（英里）") +
    ln(0, 117, 603, 117, line, 1.6) +
    text(0, 183, "贪心", 26, blue, 700) +
    serif(150, 183, "60 − 20", 33, ink) +
    ln(273, 173, 488, 173, blue, 2.8, 1, "8 5") +
    label(537, 187, 40, 41, blue, "middle") +
    ln(0, 230, 603, 230, line, 1.6) +
    subhead(0, 289, "采样") +
    subhead(150, 289, "不同顺序") +
    subhead(483, 289, "相同答案") +
    text(0, 375, "路径一", 26, violet, 700) +
    serif(150, 375, "60 − 20 − 15", 33, ink) +
    text(0, 494, "路径二", 26, violet, 700) +
    serif(150, 494, "(60 − 15) − 20", 33, ink) +
    path(
      "M377 365 C433 365 438 425 502 425 M377 484 C433 484 438 425 502 425",
      violet,
      4,
    ) +
    pt(537, 425, 43, violet) +
    label(537, 439, 25, 40, white, "middle") +
    box(684, 78, 29, 16, blue) +
    text(724, 94, "贪心", 22, ink) +
    box(825, 78, 29, 16, violet) +
    text(865, 94, "自一致性", 22, ink) +
    subhead(1155, 94, "Δ 为增量（百分点）");
  for (const tick of [0, 25, 50, 75, 100]) {
    const y = 429 - (H * tick) / 100;
    s +=
      ln(722, y, 1384, y, line, 1.6) +
      label(705, y + 8, tick, 22, stone, "end", 400);
  }
  s += text(706, 531, "Δ", 24, stone, 600, "end");
  return (
    s +
    many(6, (i) => {
      const bar = (dx, value, col) =>
        box(x(i) + dx, 429 - (value * H) / 100, 29, (value * H) / 100, col);
      return (
        bar(-33, greedy[i], blue) +
        bar(4, sampled[i], violet) +
        label(x(i), 472, arithmetic[i], 21, ink, "middle") +
        label(
          x(i),
          532,
          signed(delta(greedy[i], sampled[i])),
          23,
          violet,
          "middle",
        )
      );
    })
  );
}
function room() {
  let s = tag(6, 37, "B", "未见房间 3　/　倒水成功次数", pine);
  const colors = [sea, sea, sea, red];
  s += robots
    .map(([k, , val], i) => {
      const y = 106 + i * 68,
        n = (val * 8) / 100;
      return (
        text(7, y + 9, k, 26, ink, 600) +
        many(8, (j) =>
          pt(
            208 + j * 61,
            y,
            16,
            j < n ? colors[i] : white,
            j < n ? colors[i] : "#A6BDBA",
            3,
          ),
        ) +
        label(793, y + 9, n + " / 8", 28, colors[i], "end")
      );
    })
    .join("");
  return (
    s +
    ln(4, 362, 795, 362, "#B4C8C5", 2) +
    pt(22, 403, 11, sea) +
    text(46, 411, "成功", 23, ink, 500) +
    pt(177, 403, 11, white, "#A6BDBA", 3) +
    text(202, 411, "未成功", 23, ink, 500) +
    text(792, 411, "按结果归类，未给出试验次序", 21, stone, 500, "end")
  );
}
export const exhibitFigures = {
  "vote-panel": [
    "左图按比例画出两站间的 25 英里，右图比较 PaLM 的六组准确率。",
    1400,
    566,
    votePanel,
  ],
  "robot-events": [
    "未见房间 3 的成功次数由原表换算，各行为 4、5、2、5 次。",
    810,
    440,
    room,
  ],
};

function dprPlot() {
  const { bm25, dpr } = retrieval;
  const x = (v) => axis(v, 0, 100, 171, 668);
  const origin = 1012;
  let s =
    tag(0, 31, "A", "前 20 段命中率（%）", pine) +
    tag(733, 31, "B", "最终答案精确匹配率的增减（pp）", pine) +
    key(411, 29, "BM25", pine) +
    key(553, 29, "DPR", red, "square");
  for (const v of [0, 20, 40, 60, 80, 100])
    s +=
      ln(x(v), 87, x(v), 360, line, 1.5) +
      label(x(v), 76, v, 22, stone, "middle", 400);
  for (const v of [-10, -5, 0, 5, 10]) {
    const px = origin + v * 18;
    s +=
      ln(px, 87, px, 360, v === 0 ? ink : line, v === 0 ? 2.8 : 1.4) +
      label(px, 76, v, 22, stone, "middle", 400);
  }
  s += label(1394, 76, "BM25 → DPR (%)", 21, stone, "end");
  tasks.forEach((name, j) => {
    const a = bm25[0][j],
      b = dpr[0][j],
      y = centers(87, 365, j, 5);
    const off = Math.abs(x(a) - x(b)) < 19 ? 7 : 0;
    const q = bm25[2][j],
      r = dpr[2][j],
      d = delta(q, r),
      hue = d < 0 ? red : pine;
    const end = origin + d * 18,
      tip = Math.min(11, Math.abs(12 * d)) * Math.sign(d);
    s +=
      label(0, y + 9, name, 26, ink) +
      ln(0, y + 27, 1395, y + 27, "#DBE8E4", 1.4) +
      ln(x(a), y - off, x(b), y + off, "#587D77", 4) +
      pt(x(a), y - off, 9, pine) +
      box(x(b) - 8, y + off - 8, 16, 16, red) +
      label(790, y + 8, signed(d), 24, hue, "end") +
      ln(origin, y, end - tip, y, hue, 9) +
      path("M" + end + " " + y + "l" + -tip + " -12v24z", hue, 1, hue) +
      label(
        1394,
        y + 8,
        q.toFixed(1) + " → " + r.toFixed(1),
        23,
        ink,
        "end",
        500,
      );
  });
  return s;
}
const mathGains = reasoning.map((r) => differences(...r.math));
const allMean = mathGains.flat().reduce((a, b) => a + b) / 30;
const shades = [blue, "#007C7C", violet, "#AD501F", "#4C7BBF"];
function stripChart() {
  let s = "";
  const keys = ["UL2", "LaMDA", "PaLM", "GPT-3 · 001", "GPT-3 · 002"];
  const x = (v) => axis(v, 0, 25, 220, 1230),
    top = 108,
    bottom = 520;
  for (let i = 0; i < 5; i++)
    s += key(
      208 + 219 * i,
      31,
      keys[i],
      shades[i],
      i < 3 ? "circle" : "square",
    );
  for (const t of [0, 5, 10, 15, 20, 25])
    s +=
      ln(x(t), top, x(t), bottom, line, 1.6) +
      label(x(t), 88, t, 25, stone, "middle", 400);
  s +=
    text(0, 88, "增量 / pp", 25, ink, 600) +
    text(1390, 88, "均值", 25, ink, 600, "end");
  for (let j = 0; j < 6; j++) {
    const y = centers(top, bottom, j, 6);
    s +=
      label(2, y + 9, arithmetic[j], 27, ink) +
      ln(0, y + 33, 1390, y + 33, line, 1.4);
    const vals = mathGains.map((r) => r[j]);
    const lo = Math.min(...vals),
      hi = Math.max(...vals);
    s += ln(x(lo), y, x(hi), y, "#BED1E6", 4);
    vals.forEach((v, i) => {
      const cy = y + (i - 2) * 11;
      s +=
        ln(x(v), y, x(v), cy, shades[i], 2) +
        (i < 3
          ? pt(x(v), cy, 8, shades[i], white, 1.6)
          : box(x(v) - 6.8, cy - 6.8, 13.6, 13.6, shades[i]));
    });
    s += label(
      1390,
      y + 9,
      (vals.reduce((a, b) => a + b) / 5).toFixed(2),
      27,
      blue,
      "end",
    );
  }
  return (
    s +
    ln(x(allMean), top, x(allMean), bottom, red, 2.5, 1, "9 6") +
    text(x(allMean), 564, "等权均值   9.56", 25, red, 600, "middle")
  );
}
function leaveOut() {
  // Leave one task out on the left, one model setting on the right.
  // Recompute the means in integer tenths before rounding the print labels.
  const leave = (i, byModel) => {
    const values = mathGains.flatMap((r, j) =>
      r.filter((_, k) => i !== (byModel ? j : k)),
    );
    const total = values.reduce((a, b) => a + Math.round(b * 10), 0);
    return [
      total / (10 * values.length),
      (Math.round((total * 10) / values.length) / 100).toFixed(2),
    ];
  };
  const x = (v) => 178 + (v - 8) * 140;
  const y = (v) => 360 - (v - 8) * 90;
  let s =
    tag(0, 31, "A", "留出一项任务 / pp", blue) +
    tag(750, 31, "B", "留出一种模型配置 / pp", violet) +
    ln(720, 0, 720, 417, line, 2);
  for (const v of [8, 9, 10, 11]) {
    s +=
      ln(x(v), 94, x(v), 407, line, 1.6) +
      label(x(v), 80, v, 23, stone, "middle", 400) +
      ln(830, y(v), 1440, y(v), line, 1.6) +
      label(810, y(v) + 8, v, 23, stone, "end", 400);
  }
  s +=
    ln(x(allMean), 94, x(allMean), 407, stone, 2.3, 1, "8 5") +
    ln(830, y(allMean), 1440, y(allMean), stone, 2.3, 1, "8 5");
  arithmetic.forEach((name, i) => {
    const [m, value] = leave(i, false),
      cy = centers(94, 407, i, arithmetic.length);
    s +=
      label(0, cy + 8, name, 22, ink) +
      ln(x(allMean), cy, x(m), cy, blue, 4) +
      pt(x(m), cy, 8.5, blue) +
      label(690, cy + 8, value, 23, blue, "end");
  });
  ["UL2", "LaMDA", "PaLM", "GPT3-001", "GPT3-002"].forEach((name, i) => {
    const [m, value] = leave(i, true),
      cx = centers(830, 1440, i, 5),
      col = m > allMean ? violet : pine;
    s +=
      box(
        cx - 33,
        Math.min(y(m), y(allMean)),
        66,
        Math.max(1, Math.abs(y(m) - y(allMean))),
        col,
      ) +
      label(cx, y(m) + (m > allMean ? -11 : 27), value, 23, col, "middle") +
      label(cx, 405, name, 22, ink, "middle");
  });
  return s;
}
export const studyResults = {
  "sc-paths": [
    "两条采样路径都得到 25，贪心得到 40。右图逐项比较六个任务中两种解码方式的准确率。",
    1400,
    566,
    votePaths,
  ],
  "dpr-endpoints": [
    "BM25 与 DPR 在五个测试集的段落命中率和答案精确匹配率。",
    1400,
    370,
    dprPlot,
  ],
  "sc-deltas": [
    "同一任务的五个绝对增量。形状与颜色标明模型版本。",
    1400,
    580,
    stripChart,
  ],
  "sc-leave-out": [
    "逐一剔除任务或配置，展示剩余单元的等权均值。",
    1440,
    425,
    leaveOut,
  ],
};

// Two couplings of the same observed marginals, not two measured trials.
function boundsPlot() {
  const { before, after, fixed, lost, both } = palmArithmetic.at(-1);
  const colors = [blue, pine, red, "#D5DFEC"];
  const labels = ["两种都对", "错 → 对", "对 → 错", "两种都错"];
  const left = 161,
    right = 1345,
    x = (p) => left + ((right - left) * p) / 100;
  let s = labels
    .map(
      (str, i) =>
        box(168 + 272 * i, 7, 26, 25, colors[i]) +
        text(207 + 272 * i, 29, str, 26, ink, 590),
    )
    .join("");
  for (let i = 0; i < 2; i++) {
    const y = 70 + i * 95;
    const parts = [
      both[1 - i],
      fixed[i],
      lost[i],
      +(100 - before - fixed[i]).toFixed(1),
    ];
    s += text(3, y + 43, i ? "上界情形" : "下界情形", 27, ink, 650);
    let sum = 0;
    parts.forEach((v, j) => {
      if (v === 0) return;
      s +=
        box(x(sum), y, x(v) - left, 67, colors[j]) +
        label(
          x(sum + v / 2),
          y + 45,
          v.toFixed(1) + "%",
          30,
          j === 3 ? ink : white,
          "middle",
          700,
        );
      sum += v;
    });
    if (
      Math.abs(sum - 100) > 0.0001 ||
      Math.abs(parts[0] + parts[1] - after) > 0.0001
    )
      throw Error("Inconsistent percentages");
  }
  return (
    s +
    ln(left, 253, right, 253, ink, 2) +
    many(
      6,
      (i) =>
        ln(x(20 * i), 253, x(20 * i), 263, ink, 2) +
        label(x(20 * i), 294, i * 20 + "%", 25, stone, "middle", 500),
    )
  );
}
studyResults["sc-bounds"] = [
  "PaLM 在 GSM8K 的正确率从 56.5% 到 74.4%。两个可能的配对构成里，改对比例分别为 17.9% 和 43.5%，均与这两项边际读数相容。",
  1400,
  310,
  boundsPlot,
];
