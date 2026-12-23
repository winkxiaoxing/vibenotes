import {
  C,
  box,
  grid,
  ln,
  pt,
  path,
  text,
  label,
  serif,
  group,
  many,
} from "./art.js";
import { adapterBudget, adapterRanks, adapterScores } from "./evidence.js";

const colors = [C.blue, C.pine, C.violet, C.red];
const head = (x, title, code) =>
  serif(x, 42, code, 33, C.blue, 700) + label(x + 51, 41, title, 26, C.ink);
const triangle = (x, y, c = C.blue) =>
  path(`M${x - 12} ${y - 7} l12 7 -12 7 z`, c, 1, c);
const arrow = (x, y, u) => ln(x, y, u - 10, y, C.blue, 2.6) + triangle(u, y);
const layer = (x, y, w, h, n, m, c = C.blue) =>
  box(x, y, w, h, c) + grid(x, y, w, h, n, m, C.white, 0.42);
function lowRank() {
  const route = C.stone;
  return (
    head(32, "Frozen projection", "a") +
    head(506, "Low-rank update", "b") +
    ln(32, 62, 1168, 62) +
    ln(455, 81, 455, 379) +
    layer(142, 102, 192, 192, 12, 12, C.blue) +
    serif(238, 218, "W₀", 60, C.white, 700, "middle", true) +
    serif(237, 341, "d × d", 34, C.ink, 400, "middle", true) +
    label(237, 382, "d²", 26, route, "middle") +
    layer(531, 102, 32, 192, 2, 12, C.violet) +
    serif(548, 341, "d × r", 32, C.ink, 400, "middle", true) +
    label(548, 382, "B", 25, C.violet, "middle") +
    serif(603, 210, "×", 41, C.ink, 400, "middle") +
    layer(645, 182, 192, 32, 12, 2, C.pine) +
    serif(742, 341, "r × d", 32, C.ink, 400, "middle", true) +
    label(742, 382, "A", 25, C.pine, "middle") +
    arrow(866, 198, 934) +
    box(960, 102, 192, 192, C.bg) +
    grid(960, 102, 192, 192, 12, 12, C.ice) +
    serif(1056, 215, "BA", 53, C.blue, 700, "middle", true) +
    serif(1056, 341, "d × d", 32, C.ink, 400, "middle", true) +
    label(1056, 382, "rank ≤ r", 24, route, "middle")
  );
}
function placements() {
  const left = (s) => 218 + (s - 69) * 66;
  const right = (v) => 834 + v * 337;
  const ref = adapterBudget[0][3];
  // Different questions, different axes. WikiSQL is an absolute score.
  // The narrower MultiNLI range is a signed comparison against Q.
  return (
    head(25, "WikiSQL  /  %", "a") +
    head(634, "MultiNLI     Δ vs Q  /  pp", "b") +
    ln(24, 64, 1176, 64, C.ink, 2) +
    ln(596, 78, 596, 468) +
    [69, 70, 71, 72, 73, 74]
      .map(
        (n) =>
          ln(left(n), 85, left(n), 420) +
          label(left(n), 456, n, 22, C.stone, "middle", 400),
      )
      .join("") +
    [-0.2, 0, 0.2, 0.4, 0.6]
      .map(
        (n) =>
          ln(right(n), 85, right(n), 420, n ? C.line : C.ink, n ? 1 : 2) +
          label(right(n), 456, n.toFixed(1), 21, C.stone, "middle", 400),
      )
      .join("") +
    adapterBudget
      .map(([name, r, a, b], j) => {
        const y = 107 + j * 48,
          c = j === 6 ? C.violet : j === 5 ? C.pine : C.blue;
        const diff = +(b - ref).toFixed(2),
          end = right(diff);
        return (
          label(25, y + 8, name.replaceAll(" + ", ""), 23, c) +
          label(132, y + 8, "r" + r, 23, C.stone, "start", 400) +
          ln(left(69), y, left(a), y, c, 2.3, 0.65) +
          pt(left(a), y, 9, c, C.white, 1.8) +
          label(632, y + 8, name.replaceAll(" + ", ""), 22, c) +
          box(
            Math.min(end, right(0)),
            y - 12,
            Math.max(2, Math.abs(end - right(0))),
            24,
            diff < 0 ? C.red : c,
          ) +
          label(1173, y + 8, b.toFixed(1) + "%", 22, C.ink, "end", 550)
        );
      })
      .join("") +
    ln(25, 482, 1177, 482)
  );
}

