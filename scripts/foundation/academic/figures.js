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
  prefill,
  pool,
  dual,
  quality,
  trade,
  mtp,
  expansion,
} from "./mechanisms.js";
import { llamaInterruptions, unexpectedCount } from "./evidence.js";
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
const round = (n) => Math.round(100 * n) / 100;
const pi = Math.PI;

// Forty curves encode the sampling budget. There are no invented vote counts.
function paths() {
  let panel =
    gradient("flow", [ice, "#6398E7", "#D4BDFA", "#FFBD76"]) +
    many(5, (i) => pt(509, 459, 117 + i * 74, "none", "#6887C4", 1.1, 0.38)) +
    many(24, (i) => {
      const a = (pi * i) / 12;
      return ln(
        509 + 395 * Math.cos(a),
        459 + 395 * Math.sin(a),
        509 + 413 * Math.cos(a),
        459 + 413 * Math.sin(a),
        ice,
        1.6,
        0.6,
      );
    });
  panel += many(40, (i) => {
    const t = i / 39,
      u = 2 * t - 1;
    const y = 459 + u * 309;
    const p =
      "M 54 459 C 195 459 193 " +
      round(459 + u * 631) +
      " 439 " +
      round(y) +
      " S 707 " +
      round(459 - u * 517) +
      " 937 459";
    const color = i === 26 ? amber : "url(#flow)";
    return (
      path(p, color, i === 26 ? 6.5 : 2.5, "none", i === 26 ? 1 : 0.86) +
      pt(439, y, 4.2, i === 26 ? amber : white)
    );
  });
  panel +=
    pt(54, 459, 14, ink, ice, 5) +
    pt(937, 459, 16, amber, ink, 4) +
    pt(937, 459, 26, "none", amber, 2) +
    serif(54, 424, "x", 43, white, 400, "middle", true) +
    serif(938, 412, "ŷ", 42, amber, 400, "middle", true) +
    label(38, 51, "01", 20, ice) +
    ln(79, 44, 929, 44, ice, 1, 0.55) +
    label(974, 51, "40", 20, ice, "end") +
    label(38, 890, "SAMPLE", 21, ice) +
    label(498, 890, "REASONING PATHS", 21, ice, "middle") +
    label(974, 890, "VOTE", 21, amber, "end");
  return panel;
}

// Table 4 is a worked example, not the full set of samples.
function miles() {
  const m = (x) => 62 + x * 11.1;
  let s =
    box(0, 0, 790, 600, bg) +
    label(42, 50, "A     /     60 MILES", 23, blue) +
    ln(44, 75, 746, 75, line, 2) +
    text(62, 134, "出发", 24, stone) +
    text(m(20), 134, "第一次停靠", 24, blue, 600, "middle") +
    text(m(45), 134, "第二次停靠", 24, violet, 600, "middle") +
    text(m(60), 134, "终点", 24, stone, 400, "end");
  const stops = [0, 20, 45, 60];
  s +=
    many(3, (i) => {
      const a = m(stops[i]),
        b = m(stops[i + 1]),
        c = [sky, violet, sky][i];
      return (
        box(a, 189, b - a, 29, c) +
        label((a + b) / 2, 271, ["20", "?", "15"][i], 36, c, "middle")
      );
    }) +
    many(4, (i) => pt(m(stops[i]), 203, 16, white, ink, 5)) +
    ln(44, 315, 746, 315, line, 2) +
    label(42, 363, "B     /     60 − 20", 23, blue) +
    box(m(20), 412, 40 * 11.1, 31, ice) +
    box(m(45), 412, 15 * 11.1, 31, "#F6BC87") +
    path(`M${m(20)} 462 v 12 H${m(60)} v -12`, blue, 3) +
    text(m(20), 524, "距终点还有 40 英里", 26, ink, 600) +
    ln(m(45), 345, m(45), 447, red, 2, 1, "7 5") +
    text(m(60), 394, "多计 15", 24, red, 700, "end");
  return s;
}

