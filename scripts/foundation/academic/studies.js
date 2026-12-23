import { pairedDraft } from "./drafts.js";
import { setupTable, boundsPage } from "./margins.js";
import { day, blankDay, handoff, guide, chrome } from "./diary.js";
import { ledgerArt, firstDay, secondDay } from "./ledger.js";
import { read } from "./source.js";
import { mdMeta, fig, tab, paper, br } from "./print.js";
import { saveArt } from "./art.js";
import { studyResults, exhibitFigures } from "./print-figures.js";
import {
  papers,
  reasoning,
  arithmetic,
  differences,
  retrieval,
  tasks,
  signed,
  delta,
} from "./evidence.js";
await saveArt({ ...ledgerArt, ...studyResults, ...exhibitFigures });
const { bm25, dpr } = retrieval;
const output = new Set(process.argv.slice(2));
const want = (id) => !output.size || output.has(id);
const keyfig = (id, name, caption) =>
  fig(
    name,
    caption,
    studyResults[name]?.[0] || exhibitFigures[name][0],
    id,
  ).replace("preset: plate", "preset: plate\nlayout: {width: full}");
const entries = (values) =>
  values.map((r) => "    - " + JSON.stringify(r)).join("\n");
const head = "检索工作日志 · DPR 与 BM25";
if (want("record"))
  await paper({
    id: "record",
    code: "T01",
    title: head,
    name: "检索工作日志 · 朱墨台账",
    english: "Retrieval work log",
    description:
      "一页对齐五个测试集的 Top-20 命中率和答案精确匹配率。附评测范围、反例和下一次复核所需的原始记录。",
    capabilities: [
      "一天一页",
      "工作日志",
      "配对图",
      "结果表",
      "分母说明",
      "复核计划",
    ],
    pages: 3,
    audience: "搜索和问答团队、实验交接人",
    render: {
      overrides: {
        ...chrome,
        "paper.margin.left": 16,
        "paper.margin.right": 16,
        "paper.margin.top": 15,
        "paper.margin.bottom": 15,
        "type.size.h2": 13.4,
        "type.size.body": 10.8,
        "table.fontSize": 9.75,
        "color.accent": "#9C3A20",
        "color.text": "#25262A",
        "color.paper": "#ffffff",
        "data.palette.categorical": ["#17635d", "#ae452d"],
        "type.size.title": 22.5,
      },
    },
    instructions: `# 研发复核记录

记录要决定的问题、比较对象和基准版本。用同一组输入复核两种方法，表头写清指标与单位。算差值时保留方向。只有汇总比例时，不推算逐条样本的归属。

表格只写一次完整原数。图版用于展示跨任务的方向，另列一条结论不成立的记录。最后指定下一项可核查的材料和负责人。更换源数据后同步替换图版、派生值、说明和文献。图与表出自同一文献时注明具体表号。${guide("ledger")}`,
    format: `# 朱墨台账

台账、同项对照和汇总分别以 log-ledger、log-contrast、log-results 标记起页，标题的斜体部分用于日期和星期。正文按时间记事，末尾引用块记录交接与待查问题。shared-metrics 采用 row 与 ruled。图版为 text-image，设为全宽，图例使用符号和颜色双重区分。text-table 的数字列用统一精度。确保一页内仍有可读的来源与交接条件。超出时先删掉复述，再把原始记录另作附页。`,
    starter: blankDay("ledger"),
    example: [
      firstDay,
      secondDay,
      day("ledger", 3, "稠密检索的命中优势能传到答案吗？", "results") +
        `
**起项　检索与阅读各记一笔**　对齐上页命中表与最终答案，分别计算两列差值。

前 20 个段落中只要一个含答案，检索就计为命中。最终答案则要经过阅读器抽取，再与标准答案作规范化精确匹配（EM）。以下采用单任务训练的 DPR，差值均为 DPR 减 BM25。

\x60\x60\x60component
component: shared-metrics
variant: row
preset: ruled
data:
  items:
    - {label: NQ · 命中差, value: "+19.3", unit: pp, detail: 59.1% → 78.4%}
    - {label: NQ · 答案 EM 差, value: "+8.9", unit: pp, detail: 32.6% → 41.5%}
    - {label: SQuAD · 答案 EM 差, value: "−8.3", unit: pp, detail: 38.1% → 29.8%}
\x60\x60\x60

${fig("dpr-endpoints", "左图对齐两种方法的命中率。右图以零轴为起点，箭头表示最终答案精确匹配率的增减，pp 为百分点。")}

${tab(
  "测试集结果。Top-20 命中率与答案 EM 均为 %，Δ 为 DPR 减 BM25（百分点）。",
  [
    ["数据集", "BM25 命中", "DPR 命中", "Δ 命中", "BM25 EM", "DPR EM", "Δ EM"],
    ...tasks.map((s, i) => [
      s,
      ...[0, 2].flatMap((j) => [
        bm25[j][i].toFixed(1),
        dpr[j][i].toFixed(1),
        signed(delta(bm25[j][i], dpr[j][i])),
      ]),
    ]),
  ],
  { preset: "academic" },
)}

### 分析　需要带回下一轮的两组问题

**TREC 的差距缩小了。** 检索命中提高 8.9 个百分点，答案 EM 只提高 1.0 个百分点。阅读器的候选深度按开发集调节，不能把两个差值相除来估计新增命中的答对比例。

**SQuAD 的方向相反。** 检索和问答都以 BM25 为高。下一轮由评测人员保留两版的段落编号、答案位置与最终输出，按问题编号复核两版预测分歧的样本。

${handoff("已完成检索与答案两张对照表。现有汇总数无法定位阅读器究竟错在哪道题。", "登记能拿到的逐题记录，按答案位置检查长输入是否遮蔽了证据。")}

*来源　Karpukhin et al.　[Dense Passage Retrieval for Open-Domain Question Answering](https://aclanthology.org/2020.emnlp-main.550.pdf)　EMNLP 2020，表 2、4。WQ 指 WebQuestions。*`,
    ].join(br),
  });

