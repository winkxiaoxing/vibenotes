// Three editorial interpretations of one manuscript. No print-only fixture CSS.
import fs from "node:fs/promises";
import { stringify } from "yaml";
import { batch, publish } from "./publish.js";
const out = "qa/foundation/prototype/";
const title = "Transformer 架构与注意力机制深度解析";
const common = {
  "chrome.header.left": "技术报告",
  "chrome.header.right": "{title}",
  "chrome.footer.enabled": true,
  "chrome.footer.left": "{author}",
  "chrome.footer.right": "",
  "chrome.footer.rule": 0,
  "chrome.showOnFirstPage": false,
  "numbering.headings": true,
  "space.figure.block": 10,
  "space.heading.before": 13,
  "space.heading.after": 7,
  "paper.margin.top": 22,
  "paper.margin.bottom": 22,
  "paper.margin.left": 22,
  "paper.margin.right": 22,
  "type.size.body": 11,
  "type.lineHeight.body": 1.65,
  "type.size.caption": 9.5,
  "type.size.note": 9.5,
  "type.size.h1": 18,
  "type.size.h2": 13,
  "type.size.title": 31,
  "type.size.subtitle": 14,
};
const versions = {
  A: [
    "academic",
    "article",
    {
      "paper.margin.left": 23,
      "paper.margin.right": 23,
      "type.size.title": 28,
      "type.size.body": 10.8,
      "type.size.h1": 16,
      "type.lineHeight.body": 1.58,
      "type.paragraph.indent": 2,
      "type.align.body": "justify",
      "data.palette.categorical": ["#162f38", "#697a80"],
    },
  ],
  B: [
    "editorial",
    "book",
    {
      "type.size.title": 36,
      "type.size.h1": 22,
      "type.lineHeight.body": 1.72,
      "type.size.subtitle": 15,
      "space.heading.before": 18,
      "space.paragraph.after": 8,
      "chrome.header.rule": 0,
      "data.palette.categorical": ["#85402b", "#006b67"],
    },
  ],
  C: [
    "technical",
    "report",
    {
      "type.size.title": 32,
      "type.size.h1": 19,
      "space.paragraph.after": 6,
      "type.lineHeight.body": 1.55,
      "chrome.footer.rule": 0.5,
      "type.size.body": 10.8,
      "paper.margin.left": 20,
      "paper.margin.right": 20,
      "data.palette.categorical": ["#164d7a", "#ad482c"],
    },
  ],
};
const selected = process.argv.slice(2),
  work = [];
