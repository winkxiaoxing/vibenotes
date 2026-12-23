import { day, blankDay, handoff, guide, chrome } from "./diary.js";
import { fig, tab, paper, br } from "./print.js";
import { saveArt } from "./art.js";
import { parameterGraphics } from "./parameter-figures.js";
import {
  adapterBudget,
  adapterRanks,
  adapterScores,
  delta,
  signed,
  papers,
} from "./evidence.js";
await saveArt(parameterGraphics);
const title = "LoRA 的参数应该分给哪些投影？";
const intro = (k, c) => fig("lora-" + k, c, parameterGraphics["lora-" + k][0]);
const fixed = (v) => v.toFixed(1);
const pages = [
  day("review", 1, title) +
    `**起项　限定决策范围**　根据原论文设定等量预算，给 GPT-3 175B 的每个注意力层增加同样多的可训练参数。把预算全部用来改查询，还是分一半给值投影？Hu 等的消融实验提供了一个可直接比较的量。在 WikiSQL 验证集上，前者得到 70.4%，后者得到 73.7%。

**核对　初选**　把 Q、V 各设为秩 4 的适配器列为首个复核方案，同时保留四投影各秩 2 的对照。前者只涉及两类权重，后者在 MultiNLI 上的表列成绩更高。这里讨论的是复核顺序，目标环境的准确率与时延仍待测量。

### 复核　冻结的权重与可以改变的增量

${intro("weights", "两条分支接收同一向量 x。B、A 的内维为 r，乘积与冻结权重同形。网格仅示意形状。")}

$$
h = W_0 x + \\frac{\\alpha}{r}B(Ax), \\qquad A \\in \\mathbb{R}^{r \\times d}, \\quad B \\in \\mathbb{R}^{d \\times r}
$$

论文用高斯分布初始化 A，把 B 置零。第一步更新前，低秩分支的输出恰为零。部署时可将缩放后的 BA 加回原权重。若服务需要频繁切换适配器，还要单独测量切换和合并开销。

### 适用边界

复核范围限于自注意力中的查询 Q、键 K、值 V 和输出 O。权重均按方阵计算。两项任务分别考察从自然语言生成 SQL 和自然语言推断，表中分数均来自验证集。

${handoff("补完增量支路的矩阵尺寸与初始化条件。装配检查时，首个样本应与冻结基座的输出一致。", "把每层总秩固定为 8，在同一张表里比较七种分配。")}

*文献　Hu et al.　[LoRA: Low-Rank Adaptation of Large Language Models](${papers.lora[3]}).　ICLR 2022, §§4, 7.*`,
  day("review", 2, "先固定预算，比较投影位置", "contrast") +
    `**起项　补齐对照**　只调 K 和只调 V 的参数数量相同，WikiSQL 的分数却相差 3.0 个百分点。这让单独调整 V 成为必要的对照。若只保留 Q 与 Q + V 两列，就看不出把更新位置从 Q 移到 V 已经能得到多大变化。

${intro("placement", "左图为 WikiSQL 准确率。右图以只调 Q 为基线，条长为 MultiNLI 的增减（百分点），末列列出原值。")}

${tab(
  "Hu 等表 5。七行均使用 96 层。每层总秩为 8。两列 Δ 均减去只调 Q 的基线（百分点）。",
  [
    [
      "投影",
      "矩阵数",
      "单处秩",
      "WikiSQL / %",
      "Δ SQL",
      "MultiNLI / %",
      "Δ NLI",
    ],
    ...adapterBudget.map(([targets, r, a, b]) => [
      targets,
      8 / r,
      r,
      fixed(a),
      signed(delta(adapterBudget[0][2], a)),
      fixed(b),
      signed(delta(adapterBudget[0][3], b)),
    ]),
  ],
  {
    preset: "analytical",
    numbers: [
      { column: 4, best: "max" },
      { column: 6, best: "max" },
    ],
  },
)}

### 分析　两个任务给出的排序

WikiSQL 上，Q + V 与四投影同为 73.7%，比只用 V 高 0.7 个百分点。MultiNLI 上，四投影比 Q + V 高 0.4 个百分点。如果只允许改两个位置，表中 Q + V 相比 Q + K 在 WikiSQL 高 2.3 个百分点，MultiNLI 持平。

论文为两个数据集报告的跨随机种子标准差分别约为 0.5 和 0.1 个百分点。表中没有逐种子配对结果，无法仅凭这两个标准差算出任意两行之差的置信区间。

${handoff("首选与对照采用同一预算。只调 V 也保留下来，方便检查收益来自哪里。", "固定投影，单独考察秩为 1、2、4、8、64 时的变化。")}

*数据　[Hu 等，ICLR 2022，表 5](${papers.lora[3]}#page=10)　GPT-3 175B，数值均取验证集。*`,
  day("review", 3, "再固定位置，看提高秩的收益", "scan") +
    `**起项　逐行验算**　将 Q + V 的秩从 1 提到 8，参数量增加到原来的八倍，WikiSQL 的验证准确率从 73.4% 到 73.8%。继续提到 64 时又回到 73.5%。这组结果没有显示随秩稳定增长的收益。

${tab(
  "Hu 等表 6。验证准确率（%）。全部指 Q、K、V、O。末列为同一行的最大值减最小值（百分点）。",
  [
    ["任务", "投影", ...adapterRanks.map((r) => "r = " + r), "极差"],
    ...adapterScores.map(([task, name, s]) => [
      task,
      name,
      ...s.map(fixed),
      fixed(Math.max(...s) - Math.min(...s)),
    ]),
  ],
  { variant: "grouped", preset: "academic", groupStarts: [4] },
)}

${intro("ranks", "左图横轴为对数刻度，连线连接已报告的秩。右图按秩分列，同一任务中颜色越深，验证准确率越高。")}

### 复核　同一设置在两张表中有出入

只调 Q 的 r = 8 在 MultiNLI 上，原表 5 报告 91.0%，原表 6 报告 90.7%。Q + V 的 r = 4 在两个任务上则逐项相同。论文未给出足以核对每个单元的随机种子记录。两表保持各自的精度和来源，固定预算的比较只取原表 5。

在同一列向下读时，四投影的适配器参数量是只调 Q 的四倍。因而本页适合比较各组随秩的变化，不能用同秩的三行估算固定预算下的净效应。

${handoff("两个不同读数分别标出表号，不取平均。", "按总秩、层数和精度核算这两组适配器各要存多少字节。")}

*数据　[Hu 等，§7.1–7.2，表 5、6](${papers.lora[3]}#page=10)　极差只描述五个秩之间的波动。*`,
  day("review", 4, "核算一份适配器的存储开销", "budget") +
    `**起项　重建参数清单**　一个 d × d 的投影增加 A、B 两个可训练矩阵，分别含 rd 个标量。若 L 层都按相同方式装配，各投影的秩分别为 rᵢ，新增的标量总数就是各层对应矩阵的元素之和。

$$
P = 2 L d \\sum_i r_i = 2 \\times 96 \\times 12{,}288 \\times 8 = 18{,}874{,}368
$$

${intro("share", "每个色块代表一个单位秩，横向八格的参数量相同。颜色与字母标出参数所处的投影。")}

${tab(
  "按矩阵形状复算。每个标量用 2 字节保存，1 MiB = 1,048,576 字节。",
  [
    ["目标投影", "单处秩", "总秩", "每层参数", "96 层总参数", "权重 / MiB"],
    ...[
      ["Q + V", 1, 2],
      ["Q + V", 2, 2],
      ["Q", 8, 1],
      ["Q + V", 4, 2],
      ["Q + K + V + O", 2, 4],
      ["Q + V", 8, 2],
      ["Q + V", 64, 2],
    ].map(([s, r, n]) => {
      const p = 2 * 12288 * r * n;
      return [
        s,
        r,
        r * n,
        p.toLocaleString("en-US"),
        (96 * p).toLocaleString("en-US"),
        ((96 * p * 2) / 2 ** 20).toFixed(1),
      ];
    }),
  ],
  { variant: "compact", preset: "technical" },
)}

### 复核　为什么会有 35 MB 和 36 MiB 两个读数

原文 §7.1 用约 18M 个参数、约 35 MB 表述实验预算。本页按明列的维度计算得到 37,748,736 字节，即 36 MiB。两个数的精度与单位标记不同，复算值不代表测过的文件大小。

这里没有计入基座权重、梯度、优化器状态、激活、文件头或量化尺度。若键、值投影的输出维度小于 d，需对每个矩阵改用 r 乘输入与输出维度之和，再逐层累加。

${handoff("表中三种装配的总秩均为 8，半精度权重均为 36 MiB。", "在验收表中分开记录静态权重、实际显存和切换耗时。")}

*依据　[Hu 等，§7.1](${papers.lora[3]}#page=10)　GPT-3 175B，按 96 层、隐藏宽度 12,288 推导。*`,
  day("review", 5, "两处更新都要保留吗？", "decision") +
    `**起项　起草验收条件**　复核的首要问题是四投影在目标任务上的收益能否覆盖额外的改造与切换成本。原论文只回答了其中的模型质量问题。本页给出待执行的工程试验，所有门槛在查看测试集结果前确定。

### 固定哪些输入

保存基座模型与分词器的版本、训练和验证样本编号、SQL 执行环境、推断标签映射。两组共用相同的训练样本次序和种子列表。记录学习率、缩放系数、可训练参数名、训练步数和选取检查点的规则。

${tab(
  "复核建议。按验收所需证据编排，未执行设备测试。",
  [
    ["阶段", "责任角色", "可核查的交付物", "中止条件"],
    [
      "A　冻结",
      "数据维护人",
      "划分摘要、样本编号、评分脚本",
      "发现训练与验证重复",
    ],
    [
      "B　装配",
      "模型工程师",
      "参数清单、初始输出等价检查",
      "预算不等或初始输出偏离",
    ],
    [
      "C　训练",
      "训练负责人",
      "按种子配对的两组检查点与日志",
      "出现缺失或中途换样本",
    ],
    ["D　评估", "评测负责人", "逐题预测、冷切换与热切换时延", "评分版本不一致"],
    ["E　复审", "技术负责人", "保留与放弃方案各自的依据", "未满足预定资源上限"],
  ],
  { preset: "analytical" },
)}

### 复核　读数冲突时如何裁决

**模型质量。** 每个随机种子内，先对同一验证题配对判分，再分别列出两组各自独答正确的题数。按任务报告准确率差和跨种子波动。若候选排序随种子改变，把不确定性带入决定。

**服务负担。** 在相同硬件、并发数和缓存状态下，分别记录常驻推理与切换适配器的耗时分布。单独记录加载失败和回退次数。用服务的尾部时延预算约束选择，保留可回退的基座快照。

\x60\x60\x60component
component: info-block
variant: tip
preset: rule
data:
  title: 建议先复核，再决定是否采用
  text: 优先装配 Q + V，保留同预算四投影对照。若四投影在主任务上稳定超过预设最小有用差异，且切换时延达标，再提交替换申请。
  evidence: 判据来源为本页拟定的工程方案。文献只提供两项验证任务的对照数据。
\x60\x60\x60

${handoff("五阶段验收条件见表，质量与时延两项仍待实测。", "先检查数据划分，再核对装配前后的首批输出。预算不等时暂停训练。")}

*数据出处　E. J. Hu et al.  LoRA: Low-Rank Adaptation of Large Language Models.  ICLR 2022.　[模型与初始化 §4](${papers.lora[3]}#page=4)　[消融实验 §7.1–7.2，表 5–6](${papers.lora[3]}#page=10)*`,
];
await paper({
  id: "style-brief",
  code: "T06",
  title: "技术决策工作日志 · LoRA 投影与秩",
  name: "决策工作日志 · 藤紫批注",
  english: "Low-rank adaptation | Design decisions",
  description:
    "用 LoRA 原论文的两组消融拆解投影选择与秩。复算适配器存储量，记录表间差异，并提出可验收的工程复核计划。",
  capabilities: [
    "一天一页",
    "工作日志",
    "投影原理图",
    "参数预算",
    "消融实验",
    "存储复算",
    "验收计划",
  ],
  pages: 5,
  audience: "模型工程师、系统架构师与评审人",
  render: {
    overrides: {
      ...chrome,
      "paper.margin.left": 17,
      "paper.margin.right": 17,
      "paper.margin.top": 15,
      "paper.margin.bottom": 15,
      "color.text": "#231D36",
      "color.accent": "#653B8A",
      "space.figure.block": 8,
      "space.heading.before": 9,
      "space.paragraph.after": 4.5,
      "type.size.body": 10.85,
      "table.fontSize": 9.75,
      "color.paper": "#ffffff",
      "type.size.title": 21,
      "type.size.h1": 18,
    },
  },
  instructions: `# 技术决策日志

先写需要批准的动作，给出一个可以替代当前方案的选择。把公开证据、复算和待测的工程条件分开。给每个任务写清评测划分、输入与比较条件，文献给出表号。同一设置在两项实验中读数不同，保留各自的版本和来源，避免拼接或挑选。

正文围绕一个可检查的算例展开，先固定成本，再换自变量。成本按单位逐项复算，列清排除项。验收表记录角色、交付物、中止条件和回退方式。有新的试验记录后补登记版本、日期、证据位置和签收决定。替换示例时同步更新图版、注释、页眉以及引文。${guide("review")}`,
  format: `# 一周技术决策记录，按问题选页型

依次为范围与机制、定预算比较、单因素扫描、用量推导、验收计划。对应 log-review、log-contrast、log-scan、log-budget、log-decision。图表自动编号。技术图版采用自包含的 SVG，数据表使用 text-table。标题需能独立概括问题。数值统一小数位，成本注明单位。更换数据时复核坐标轴与表头。`,
  starter: blankDay("review"),
  example: pages.join(br),
});