const vals = reasoning.map((r) => differences(...r.math));
const mean = (vs) => vs.reduce((s, n) => s + n, 0) / vs.length;
const names = [
  "UL2-20B",
  "LaMDA-137B",
  "PaLM-540B",
  "GPT-3 · 001",
  "GPT-3 · 002",
];
const fullMean = mean(vals.flat());
const appendix = [
  "from statistics import mean",
  "",
  "# Rows follow the order in Table 1. Unit: percentage points.",
  "d = [",
  ...vals.map(
    (r) => "    [" + r.map((n) => n.toFixed(1).padStart(4)).join(", ") + "],",
  ),
  "]",
  "assert len(d) == 5 and all(len(r) == 6 for r in d)",
  "flat = [v for row in d for v in row]",
  "assert min(flat) == 1.8 and max(flat) == 23.9",
  "assert sum(v > 0 for v in flat) == 30",
  "print(round(mean(flat), 2))",
  "",
  "def omit(rows):",
  "    for i in range(len(rows)):",
  "        kept = rows[:i] + rows[i+1:]",
  "        ticks = [round(10*v) for r in kept for v in r]",
  "        yield round(10*sum(ticks)/len(ticks))/100",
  "",
  "print(list(omit(list(zip(*d)))))",
  "print(list(omit(d)))",
].join("\n");
const article = "多路径表决对算术推理的影响";
const numbers = (count, p = 1) =>
  Array.from(
    { length: count },
    (_, i) => "    - {column: " + (i + 2) + ", precision: " + p + "}",
  ).join("\n");
