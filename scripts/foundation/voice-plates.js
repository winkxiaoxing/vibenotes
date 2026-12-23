// Vector artwork for two complementary talks. All measurements are synthetic.
// The miniature views use the same five-number summaries and load ladder as
// the corresponding Markdown. Coordinates stay on scale, even at small sizes.
import fs from "node:fs/promises";
const n = (v) => +v.toFixed(2),
  steps = (q, fn) =>
    Array.from({ length: q }, (_, i) => fn(i / (q - 1), i)).join("");
const path = (d, c, w = 2, f = "none") =>
  `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}"/>`;
const line = (x, y, X, Y, c, w = 2) =>
  path(`M${n(x)} ${n(y)}L${n(X)} ${n(Y)}`, c, w);
const rect = (x, y, w, h, c) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${c}"/>`;
const point = (x, y, r, c) =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${c}"/>`;
const word = (x, y, copy, c, size = 32, anchor = "start", w = 500) =>
  `<text x="${n(x)}" y="${n(y)}" fill="${c}" font-size="${size}" text-anchor="${anchor}" font-weight="${w}">${copy}</text>`;
const poly = (points, c, w) =>
  path("M" + points.map(([x, y]) => n(x) + " " + n(y)).join("L"), c, w);
const save = async (id, title, w, h, body) =>
  fs.writeFile(
    "templates/_assets/vn-" + id + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Noto Sans CJK SC, sans-serif"><title>${title}</title>${body}</svg>\n`,
  );
const si = Math.sin,
  co = Math.cos,
  tau = 2 * Math.PI;
const mix = (a, b, f) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - f) +
          parseInt(b.slice(i, i + 2), 16) * f,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
