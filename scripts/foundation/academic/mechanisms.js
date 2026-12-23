// Figure panels share a 900 × 645 view box. An illustrative calculation
// is explicitly labelled, and observations use the series in evidence.js.
import { C, box, ln, path, pt, label, text, many } from "./art.js";
import {
  contextPhases,
  causalPairs,
  dprSplits,
  tasks,
  educationSplit,
  t5,
} from "./evidence.js";
const { ink, blue, sky, red, sea, pine, stone, line, white, slate } = C;
const rule = (y) => ln(31, y, 869, y, line, 1.65);
const title = (s, y, c = ink) => text(31, y, s, 28, c, 700);
const small = (s, y, c = stone) => text(867, y, s, 23, c, 500, "end");

export function prefill() {
  let svg =
    box(0, 0, 900, 645, "#F0F6F7") +
    title("因果注意力可见区域", 45) +
    small("行是查询位置，列是键位置", 45) +
    rule(65);
  const span = 320;
  for (const [i, batch] of [4, 1].entries()) {
    const x = 81 + i * 438,
      y = 139,
      center = x + span / 2,
      c = i ? red : sea;
    const length = 131072 / batch;
    svg +=
      text(
        center,
        109,
        i ? "b   1 条 × 128K" : "a   4 条 × 32K",
        29,
        c,
        720,
        "middle",
      ) + box(x, y, span, span, "#DCE6EC");
    // An entire diagonal block is triangular too. No cross-request links.
    for (let block = 0; block < batch; block++) {
      const dx = span / batch,
        a = x + block * dx,
        b = y + block * dx;
      svg += path(`M${a} ${b}v${dx}h${dx}Z`, c, 0, c);
    }
    svg += many(17, (j) => {
      const u = (j * span) / 16;
      return (
        ln(x + u, y, x + u, y + span, white, j % 4 ? 1.14 : 2.5) +
        ln(x, y + u, x + span, y + u, white, j % 4 ? 1.14 : 2.5)
      );
    });
    for (let j = 0; j <= 4; j++) {
      const val = j ? j * 32 + "K" : "0";
      svg +=
        label(
          x + (j * span) / 4,
          y + span + 30,
          val,
          21,
          stone,
          "middle",
          520,
        ) + label(x - 11, y + (j * span) / 4 + 7, val, 20, stone, "end", 520);
    }
    svg += text(
      center,
      548,
      (causalPairs(length, batch) / 1e8).toFixed(2) + " 亿对",
      33,
      c,
      740,
      "middle",
    );
  }
  return (
    svg +
    rule(575) +
    text(
      450,
      621,
      "单层单头可见位置对数  =  序列条数 × L × (L + 1) / 2",
      26,
      ink,
      600,
      "middle",
    )
  );
}

// A fully worked 2×2 slice, not learned projection weights.
export function pool() {
  let svg =
    box(0, 0, 900, 645, "#F0F6F7") +
    title("矩阵逐元素取均值", 48) +
    small("演算示例   /   4 头合并为 1 组", 48) +
    rule(69);
  const blocks = [
    [
      [2, 0, 2, 4],
      [4, 2, 0, 2],
      [0, 4, 4, 2],
      [2, 2, 2, 4],
    ],
    [
      [0, 2, 4, 6],
      [4, 4, 2, 4],
      [4, 0, 0, 2],
      [4, 2, 2, 4],
    ],
  ];
  const dy = 228;
  blocks.forEach((inputs, i) => {
    const y = 86 + dy * i,
      c = i ? red : sea,
      kind = i ? "V" : "K";
    const mean = inputs[0].map(
      (_, k) => inputs.reduce((n, a) => n + a[k], 0) / inputs.length,
    );
    [...inputs, mean].forEach((values, j) => {
      const x = j < 4 ? 41 + j * 141 : 747,
        sz = 53;
      svg += text(
        x + sz,
        y + 27,
        j < 4 ? kind + " · " + (j + 1) : "共享 " + kind,
        25,
        c,
        700,
        "middle",
      );
      values.forEach((v, u) => {
        const a = x + (u % 2) * sz,
          b = y + 45 + Math.floor(u / 2) * sz;
        svg +=
          box(a, b, sz - 2, sz - 2, c, 0.075 + v * 0.136) +
          label(
            a + sz / 2 - 1,
            b + 34,
            String(v),
            28,
            v >= 4 ? white : ink,
            "middle",
            700,
          );
      });
    });
    svg +=
      path(`M586 ${y + 99} h133 l-17 -10 m17 10 l-17 10`, ink, 2.6) +
      text(652, y + 77, "求均值", 24, ink, 600, "middle") +
      text(43, y + 198, kind + " 左上角", 24, c, 700) +
      label(
        186,
        y + 199,
        "( " +
          inputs.map((a) => a[0]).join(" + ") +
          " )   /   4    =    " +
          mean[0],
        26,
        ink,
        "start",
        560,
      ) +
      rule(y + 217);
  });
  return (
    svg +
    text(40, 580, "同组内矩阵形状不变，每个位置单独计算。", 25, ink, 620) +
    text(40, 618, "查询投影沿用原值，K 与 V 各自合并。", 24, stone, 510)
  );
}