function rankScan() {
  const x = (v) => 90 + Math.log2(v) * 76,
    y = (v) => 408 - (v - 68) * 40;
  const hues = [C.blue, C.pine, C.violet];
  const marker = (k, x, y) =>
    [
      pt(x, y, 7, hues[0]),
      box(x - 6.5, y - 6.5, 13, 13, hues[1]),
      path("M" + x + " " + (y - 10) + "l8 15 h-16z", hues[2], 1, hues[2]),
    ][k];
  const names = ["Q", "Q + V", "Q + K + V + O"];
  return (
    head(29, "WikiSQL  /  %", "a") +
    head(625, "MultiNLI  /  %", "b") +
    ln(592, 24, 592, 490) +
    [68, 70, 72, 74, 75]
      .map(
        (v) =>
          label(x(1) - 18, y(v) + 8, v, 21, C.stone, "end", 400) +
          ln(x(1), y(v), x(64), y(v)),
      )
      .join("") +
    ln(x(1), 128, x(1), 408, C.ink, 1.6) +
    ln(x(1), 408, x(64), 408, C.ink, 1.6) +
    adapterRanks
      .map(
        (r) =>
          label(x(r), 445, r, 22, C.stone, "middle", 400) +
          ln(x(r), 408, x(r), 415, C.ink, 1.5),
      )
      .join("") +
    label(x(8), 484, "r  (log₂)", 23, C.stone, "middle") +
    names
      .map((s, k) => {
        const v = adapterScores[k][2],
          lx = x(1) + [7, 91, 223][k];
        return (
          marker(k, lx, 85) +
          label(lx + 18, 92, s, 22, hues[k]) +
          path(
            v
              .map((p, j) => (j ? "L" : "M") + x(adapterRanks[j]) + " " + y(p))
              .join(" "),
            hues[k],
            3,
            "none",
            1,
            k === 2 ? "8 5" : "",
          ) +
          v.map((p, j) => marker(k, x(adapterRanks[j]), y(p))).join("")
        );
      })
      .join("") +
    // Matrix rows preserve all 15 MultiNLI scores. Shade by level and
    // underline the best observation(s) within each projection.
    label(635, 115, "r", 24, C.ink) +
    adapterRanks
      .map((r, j) => label(774 + 89 * j, 115, r, 23, C.ink, "middle"))
      .join("") +
    names
      .map((_, k) => {
        const row = adapterScores[3 + k][2],
          top = 136 + k * 92;
        return (
          label(630, top + 49, ["Q", "QV", "QKVO"][k], 24, hues[k]) +
          row
            .map((value, j) => {
              const at = 731 + 89 * j,
                a = (value - 90.45) / 1.6;
              return (
                box(at, top, 86, 87, C.blue, a) +
                label(
                  at + 43,
                  top + 51,
                  value.toFixed(1),
                  24,
                  a > 0.58 ? C.white : C.ink,
                  "middle",
                ) +
                (value === Math.max(...row)
                  ? box(at + 21, top + 68, 44, 4, a > 0.58 ? C.white : C.ink)
                  : "")
              );
            })
            .join("")
        );
      })
      .join("") +
    text(731, 466, "下划线标出各行最高值", 22, C.stone, 500)
  );
}
function allocate() {
  return (
    label(31, 40, "Projection", 23) +
    label(300, 40, "Rank allocation", 23) +
    label(1165, 40, "Total", 23, C.ink, "end") +
    ln(30, 61, 1168, 61, C.ink, 1.6) +
    [[0], [0, 2], [0, 1, 2, 3]]
      .map((targets, i) => {
        const y = 88 + i * 90,
          r = 8 / targets.length;
        return (
          label(31, y + 40, targets.map((t) => "QKVO"[t]).join(" + "), 24) +
          many(8, (j) => {
            const t = targets[Math.floor(j / r)];
            return (
              box(300 + 92 * j, y, 89, 61, colors[t]) +
              label(344 + 92 * j, y + 40, "QKVO"[t], 24, C.white, "middle")
            );
          }) +
          label(1165, y + 40, targets.length + " × " + r, 26, C.ink, "end")
        );
      })
      .join("") +
    ln(32, 355, 1165, 355)
  );
}
export const parameterGraphics = {
  "lora-weights": [
    "原权重 W₀ 冻结，低秩矩阵 B、A 以更少的可训练参数形成同形增量。",
    1200,
    408,
    lowRank,
  ],
  "lora-placement": [
    "同预算下七种投影组合的准确率，分面按任务独立标度。",
    1200,
    500,
    placements,
  ],
  "lora-ranks": ["两项验证集上三种投影组合的五档秩扫描。", 1200, 502, rankScan],
  "lora-share": [
    "给 Q 分配八阶，给 Q 和 V 各分四阶，或给四种投影各分两阶。",
    1200,
    373,
    allocate,
  ],
};