for (const [key, [themeId, layoutId, overrides]] of Object.entries({
  ...versions,
  base: ["academic", "article", {}],
})) {
  if (selected.length && !selected.includes(key)) continue;
  const a = key === "A",
    b = key === "B",
    c = key === "C",
    base = key === "base";
  const config = base
    ? JSON.parse(
        await fs.readFile(
          "examples/foundation/classic/tech/render.json",
          "utf8",
        ),
      )
    : {
        designVersion: "2.0.0",
        themeId,
        layoutId,
        mode: "flexible",
        numbering: { figures: true, tables: true },
        overrides: { ...common, ...overrides },
      };
  const section = (t) => "## " + t,
    group = (parts) => parts.filter(Boolean).join("\n\n");
  const comp = (d) => "```component\n" + stringify(d, { lineWidth: 0 }) + "```";
  const info = (variant, title, text, evidence) =>
    base
      ? "> **" + title + "**　" + text + (evidence ? "\n> \n> " + evidence : "")
      : comp({
          component: "info-block",
          variant,
          preset: a ? "editorial" : b ? "rule" : "wash",
          data: { title, text, ...(evidence ? { evidence } : {}) },
        });
  const image = (path, caption, options = {}) =>
    base
      ? "![" + caption + "](assets/" + path + ".svg)"
      : comp({
          component: "text-image",
          source: "assets/" + path + ".svg",
          caption,
          ...options,
        });
  const meta = `---
title: ${title}
shortTitle: Transformer 与注意力机制
subtitle: 从一个查询看懂四个位置的权重
author: 开放技术文库
date: 2026-12-16
language: zh-CN
version: "研究笔记 01"
---
<!-- layout: cover -->`;
  const cover = group([
    meta,
    image(
      "vn-weights-" + (base ? "B" : key),
      "线束的宽度表示四个位置分到的权重。图中数值来自本文的单头算例。",
      {
        variant: "frontispiece",
        data: { alt: "四束连线对应缩放后的 1、2、1、4 份权重" },
      },
    ),
  ]);
  const context = group([
    a ? "<!-- layout: research -->" : "",
    section("一个词需要哪些上下文"),
    "读到“研究员把镜头装到支架上，因为它太重了”时，“它”指哪个物件？单看字面很难判断。如果后面补上一句“手持拍摄会抖”，我们就有了新的线索。对序列模型而言，关键问题是如何让当前位置利用分散在不同位置的信息。",
    "Transformer 将这件事分成两个动作。第一个动作是计算相关程度，第二个动作是从相应位置取回内容。两者分别由键和值承担。分开理解它们，有助于解释为什么一张注意力热图还不足以还原模型的判断。",
    c ? '<!-- group: {"columns":2,"keep":true} -->' : "",
    "### 先决定到哪里读",
    "令当前位置发出一个查询（query）。每个可见位置都给出一个键（key）。查询与各键做点积，得到一行分数。在自注意力中，这两种表示由同一串输入经不同矩阵投影而来，所以两个位置即使内容相近，互相给出的分数也未必对称。",
    "### 再决定取回什么",
    "每个键还配有一个值（value）。将分数归一化为若干非负权重，再对值做加权求和，得到这个头在当前位置的输出。多头结构允许不同投影同时工作，随后再把各头的结果组合起来。",
    c ? "<!-- /group -->" : "",
    info(
      "finding",
      "改变权重不一定会改变输出",
      "如果所有位置的值恰好相同，任何一组和为 1 的权重都返回同一个值。读图时要同时追问，被分配到较高权重的位置究竟提供了什么内容。",
    ),
    "### 本文的观察范围",
    "下文按 Vaswani 等人 2017 年论文第 3 节的编码器与解码器结构展开。为便于手算，只截取一个头的一行，固定四个可见位置，并暂时关闭随机失活。原文的翻译实验与这里的构造算例应分开理解。",
    "[原论文第 3.2 节与图 2](https://arxiv.org/pdf/1706.03762#page=4)　·　注意力的定义与多头组合。",
  ]);
  const architecture = group([
    section("沿两条路径追踪一个查询"),
    "源句进入编码器后，得到每个位置的上下文表示。解码器则从已经给出的目标前缀形成查询，经过跨注意力读入源句的信息。两条路径在这里汇合。",
    image("vn-transformer", "原始 Transformer 的编码与解码路径", {
      id: "architecture",
      preset: c ? "annotated" : "plate",
      data: { alt: "编码器输出为跨注意力提供键和值，查询来自目标前缀" },
    }),
    "### 把跨注意力展开到一个头",
    "固定解码器的一个位置，令它看到四个源位置。下面从左到右展示同一次读取。前两列给出分数，最后一列才引入值。每个位置都贡献一项。",
    image("vn-head-flow", "从一行点积到一个输出，按列从左向右读取。", {
      id: "head",
      preset: c ? "annotated" : "plate",
      data: { alt: "点积经缩放、指数、归一化后得到四个权重，乘值后求和" },
    }),
    "图中省略了各头的拼接与输出投影。第四个值为 8，乘以权重 4/8，贡献为 4。",
  ]);
  const formula = group([
    section("为什么要除以键维度的平方根"),
    String.raw`设查询有 $m$ 个，键和值各有 $n$ 个。投影后 $Q\in\mathbb{R}^{m\times d_k}$，$K\in\mathbb{R}^{n\times d_k}$，$V\in\mathbb{R}^{n\times d_v}$。每个查询都要和所有可见键比较，所以分数矩阵的形状为 $m\times n$。`,
    String.raw`$$
S=\frac{QK^\top}{\sqrt{d_k}},\qquad A=\operatorname{softmax}_{\rm row}(S),\qquad Z=AV
$$`,
    "### 量纲与方差",
    String.raw`先考察一个查询与一个键。在各乘积项相互独立、两个分量独立且各自零均值、单位方差的简化假设下，每一项的方差是 1。相加 $d_k$ 项以后，原始点积的方差随维度增长。`,
    String.raw`$$
\mathrm{Var}\!\left(\sum_{r=1}^{d_k}q_r k_r\right)=d_k,\qquad
\mathrm{Var}\!\left(\frac{q^\top k}{\sqrt{d_k}}\right)=1
$$`,
    "这给出了缩放因子的一个解释。它控制进入指数函数的分数尺度。训练后的投影未必符合独立性假设，所以实际分布仍需测量。",
    "### 从四个分数得到一行概率",
    String.raw`取 $d_k=4$，原始点积为 $(0,\ln 4,0,\ln 16)$。除以 2 后，指数项从 $(1,4,1,16)$ 变为 $(1,2,1,4)$。按行归一化，分母是这一行指数项的和。`,
    String.raw`$$
\alpha_j=\frac{\exp(s_j)}{\sum_{\ell=1}^4\exp(s_\ell)},\qquad
\alpha=\frac{1}{8}(1,2,1,4)
$$`,
    String.raw`再取 $d_v=1$，让四个值依次为 0、2、4 和 8。权重矩阵与值矩阵内侧的维度都是 4，可以直接相乘。`,
    String.raw`$$
z=\frac{1\cdot0+2\cdot2+1\cdot4+4\cdot8}{8}=5
$$`,
    c
      ? comp({
          component: "text-table",
          variant: "parameters",
          preset: "technical",
          caption: "单头算例的张量形状",
          data: {
            headers: ["计算阶段", "输入与输出"],
            rows: [
              ["点积", "Q 为 1 × 4，K 转置后为 4 × 4"],
              ["逐行归一化", "S 与 A 都是 1 × 4"],
              ["加权求和", "V 为 4 × 1，Z 的形状为 1 × 1"],
            ],
          },
        })
      : "",
    info(
      "tip",
      "复算时先减去行内最大值",
      "所有分数同时减去相同常数，分子与分母中的公共因子会消去。这能避免对很大的正数直接求指数。",
    ),
  ]);
  const data = {
    labels: ["K1", "K2", "K3", "K4"],
    unit: "%",
    series: [
      { name: "未缩放", values: [4.55, 18.18, 4.55, 72.73] },
      { name: "缩放后", values: [12.5, 25, 12.5, 50] },
    ],
    source: "教学构造，按指数项总和归一化",
  };
  const table = {
    headers: ["键", "点积", "原始占比", "缩放后占比", "变化量"],
    rows: [
      ["K1", "0", 4.55, 12.5, 7.95],
      ["K2", "ln 4", 18.18, 25, 6.82],
      ["K3", "0", 4.55, 12.5, 7.95],
      ["K4", "ln 16", 72.73, 50, -22.73],
    ],
    groups: [
      { title: "输入", span: 2 },
      { title: "归一化权重", span: 2 },
      { title: "缩放后减原值", span: 1 },
    ],
    numbers: [
      { column: 3, precision: 2, best: "max", unit: "%" },
      { column: 4, precision: 2, best: "max", unit: "%" },
      { column: 5, precision: 2, unit: "百分点" },
    ],
    notes: "各项由未舍入值计算。显示到小数点后两位，各列合计可能略有偏差。",
  };
  const plotTitle = "缩放前后的权重分布";
  const chart = base
    ? "```chart\n" +
      JSON.stringify({ ...data, type: "bar", title: plotTitle }) +
      "\n```"
    : comp({
        component: "chart-line",
        variant: "bar",
        preset: a ? "scientific" : b ? "analytical" : "editorial",
        caption: plotTitle,
        data: {
          ...data,
          ...(a
            ? { monochrome: true }
            : b
              ? { focus: 2, annotation: { series: 2, point: 4, text: "50%" } }
              : { precision: 1 }),
        },
      });
  const grid = base
    ? "|键|点积|原始占比 / %|缩放后占比 / %|变化 / 百分点|\n|---|---|---:|---:|---:|\n" +
      table.rows.map((r) => "|" + r.join("|") + "|").join("\n") +
      "\n\n" +
      table.notes
    : comp({
        component: "text-table",
        caption: "四个位置的精确读数",
        variant: "grouped",
        preset: a ? "academic" : b ? "analytical" : "technical",
        data: table,
      });
  const analysis = group([
    section("第四个位置仍然排在首位"),
    "缩放没有改变四个键的相对次序，却改变了它们之间的差距。第四个位置原先独占近四分之三的权重，缩放后恰好占一半。其余三个位置都分到了更多权重。",
    ...(c ? [grid, chart] : [chart, grid]),
    "### 复核第四个位置",
    String.raw`原始分数下，第四项的权重为 $16/22$。缩放后变为 $4/8$，两者相差约 22.73 个百分点。若保留相同的值，未缩放时输出为 $140/22\approx6.36$，缩放后输出为 5。`,
    info(
      "risk",
      "只在这组输入中比较",
      "这些读数来自四个指定点积，未使用训练数据或实测模型。权重更分散是否有利，需要在相同条件下另做任务评估。",
    ),
  ]);
  const body =
    [cover, context, architecture, formula, analysis].join(
      "\n\n<!-- pagebreak -->\n\n",
    ) + "\n";
  await fs.writeFile(out + key + ".md", body);
  await fs.writeFile(
    out + key + ".json",
    JSON.stringify(config, null, 2) + "\n",
  );
  work.push([
    key,
    (h, p) =>
      publish(h, p, "prototype", key, {
        type: "pdf",
        title: title + " " + key,
        content: body,
        renderConfig: config,
      }),
  ]);
}
await batch(work);
