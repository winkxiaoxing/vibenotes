import { C, box, ln, path, pt, label, serif, group, text } from "./art.js";
import { projections, scaling, modelGap } from "./evidence.js";
const top = (k, x, s) =>
  serif(x, 49, k, 37, C.blue, 700) + text(x + 44, 48, s, 28, C.ink, 660);
const triangle = (x, y, c) => path(`M${x} ${y - 12}l11 20h-22z`, C.white, 2, c);
const diamond = (x, y, c) =>
  path(`M${x} ${y - 13}l13 13 -13 13 -13 -13z`, C.white, 2, c);
function projection() {
  const x = (v) => 127 + (Math.log10(v) + 0.65) * 110;
  const y = (v) => 599 - (Math.log10(v) - 0.5) * 90;
  const X = (v) => 798 + (v - 30) * 1.53;
  const Y = (v) => 599 - v * 0.284;
  const guide = (a, b) => ln(x(a), y(b), x(a), y(3.16), C.line, 1.25);
  return (
    top("a", 23, "方法一的规模外推") +
    top("b", 733, "同等训练算力下的两次训练") +
    ln(20, 83, 1235, 83, C.ink, 2) +
    ln(694, 105, 694, 710) +
    label(111, 129, "Tokens  /  B", 24, C.stone) +
    label(778, 129, "Tokens  /  B", 24, C.stone) +
    [1, 10, 100, 1000, 10000]
      .map(
        (v) =>
          guide(v, 300000) +
          label(
            x(v),
            640,
            v >= 1000 ? v / 1000 + "k" : v,
            22,
            C.stone,
            "middle",
            400,
          ),
      )
      .join("") +
    [10, 100, 1000, 10000, 100000]
      .map(
        (v) =>
          ln(127, y(v), 653, y(v), C.line, 1.4) +
          label(
            110,
            y(v) + 8,
            v >= 1000 ? v / 1000 + "k" : v,
            23,
            C.stone,
            "end",
            400,
          ),
      )
      .join("") +
    box(x(30), y(1600), x(310) - x(30), y(180) - y(1600), C.ice, 0.42) +
    path(
      projections
        .map(([a, , b], i) => (i ? "L" : "M") + x(a) + " " + y(b))
        .join(" "),
      C.blue,
      3.6,
      "none",
      1,
      "7 5",
    ) +
    projections
      .map(([a, , b]) => pt(x(a), y(b), 7.5, C.white, C.blue, 3.6))
      .join("") +
    ln(127, 150, 127, 599, C.ink, 1.6) +
    ln(127, 599, 656, 599, C.ink, 1.6) +
    label(391, 693, "Parameters  /  B   (log₁₀)", 25, C.ink, "middle") +
    [50, 100, 150, 200, 250, 300]
      .map(
        (v) =>
          label(X(v), 640, v, 22, C.stone, "middle", 400) +
          ln(X(v), Y(0), X(v), 605, C.ink, 2),
      )
      .join("") +
    [0, 500, 1000, 1500]
      .map(
        (v) =>
          ln(X(20), Y(v), X(310), Y(v), C.line, 1.4) +
          label(X(20) - 11, Y(v) + 8, v, 23, C.stone, "end", 400),
      )
      .join("") +
    label(1006, 693, "Parameters  /  B", 25, C.ink, "middle") +
    ln(X(20), 145, X(20), 599, C.ink, 1.6) +
    ln(X(20), 599, X(310), 599, C.ink, 1.6) +
    triangle(X(70), Y(1400), C.violet) +
    ln(X(70) + 15, Y(1400), X(70) + 42, Y(1400), C.violet, 2) +
    label(X(70) + 49, Y(1400) + 8, "Chinchilla", 28, C.violet) +
    label(X(70) + 49, Y(1400) + 44, "70B · 1,400B", 24, C.stone, "start", 400) +
    diamond(X(280), Y(300), C.red) +
    ln(X(280) - 15, Y(300), X(280) - 48, Y(300), C.red, 2) +
    label(X(280) - 56, Y(300) + 8, "Gopher", 28, C.red, "end") +
    label(X(280) - 56, Y(300) + 44, "280B · 300B", 24, C.stone, "end", 400) +
    path(
      `M${X(70)} ${Y(1400) + 20} V${Y(300)} H${X(280) - 180}`,
      C.ice,
      1.8,
      "none",
      1,
      "5 6",
    ) +
    ln(22, 735, 1234, 735, C.ink, 1.6)
  );
}
function factors() {
  const x = (t) => 320 + (t - 1) * 171;
  const shape = (i, t, y) =>
    i ? box(x(t) - 8, y - 8, 16, 16, C.violet) : pt(x(t), y, 9, C.blue);
  return (
    text(15, 39, "算力增至 10 倍", 26, C.ink, 700) +
    shape(0, 1, 30) +
    text(341, 38, "模型参数", 22, C.blue, 660) +
    shape(1, 2.27, 30) +
    text(556, 38, "训练词元", 22, C.violet, 660) +
    [1, 2, 3, 4, 5, 6]
      .map(
        (v) =>
          ln(x(v), 72, x(v), 345) +
          label(x(v), 387, v + "×", 23, C.stone, "middle", 400),
      )
      .join("") +
    scaling
      .map(([name, a, b], j) => {
        const y = 109 + 68 * j;
        return (
          text(16, y + 9, name, 24, C.ink, 640) +
          [a, b]
            .map((v, i) => {
              const t = 10 ** v,
                h = y + (i ? 12 : -12);
              return (
                ln(x(1), h, x(t), h, i ? C.violet : C.blue, 2.5, 0.9) +
                shape(i, t, h) +
                label(
                  x(t) + 20,
                  h + 7,
                  t.toFixed(2) + "×",
                  22,
                  i ? C.violet : C.blue,
                )
              );
            })
            .join("")
        );
      })
      .join("")
  );
}
export const computeArt = {
  "compute-map": [
    "方法一的九个估计点呈对数线性趋势。同一算力预算下，实际训练的 Chinchilla 为 70B 参数和 1,400B 词元，Gopher 为 280B 和 300B。",
    1260,
    754,
    projection,
  ],
  "compute-growth": [
    "假定算力扩大十倍，按各方法指数计算最优参数与训练数据量的相对变化。",
    1250,
    412,
    factors,
  ],
};

