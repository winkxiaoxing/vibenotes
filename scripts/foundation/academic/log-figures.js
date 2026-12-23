import {
  C,
  box,
  ln,
  path,
  pt,
  label,
  serif,
  many,
  group,
  text,
} from "./art.js";
import {
  humanEval,
  contextQA,
  delta,
  signed,
  strongerTests,
  passAtK,
} from "./evidence.js";
const pine = "#175c55",
  gold = "#ad4629",
  light = "#c8dcd7",
  dark = "#122e30",
  mid = "#52766f";
const dot = (x, y, j) =>
  [
    pt(x, y, 8, pine),
    box(x - 7, y - 7, 14, 14, C.blue),
    path(`M${x} ${y - 10} l9 17h-18z`, C.violet, 1, C.violet),
  ][j];
function move() {
  const x = (j) => 183 + 50 * j;
  const strip = (z, r) => {
    const y = 92 + 139 * r;
    return (
      serif(26, y + 57, ["a", "b", "c"][r], 44, dark, 600) +
      text(77, y + 51, ["前部", "中部", "尾部"][r], 26, dark, 650) +
      many(20, (j) => {
        const main = j === z;
        return (
          box(x(j), y, 44, 84, main ? gold : light) +
          many(5, (k) =>
            ln(
              x(j) + 8,
              y + 13 + k * 9,
              x(j) + (k === 4 ? 25 : 36),
              y + 13 + k * 9,
              main ? C.white : mid,
              2.2,
              0.85,
            ),
          ) +
          (main
            ? pt(x(j) + 22, y + 66, 6.2, C.white)
            : label(
                x(j) + 22,
                y + 74,
                (j + 1).toString().padStart(2, "0"),
                16,
                dark,
                "middle",
                400,
              )) +
          (main
            ? path(`M${x(j) + 11} ${y - 21}h22l-11 14z`, gold, 1, gold)
            : "")
        );
      })
    );
  };
  return (
    box(183, 15, 25, 24, gold) +
    text(224, 36, "含标注答案的段落", 25, gold, 630) +
    box(524, 15, 25, 24, light) +
    text(565, 36, "干扰段落", 25, dark, 630) +
    label(1175, 36, "k = 20", 25, dark, "end") +
    strip(0, 0) +
    strip(9, 1) +
    strip(19, 2) +
    ln(183, 498, 1175, 498, mid, 2) +
    label(183, 538, "01", 23, mid) +
    text(680, 538, "文档在输入中的位置", 24, mid, 530, "middle") +
    label(1175, 538, "20", 23, mid, "end")
  );
}
function mirror() {
  // The same 0–100 scale is applied on both sides of the model label.
  const L = 446,
    R = 834,
    s = 4.15;
  return (
    label(L, 45, "Closed book", 29, pine, "end") +
    label(640, 45, "Model", 26, dark, "middle") +
    label(R, 45, "Oracle", 29, gold) +
    [0, 25, 50, 75, 100]
      .map((v) =>
        [L - v * s, R + v * s]
          .map(
            (t) =>
              label(t, 527, v, 23, mid, "middle", 500) +
              ln(t, 78, t, 490, light, 1.8),
          )
          .join(""),
      )
      .join("") +
    contextQA
      .map(([name, a, b], i) => {
        const y = 109 + i * 69;
        return (
          box(L - s * a, y - 19, s * a, 38, pine) +
          box(R, y - 19, s * b, 38, gold) +
          label(L - s * a + 12, y + 8, a.toFixed(1) + "%", 23, C.white) +
          label(R + s * b - 12, y + 8, b.toFixed(1) + "%", 23, C.white, "end") +
          label(640, y + 8, name, 24, dark, "middle", 650)
        );
      })
      .join("") +
    ln(8, 552, 1272, 552, mid, 1.5)
  );
}
function query() {
  const x = 979,
    y = 212,
    before = 45.6,
    after = 100;
  const ring = (r, value, color) => {
    const length = Math.PI * 2 * r;
    return (
      pt(x, y, r, "none", light, 22) +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="22" transform="rotate(-90 ${x} ${y})" stroke-dasharray="${(length * value) / 100} ${length}"/>`
    );
  };
  const question = (x, cy, color) =>
    pt(x, cy, 36, color) + label(x, cy + 10, "Q", 31, C.white, "middle");
  const row = (cy, twice) => {
    const color = twice ? pine : gold;
    const x0 = twice ? 143 : 68;
    return (
      (twice ? question(91, cy, color) : "") +
      ln(x0, cy, 405, cy, mid, 3.2) +
      path("M398 " + (cy - 9) + "l16 9 -16 9z", mid, 1, mid) +
      text((405 + x0) / 2, cy - 16, "300 对键值", 26, dark, 530, "middle") +
      question(461, cy, color) +
      text(
        627,
        cy - 20,
        twice ? "首尾各提问一次" : "只在末尾提问",
        26,
        dark,
        580,
        "middle",
      ) +
      serif(
        627,
        cy + 39,
        (twice ? after : before).toFixed(1) + "%",
        52,
        color,
        650,
        "middle",
      )
    );
  };
  return (
    text(52, 49, "输入次序", 27, dark, 640) +
    text(627, 49, "最差位置准确率", 27, dark, 640, "middle") +
    ln(52, 74, 744, 74, mid, 1.7) +
    row(164, false) +
    ln(52, 242, 744, 242, light, 1.6) +
    row(330, true) +
    ring(164, after, pine) +
    ring(124, before, gold) +
    serif(
      x,
      y + 3,
      "+" + (after - before).toFixed(1),
      53,
      dark,
      650,
      "middle",
    ) +
    text(x, y + 46, "个百分点", 25, dark, 520, "middle")
  );
}
function codex() {
  const x = (i) =>
    95 + Math.log10([12, 25, 42, 85, 300, 679, 2500, 12000][i] / 12) * 330;
  const y = (v) => 469 - v * 5.05;
  const series = [pine, C.blue, C.violet];
  return (
    label(22, 42, "pass@k  /  %", 25, C.ink) +
    [0, 20, 40, 60, 80]
      .map(
        (v) =>
          label(73, y(v) + 8, v, 23, C.stone, "end", 400) +
          ln(95, y(v), 1109, y(v), C.line, 1.3),
      )
      .join("") +
    ln(95, 65, 95, 469, C.ink, 1.7) +
    humanEval
      .map(
        ([s], i) =>
          label(x(i), 508, s, 22, C.ink, "middle", 460) +
          ln(x(i), 469, x(i), 479, C.ink, 1.9),
      )
      .join("") +
    [1, 10, 100]
      .map((k, j) => {
        const c = series[j];
        return (
          dot(565 + 211 * j, 31, j) +
          label(590 + 211 * j, 39, "k = " + k, 24, c) +
          path(
            humanEval
              .map((d, i) => (i ? "L" : "M") + x(i) + " " + y(d[j + 1]))
              .join(" "),
            c,
            3.4,
            "none",
            1,
            ["", "13 6", "5 5"][j],
          ) +
          humanEval.map((d, i) => dot(x(i), y(d[j + 1]), j)).join("") +
          label(
            1111,
            y(humanEval.at(-1)[j + 1]) + 10,
            humanEval.at(-1)[j + 1].toFixed(2),
            28,
            c,
          )
        );
      })
      .join("") +
    label(583, 563, "Model parameters   (log₁₀)", 24, C.ink, "middle")
  );
}
// One tile for every integer k, including the 94 unsampled positions
// between the six printed ticks. The theoretical estimator is discrete.
function estimator() {
  const x = (k) => 135 + 9.2 * (k - 1);
  const tint = (p) => {
    const stops = [
      [243, 246, 249],
      [126, 178, 202],
      [28, 85, 124],
      [20, 38, 72],
    ];
    const v = 3 * p,
      i = Math.min(2, Math.floor(v));
    return (
      "#" +
      stops[i]
        .map((c, j) =>
          Math.round(c + (stops[i + 1][j] - c) * (v - i))
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")
    );
  };
  const tick = (p) =>
    label(
      547 + 527 * p,
      46,
      Math.round(p * 100) + "%",
      22,
      C.stone,
      "middle",
      500,
    );
  return (
    label(8, 45, "pass@k", 31, C.ink) +
    label(174, 45, "n = 200", 25, C.stone) +
    many(100, (j) => box(547 + 5.27 * j, 62, 5.54, 17, tint(j / 99))) +
    [0, 0.25, 0.5, 0.75, 1].map(tick).join("") +
    label(1203, 89, "k = 100", 22, C.ink, "end") +
    [1, 2, 5]
      .map((c, j) => {
        const y = 117 + j * 104;
        return (
          label(9, y + 53, "c = " + c, 29, C.ink) +
          many(100, (i) =>
            box(x(i + 1), y, 9.35, 84, tint(passAtK(200, c, i + 1))),
          ) +
          many(9, (i) =>
            ln(
              x((i + 1) * 10 + 1),
              y,
              x((i + 1) * 10 + 1),
              y + 84,
              C.white,
              1.5,
            ),
          ) +
          label(
            1203,
            y + 54,
            (100 * passAtK(200, c, 100)).toFixed(2) + "%",
            27,
            C.blue,
            "end",
          )
        );
      })
      .join("") +
    [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
      .map(
        (k) =>
          ln(x(k) + 4.6, 414, x(k) + 4.6, 425, C.stone, 1.5) +
          label(x(k) + 4.6, 450, k, 23, C.stone, "middle", 500),
      )
      .join("") +
    text(598, 493, "抽取的程序份数  k", 24, C.ink, 600, "middle")
  );
}
function regression() {
  const x = (v) => 403 + v * 6.35;
  return (
    pt(430, 31, 9, C.blue) +
    label(454, 39, "HumanEval", 24, C.blue) +
    box(657, 23, 16, 16, C.violet) +
    label(689, 39, "HumanEval+", 24, C.violet) +
    label(1195, 39, "Δ  /  pp", 24, C.stone, "end") +
    [0, 20, 40, 60, 80, 100]
      .map(
        (v) =>
          ln(x(v), 76, x(v), 374) +
          label(x(v), 412, v, 21, C.stone, "middle", 400),
      )
      .join("") +
    strongerTests
      .map(([name, a, b], i) => {
        const y = 97 + i * 51;
        return (
          label(12, y + 8, name, 22, C.ink) +
          ln(x(b), y, x(a), y, C.sky, 4) +
          box(x(b) - 8, y - 8, 16, 16, C.violet) +
          pt(x(a), y, 8, C.blue) +
          label(1194, y + 9, signed(delta(a, b)), 24, C.ink, "end")
        );
      })
      .join("")
  );
}
export const logArt = {
  "context-position": [
    "20 个段落里仅一段含标准答案，其位置从开头移到中部和末尾。",
    1210,
    560,
    move,
  ],
  "context-bases": [
    "六个模型在闭卷与仅提供答案段时的准确率，各自从中心零点向外增加。",
    1280,
    565,
    mirror,
  ],
  "context-query": [
    "GPT-3.5-Turbo 16K 在 300 对键值任务中，问题后置与首尾各放一次的最差位置准确率。",
    1210,
    423,
    query,
  ],
  "humaneval-models": [
    "横轴为对数参数量，三条线分别显示原论文中 8 个 Codex 规模的 pass@1、10、100。",
    1230,
    588,
    codex,
  ],
  "humaneval-estimator": [
    "固定候选池 200 份，正确数分别为 1、2、5 时，随着抽取数增加，至少抽到一份正确程序的概率。",
    1215,
    500,
    estimator,
  ],
  "humaneval-plus": [
    "EvalPlus 论文六组模型用贪心解码时，原测试与加强测试的 pass@1 差值。",
    1210,
    430,
    regression,
  ],
};