export function trade() {
  const x = (v) => 112 + v * 450,
    y = (v) => 381 - (v - 45.8) * 193;
  let svg =
    box(0, 0, 900, 645, "#F0F6F7") +
    title("a   用时与开发集均分", 45) +
    small("单位为秒 / 样本 / 芯片", 45);
  for (const v of [46, 46.4, 46.8, 47.2]) {
    svg +=
      ln(112, y(v), 832, y(v), line, 1.65) +
      label(92, y(v) + 8, v.toFixed(1), 22, stone, "end", 470);
  }
  for (const v of [0, 0.4, 0.8, 1.2, 1.6]) {
    svg +=
      ln(x(v), 75, x(v), 381, line, 1.55) +
      label(x(v), 413, v.toFixed(1), 22, stone, "middle", 480);
  }
  const rows = t5.slice(1);
  svg += path("M112 75V381H832", ink, 2.25);
  const gx = x(rows[3][1]),
    gy = y(rows[3][2]);
  svg += path(
    `M${gx} 381 V${gy} H${x(rows[1][1])}`,
    red,
    2,
    "none",
    0.8,
    "6 6",
  );
  for (const [i, [name, time, score]] of rows.entries()) {
    const c = i === 3 ? red : sea;
    svg +=
      pt(x(time), y(score), i === 3 ? 12 : 10, c, white, 3) +
      label(
        x(time) + (i === 1 ? -19 : 20),
        y(score) + (i === 1 ? -14 : i === 3 ? 28 : 9),
        name + " · " + score.toFixed(1),
        25,
        c,
        i === 1 ? "end" : "start",
      );
  }
  svg +=
    rule(438) +
    title("b   XXL 用时比", 479) +
    small("用时除以 MHA-XXL 的 1.51 秒", 479);
  rows.slice(1).forEach(([s, t], j) => {
    const top = 507 + j * 44,
      u = t / rows[1][1],
      col = j === 2 ? red : sea;
    svg +=
      label(31, top + 18, s, 24, col) +
      box(176, top, 533, 18, "#DDE8EA") +
      box(176, top, 533 * u, 18, col) +
      label(857, top + 19, (u * 100).toFixed(1) + "%", 25, col, "end");
  });
  return svg;
}

export function dual() {
  let svg =
    box(0, 0, 900, 645, "#EFF6F3") +
    title("a   从双编码器到候选段落", 44) +
    small("英文维基百科  ·  21,015,324 段", 44) +
    rule(65);
  for (const [j, s] of ["问题  q", "段落  p"].entries()) {
    const y = 88 + j * 78,
      c = j ? pine : red;
    svg +=
      text(36, y + 40, s, 26, c, 650) +
      path(`M141 ${y + 30}H522`, c, 2.55) +
      box(172, y, 192, 59, c) +
      label(268, y + 39, j ? "BERT  /  P" : "BERT  /  Q", 26, white, "middle") +
      box(382, y, 213, 59, white) +
      text(488, y + 39, "[CLS]  768 维", 25, c, 600, "middle") +
      path(`M595 ${y + 30} H643 V157H670`, c, 2.6);
  }
  svg +=
    box(666, 96, 201, 119, "#DFEDE8") +
    text(767, 141, "向量内积", 28, pine, 670, "middle") +
    text(767, 185, "取前 k 段", 26, ink, 600, "middle") +
    rule(252) +
    title("b   训练问题保留率", 299) +
    small("单独核对测试集题数", 299);
  const x = 223,
    w = 432;
  for (const v of [0, 25, 50, 75, 100]) {
    svg +=
      label(x + (w * v) / 100, 349, v + "%", 21, stone, "middle", 500) +
      ln(x + (w * v) / 100, 362, x + (w * v) / 100, 616, line, 1.35);
  }
  svg +=
    text(31, 349, "数据集", 23, stone, 500) +
    text(861, 349, "测试题", 23, stone, 500, "end");
  dprSplits.forEach(([all, kept, , test], i) => {
    const y = 374 + i * 51;
    svg +=
      label(32, y + 21, tasks[i], 24, ink) +
      box(x, y + 1, w, 20, "#D7E5E0") +
      box(x, y + 1, (w * kept) / all, 20, pine) +
      label(
        732,
        y + 21,
        ((100 * kept) / all).toFixed(1) + "%",
        23,
        pine,
        "end",
      ) +
      label(864, y + 21, test.toLocaleString("en-US"), 23, ink, "end", 540);
  });
  return svg;
}