// Two acoustic sculptures: a travelling membrane and a twisting ring of
// circular sections. Render as individual opaque ruled curves for Office.
for (const prism of [false, true]) {
  const paper = prism ? "#f0e9db" : "#0b182f",
    dark = prism ? "#18342e" : "#c9fff3",
    mid = prism ? "#298574" : "#22d7b4",
    hot = prism ? "#bc482e" : "#ffad69",
    rule = prism ? "#a1a495" : "#56748d";
  let body = rect(0, 0, 1200, 930, paper);
  body +=
    word(
      57,
      79,
      prism ? "02     /     ACOUSTICS" : "01     /     LATENCY",
      dark,
      30,
      "start",
      700,
    ) +
    word(
      1143,
      79,
      prism ? "VOICE     STUDIES" : "VibeNotes",
      dark,
      31,
      "end",
      700,
    );
  body += line(57, 119, 1143, 119, rule) + line(57, 822, 1143, 822, rule);
  if (!prism) {
    body += steps(106, (t, i) => {
      const points = Array.from({ length: 156 }, (_, j) => {
        const u = j / 155,
          env = si(u * Math.PI) ** 1.25,
          phase = (t * 0.68 + u * 2.1) * tau;
        return [
          58 + u * 1084 + co(phase) * env * 33,
          330 + t * 294 + env * (si(phase) * 208 + si(phase / 2) * 100),
        ];
      });
      return poly(
        points,
        i < 24 ? mix(hot, "#f8deab", t / 0.24) : mix("#28e2cd", "#366898", t),
        2.3,
      );
    });
  } else {
    body += steps(144, (t, i) => {
      const a = t * tau,
        b = 3 * a;
      const points = Array.from({ length: 91 }, (_, j) => {
        const u = (tau * j) / 90,
          rad = 268 + 73 * si(b) + 90 * co(u);
        return [
          614 + rad * co(a) * 1.29,
          469 + rad * si(a) * 0.58 + 116 * si(u) + 45 * co(b),
        ];
      });
      return poly(
        points,
        i % 48 < 10 ? hot : mix(dark, mid, 0.5 + 0.5 * co(a)),
        2.25,
      );
    });
  }
  body +=
    word(
      58,
      884,
      prism ? "首声实验    /    配对设计" : "流式朗读    /    首声延迟",
      dark,
      31,
    ) +
    word(
      1142,
      884,
      prism ? "120     PAIRS" : "320  →  210  ms",
      hot,
      33,
      "end",
      700,
    );
  await save(
    prism ? "resonance" : "voiceprint",
    prism ? "声场环面概念图" : "传播中的声波概念图",
    1200,
    930,
    body,
  );
  const key = prism ? "batch" : "stream";
  // A count strip, a proportional latency comparison, and the complement.
  const raw = prism ? [230, 285, 320, 350, 420] : [180, 240, 320, 390, 480];
  const fresh = prism ? [150, 185, 210, 235, 300] : [120, 165, 210, 260, 310];
  const panel = (name, title, body) =>
    save(key + "-" + name, title, 800, 244, rect(0, 0, 800, 244, paper) + body);
  await panel(
    "pairs",
    "每排 24 格，共 120 对。色差只为分组",
    steps(120, (_, i) =>
      rect(
        30 + (i % 24) * 31,
        27 + Math.floor(i / 24) * 39,
        24,
        31,
        i % 6 === 0 ? hot : dark,
      ),
    ),
  );
  await panel(
    "delay",
    "基线 320 ms，调整后 210 ms，以 350 ms 为量程",
    [320, 210]
      .map(
        (d, i) =>
          rect(40, 62 + 100 * i, 546, 12, rule) +
          rect(40, 45 + i * 100, d * 1.56, 46, i ? hot : mid) +
          word(755, 82 + 100 * i, d + " ms", dark, 37, "end", 700),
      )
      .join(""),
  );
  await panel(
    "delta",
    "110 ms 占基线的 34.375%，其余为 210 ms",
    rect(38, 101, 475.125, 52, mid) +
      rect(513.125, 101, 248.875, 52, hot) +
      word(40, 72, "210 ms", dark, 37) +
      word(758, 72, "110 ms", dark, 37, "end") +
      line(39, 185, 761, 185, dark) +
      line(39, 177, 39, 193, dark) +
      line(761, 177, 761, 193, dark) +
      word(400, 224, "320 ms", dark, 31, "middle"),
  );
  // Two different data stories: operating envelopes vs. distribution.
  const col = prism
    ? ["最小", "下四分位", "中位数", "上四分位", "最大"]
    : ["10", "20", "30", "40", "50"];
  let detail = "";
  if (prism) {
    const x = (v) => 64 + (v - 100) * 2.96;
    detail += steps(
      8,
      (t, i) =>
        line(x(100 + i * 50), 67, x(100 + i * 50), 384, rule, 1.4) +
        word(x(100 + i * 50), 430, 100 + i * 50, dark, 31, "middle"),
    );
    [raw, fresh].forEach(([min, q1, m, q3, max], i) => {
      const y = 136 + i * 175,
        c = i ? hot : mid;
      detail +=
        line(x(min), y, x(max), y, c, 5) +
        [min, max].map((v) => line(x(v), y - 18, x(v), y + 18, c, 5)).join("") +
        rect(x(q1), y - 37, x(q3) - x(q1), 74, c) +
        line(x(m), y - 38, x(m), y + 38, paper, 7) +
        word(x(m), y - 56, m, c, 35, "middle", 700) +
        word(1155, y + 10, i ? "调整" : "基线", dark, 30, "end");
    });
  } else {
    detail +=
      steps(5, (_, i) => {
        const x = 109 + 246 * i;
        return (
          line(x, 99, x, 361, rule, 2) +
          line(x, 340, x, 340 - (raw[i] - fresh[i]) * 1.29, mid, 12) +
          point(x, 340 - (raw[i] - fresh[i]) * 1.29, 16, hot) +
          word(
            x,
            340 - (raw[i] - fresh[i]) * 1.29 - 39,
            raw[i] - fresh[i],
            dark,
            39,
            "middle",
            700,
          ) +
          word(x, 425, col[i], dark, 31, "middle")
        );
      }) + line(66, 341, 1135, 341, rule);
  }
  await save(
    key + "-distribution",
    prism
      ? "首声延迟的五数概括，横轴单位毫秒"
      : "不同并发数下首声缩短的毫秒数，零基线",
    1200,
    472,
    rect(0, 0, 1200, 472, paper) + detail,
  );
}