// A true 8x4 arrangement of queries and eight pairs of K/V heads.
function grouped() {
  let a =
    box(0, 0, 1000, 738, "#EFF6F7") +
    grid(35, 37, 930, 664, 30, 21, "#BCD9DE", 0.47);
  a +=
    label(74, 95, "QUERY HEADS", 22, sea) +
    serif(935, 100, "32", 61, sea, 400, "end", true);
  a +=
    label(76, 667, "KEY / VALUE GROUPS", 22, red) +
    serif(935, 668, "8", 61, red, 400, "end", true);
  for (let i = 0; i < 8; i++) {
    const x = 121 + 108 * i;
    for (let j = 0; j < 4; j++) {
      const q = x - 39 + 26 * j,
        color = ["#62A6B3", "#258699", sea, "#174264"][j];
      a +=
        path(`M${q} 228 C ${q} ${337 + i * 5} ${x} 314 ${x} 396`, color, 3.4) +
        box(q - 10, 158, 20, 70, color) +
        path(`M${q - 10} 158 l7 -7 h20 l-7 7z`, "none", 0, "#91C9CF") +
        path(`M${q + 10} 158 l7 -7 v70 l-7 7z`, "none", 0, ink, 0.8);
    }
    a +=
      pt(x, 398, 9, white, ink, 3) +
      path(
        `M${x} 407 C${x} 451 ${x - 21} 433 ${x - 21} 479 M${x} 407 C${x} 451 ${x + 21} 433 ${x + 21} 479`,
        ink,
        3,
      );
    for (let j = 0; j < 2; j++) {
      const u = x - 21 + 42 * j,
        color = j ? red : sea;
      a +=
        box(u - 17, 476, 34, 89, color) +
        label(u, 529, j ? "V" : "K", 23, white, "middle");
    }
    a += ln(x - 45, 587, x + 45, 587, stone, 1.7);
  }
  return a;
}
function heads() {
  let s = box(0, 0, 900, 645, "#F0F6F7");
  const names = ["MHA", "GQA", "MQA"];
  [8, 2, 1].forEach((n, i) => {
    const y = 109 + i * 206;
    s += i ? ln(30, y - 102, 870, y - 102, "#BBD2DB", 2) : "";
    s +=
      label(34, y - 8, names[i], 35, ink) +
      text(35, y + 39, n + " 组 KV", 23, stone) +
      label(219, y - 43, "Q", 24, sea, "end") +
      label(219, y + 68, "KV", 24, red, "end");
    const q = (j) => 248 + (j + 0.5) * 76,
      k = (j) => 248 + (608 * (j + 0.5)) / n;
    for (let j = 0; j < 8; j++) {
      const x = q(j),
        u = k(Math.floor((j * n) / 8)),
        c = j < 4 ? sea : blue;
      s +=
        path(
          `M${x} ${y - 30} C${x} ${y + 12} ${u} ${y - 10} ${u} ${y + 37}`,
          c,
          3,
        ) +
        box(x - 23, y - 73, 46, 43, c) +
        label(x, y - 43, j + 1, 24, white, "middle");
    }
    s += many(
      n,
      (j) =>
        box(k(j) - 25, y + 37, 23, 41, "#B64D22") +
        box(k(j) + 2, y + 37, 23, 41, "#DE9257"),
    );
  });
  return s;
}

// The retrieval illustration encodes a geometric idea only. No embeddings
// or passage ranks are inferred from an unobserved index.
function index() {
  let a = box(0, 0, 880, 960, "#E5F0EA");
  a +=
    serif(49, 110, "Passage retrieval", 79, "#13443F", 400, "start", true) +
    ln(51, 150, 831, 150, pine, 1.6);
  const q = [346, 507];
  a += many(7, (i) => pt(...q, 37 + i * 53, "none", "#B0C8BF", 1.7));
  const dots = Array.from({ length: 132 }, (_, i) => {
    const t = pi * (3 - Math.sqrt(5)) * i;
    return [
      round(q[0] + Math.sqrt(i + 2) * 39 * Math.cos(t)),
      round(q[1] + Math.sqrt(i + 3) * 31 * Math.sin(t)),
    ];
  }).filter(([x, y]) => x > 58 && y > 193 && y < 827);
  for (const [i, [x, y]] of dots.entries()) {
    if (i < 8) a += ln(...q, x, y, red, 1.8);
    a += pt(x, y, i < 8 ? 10 : 5, i < 8 ? red : pine);
  }
  a +=
    pt(...q, 19, "#F9FAF5", red, 5) +
    pt(...q, 6, red) +
    serif(307, 488, "q", 39, red, 700, "end", true) +
    label(54, 909, "QUESTION", 23, red) +
    ln(220, 902, 594, 902, pine, 1.6) +
    label(830, 909, "PASSAGES", 23, pine, "end");
  return a;
}
function folio() {
  let s = box(0, 0, 812, 960, "#32233E");
  s +=
    serif(62, 119, "FineWeb", 99, "#F1E8DA") +
    serif(471, 119, "–Edu", 96, "#F3AD68", 400, "start", true) +
    ln(62, 155, 751, 155, "#AF99BC", 1.5);
  // A stack of individually offset, clipped typographic strips.
  for (let j = 0; j < 12; j++) {
    const x = 55 + j * 60,
      y = 282 + Math.sin(j * 0.52) * 67 - 3 * j,
      h = 446;
    s += box(
      x,
      y,
      56,
      h,
      ["#D3B7DA", "#DACBD1", "#F8D19F", "#F5E6D3"][Math.floor(j / 3)],
      0.55 + j * 0.035,
    );
    s += many(31, (i) =>
      box(
        x,
        round(y + 18 + i * 13.4),
        i % 6 === 5 ? 23 + (i % 7) * 4 : 56,
        i % 7 === 0 ? 4.5 : 2.4,
        "#483555",
        i % 7 === 0 ? 0.82 : 0.36,
      ),
    );
  }
  s +=
    serif(
      57,
      869,
      "A corpus of educational text",
      48,
      "#F6E9DE",
      400,
      "start",
      true,
    ) + ln(62, 895, 751, 895, "#AF99BC", 1.5);
  return s;
}