export function quality() {
  const { train, validation, epochs, cutoff } = educationSplit;
  const col = "#5A426E",
    total = train + validation,
    r = train / total;
  const w = 828;
  let svg =
    box(0, 0, 900, 645, "#F5F0EA") +
    title("a   机器标注的抽样与留出", 48, col) +
    small("CC-MAIN-2024-10", 48) +
    box(36, 83, w * r, 45, col) +
    box(36 + w * r, 83, w * (1 - r), 45, red) +
    label(53, 114, (100 * r).toFixed(1) + "%", 26, white) +
    label(853, 114, (100 * (1 - r)).toFixed(1) + "%", 24, white, "end") +
    text(
      36,
      167,
      "训练  " + train.toLocaleString("en-US") + " 页",
      25,
      col,
      700,
    ) +
    text(
      864,
      167,
      "验证  " + validation.toLocaleString("en-US") + " 页",
      25,
      red,
      700,
      "end",
    ) +
    rule(194) +
    title("b   线性回归器", 239, col) +
    small(epochs + " 轮    /    学习率 0.0003", 239);
  const stages = [
    ["输入", "网页正文"],
    ["冻结", "嵌入与编码器"],
    ["更新", "线性回归头"],
    ["输出", "取整至 0–5"],
  ];
  stages.forEach(([tag, s], i) => {
    const x = 36 + i * 212;
    svg +=
      text(x, 289, tag, 22, stone, 500) +
      text(x, 333, s, 25, i === 2 ? red : ink, 670);
    if (i) svg += path(`M${x - 57} 302 h37 l-11 -7 m11 7 l-11 7`, stone, 2.4);
  });
  svg +=
    rule(366) +
    title("c   按取整分数筛选", 411, col) +
    small("刻度等宽，未给各档样本量", 411);
  for (let i = 0; i < 6; i++) {
    const x = 36 + (w * i) / 6,
      k = i >= cutoff;
    svg +=
      box(x, 444, w / 6 - 3, 65, k ? col : "#E3D8DA") +
      label(x + w / 12, 489, i, 34, k ? white : col, "middle");
  }
  return (
    svg +
    ln(449, 425, 449, 570, red, 3, 1, "7 5") +
    text(239, 551, "剔除  0–2 分", 26, stone, 650, "middle") +
    text(658, 551, "保留  3–5 分", 26, col, 690, "middle") +
    text(450, 614, "F1 的参照标签来自 Llama 3 的评分。", 24, ink, 600, "middle")
  );
}

