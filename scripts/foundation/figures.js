// Print plates for the example manuscripts. Every mark is positioned in a
// 1200-unit coordinate system. Quantities here mirror the adjacent source rows.
// Run after changing a series. No external images, scripts or fonts in the SVG.
import fs from "node:fs/promises";
import { pressStudies } from "../../shared/press-studies.js";
import { compositionMarkup } from "../../server/render/composition.js";
const asset = (name) => "templates/_assets/vn-" + name + ".svg";
const black = "#12383d",
  teal = "#087269",
  warm = "#ac3c20",
  muted = "#4a6067",
  rule = "#99aba9",
  sand = "#e6e8df";
const num = (x) => +x.toFixed(3);
const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const tag = (x, y, value, c = black, size = 27, anchor = "start", w = 500) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${c}" font-size="${size}" font-weight="${w}">${value}</text>`;
const line = (x, y, x2, y2, c = rule, s = 1.8, d = "") =>
  `<path d="M${x} ${y}L${x2} ${y2}" fill="none" stroke="${c}" stroke-width="${s}" ${d}/>`;
const tile = (x, y, w, h, c) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const dot = (x, y, r, c) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const poly = (points, c = black, stroke = 3, fill = "none") =>
  `<path d="M${points.map((a) => a.map(num).join(" ")).join("L")}" stroke="${c}" stroke-width="${stroke}" fill="${fill}"/>`;
const plate = async (name, h, title, body) =>
  fs.writeFile(
    asset(name),
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${h}" viewBox="0 0 1200 ${h}" font-family="Noto Sans CJK SC, sans-serif"><title>${title}</title>${body}</svg>\n`,
  );
const round = (cx, cy, r, angle) =>
  [cx + r * Math.cos(angle), cy + r * Math.sin(angle)].map(num);
const wheel = (cx, cy, r, n, c) =>
  seq(n, (i) =>
    line(
      ...round(cx, cy, r * 0.78, (i * 2 * Math.PI) / n),
      ...round(cx, cy, r, (i * 2 * Math.PI) / n),
      c,
      5,
    ),
  ) +
  `<circle cx="${cx}" cy="${cy}" r="${r * 0.77}" fill="none" stroke="${c}" stroke-width="2"/>` +
  dot(cx, cy, 6, c);
const arrow = (x, y, w, c) =>
  line(x, y, x + w, y, c, 3) +
  poly(
    [
      [x + w - 14, y - 10],
      [x + w, y],
      [x + w - 14, y + 10],
    ],
    c,
    3,
  );
const signals = (x, y, w, height, shift = 0, c = teal) =>
  seq(115, (i) => {
    const t = i / 114;
    const a =
      (0.25 + 0.75 * Math.sin(i * 1.74 + shift) ** 2) *
      Math.sin(Math.PI * t) ** 0.65 *
      (0.34 + 0.66 * Math.sin(12 * t + shift) ** 2) *
      height;
    return line(
      num(x + w * t),
      num(y - a),
      num(x + w * t),
      num(y + a),
      c,
      Math.max(1.3, w / 155),
    );
  });