function panorama() {
  let a =
    gradient("nocturne", ["#061426", "#152F52", "#112C4F"], true) +
    box(0, 0, 2000, 608, "url(#nocturne)");
  const nodes = [];
  for (let i = 0; i < 64; i++) {
    const x = 40 + i * 30.4,
      y = 374 + 88 * Math.sin(i * 0.16);
    nodes.push([round(x), round(y)]);
  }
  for (let i = 0; i < 64; i++) {
    const [x, y] = nodes[i],
      [u, v] = nodes[(i * 17 + 23) % 64];
    a += path(
      `M${x} ${y} Q${(x + u) / 2} ${Math.max(-265, (y + v) / 2 - 0.86 * Math.abs(x - u))} ${u} ${v}`,
      i % 7 ? ice : amber,
      i % 7 ? 1.38 : 2.3,
      "none",
      i % 7 ? 0.28 : 0.84,
    );
  }
  nodes.forEach(([x, y], i) => {
    a +=
      many(5, (k) =>
        path(
          `M${x} ${y + k * 17} l13 6 -13 6 -13 -6z`,
          i % 7 ? ice : amber,
          1.6,
          i % 7 ? blue : "#BD7138",
          1 - k * 0.13,
        ),
      ) + pt(x, y, 5, i % 7 ? white : amber);
  });
  return (
    a +
    serif(51, 108, "Llama 3", 92, white, 400, "start", true) +
    label(
      1948,
      96,
      "3     /     3.1     /     3.2     /     3.3",
      29,
      ice,
      "end",
    ) +
    ln(49, 571, 1950, 571, ice, 1.3, 0.66)
  );
}

function experts() {
  let a = box(0, 0, 1000, 737, "#F3F7FC");
  const selected = [6, 39, 58, 76, 87, 141, 181, 251];
  const coord = (i) => [444 + (i % 16) * 32, 115 + Math.floor(i / 16) * 32];
  a +=
    label(45, 63, "TOKEN", 23, blue) +
    label(432, 63, "ROUTED EXPERTS", 23, blue) +
    label(939, 63, "256", 25, blue, "end");
  a += many(256, (i) => {
    const [x, y] = coord(i),
      hit = selected.includes(i);
    return box(
      x - 13,
      y - 13,
      26,
      26,
      hit ? "#BF481B" : blue,
      hit ? 1 : 0.12 + 0.07 * (i % 4),
    );
  });
  for (const i of selected) {
    const [x, y] = coord(i);
    a +=
      path(`M110 353 C346 353 303 ${y} ${x} ${y}`, red, 2.3, "none", 0.83) +
      pt(x, y, 5, white);
  }
  a +=
    pt(110, 353, 24, ink) +
    pt(110, 353, 8, amber) +
    path("M110 377 V571 Q110 616 150 616 H308", blue, 3.5) +
    box(298, 596, 41, 41, blue) +
    label(42, 686, "1 SHARED EXPERT", 22, blue) +
    label(939, 686, "8 SELECTED PER TOKEN", 22, red, "end");
  return a;
}