export function expansion() {
  const [first, second] = contextPhases;
  const x = (i) => 45 + i * 418;
  let svg =
    box(0, 0, 900, 645, "#F4F7FC") +
    title("a   每步的序列形状", 47) +
    small("两个矩形按相同尺度作图", 47) +
    rule(68);
  for (const [i, [k, batch, steps]] of contextPhases.entries()) {
    const left = x(i),
      c = i ? red : blue;
    const w = (327 * k) / second[0],
      h = (208 * batch) / first[1],
      y = 363 - h;
    svg += text(
      left,
      115,
      (i ? "阶段二" : "阶段一") +
        "   ·   " +
        steps.toLocaleString("en-US") +
        " 步",
      25,
      c,
      700,
    );
    svg += path(`M${left} 142V363H${left + 357}`, slate, 1.8);
    for (let kx = 0; kx < w - 1; kx += 327 / 16)
      for (let by = 0; by < h - 1; by += 208 / 12)
        svg += box(
          left + kx + 2,
          363 - by - 208 / 12 + 1.2,
          327 / 16 - 2.45,
          208 / 12 - 1.9,
          c,
        );
    const xx = i ? left + 172 : left + 203,
      yy = i ? 212 : 228;
    svg +=
      text(xx, yy, "批量", 24, stone, 520, "middle") +
      label(xx, yy + 45, batch.toLocaleString("en-US"), 38, c, "middle") +
      text(left + w / 2, 399, k + "K", 26, c, 700, "middle");
  }
  svg +=
    rule(422) +
    title("b   每步词元数", 465) +
    small("按窗口填满计算，1K = 1,024", 465);
  contextPhases.forEach(([k, b], i) => {
    const y = 489 + i * 48;
    svg +=
      label(35, y + 24, k + "K × " + b.toLocaleString("en-US"), 25, ink) +
      box(
        252,
        y + 2,
        (354 * k * b) / (first[0] * first[1]),
        21,
        i ? red : blue,
      ) +
      label(
        862,
        y + 24,
        (k * b * 1024).toLocaleString("en-US"),
        26,
        i ? red : blue,
        "end",
      );
  });
  return (
    svg +
    rule(582) +
    text(35, 622, "YaRN    s = 40      α = 1      β = 32", 24, blue, 650) +
    small("两阶段学习率均为 7.3 × 10⁻⁶", 622)
  );
}

export function mtp() {
  let svg =
    box(0, 0, 900, 645, "#F2F6FC") +
    title("a   一步额外预测", 48) +
    small("D = 1   /   训练阶段", 48) +
    rule(69);
  const step = (x, y, w, h, title, desc, c, bg) =>
    box(x, y, w, h, bg) +
    text(x + w / 2, y + h / 2 - 5, title, 27, c, 710, "middle") +
    text(x + w / 2, y + h / 2 + 30, desc, 23, ink, 500, "middle");
  const arrow = (x, y, w, c) =>
    path(`M${x} ${y}h${w}l-12 -7m12 7l-12 7`, c, 2.5);
  // The second branch consumes the next *ground-truth* embedding, never
  // the first branch's prediction. Both branches use the shared output head.
  svg +=
    step(30, 97, 166, 103, "当前位置", "词元 i", blue, "#D6E5F8") +
    arrow(196, 148, 46, blue) +
    step(246, 97, 220, 103, "主模型", "隐状态 h", blue, "#D6E5F8") +
    arrow(466, 148, 46, blue) +
    step(516, 97, 177, 103, "共享输出头", "词表分布", blue, "#D6E5F8") +
    arrow(693, 148, 36, blue) +
    text(795, 143, "预测", 24, blue, 650, "middle") +
    label(795, 179, "i + 1", 28, blue, "middle");
  svg +=
    path("M353 200V257l-7 -12m7 12l7 -12", blue, 2.8) +
    text(377, 238, "RMSNorm", 22, blue, 600) +
    step(30, 266, 166, 109, "真实词元", "位置 i + 1", red, "#F6E1D6") +
    arrow(196, 320, 46, red) +
    step(246, 266, 220, 109, "拼接与投影", "h 与下词嵌入", red, "#F6E1D6") +
    arrow(466, 320, 46, red) +
    step(516, 266, 177, 109, "额外一层", "Transformer", red, "#F6E1D6") +
    arrow(693, 320, 36, red) +
    text(795, 314, "预测", 24, red, 650, "middle") +
    label(795, 350, "i + 2", 28, red, "middle") +
    text(
      36,
      416,
      "嵌入同样先做 RMSNorm。第二路复用上方输出头。",
      24,
      stone,
      520,
    ) +
    rule(439);
  const w = 812;
  return (
    svg +
    title("b   V3 预训练中的辅助损失权重", 487) +
    small("共 14.8T 词元", 487) +
    box(39, 516, (w * 10) / 14.8, 50, blue) +
    box(39 + (w * 10) / 14.8, 516, (w * 4.8) / 14.8, 50, red) +
    text(59, 551, "前 10T     λ = 0.3", 26, white, 650) +
    text(611, 551, "余 4.8T     λ = 0.1", 26, white, 650) +
    text(
      39,
      613,
      "宽度表示训练词元数。损失权重只作用于训练目标。",
      24,
      ink,
      550,
    )
  );
}
