// Illustrations are actual comparisons from the lesson, all at the same
// 1,200-unit type measure. Rebuild after changing the input values.
import fs from "node:fs/promises";
const blue = "#102d77",
  red = "#c73919",
  teal = "#006069",
  ink = "#143947";
function text(
  x,
  y,
  content,
  size,
  color,
  weight = 500,
  family = "Noto Sans CJK SC",
  anchor = "start",
) {
  return `<text x="${x}" y="${y}" font-family="${family},sans-serif" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${content}</text>`;
}
const line = (d, stroke, weight = 2, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${weight}" ${extra}/>`;
const rect = (x, y, w, h, fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const dot = (x, y, r, fill) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const save = (name, h, title, body) =>
  fs.writeFile(
    "templates/_assets/vn-" + name + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${h}" viewBox="0 0 1200 ${h}"><title>${title}</title>\n${body}\n</svg>\n`,
  );
const mono = "Liberation Mono",
  serif = "Noto Serif CJK SC";

// The labels and the two sets of arrowheads are derived from (3,4).
function rotations() {
  return [0, 45, 90]
    .map((angle, i) => {
      const x = 403 * i,
        cx = x + 122,
        cy = 117,
        radius = 89;
      const face = i === 1 ? "#084750" : "#e0ece9",
        dark = i === 1;
      const colors = dark ? ["#f5ecd1", "#ffa883"] : ["#007075", "#b33515"];
      const label = dark ? "#fff7df" : ink;
      const point = (a, r = radius) => [
        cx + r * Math.cos(a),
        cy - r * Math.sin(a),
      ];
      const paths = colors.map((color, j) => {
        const a = Math.atan2(4, 3) + ((j ? -1 : 1) * angle * Math.PI) / 180;
        const [x1, y1] = point(a);
        return (
          line(
            `M${cx} ${cy}L${x1} ${y1}`,
            color,
            6,
            i === 0 && j === 1 ? 'stroke-dasharray="9 8"' : "",
          ) +
          line(
            `M${point(a - 0.12, radius - 17)} L${x1} ${y1} L${point(a + 0.12, radius - 17)}`,
            color,
            5,
          )
        );
      });
      return (
        rect(x, 0, 394, 230, face) +
        line(
          `M${cx - 104} ${cy}h208M${cx} 13v208`,
          dark ? "#83b8b5" : "#84a8a6",
        ) +
        `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${dark ? "#7faaaa" : "#78a1a0"}" stroke-dasharray="4 6" stroke-width="2"/>` +
        paths.join("") +
        dot(cx, cy, 6.2, label) +
        text(x + 247, 67, angle + "°", 45, label, 600, serif) +
        text(x + 248, 115, ["重合", "垂直", "反向"][i], 30, label, 600) +
        text(x + 248, 181, "∠ " + angle * 2 + "°", 25, label, 500, mono)
      );
    })
    .join("\n");
}
await save(
  "change-of-basis",
  230,
  "向量正转与坐标换基，在同一套参考轴上相差两倍转角",
  rotations(),
);

const umber = "#522c1e",
  pencil = "#b42917";
await save(
  "proof-marks",
  204,
  "定稿时同时校正命中条数与比率",
  rect(0, 0, 1200, 204, "#f1e7d5") +
    [23, 55, 87, 119, 151, 183]
      .map((y) => line(`M0 ${y}H1200`, "#ddcebb", 1))
      .join("") +
    line("M596 0V204", "#caaf8c", 2, 'stroke-dasharray="4 8"') +
    text(29, 49, "R3    /    昨日校样", 26, umber, 600) +
    text(631, 49, "R4    /    今日定稿", 26, umber, 600) +
    text(31, 145, "167", 78, umber, 500, serif) +
    text(195, 142, "/ 200", 43, umber, 400, serif) +
    text(373, 145, "83.5%", 62, umber, 500, serif) +
    line(
      "M27 132Q108 121 188 107M29 142Q127 121 182 121M387 87Q357 93 361 129C365 192 569 176 570 111C571 53 393 61 370 101",
      pencil,
      5,
    ) +
    line("M158 108 Q221 48 268 65L257 55M268 65l-17 9", pencil, 3) +
    `<g transform="rotate(-7 285 66)">${text(282, 77, "−1", 37, pencil, 600, serif)}</g>` +
    text(633, 145, "166", 78, umber, 500, serif) +
    text(797, 142, "/ 200", 43, umber, 400, serif) +
    text(974, 145, "83.0%", 62, pencil, 600, serif) +
    line("M977 165 Q1081 155 1163 165", pencil, 4),
);

const plane = `<path fill="#fc481d" d="M0 34L108 0 35 40 31 65 47 48 78 61 108 0Z"/><path fill="#a6210a" d="M35 40L108 0 45 46 31 65Z"/><path fill="#ff9a6c" d="M0 34L108 0 35 40Z"/>`;
const labels = [
  ["PDF", "校样", "核对分子与分母"],
  ["PPTX", "讲稿", "同步画面与备注"],
  ["HTML", "现场", "拖动并复位"],
];
await save(
  "three-deliveries",
  221,
  "一处更正同时交给校对者、讲者与现场读者",
  rect(0, 0, 1200, 221, "#0a2779") +
    [395, 795].map((x) => line(`M${x} 26v164`, "#8199cf", 2)).join("") +
    labels
      .map(([title, what, guide], i) => {
        const x = 400 * i + 26;
        return (
          text(x, 49, "0" + (i + 1) + "   /   " + what, 24, "#c1d7ff", 500) +
          text(x - 2, 127, title, 72, "#fffaf0", 700, "DejaVu Sans") +
          text(x, 186, guide, 29, "#fffaf0", 500)
        );
      })
      .join("") +
    line(
      "M278 113C316 119 324 36 374 74M681 113C714 119 726 36 776 74M1061 111Q1110 119 1136 72",
      "#97b7ff",
      3,
      'stroke-dasharray="5 6"',
    ) +
    `<g transform="translate(1093 25) rotate(-9 50 36) scale(.87)">${plane}</g>`,
);

await save(
  "revision-counts",
  174,
  "同样二百次查询，基线与修订后的重排相差八条",
  rect(0, 0, 1200, 174, "#eaf0f5") +
    [158, 166]
      .map((n, k) => {
        const y = 26 + 72 * k,
          col = k ? blue : "#476682";
        return (
          text(20, y + 33, k ? "更正后" : "基线", 28, col, 600) +
          Array.from({ length: 100 }, (_, i) =>
            rect(153 + i * 7.47, y + 4, 5.1, 33, i * 2 < n ? col : "#bfccd7"),
          ).join("") +
          text(932, y + 32, n + " / 200", 26, col, 500, mono) +
          text(
            1176,
            y + 34,
            (n / 2).toFixed(1) + "%",
            32,
            col,
            700,
            mono,
            "end",
          )
        );
      })
      .join(""),
);

const seed = "#005a5d";
await save(
  "type-timeline",
  150,
  "十四秒内的两个观察点，按实际时刻等距标记",
  rect(0, 0, 1200, 150, "#e4f0eb") +
    line("M31 80H1169", seed, 2) +
    Array.from({ length: 71 }, (_, i) =>
      line(`M${31 + (1138 * i) / 70} 80v${i % 5 ? 7 : 18}`, seed, 2),
    ).join("") +
    [0, 2, 4, 6, 8, 10, 12, 14]
      .map((i) =>
        text(
          31 + (1138 * i) / 14,
          133,
          String(i),
          24,
          seed,
          500,
          mono,
          "middle",
        ),
      )
      .join("") +
    [0.8, 6.2]
      .map((t, i) => {
        const x = 31 + (1138 * t) / 14;
        return (
          dot(x, 80, 9, i ? teal : red) +
          line(`M${x} 80V25h16`, i ? teal : red, 3) +
          text(
            x + 25,
            42,
            (i ? "B   字标聚拢" : "A   字母散开") + "    " + t + " s",
            28,
            i ? seed : red,
            600,
          )
        );
      })
      .join("") +
    text(1169, 42, "Δt  =  5.4 s", 28, ink, 600, mono, "end"),
);