function interruptions() {
  const ice = "#A7D5FF",
    dark = "#142A47",
    gray = "#D4DEEA",
    warm = "#FFC67D";
  const rows = [
    ...llamaInterruptions.slice(0, 7),
    [
      "其余 11 项",
      null,
      llamaInterruptions.slice(7).reduce((s, r) => s + r[2], 0),
    ],
  ];
  let s =
    box(0, 0, 900, 645, dark) +
    text(29, 51, "意外中断的原因", 31, white, 720) +
    label(869, 52, "n = " + unexpectedCount, 28, ice, "end");
  s +=
    ln(29, 76, 871, 76, stone, 2) +
    text(29, 120, "项目", 23, gray, 480) +
    text(552, 120, "次数", 23, gray, 480, "end") +
    text(710, 120, "原表占比", 23, gray, 480, "end") +
    text(870, 120, "复算占比", 23, gray, 480, "end");
  for (const v of [0, 50, 100, 150]) {
    const x = 238 + v * 1.54;
    s +=
      label(x, 120, v, 22, gray, "middle", 450) +
      ln(x, 139, x, 594, stone, 1.36);
  }
  rows.forEach(([name, , count, p], i) => {
    const y = 168 + i * 57.5,
      color = !i ? warm : i === 7 ? gray : ice;
    s +=
      text(30, y + 9, name, 23.9, i ? white : warm, 540) +
      box(238, y - 10.5, count * 1.54, 21, color) +
      label(551, y + 9, count, 26, white, "end") +
      label(
        710,
        y + 9,
        p === undefined ? "—" : p.toFixed(1) + "%",
        25,
        gray,
        "end",
        480,
      ) +
      label(
        870,
        y + 9,
        ((count * 100) / unexpectedCount).toFixed(1) + "%",
        26,
        color,
        "end",
        700,
      ) +
      ln(28, y + 28, 871, y + 28, stone, 1.1, 0.74);
  });
  return (
    s +
    text(
      29,
      630,
      "末行合计 11 类事件，原表没有对应的合并比例。",
      21.2,
      gray,
      400,
    )
  );
}
export const plates = {
  prefill: [
    "图 4　色块表示序列内可见区域。两图的行列范围均为 128K。",
    900,
    645,
    prefill,
  ],
  interruptions: [
    "图 1　按原表计数重绘。复算列以 419 次意外中断为分母。",
    900,
    645,
    interruptions,
  ],
  expansion: [
    "图 1　矩形宽为序列长度，高为批量，面积表示每步词元数。",
    900,
    645,
    expansion,
  ],
  trade: [
    "图 3　T5 四种配置的计时与开发集均分。纵轴从 45.8 分起。",
    900,
    645,
    trade,
  ],
  paths: [
    "四十条推理路径汇入同一次表决。曲线只表示采样次数。",
    1010,
    930,
    paths,
  ],
  miles: [
    "图 1　行程按英里等比例绘制。橙色段落在第二次停靠之后。",
    790,
    600,
    miles,
  ],
  grouped: [
    "32 个查询头分为 8 组。每组共用一对键头和值头。",
    1000,
    738,
    grouped,
  ],
  heads: [
    "图 1　固定 8 个查询头，比较三种键值分组。仿 Ainslie 等图 2 重绘。",
    900,
    645,
    heads,
  ],
  pool: ["图 2　用 2 × 2 子块演算均值，数字仅用于展示计算。", 900, 645, pool],
  index: [
    "问题与段落的空间关系示意。点的位置不代表检索实验。",
    880,
    960,
    index,
  ],
  dual: ["图 1　保留率为筛选后的训练题数除以原训练题数。", 900, 645, dual],
  folio: ["用错落的纸页表示网页语料。条带长度不代表数据量。", 812, 960, folio],
  quality: ["图 1　FineWeb-Edu 对网页教育价值的筛选阈值。", 900, 645, quality],
  panorama: [
    "加速器互联示意，未按实际设备数量或拓扑绘制。",
    2000,
    608,
    panorama,
  ],
  experts: [
    "一个共享专家与 256 个路由专家。高亮的 8 个位置仅作示意。",
    1000,
    737,
    experts,
  ],
  mtp: ["图 2　按式 21–23 绘制。下方为完整 V3 的训练设置。", 900, 645, mtp],
};
export const exportPlates = () => saveArt(plates);
