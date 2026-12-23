// Original vector plates shared by the print and presentation manuscripts.
import fs from "node:fs/promises";
import { site, delay, palette, pilot } from "../../shared/studio-models.js";
const root = "templates/_assets/studio-";
const w = 1200;
const save = (id, height, title, art) =>
  fs.writeFile(
    root + id + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"><title>${title}</title>\n${art}\n</svg>\n`,
  );
const line = (d, stroke, w = 2, attr = "") =>
  `<path d="${d}" stroke="${stroke}" fill="none" stroke-width="${w}" ${attr}/>`;
const box = (x, y, w, h, fill, stroke = "none", sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const disc = (x, y, r, f, s = "none", w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const array = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mono = "Liberation Mono",
  sans = "Noto Sans CJK SC",
  roman = "Noto Serif CJK SC",
  display = "DejaVu Sans";
const type = (x, y, txt, size, c, w = 500, face = sans, anchor = "start") =>
  `<text x="${x}" y="${y}" font-family="${face},sans-serif" font-weight="${w}" font-size="${size}" fill="${c}" text-anchor="${anchor}">${txt}</text>`;
const grp = (x, y, txt, scale = 1) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${txt}</g>`;
const ink = "#142839",
  warm = "#efece4",
  red = "#b4371b",
  stone = "#595649",
  jade = "#003d31",
  mint = "#ceff78",
  cream = "#fffcee",
  sky = "#99f1f0",
  navy = "#051a32",
  orange = "#ff8849";
const section = (x, y, title, sub, fg) =>
  type(x, y, title, 29, fg, 700) + type(x, y + 44, sub, 25, fg);

// Pilot economics. Savings represent redeployable editorial time only.
const tally = (count) =>
  ((count * pilot.minutes) / 60) * pilot.capacity -
  pilot.setup -
  pilot.review * count;
await save(
  "economics",
  323,
  "每周可调度的工时价值扣除复核与固定投入",
  box(0, 0, 1200, 323, jade) +
    type(36, 53, "每周净工时价值", 28, cream, 600) +
    type(1164, 52, "情景测算    /    元", 24, mint, 500, sans, "end") +
    line("M36 78H1164", "#74978a", 1.5) +
    pilot.scenarios
      .map((n, i) => {
        const x = 35 + i * 384,
          amt = tally(n);
        return (
          type(x, 139, n + " 份 / 周", 28, cream) +
          type(
            x - 4,
            230,
            "+" + amt,
            90,
            i === 1 ? mint : cream,
            500,
            display,
          ) +
          box(x, 270, 350, 8, "#527765") +
          box(x, 270, (350 * amt) / tally(72), 8, i === 1 ? mint : cream)
        );
      })
      .join(""),
);
await save(
  "break-even",
  404,
  "交付量越高，固定投入摊到单稿越少",
  box(0, 0, 1200, 404, "#edf3e9") +
    type(36, 53, "每周投入与可调度工时价值", 31, jade, 700) +
    type(1165, 53, "模拟输入   /   元", 24, jade, 500, sans, "end") +
    [0, 600, 1200, 1800]
      .map(
        (c) =>
          line(`M95 ${345 - c / 7.6}H970`, "#a7b6a6", 1) +
          type(80, 352 - c / 7.6, c, 23, jade, 400, mono, "end"),
      )
      .join("") +
    [0, 12, 24, 36, 48, 60, 72]
      .map((n) => type(95 + n * 11.7, 381, n, 23, jade, 400, mono, "middle"))
      .join("") +
    line("M95 345l842.4 -284.2", jade, 5) +
    line("M95 313.42l842.4 -113.68", "#bb5722", 5) +
    disc(251, 292.4, 9, "#bb5722", "#fcfff6", 3) +
    line("M251 277V147h37", jade, 2) +
    section(303, 151, "14 份 / 周", "首个净值为正的整数档", jade) +
    type(979, 106, "可调度价值", 26, jade, 700) +
    type(979, 212, "每周投入", 26, "#a34219", 700) +
    type(1003, 379, "份 / 周", 23, jade),
);
await save(
  "pilot-schedule",
  224,
  "六周试点中的取样与决策",
  ["基准计时", "并行试用", "结果复审"]
    .map((name, i) => {
      const x = [0, 316, 885][i],
        w = [300, 553, 315][i],
        fg = i === 1 ? mint : jade;
      return (
        box(x, 0, w, 224, i === 1 ? jade : "#dceadf") +
        type(
          x + 20,
          53,
          ["W01", "W02   —   W05", "W06"][i],
          26,
          fg,
          500,
          mono,
        ) +
        type(x + 20, 130, name, 41, fg, 600) +
        type(
          x + 20,
          191,
          ["旧流程留样", "每周成对比较同类稿件", "保留或暂停"][i],
          25,
          fg,
        )
      );
    })
    .join(""),
);

// The identity study uses the local mark at its native proportions, down to
// the Bézier paths. No externally hosted assets or substitute glyphs.
const vector = await fs.readFile("web/vibenotes-mark.svg", "utf8");
const paths = vector.slice(
  vector.indexOf("<path"),
  vector.lastIndexOf("</svg>"),
);
const stamp = vector.slice(
  vector.indexOf("<defs>"),
  vector.lastIndexOf("</svg>"),
);
const [midnight, violet, lilac, aqua, snow] = palette.map((p) => p[1]);
await save(
  "mark",
  1200,
  "VibeNotes 字标构成",
  box(0, 0, 1200, 1200, violet) +
    array(21, (i) =>
      line(`M${i * 60} 0V1200M0 ${i * 60}H1200`, "#594d83", 1.5),
    ) +
    grp(-49, -51, paths, 20.3) +
    line("M35 61h50M60 36v50M1112 1140h56M1140 1112v56", aqua, 4),
);
await save(
  "lockup",
  358,
  "图标的 64 单位坐标与组合标志",
  box(0, 0, 1200, 358, snow) +
    grp(68, 47, stamp, 4.1) +
    array(9, (i) =>
      line(
        `M${68 + 32.8 * i} 18V337M36 ${47 + i * 32.8}H362`,
        "#887bbc",
        1.8,
        'stroke-opacity=".82"',
      ),
    ) +
    line("M396 0v358", violet, 2) +
    grp(
      451,
      107,
      paths
        .replace("#f4eeff", midnight)
        .replaceAll("#69eed4", "#14615b")
        .replace("#ac9aff", "#6952ae"),
      2.25,
    ) +
    type(602, 213, "VibeNotes", 85, midnight, 700, display) +
    line("M458 235h677", violet, 1.4) +
    type(461, 310, "64 × 64     /     原图标", 24, violet, 550) +
    type(1140, 310, "浅底横排试样", 24, violet, 550, sans, "end"),
);
await save(
  "palette",
  250,
  "从应用标志中取出的五种颜色",
  palette
    .map(([name, c], i) => {
      const fg = i < 2 ? snow : midnight;
      return (
        box(i * 240, 0, 240, 250, c) +
        type(i * 240 + 20, 58, "0" + (i + 1), 28, fg, 700, mono) +
        type(i * 240 + 20, 163, name, 35, fg, 700) +
        type(i * 240 + 20, 218, c, 30, fg, 500, mono)
      );
    })
    .join(""),
);
await save(
  "graphic-specimen",
  402,
  "同一笔画与不同字距的版面试样",
  box(0, 0, 1200, 402, midnight) +
    type(26, 90, "Aa", 83, aqua, 700, display) +
    type(28, 144, "展示级", 28, lilac) +
    type(1164, 150, "VibeNotes", 160, snow, 700, display, "end") +
    line("M32 201H1168", lilac, 1.4) +
    type(32, 264, "v2.0", 27, lilac) +
    type(32, 335, "字距与层级", 40, snow, 600) +
    type(624, 282, "A B C D  /  0 1 2 3", 40, aqua, 500, mono) +
    type(624, 341, "让信息各自占好位置", 34, snow, 500),
);
await save(
  "application",
  326,
  "模板库目录卡与方形图标的应用试样",
  box(0, 0, 837, 326, midnight) +
    grp(15, 6, paths, 2.2) +
    type(170, 95, "VibeNotes", 48, snow, 700, display) +
    type(34, 241, "文档模板", 63, aqua, 700) +
    type(36, 292, "T E M P L A T E S", 24, snow, 500, mono) +
    line("M610 0V326", aqua, 2, 'stroke-dasharray="6 6"') +
    type(645, 113, "内置模板", 26, aqua, 600) +
    type(641, 225, "57", 93, snow, 700, display) +
    type(645, 292, "IN LIBRARY", 23, snow, 500, mono) +
    box(874, 0, 326, 326, lilac) +
    grp(933, 59, stamp, 3.25),
);

// Reading pavilion. Plan is drawn north up, with the riverside glazing to
// the south. The model and every linked diagram use the same local coordinates.
const sandstone = "#e7d2af",
  tint = "#f4f1e9";
const seats = site.chairs
  .map(([x, y]) => box(x * 64 - 13, y * 64 - 13, 26, 26, "#fffaf0", stone, 2))
  .join("");
const [tx, ty, tw, td] = site.table,
  [sx, sy, sw, sd, sh] = site.shelves;
const walk = [site.entry, ...site.stops]
  .map(([x, y]) => x * 64 + "," + y * 64)
  .join(" ");
await save(
  "plan",
  668,
  "阅览亭概念平面，北向上，西侧开口，南侧临水",
  box(0, 0, 1200, 668, tint) +
    grp(
      100,
      89,
      box(0, 0, 768, 512, "#fdfbf6") +
        line("M0 324V0H768V512M0 416V512", ink, 9) +
        line("M0 512h768M0 505h768", ink, 2) +
        box(sx * 64, sy * 64, sw * 64, sd * 64, sandstone, stone, 2) +
        array(11, (i) => line(`M${64 + i * 64} 10v28`, stone, 1.8)) +
        box(tx * 64, ty * 64, tw * 64, td * 64, "#e6e1d7", ink, 2.8) +
        seats +
        line(
          "M0 -27V-56M768 -27V-56M0 -40H768M-41 0V512M-54 0H-29M-54 512H-29",
          stone,
          1.7,
        ) +
        box(309, -64, 150, 40, tint) +
        type(384, -30, "12 000", 26, stone, 500, mono, "middle") +
        `<g transform="translate(-41 256) rotate(-90)">${box(-62, -20, 124, 36, tint) + type(0, 8, "8 000", 26, stone, 500, mono, "middle")}</g>` +
        array(3, (i) => box(i * 377, 493, 15, 24, ink)) +
        `<polyline points="${walk}" fill="none" stroke="${red}" stroke-width="4.4" stroke-linejoin="round" stroke-dasharray="11 8"/>` +
        [site.stops[0], site.stops[2], site.stops[4]]
          .map(
            ([x, y], i) =>
              disc(x * 64, y * 64, 21, red) +
              type(x * 64, y * 64 + 9, i + 1, 25, "white", 700, mono, "middle"),
          )
          .join("") +
        type(384, 266, "12 席共享长桌", 27, ink, 650, sans, "middle") +
        type(384, 552, "南侧临水面", 24, stone, 550, sans, "middle") +
        line("M457 -14V532", stone, 1.6, 'stroke-dasharray="7 10"') +
        type(471, 91, "A", 25, ink, 650, mono) +
        type(471, 484, "A", 25, ink, 650, mono),
    ) +
    line("M1108 99V33l-10 21m10 -21 10 21", ink, 3) +
    type(1080, 111, "N", 25, ink, 600, mono) +
    type(923, 165, "01   /   平面", 32, ink, 700) +
    type(923, 213, "单位    mm", 24, stone) +
    ["西侧入口", "北侧书架", "临水步道"]
      .map(
        (s, i) =>
          type(924, 310 + 61 * i, "0" + (i + 1), 23, red, 700, mono) +
          type(981, 310 + 61 * i, s, 27, ink, 500),
      )
      .join("") +
    type(922, 565, "0", 23, stone, 500, mono) +
    type(1044, 565, "2 m", 23, stone, 500, mono) +
    box(925, 581, 64, 8, ink) +
    box(989, 581, 64, 8, sandstone, ink),
);
await save(
  "section",
  427,
  "A–A 概念剖面，北侧书架、共享桌、南向玻璃与挑檐",
  box(0, 0, 1200, 427, tint) +
    box(97, 56, 878, 15, ink) +
    box(90, 355, 867, 18, ink) +
    box(98, 71, 9, 284, ink) +
    box(120, 164, 36, 191, sandstone, stone, 2) +
    array(8, (i) => line(`M120 ${171 + 25 * i}h36`, stone, 1.5)) +
    box(380, 294, 96, 6, stone) +
    box(390, 300, 5, 55, stone) +
    box(461, 300, 5, 55, stone) +
    [330, 492]
      .map((x) => line(`M${x} 355v-36h31v36m-31-36v-27`, stone, 3))
      .join("") +
    line("M748 71V355M757 71V355", "#487c80", 3) +
    line(
      "M900 89l-465 200M933 125L473 318",
      "#c78529",
      2.2,
      'stroke-dasharray="9 7"',
    ) +
    line("M61 71v284M50 71h21M50 355h21", stone) +
    `<g transform="translate(53 224) rotate(-90)">${type(0, 0, "3 600", 25, ink, 500, mono, "middle")}</g>` +
    type(183, 158, "书架", 26, ink, 600) +
    type(184, 192, "2 400", 23, stone, 500, mono) +
    type(413, 233, "长桌", 26, ink, 600, sans, "middle") +
    type(413, 269, "750", 23, stone, 500, mono, "middle") +
    type(767, 313, "临水", 25, ink, 600) +
    type(1014, 88, "A—A", 39, ink, 650, mono) +
    type(1014, 132, "剖面", 28, ink, 600) +
    type(1014, 183, "mm", 23, stone, 500, mono) +
    line("M907 385h280M974 396h141M996 406h175", "#78a6a3", 2) +
    type(95, 407, "北", 24, stone) +
    type(742, 407, "南", 24, stone),
);

// Time axis and simulated concurrent loads. Axes are zero-based.
const darkGrid = (w, h, step) =>
  array(Math.ceil(h / step), (i) => line(`M0 ${i * step}h${w}`, "#14324c", 1)) +
  array(Math.ceil(w / step), (i) => line(`M${i * step} 0v${h}`, "#14324c", 1));
const wave = (width, height, count) =>
  array(count, (j) => {
    const a = j / count;
    let d = "";
    for (let i = 0; i <= 240; i++) {
      const q = i / 240,
        envelope = Math.sin(Math.PI * q);
      const y =
        0.5 +
        envelope *
          (0.27 * Math.cos((q * 2.5 + a * 0.46) * Math.PI * 2) +
            0.155 * Math.sin((q * 3.5 - a * 0.83) * Math.PI * 2));
      d +=
        (i ? "L" : "M") +
        (width * q).toFixed(1) +
        " " +
        (height * y).toFixed(1) +
        " ";
    }
    return line(
      d,
      j < 6 ? orange : j % 9 === 0 ? "#f0fff3" : j % 4 === 0 ? sky : "#16c0d0",
      j % 9 === 0 ? 2.5 : 1.6,
    );
  });
await save(
  "wave",
  746,
  "音频包意象，示例的首声时刻为 210 毫秒",
  box(0, 0, 1200, 746, navy) +
    darkGrid(1200, 746, 50) +
    wave(1200, 746, 98) +
    line("M50 105V50h55M1095 696h55v-55", sky, 3) +
    type(85, 97, "PLAYBACK     /     V030-08", 25, sky, 600, mono) +
    type(1113, 670, "T  +  210 ms", 28, orange, 600, mono, "end"),
);
await save(
  "trace",
  289,
  "同一次请求的三段耗时，六十、一百一十五和三十五毫秒",
  box(0, 0, 1200, 289, navy) +
    darkGrid(1200, 289, 50) +
    type(32, 54, "V030-08     /     TIMING", 26, sky, 550, mono) +
    type(1168, 54, "相对时刻    ms", 25, sky, 550, sans, "end") +
    delay.trace
      .map((v, i) => {
        const x = 33 + delay.trace.slice(0, i).reduce((a, b) => a + b, 0) * 5.4;
        return (
          box(x, 86, v * 5.4 - 3, 113, [sky, "#50c1e3", orange][i]) +
          type(x + 14, 129, delay.phases[i], 25, navy, 600) +
          type(x + 13, 176, v + " ms", 33, navy, 700, mono)
        );
      })
      .join("") +
    [0, 60, 175, 210]
      .map(
        (v, i) =>
          line(`M${33 + 5.4 * v} 202v21`, sky, 2) +
          type(
            33 + 5.4 * v,
            259,
            v,
            27,
            cream,
            500,
            mono,
            i === 3 ? "end" : "start",
          ),
      )
      .join(""),
);
await save(
  "queues",
  400,
  "五个模拟并发档位下的首声中位数",
  box(0, 0, 1200, 400, navy) +
    [0, 100, 200, 300, 400, 500]
      .map(
        (v) =>
          line(`M100 ${333 - v * 0.55}h807`, "#47677b", 1.2) +
          type(81, 342 - v * 0.55, v, 24, sky, 500, mono, "end"),
      )
      .join("") +
    [delay.batch, delay.stream]
      .map((set, j) => {
        const c = j ? sky : orange;
        return (
          line(
            set
              .map(
                (v, i) =>
                  (i ? "L" : "M") + (120 + i * 183) + " " + (333 - v * 0.55),
              )
              .join(" "),
            c,
            5,
          ) +
          set
            .map(
              (v, i) =>
                disc(120 + i * 183, 333 - v * 0.55, 7, navy, c, 4) +
                type(
                  120 + i * 183,
                  333 - v * 0.55 + (j ? 35 : -16),
                  v,
                  24,
                  c,
                  600,
                  mono,
                  "middle",
                ),
            )
            .join("")
        );
      })
      .join("") +
    delay.concurrency
      .map((v, i) =>
        type(120 + i * 183, 376, v, 25, cream, 500, mono, "middle"),
      )
      .join("") +
    type(101, 35, "ms", 22, sky, 500, mono) +
    type(981, 79, "固定批次", 26, orange, 650) +
    type(981, 159, "短首包", 26, sky, 650) +
    type(981, 375, "并发任务数", 25, cream),
);
await save(
  "cutover",
  248,
  "任务号从 41 切换为 42，旧任务迟到的包被丢弃",
  box(0, 0, 1200, 248, navy) +
    type(32, 90, "旧任务  41", 26, orange, 650) +
    type(32, 190, "新任务  42", 26, sky, 650) +
    line("M234 78H615M465 177H1143", "#85abcd", 1.8) +
    line("M458 24V226", cream, 2, 'stroke-dasharray="8 7"') +
    disc(257, 78, 10, orange) +
    disc(1050, 177, 10, sky) +
    line("M598 63l30 30M628 63l-30 30", orange, 6) +
    type(214, 47, "−12 ms", 24, orange, 600, mono) +
    type(478, 47, "0", 24, cream, 600, mono) +
    type(648, 88, "+9 ms    丢弃", 28, orange, 600) +
    type(477, 213, "切换", 24, cream, 600) +
    type(845, 162, "+35 ms    接收", 26, sky, 600),
);