// Both panels include all 57 subjects. Use an identity line rather than
// fitting a regression to subjects of different sizes and difficulty.
function subjects() {
  const x = (n) => 83 + (n - 20) * 4.55;
  const y = (n) => 472 - (n - 20) * 4.55;
  const u = (i) => 563 + 11.8 * i;
  const v = (d) => 102 + (20 - d) * 14.8;
  const axis = (a, b, s, k = "end") => label(a, b, s, 22, C.stone, k, 420);
  const color = (d) => (d > 0 ? C.blue : d < 0 ? C.red : C.violet);
  const ticks = [20, 40, 60, 80, 100];
  return (
    top("a", 7, "五样本准确率（%）") +
    top("b", 492, "逐科差值（百分点）") +
    ln(0, 66, 1250, 66, C.ink, 1.8) +
    ln(478, 85, 478, 531, C.line, 1.4) +
    label(84, 94, "Chinchilla", 22, C.blue) +
    ticks
      .map(
        (t) =>
          ln(x(t), y(20), x(t), y(100), C.line, 1.6) +
          ln(x(20), y(t), x(100), y(t), C.line, 1.6) +
          axis(x(t), 503, t, "middle") +
          axis(65, y(t) + 7, t),
      )
      .join("") +
    ln(x(20), y(20), x(100), y(100), C.stone, 2, 1, "8 6") +
    label(265, 541, "Gopher", 24, C.blue, "middle") +
    modelGap
      .map(([, a, b, d]) =>
        d > 0
          ? pt(x(a), y(b), 6.3, color(d), C.white, 1.3, 0.87)
          : d < 0
            ? diamond(x(a), y(b), color(d))
            : box(x(a) - 7, y(b) - 7, 14, 14, color(d)),
      )
      .join("") +
    [20, 15, 10, 5, 0, -5]
      .map(
        (t) =>
          ln(
            550,
            v(t),
            1240,
            v(t),
            t === 0 ? C.ink : C.line,
            t === 0 ? 2.2 : 1.5,
          ) + axis(538, v(t) + 7, t),
      )
      .join("") +
    modelGap
      .map(([, a, b, d], i) =>
        d === 0
          ? box(u(i) - 4.5, v(0) - 4.5, 9, 9, color(d))
          : box(
              u(i) - 4.2,
              Math.min(v(0), v(d)),
              8.4,
              14.8 * Math.abs(d),
              color(d),
            ),
      )
      .join("") +
    [1, 10, 20, 30, 40, 50, 57]
      .map((n) => axis(u(n - 1), 505, n, "middle"))
      .join("") +
    text(890, 541, "学科序位（由低至高）", 24, C.ink, 550, "middle") +
    label(627, 135, "+19.1", 30, C.blue) +
    text(726, 135, "最大差值", 23, C.stone, 530) +
    label(627, 179, "+7.6", 30, C.blue) +
    text(726, 179, "中位数", 23, C.stone, 530) +
    label(627, 223, "−5.0", 30, C.red) +
    text(726, 223, "最小差值", 23, C.stone, 530)
  );
}
computeArt["compute-mmlu"] = [
  "57 个学科逐一比较。51 项上升、2 项持平、4 项下降。虚线为准确率相等，柱图按差值升序排列。",
  1260,
  554,
  subjects,
];