const lastFigure = keyfig(
  "omitted",
  "sc-leave-out",
  "虚线为全部 30 个单元的均值。左侧看留出一项任务后的均值，右侧看留出一种配置后均值的增减。",
);
const citation = [
  {
    id: "wei",
    author: "Jason Wei et al.",
    title:
      "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models",
    year: 2022,
    publisher: "NeurIPS",
    url: "https://arxiv.org/abs/2201.11903",
  },
  {
    id: "sc",
    author: "Xuezhi Wang et al.",
    title: papers.sc[1],
    year: 2023,
    publisher: "ICLR",
    url: "https://arxiv.org/abs/2203.11171",
  },
  {
    id: "gsm",
    author: "Karl Cobbe et al.",
    title: "Training Verifiers to Solve Math Word Problems",
    year: 2021,
    publisher: "arXiv 2110.14168",
    url: "https://arxiv.org/abs/2110.14168",
  },
];
if (want("style-paper"))
  await paper({
    id: "style-paper",
    starter: pairedDraft,
    code: "T04",
    name: "自一致性 · 双栏论文",
    english: "A paired analysis of self-consistency",
    title: article,
    description:
      "据 Wang 等的公开实验，逐一计算五组模型与六项任务的准确率差。用留一分析检查均值对任务选择的敏感性，推导错题改对比例的上下界，附 Python 复算程序。",
    audience: "科研作者、学生与审稿人",
    capabilities: [
      "单双栏切换",
      "编号公式",
      "敏感性分析",
      "交叉引用",
      "计算附录",
    ],
    pages: 6,
    render: {
      overrides: {
        "chrome.header.left": "研究论文　 /　 文献再分析",
        "chrome.footer.left": "{version}",
        "color.accent": "#244b89",
        "color.text": "#14243f",
        "color.paper": "#ffffff",
        "data.palette.categorical": ["#244b89", "#784497"],
      },
    },
    instructions: `# 编写可核查的再分析论文

题名与摘要给出研究问题、范围、统计单位和主要发现。区分原论文报告的数值、作者二次整理的派生量和未解决的问题。参考文献写入文首，正文用 [@id] 引用。使用 [](#标识) 指向有编号的图、表或公式。

先定义比较基线，再报告每一组配对结果。用一致的单位区分相对百分比和绝对百分点。说明原始数据能支持的推断，不能仅凭总分构造置信区间。公开的二次计算应提供输入、运算过程、核对值与舍入规则。若转为原创研究，请同时替换署名、论文数据和引文，并按目标会议核查匿名与版式要求。`,
    format: (await read("templates/style-paper/FORMAT.md")).replace(
      "素笺 · 期刊式排印",
      "研究论文 · 双栏与通栏",
    ),
    example:
      mdMeta({
        title: article,
        shortTitle: article,
        subtitle: "五组模型配置与六项算术任务的配对再分析",
        authors: ["文献再分析"],
        version: "原始实验　/　Wang 等，ICLR 2023，表 2–5",
        language: "zh-CN",
        abstract:
          "自一致性解码的增量在多大程度上取决于任务选择？本文从已发表的实验表中提取 30 对结果。固定模型与任务后，采样表决相对贪心解码的准确率增量为 1.8 至 23.9 个百分点。各单元等权均值为 9.56 个百分点，逐一移除任务后为 9.08 至 10.20 个百分点。该范围描述组成变化，不衡量抽样误差。",
        keywords: ["解码策略", "思维链", "自一致性", "敏感性分析"],
        references: citation,
      }) +
      `
<!-- layout: journal -->

## 引言

一段推理可以先定位第二次停靠的地点，也可以直接从总路程中扣除首尾两段。两段文字的生成概率不同，答案却可能相同。若解码只保留一条路径，就无法利用这种一致性。

思维链提示通过示范中间步骤引导模型作答 [@wei]。Wang 等固定提示，采样多条输出，把相同答案的票数相加 [@sc]。本文考察这种改变在不同任务上的收益。

### 一个可核查的例子

GSM8K 收录小学数学文字题 [@gsm]。原论文表 4 给出一道行程题。骑行全程 60 英里，第一站在第 20 英里，第二站距终点 15 英里。贪心路径答 40，漏掉了终点前的一段。两条采样路径虽有不同的减法顺序，都答 25。[^case]

### 本文的问题

个案只说明表决可能起作用。若移除某一项贡献较大的任务，其余任务的平均增量还能保持多少？以原文表 2 的全部模型与任务组合为范围，本文逐格复算，不调用模型生成新答案。另一个问题是，只有两列汇总准确率时，能否推断出原来答错的题有多少被改对？

${keyfig("trip", "sc-paths", "行程题的两条采样路径得到同一个答案。右图并列 PaLM-540B 在六项任务上的两种准确率，柱下列出增量。图据原文表 2、4 重绘。")}

[^case]: 图 A 只列出论文用于说明机制的两条采样路径。贪心结果是对照条件，不参加投票。三行算式无法用来估计原实验的投票比例或单题置信度。图 B 的增量由同一任务的两个百分数直接相减。

${br}<!-- layout: paper-protocol -->

## 观测单位与统计量

原表包括 UL2-20B、LaMDA-137B、PaLM-540B，以及 GPT-3 的 code-davinci-001 和 002。下文把两个接口版本分别记为两个配置。共有四个模型家族、五个配置，每个配置都在六项算术任务上评测。

### 从推理路径到答案

设问题和提示为 $x$，一次解码得到路径 $r_i$，抽取函数 $g$ 读取最终答案。对生成的 $m$ 条路径，选择票数最多的答案。[](#trip) 的行程题说明为什么先抽取答案再计数。

<!-- block: {"id":"vote"} -->

$$
\\hat a(x) \\in \\mathop{\\rm arg\\,max}_{a} \\sum_{i=1}^{m} \\mathbf 1\\{g(r_i)=a\\}.
$$

每轮每题独立采样 40 条路径，十轮准确率取平均。UL2、LaMDA 的采样温度为 0.5，PaLM 为 0.7，三者均取 top-k 为 40。GPT-3 同样使用 0.7，不施加 top-k 截断。每步候选词数与整题生成次数含义不同。

${setupTable}

### 准确率的绝对差

令 $B_{ij}$ 与 $S_{ij}$ 分别为配置 $i$ 在任务 $j$ 上的贪心与自一致性准确率，均以 0 至 100 计。先在单元内作差，再对单元等权平均，结果以百分点（pp）表示。[](#settings) 的两列均值已舍入，以下运算直接使用逐任务读数，避免重复舍入。

<!-- block: {"id":"mean"} -->

$$
d_{ij}=S_{ij}-B_{ij}, \\qquad \\bar d=\\frac{1}{30}\\sum_{i=1}^{5}\\sum_{j=1}^{6} d_{ij}.
$$

[](#mean) 给每个任务相同权重。若想估计把所有测试题汇在一起的平均改善，应另给各任务的样本权重。本文也没有把五个配置的输出合并成跨模型投票。

### 留一分析

记第 $j$ 个任务的五个增量之和为 $D_j$，第 $i$ 个配置的六个增量之和为 $M_i$。每次只移除一列或一行，其余格子重新等权，分母分别变成 25 和 24。

<!-- block: {"id":"omit"} -->

$$
\\bar d_{-j}=\\frac{30\\bar d-D_j}{25},\\qquad
\\bar d_{-i}=\\frac{30\\bar d-M_i}{24}.
$$

如果某个任务的均值高于总均值，移除它会使统计量下降。这个方向关系提供了一条不依赖绘图程序的核验办法。全部计算都从报告到一位小数的准确率出发，最后再对均值舍入。

${br}<!-- layout: research-wide -->

## 算术任务的逐项比较

30 个差值均为正。最小值出现在 PaLM 的 AddSub，最大值出现在 LaMDA 的 MultiArith。两格相差 22.1 个百分点，远大于原表显示到一位小数的精度。

\x60\x60\x60component
component: text-table
id: increments
variant: grouped
preset: academic
caption: 自一致性相对贪心解码的绝对增量（百分点）
data:
  groups: [{title: "配置", span: 1},{title: "算术任务", span: 6},{title: "等权", span: 1}]
  headers: ${JSON.stringify(["模型", ...arithmetic, "均值"])}
  rows:
${entries(vals.map((row, i) => [names[i], ...row, +mean(row).toFixed(2)]))}
  numbers:
${numbers(6)}
    - {column: 8, precision: 2}
  notes: 每行来自同一提示条件下的配对结果。GPT-3 版本简写为 001 与 002。原始读数见 Wang 等表 2。
\x60\x60\x60

### 哪个任务对模型选择更敏感

MultiArith 的增量横跨 3.8 至 23.9 个百分点。按配置看，LaMDA 与 GPT-3 的 001 版本分别为 23.9、23.2，余下三种都低于 5。等权均值 11.96 并不接近其中任何一种配置的实际结果。

${keyfig("spread", "sc-deltas", "逐任务的五个增量，竖虚线为全部单元的等权均值。为分辨重叠点，同一任务的五个标记按固定顺序上下错开。横线只连接最小值与最大值。")}

### 增量相同，准确率并不相同

GSM8K 上，PaLM 从 56.5% 到 74.4%，GPT-3 的 002 版本从 60.1% 到 78.0%。两者都提高 17.9 个百分点，最终得分仍差 3.6 个百分点。以各自最初的错误率为分母，错误率的相对降幅分别为 41.1% 和 44.9%。若以服务错误率为约束，应保留起点和终点，不能只看增量排序。

${br}${boundsPage}

${br}<!-- layout: research -->

## 敏感性与反例

### 逐列剔除

[](#increments) 中 30 个数的和为 286.9。删去 MultiArith 一列，余下增量的等权均值为 9.084。删去 AddSub 一列，均值为 10.204。其余四次留出都落在两者之间。

### 逐行剔除

删去 LaMDA，均值降至 8.71。删去 UL2，均值升到 10.75。留出配置的跨度大于留出任务的跨度，不能由此断言模型选择总比任务选择重要。两种操作一次分别删去六格和五格，候选集合也并非随机抽取。

### 算术之外

原文表 3 提供四项常识和两项符号任务。按相同定义复算，30 个差值的平均值为 3.89 个百分点，其中两个为零。四词末字母拼接上，UL2 在两个条件下均为 0.0%，LaMDA 均为 8.2%。

分数相同仍可能伴随逐题预测变化。缺少逐题联合记录，无法知道新答对的题数是否与新增错误相互抵消。

### 为什么要明确基线

原文表 5 的 RTE 任务中，PaLM 在直接作答、贪心思维链与多路径表决下分别为 84.8%、79.1%、86.3%。后两者相差 7.2 个百分点，以直接作答为参照则相差 1.5 个百分点。

## 讨论与结论

一个平均值要同时说明比较对象、分母和权重。本例算术增量在移除任一任务后仍高于 9 个百分点。这个描述只适用于列出的配置和版本。估计统计不确定性还需要逐题预测与重复运行记录。

[](#limits) 还表明，相同的净增量可能掩盖很不相同的逐题错误分布。若实际目标是降低一次成功解题的成本，后续比较应固定总生成词元数，再记录每题采样条数和总延迟。固定生成次数并未控制不同路径的长度。

${lastFigure}

${br}<!-- layout: paper-replication -->

## 附录　从公开表格复算

程序使用 Python 标准库。输入按 [](#increments) 的顺序排列，每行对应一种配置，每列对应一项任务。代码先核查单元数和极值，再将任务转成行，复用同一个留一函数。

\x60\x60\x60python
${appendix}
\x60\x60\x60

### 两个独立核对点

首行输出应为 ${fullMean.toFixed(2)}。第二行按 AddSub 至 GSM8K 排列，开头为 10.20、9.08。第三行按配置排列，移除 PaLM 后的精确均值为 9.775，保留两位小数得 9.78。程序先用十分之一个百分点的整数刻度求和，避免在舍入临界值附近累积误差。

这段代码仅复算公开统计量。逐题答案、提示格式和随机状态不在汇总表内，无法由差值矩阵恢复。`,
  });