await plate(
  "query-crossing",
  160,
  "200 条配对查询的命中归属",
  tag(0, 37, "151  双方命中", teal, 30, "start", 700) +
    tag(455, 37, "16  新增", teal, 27) +
    tag(750, 37, "7  回退", warm, 27) +
    tag(1198, 37, "26  均未命中", black, 27, "end") +
    seq(200, (i) => {
      const x = 2 + (i % 50) * 24,
        y = 62 + Math.floor(i / 50) * 24;
      return tile(
        x,
        y,
        19,
        19,
        i < 151 ? teal : i < 167 ? "#65afa0" : i < 174 ? warm : "#adbbb8",
      );
    }),
);
await plate(
  "softmax-bars",
  173,
  "缩放前后每个位置的权重",
  [
    [1, 4, 1, 16],
    [1, 2, 1, 4],
  ]
    .map((row, i) => {
      const sum = row.reduce((a, b) => a + b, 0);
      let x = 210;
      return (
        tag(2, 50 + i * 91, i ? "缩放后" : "缩放前", black, 29) +
        row
          .map((n, j) => {
            const w = (n / sum) * 985,
              body =
                tile(
                  num(x),
                  9 + i * 91,
                  num(w - 3),
                  58,
                  [black, warm, black, teal][j],
                ) +
                tag(num(x + w / 2), 49 + i * 91, n, "white", 29, "middle", 700);
            x += w;
            return body;
          })
          .join("")
      );
    })
    .join(""),
);
await plate(
  "limits",
  182,
  "短提示下，16 条与 32 条的时延预算",
  [
    ["首个词元", "120 ms", 116, 164, 120],
    ["后续词元", "18 ms", 16.2, 23.4, 18],
  ]
    .map(([name, threshold, a, b, target], i) => {
      const x = 618 * i;
      return (
        tag(x, 30, name, black, 28, "start", 700) +
        tag(x + 570, 30, "限值  " + threshold, muted, 26, "end") +
        [a, b]
          .map((v, k) => {
            const q = x + 88,
              z = q + (v / target) * 262,
              y = 83 + k * 64,
              c = k ? warm : teal;
            return (
              tag(x, y + 8, "B" + [16, 32][k], muted, 26) +
              line(q, y, q + 364, y, sand, 11) +
              line(q, y, num(z), y, c, 11) +
              dot(num(z), y, 11, c) +
              tag(x + 570, y + 8, v + " ms", c, 27, "end", 700)
            );
          })
          .join("") +
        line(x + 350, 52, x + 350, 173, black, 2.6, 'stroke-dasharray="7 4"')
      );
    })
    .join(""),
);
await plate(
  "trial-mix",
  149,
  "八十个验收任务的分配",
  [
    [24, "读取边界", black],
    [36, "修订冲突", teal],
    [20, "交付复核", warm],
  ]
    .map(([n, name, c], k) => {
      const x = [0, 360, 900][k];
      return (
        tag(x, 43, name + "   " + n, c, 31, "start", 700) +
        seq(n, (i) => tile(x + i * 15, 67, 11, 70, c))
      );
    })
    .join(""),
);
await plate(
  "proof-chain",
  151,
  "同一交付物的校订顺序",
  [
    ["01", "读入源稿", "R3   /   167"],
    ["02", "修订一条", "R4   /   166"],
    ["03", "核对分母", "166 ÷ 200"],
    ["04", "确认发布", "83.0%"],
  ]
    .map(([key, name, value], i) => {
      const x = i * 311,
        c = i === 3 ? warm : black;
      return (
        line(x, 8, x + 246, 8, c, 3) +
        tag(x, 52, key, teal, 25) +
        tag(x + 63, 52, name, c, 28) +
        tag(x, 117, value, c, 39, "start", 700) +
        (i < 3 ? arrow(x + 235, 103, 49, teal) : "")
      );
    })
    .join(""),
);
await plate(
  "steps",
  168,
  "中心差分采用对称步长采样，步长每次减半",
  [1, 0.5, 0.25]
    .map((a, i) => {
      const x = i * 410 + 181,
        w = a * 143;
      return (
        tag(x, 35, "h = " + a + "°", black, 29, "middle", 700) +
        line(x - 172, 86, x + 172, 86, rule, 2) +
        line(x - w, 86, x + w, 86, teal, 4) +
        dot(x - w, 86, 10, teal) +
        dot(x + w, 86, 10, teal) +
        dot(x, 86, 7, warm) +
        tag(x - w, 143, "−h", teal, 26, "middle") +
        tag(x + w, 143, "+h", teal, 26, "middle")
      );
    })
    .join(""),
);
await plate(
  "transmission",
  204,
  "20、30、40 齿与转向",
  wheel(102, 100, 53, 20, black) +
    wheel(228, 100, 73, 30, warm) +
    wheel(395, 100, 94, 40, teal) +
    [
      ["+", "输入  20", "1"],
      ["−", "过渡  30", "2 / 3"],
      ["+", "输出  40", "1 / 2"],
    ]
      .map(([sign, name, value], i) => {
        const c = [black, warm, teal][i],
          x = 555 + 217 * i;
        return (
          tag(x, 58, name + " 齿", c, 27) +
          tag(x, 134, sign + " " + value, c, 39, "start", 700) +
          line(x, 171, x + 174, 171, c, 3)
        );
      })
      .join(""),
);
await plate(
  "pitch",
  147,
  "同一节圆线速度对应不同转速",
  [20, 40]
    .map((n, j) => {
      const x = 624 * j,
        c = j ? warm : teal,
        y = 75;
      return (
        wheel(x + 79, y, 35 * (j + 1), n, c) +
        tag(x + 195, 53, n + " 齿  /  ⌀ " + 2 * n + " mm", muted, 27) +
        tag(x + 195, 116, (j ? "−300" : "+600") + " r/min", c, 40, "start", 700)
      );
    })
    .join(""),
);
await plate(
  "whisper",
  268,
  "一次语音请求的四个记录节点",
  line(0, 132, 1200, 132, rule, 2) +
    signals(388, 132, 806, 74, 1) +
    [
      [8, "T0", "发送请求"],
      [246, "T1", "首包到达"],
      [388, "T2", "开始播放"],
      [1192, "T3", "结束回执"],
    ]
      .map(([x, n, label], i) => {
        const anchor = i === 3 ? "end" : "start",
          col = i === 2 ? warm : black;
        return (
          line(x, 62, x, 204, col, 2, 'stroke-dasharray="6 5"') +
          dot(x, 132, 7, col) +
          tag(x, 38, n, col, 31, anchor, 700) +
          tag(x, 251, label, col, 26, anchor)
        );
      })
      .join(""),
);
await plate(
  "cutover",
  236,
  "两轮请求的交接时序",
  tag(0, 91, "请求 A", black, 30) +
    tag(0, 186, "请求 B", black, 30) +
    line(135, 83, 1190, 83, rule, 2) +
    line(135, 180, 1190, 180, rule, 2) +
    signals(155, 83, 355, 49) +
    signals(684, 180, 495, 52, 0.66, black) +
    line(547, 31, 547, 221, warm, 3) +
    tag(565, 37, "取消 A", warm, 27, "start", 700) +
    line(656, 65, 656, 221, teal, 3) +
    tag(676, 131, "建立 B", teal, 26) +
    seq(17, (i) => line(767 + i * 18, 65, 767 + i * 18, 99, "#b39d8c", 6)) +
    tag(1182, 37, "迟到片段，丢弃", muted, 26, "end"),
);
await plate(
  "buffers",
  246,
  "从接收片段到播放消费的队列变化",
  [
    ["接收", "01", 3, 0],
    ["播放", "02", 5, 1],
    ["收尾", "03", 5, 4],
  ]
    .map(([name, k, end, start], i) => {
      const x = i * 411;
      return (
        tag(x, 44, k + "    " + name, black, 31, "start", 700) +
        seq(6, (j) =>
          tile(
            x + j * 60,
            78,
            51,
            83,
            j < start ? "#d3ded9" : j < end ? teal : "#eceae1",
          ),
        ) +
        tag(x, 219, "已消费 " + start + "  /  排队 " + (end - start), muted, 28)
      );
    })
    .join(""),
);
await plate(
  "quartiles",
  214,
  "首包与首声的计时起点相同",
  tag(0, 50, "请求开始", black, 27) +
    tag(535, 50, "首包", teal, 27) +
    tag(1168, 50, "首声", warm, 27, "end") +
    line(8, 88, 1168, 88, rule, 2) +
    dot(8, 88, 8, black) +
    dot(563, 88, 8, teal) +
    dot(1168, 88, 8, warm) +
    arrow(8, 131, 555, teal) +
    tag(279, 177, "合成与传输", teal, 27, "middle") +
    arrow(563, 131, 605, warm) +
    tag(866, 177, "缓冲与播放准备", warm, 27, "middle"),
);
await plate(
  "release",
  197,
  "交接证据的四个入口",
  [
    ["A", "输入", "样本与配置"],
    ["B", "执行", "日志与回执"],
    ["C", "核验", "偏差与结论"],
    ["D", "交付", "版本与责任人"],
  ]
    .map(([k, v, topic], i) => {
      const x = i * 309,
        c = i === 3 ? warm : teal;
      return (
        line(x, 14, x + 249, 14, c, 4) +
        tag(x, 87, k, c, 51, "start", 700) +
        tag(x + 69, 81, v, black, 31, "start", 700) +
        tag(x, 159, topic, muted, 27) +
        (i < 3 ? arrow(x + 222, 74, 62, c) : "")
      );
    })
    .join(""),
);
await plate(
  "voice-ledger",
  231,
  "同一档并发下的中位数对照",
  [
    ["基线", 320, black],
    ["试验", 210, teal],
  ]
    .map(([n, d, c], i) => {
      const y = 64 + 110 * i;
      return (
        tag(4, y + 10, n, c, 32, "start", 700) +
        signals(132, y, d * 2.38, 59, 0, c) +
        tag(1190, y + 14, d + " ms", c, 44, "end", 700)
      );
    })
    .join(""),
);
const imprint = pressStudies.find((s) => s.id === "case-imprint").declaration
  .data;
await fs.writeFile(
  asset("imprint"),
  compositionMarkup(imprint, { interactive: false }),
);
