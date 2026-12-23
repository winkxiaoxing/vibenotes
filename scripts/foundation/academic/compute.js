import { methodsDraft } from "./drafts.js";
import { saveArt } from "./art.js";
import { mdMeta, fig, tab, paper, plate, br } from "./print.js";
import { computeArt } from "./compute-figures.js";
import {
  commonSense,
  bySubject,
  papers,
  projections,
  scaling,
  signed,
  delta,
} from "./evidence.js";
await saveArt(computeArt);
const title = "算力一定，模型该有多大？";
const printNumber = (n) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const ten = (n) =>
  n
    .toExponential(2)
    .replace("e+", " × 10")
    .replace(/\d\d$/, (digits) =>
      digits
        .split("")
        .map((v) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[v])
        .join(""),
    );
const references = ["compute", "resolution", "refit"]
  .map((k, i) => {
    const [author, title, year, url] = papers[k];
    return (
      "**[" +
      (i + 1) +
      "]**　" +
      author +
      "　[" +
      title +
      "](" +
      url +
      ").　" +
      year +
      "."
    );
  })
  .join("\n\n");
const intro =
  mdMeta({
    title,
    shortTitle: "算力与模型规模",
    subtitle: "Chinchilla 的训练分配、规模外推与复核争议",
    author: "METHODS    /    SCALING LAWS",
    version: "Hoffmann et al.　·　2022",
  }) +
  `<!-- layout: cover -->

${plate("edition-compute-study", "vn-compute-map.svg", computeArt["compute-map"][0])}

**图 A**　左图为原表 3 的九个估计点，双轴取对数。阴影标出右图的主要范围。右图用线性坐标标记两次真实训练。B 代表十亿，刻度 k 代表千。

## 同一预算，两种训练配比

Gopher 用 2,800 亿个参数读了 3,000 亿个词元。Chinchilla 把参数减至四分之一，把训练量增加到 1.4 万亿个词元。两者训练消耗的浮点运算量相同。

## 从哪里开始外推

按训练曲线估计，同一预算适合约 670 亿参数。研究者实际选择了 700 亿。两数接近，但其来源不同。只有后者参与了下游任务的测评。

Hoffmann 等原文与 Porian、Besiroglu 等的复核　　方法 02　/　训练 03　/　分科 04　/　讨论 05`;
const p2 = `<!-- layout: article -->
## 01　怎样分配新增的训练算力

设 C 为预训练的浮点运算次数，N 为参数量，D 为训练词元数。在给定的 C 下寻找损失最小的组合。若最优的 N、D 分别随 C 的 a 次幂和 b 次幂增长，算力扩大十倍后的相对变化为

$$
\\frac{N_*(10C)}{N_*(C)}=10^a, \\qquad \\frac{D_*(10C)}{D_*(C)}=10^b.
$$

${fig("compute-growth", "依原表 2 的两位小数指数换算。左端为原规模 1 倍。图中读数为推算结果。", computeArt["compute-growth"][0])}

${tab(
  "训练算力变为 10 倍时的模型与数据配比。a、b 为原表指数，末两列为换算倍数。",
  [
    ["方法", "拟合依据", "a", "b", "参数量 ×", "词元量 ×"],
    ...scaling.map(([s, a, b], i) => [
      s,
      [
        "每条训练曲线上的检查点",
        "同一算力下的不同模型",
        "拟合出的损失函数",
        "沿用文献 [1] 所列对照",
      ][i],
      a.toFixed(2),
      b.toFixed(2),
      (10 ** a).toFixed(2),
      (10 ** b).toFixed(2),
    ]),
  ],
  { preset: "analytical" },
)}

### 三种估计为什么接近

Hoffmann 等训练了超过 400 个语言模型，参数量约从 7,000 万延伸到 160 亿以上。第一种方法在训练曲线之间寻找包络，第二种方法固定算力再比较宽窄不同的模型。第三种先把损失分解为常数、模型容量项和数据量项，再在预算约束下求极小值。

三种方法都把两项指数估在 0.5 附近。若采用 Kaplan 等的指数，算力增至十倍时，参数量将达到原来的 5.37 倍，词元量只到 1.86 倍。训练规模越大，两类建议对数据采购和设备配置的影响就越不同。

**量纲检查**　四行均有 a + b = 1。若以 C ≈ 6ND 计，未舍入的两列倍数相乘都等于 10。表中方法二给出 3.09 与 3.24，相乘略有偏差来自显示精度。

这些指数决定斜率。要给出某个模型所需的词元总数，还需要比例系数与计算量口径。`;
const p3 = `<!-- layout: paper-register -->
## 02　从估计表回到训练记录

在 Gopher 的预算下，三种方法预测的最优参数量落在约 400 亿到 700 亿之间。作者考虑数据和计算效率，选择在区间上端验证。表 2 逐行保留第一种方法的估计值，便于核对封面图与正文。

${tab(
  "方法一的规模投影，转录自文献 [1] 表 3。最后一列用表列的两项近似值相除。",
  [
    ["参数量 / B", "训练 FLOPs", "词元量 / B", "词元数 / 参数"],
    ...projections.map(([n, c, d]) => [
      printNumber(n),
      ten(c),
      printNumber(d),
      (d / n).toFixed(1),
    ]),
  ],
  { preset: "academic", variant: "compact" },
)}

### 原文的两种数值

175B 这一行，表 3 写作 3.7 万亿词元，紧接着的正文却用了超过 4.2 万亿的说法。表题限定为方法一。上表与封面据同一张表绘制，保留这处差别，未把正文数字混入拟合序列。

${tab(
  "真正用于下游比较的模型。两者各 80 层，每个注意力头的键和值维度均为 128。",
  [
    [
      "模型",
      "参数 / B",
      "词元 / B",
      "词元 / 参数",
      "隐层宽度",
      "注意力头",
      "优化器",
    ],
    ["Gopher", "280", "300", "1.07", "16,384", 128, "Adam"],
    ["Chinchilla", "70", "1,400", "20.00", "8,192", 64, "AdamW"],
  ],
  { preset: "technical" },
)}

### 同算力实验同时改变了什么

除宽度、数据量与优化器外，Chinchilla 调整了 MassiveText 各来源的采样占比，改用不做 NFKC 规范化的分词器，训练批量也不同。表 3 因而比较了两套完整的训练配置。仅凭这对模型，无法把测评分差精确归给某一项改动。

**出处**　Hoffmann et al. [1]，第 8 页、§4.1，原表 1、3、4。极大规模各行均为外推。`;
const subjects = [
  ["college_mathematics", "大学数学"],
  ["econometrics", "计量经济学"],
  ["moral_scenarios", "道德情景"],
  ["formal_logic", "形式逻辑"],
  ["machine_learning", "机器学习"],
  ["medical_genetics", "医学遗传学"],
  ["conceptual_physics", "概念物理"],
  ["human_sexuality", "人类性学"],
];
const avg = (i) => bySubject.reduce((s, r) => s + r[i], 0) / bySubject.length;
const empirical = `<!-- layout: paper-evidence -->
## 03　拆开 MMLU 的 57 个学科

在五样本设置下，Chinchilla 有 51 科的准确率高于 Gopher，2 科持平，4 科下降。按学科分差排序，第 29 个观测值为 7.6 个百分点。大学数学下降 5.0 个百分点，高中数学却提高了 8.2 个百分点。

${fig("compute-mmlu", "每点一科，虚线表示两模型准确率相同。蓝圆在虚线上方，紫方块表示持平，棕菱形在下方。右图将相同的 57 个配对差值从小到大排列。", computeArt["compute-mmlu"][0])}

${tab(
  "原论文表 A6 节选。保留全部下降和持平科目，另列增幅最大的两科。分差以 Chinchilla 减 Gopher。",
  [
    ["学科", "Gopher / %", "Chinchilla / %", "差值 / pp", "方向"],
    ...subjects.map(([name, translation]) => {
      const [, a, b, d] = bySubject.find(([k]) => k === name);
      return [
        translation,
        a.toFixed(1),
        b.toFixed(1),
        signed(d),
        d < 0 ? "下降" : d > 0 ? "上升" : "持平",
      ];
    }),
  ],
  {
    preset: "analytical",
    highlights: subjects.flatMap(([key], i) =>
      bySubject.find(([name]) => name === key)[3] > 0
        ? [{ row: i + 1, column: 4 }]
        : [],
    ),
  },
)}

### 同一篇论文的两种汇总值

对表 A6 的 57 个已发表读数等权平均，Gopher 为 ${avg(1).toFixed(2)}%，Chinchilla 为 ${avg(2).toFixed(2)}%，相差 ${avg(3).toFixed(2)} 个百分点。正文表 6 报告 60.0% 与 67.6%，相差 7.6 个百分点。这个主表差值恰好也等于分差的中位数，计算方法并不相同。

若各科读数只做了一位小数的四舍五入，均值变化至多 0.05 个百分点，无法解释 Gopher 的全部差距。没有原始评分记录，不能断定差异来自样本加权还是版本变化。

**核查材料**　[文献 1 · 表 A6，第 31 页](${papers.compute[3]}#page=31)　　[主表 6，第 11 页](${papers.compute[3]}#page=11)　　另见图 6。`;
const p4 = `<!-- layout: paper-conclusion -->
## 04　下游评测能支持多强的判断

在涵盖 57 个学科的 MMLU 上，给出五个示例后，Chinchilla 的平均准确率为 67.6%，Gopher 为 60.0%。换成零样本常识任务，各项差值从持平到增加 4.8 个百分点。单独引用 MMLU 会掩盖这段跨度。

${tab(
  "文献 [1] 表 6、8。沿用主表分数。差值为 Chinchilla 减 Gopher，末列以 Gopher 的错误率为分母。",
  [
    [
      "任务",
      "示例数",
      "Gopher / %",
      "Chinchilla / %",
      "差值 / pp",
      "错误降幅 / %",
    ],
    ...[["MMLU", 60, 67.6], ...commonSense].map(([s, a, b], i) => [
      s,
      i ? 0 : 5,
      a.toFixed(1),
      b.toFixed(1),
      signed(delta(a, b)),
      ((100 * delta(a, b)) / (100 - a)).toFixed(1),
    ]),
  ],
  { preset: "academic" },
)}

同样接近 5 个百分点的提升，对剩余错误的影响不同。WinoGrande 的错误率从 29.9% 降至 25.1%，相对减少 16.1%。BoolQ 的起始错误率仅为 20.7%，减少 4.4 个百分点就相当于减掉约五分之一的原有错误。

### 为什么早期工作得到不同斜率

Porian 等 [2] 在 OpenWebText2 和 RefinedWeb 上重做比较。他们逐项检查输出层的计算量、学习率预热时长以及随模型规模调整优化器的方式。校正这三处后，估计更接近 Chinchilla。若把输出层的开销留在单次训练记录之外，小模型与大模型的预算偏差未必相同比例。

### 哪个结论仍有争议

Besiroglu 等 [3] 从公开图上恢复训练点并重拟合方法三。他们质疑原参数与区间的精度，同时发现重拟合结果与方法一、二相容。图像恢复有读图误差，不能替代原始训练日志。

**适用范围**　把参数与词元等比例扩展作为给定预训练预算下的候选起点。若模型上线后会被反复调用，还需把部署次数、上下文与推理开销纳入目标函数。

### 文献与核查入口

${references}`;
await paper({
  id: "edition-methods",
  title,
  name: "算力分配 · 单栏研究",
  english: "Training compute and model size",
  pages: 5,
  description:
    "从 Chinchilla 的九个规模估计追到两次真实训练。核算十倍算力下的参数和数据需求，用 57 个学科的成对结果检查总体均值。",
  capabilities: [
    "双对数图",
    "分科散点图",
    "弹性计算",
    "估计与实测",
    "后续复核",
  ],
  audience: "模型研究者、审稿人、算力规划团队",
  render: {
    overrides: {
      "chrome.header.left": "METHODS　/　研究方法",
      "chrome.footer.left": "{version}",
      "type.size.h1": 19.5,
      "space.paragraph.after": 6.9,
      "type.size.body": 11.25,
      "color.paper": "#ffffff",
    },
  },
  instructions: `# 研究方法与复核

第一幅图并列展示推算和观测，注明横纵轴的单位、变换与适用范围。正文先写估计目标和约束，接着列出所有输入，再核对观测。用后续工作检验结论的强弱。若正文和表格存在差异，确认版本，标注本篇选用哪一组值。

替换时一并修改封面、图版、数据表、页脚和文献。原图为离线 SVG。正文仍可自由增减页面。`,
  format: `# 通栏方法稿

封面保留 edition-compute-study 的节点顺序。主标题、副标题和署名来自元数据，后接图版、图注、两列短文和来源行。正文按问题选用 article、paper-register（双表核对）、paper-evidence（图与分项依据）、paper-conclusion（讨论与文献），公式、图、表各自编号。超长封面会自动改为普通流式排版，避免截去内容。`,
  starter: methodsDraft,
  example: [intro, p2, p3, empirical, p4].join(br),
});
