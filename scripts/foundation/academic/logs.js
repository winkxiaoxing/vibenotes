import { day, stamp, blankDay, handoff, guide, chrome } from "./diary.js";
import { mdMeta, mdTable, fig, tab, plate, paper, br } from "./print.js";
import { logArt } from "./log-figures.js";
import { saveArt } from "./art.js";
import {
  papers,
  contextQA,
  humanEval,
  passAtK,
  strongerTests,
  delta,
  signed,
} from "./evidence.js";
await saveArt(logArt);
const shot = (id, key) =>
  plate(id, "vn-context-" + key + ".svg", logArt["context-" + key][0]);
const title = "答案藏在长文的哪一段？";
const field = [
  mdMeta({
    title,
    subtitle: "复核对象　/　画出答案位置，分开记录长度和次序",
    author: "文献复核　·　Liu et al., TACL 2024",
  }) +
    `<!-- layout: cover -->

${shot("edition-context-journal", "position")}

${stamp(1)}　　阅读观察工作日志

2,655

样本来自论文的多文档问答实验。作者从 NaturalQuestions-Open 中选出 2,655 题，每题的长答案都是单段，便于移动同一份证据。

图 1　位置干预示意。20 个段落中只有一段含标注答案。编号表示输入顺序，三排对应三种排列。

## 起项　选材

对照维基百科答案段与检索器选出的干扰段。干扰段主题相关，却不含标注答案。每段至多 100 个词元。

## 复核　排次序

图中将答案段排在第 1、10、20 位作图，其余段落按原顺序排列。要考察长度，另改干扰段的数量。

## 小结　结论

只要输出包含任一标注答案就算命中，无法据此判断引用的段落是否正确。下页核查闭卷基线。

Nelson F. Liu et al.　[Lost in the Middle: How Language Models Use Long Contexts](${papers.long[3]}).　§2.1，图 2–4。`,
  `${shot("folio-bases", "bases")}

${stamp(2)}　　阅读观察工作日志　　　　　　　多文档问答　/　表 1

## 闭卷与只读答案段相差多少

起项　六组模型逐行配对。闭卷只给问题，Oracle 另给唯一含答案的段落，省去检索和排除干扰。这里比较提供单段证据的效果，段落位置没有变化。

图 2　左右均从中央的 0% 向外递增，最外端为 100%。读数取自原论文表 1。

${mdTable([["模型", "闭卷 / %", "Oracle / %", "差值 / pp", "单段未中 / %"], ...contextQA.map(([model, a, b]) => [model, a.toFixed(1), b.toFixed(1), signed(delta(a, b)), (100 - b).toFixed(1)])])}

### 复核　单段证据

GPT-3.5-Turbo 从 56.1% 升到 88.3%，多出 32.2 个百分点。只看答案段仍有 11.7% 未命中。

### 小结与后续核查

加入干扰后，20 段和 30 段中最差位置的准确率都低于闭卷的 56.1%。下页复查提问次序。

Liu et al.　[原文表 1 与 §2.3](${papers.long[3]}#page=5)　　按论文当时版本。差值为单段减闭卷，pp 指百分点。单段未中率为 100% 减 Oracle。`,
  `${shot("folio-order", "query")}

${stamp(3)}　　阅读观察工作日志　　　　　　　提问位置　/　图 7、9

## 在材料前再问一次，能消除位置效应吗？

起项　比较两种输入顺序。第一种只在文末提问，第二种在首尾各问一次。后一种让单向解码器在处理每个键值对时，已经看过问题 Q。

图 3　Q 表示提问，箭头表示输入次序。内环为末尾提问，外环为首尾各提问一次。两项均取 GPT-3.5-Turbo（16K）在 300 对键值任务中跨位置的最低准确率。

### 核对　精确查找任务

输入是成对的随机标识符，模型只须返回指定键对应的值。问题只放在末尾时，最差位置得到 45.6%。在首尾都提问，作者报告所有测试位置均答对。

### 分析　回查自然语言问答

相同做法在多文档问答上的收益很小。开头有答案时表现略好，部分其他位置反而略差。键值查找的结果无法说明模型能否排除自然语言干扰。

### 小结　下次复核须保留两份记录

${mdTable(
  [
    ["问题", "需要冻结的内容", "逐题留存"],
    [
      "位置敏感性",
      "同一问题、段落集合和解码配置",
      "答案段下标、每次输出与判分",
    ],
    ["重复提问", "同一模型、材料顺序与目标值", "问题位置、词元数与截断情况"],
  ],
  false,
)}

Liu et al.　[§4.2，图 7、9](${papers.long[3]}#page=8)　　比例取自作者的键值实验。明日把逐题记录方法用于代码测试，先核对判分单位。`,
];
await paper({
  id: "daily",
  name: "阅读工作日志 · 松绿手记",
  english: "Field notes on long contexts",
  title: "阅读工作日志 · 长上下文与提问位置",
  pages: 3,
  description:
    "移动同一段证据，核对六组闭卷与单段问答结果，再用键值检索检查重复提问的适用范围。",
  capabilities: [
    "一天一页",
    "工作日志",
    "位置干预图",
    "镜像条形图",
    "同心进度环",
    "逐题核查",
    "输入排列",
  ],
  audience: "语言模型评测、检索团队与论文研读小组",
  render: {
    overrides: {
      "chrome.header.left": "研究笔记　/　阅读记录",
      "color.text": "#193632",
      "color.accent": "#175c55",
      "color.paper": "#fffcf6",
      "data.palette.categorical": ["#175c55", "#ad4629"],
    },
  },
  instructions: `# 从一个观察到一次复核

开头给出可操作的问题、样本来源和打分规则。将改变顺序和改变长度分为两项干预。第二页写两种参照条件，表中逐行相减。第三页转入另一任务，写出该任务能检验什么，最后留下需要收集的记录。替换图版时核查单位、编号、图注和来源。观察记录不得填入尚未实施的测评结果。${guide("field")}`,
  format: `# 长上下文研究笔记

使用 A4 与 12 mm 页边距。封面按 edition-context-journal 排版，第二页闭卷和 Oracle 两列以 100% 为满格显示数据条。后续两页分别使用 folio-bases 与 folio-order。图版是 SVG，原数与说明保留在可编辑的 Markdown。保留图版标识时请按原有块顺序替换，增删块后该页可自然续排。空稿用 log-field 逐日排版。`,
  starter: blankDay("field"),
  example: field.join(br),
});

const benchmark = "代码通过测试的概率怎样计算？";
const plot = (key, caption) =>
  fig("humaneval-" + key, caption, logArt["humaneval-" + key][0]);
const percent = (p) => p.toFixed(2);
const audit = [
  mdMeta({
    title: benchmark,
    subtitle: "起项　核对 HumanEval 的 164 道题与三档候选数",
    author: stamp(1) + "　　 代码评测工作日志",
    version: "HumanEval　/　Codex",
  }) +
    `<!-- layout: cover -->

${plate("edition-code-audit", "vn-humaneval-models.svg", logArt["humaneval-models"][0])}

28.81%

12B · pass@1

72.31%

12B · pass@100

图 A　八组 Codex 的 HumanEval 通过率。横轴按参数量取对数，仅连接已报告的点。表内末列为 pass@100 减 pass@1（百分点）。

## 指标　核对通过率（%）

${mdTable([["模型", "k=1", "k=10", "k=100", "Δ pp"], ...humanEval.map(([name, ...row]) => [name, ...row.map(percent), percent(row[2] - row[0])])])}

### 复核　核查 72.31%

72.31% 对应一百份候选中至少一份通过的概率估计。要估计用户拿到正确程序的概率，还得看如何从中选一份。

### 小结与后续核查

679M 在 k=1 和 k=100 时的最优温度分别为 0.2 和 0.8。采样分布也变了。下页固定样本，单独验算抽样概率。

M. Chen et al.　[Evaluating Large Language Models Trained on Code](${papers.code[3]}).　§2、图 5–6、表 1。`,
  day("lab", 2, "把“至少通过一次”写成可复算的估计量") +
    `**起项　拆开计数过程**　固定前表中每道题的候选集合。对一道题，先生成 n 份候选，其中 c 份通过测试。从这 n 份里面不放回地抽 k 份，全部不通过的组合有 C(n − c, k) 种。用 1 减去这个概率，再对题目等权平均，就得到论文使用的估计量。

$$
\\widehat{\\mathrm{pass@}k}=\\frac{1}{M}\\sum_{i=1}^{M}\\left[1-\\frac{\\binom{n_i-c_i}{k}}{\\binom{n_i}{k}}\\right],\\qquad 1\\le k\\le\\min_i n_i.
$$

${plot("estimator", "固定 n = 200。每行表示一种通过数 c，横向逐格增加 k。颜色越深，至少抽到一份正确程序的概率越高。")}

${tab(
  "每道题对总体均值的贡献（%）。c 和 k 均为程序份数。",
  [
    ["通过数 c", "k = 1", "k = 10", "k = 50", "k = 100"],
    ...[1, 2, 5].map((c) => [
      c,
      ...[1, 10, 50, 100].map((k) => percent(100 * passAtK(200, c, k))),
    ]),
  ],
  { preset: "analytical" },
)}

### 比较　用唯一的正确程序检查实现

当 c = 1，抽到这份正确程序的概率就是 k / n。k = 100 时必须恰好为 50%。若把单次通过率 1 / 200 直接代入独立重复抽样公式，则得到约 39.42%。它允许同一个候选被反复抽到，改变了问题的定义。

### 边界　两个边界条件

没有程序通过时该题得 0。若失败的程序总数已经小于 k，该题必得 1。未生成够 k 份时应报告数据缺失并核查采样日志。不能把这类题悄悄从分母中删去。

${handoff("按同一公式复算 12 个组合，c = 1 的整行都等于 k / 200。", "锁定贪心解码，同一批题换用更严格的判分套件，再查名次。")}

*复算依据　[Chen 等，§2.1 式 1、图 3](${papers.code[3]}#page=3)。原评测每题生成 200 份候选，报告的 k 不超过 100。*`,
  day("lab", 3, "换一组更严格的测试，结论还成立吗？", "retest") +
    `**起项　锁定题目与生成方式**　EvalPlus 在 HumanEval 原有的 164 道题上扩充测试用例，并修订部分参考实现。下列六组均取同一篇论文中标星的贪心解码结果。固定生成方式后，可以直接观察更换测试套件对判分的影响。

${tab(
  "Liu 等（2023）表 3 节选，k = 1★。百分数按论文精度保留一位，名次只在本表六组内计算。",
  [
    ["模型", "HumanEval (%)", "HumanEval+ (%)", "差值 / pp", "名次变化"],
    ...strongerTests.map(([model, a, b]) => [
      model,
      a.toFixed(1),
      b.toFixed(1),
      signed(delta(a, b)),
      1 +
        strongerTests.filter((r) => r[1] > a).length +
        " → " +
        (1 + strongerTests.filter((r) => r[2] > b).length),
    ]),
  ],
  { preset: "academic" },
)}

${plot("plus", "横轴为贪心 pass@1（%）。每条线连接同一模型的两次判分。右列为加强版减原版，单位为百分点。")}

### 比较　对模型排序的影响

在原测试中，WizardCoder-CodeLlama 34B 的 73.2% 高于 Phind-CodeLlama 34B 的 71.3%。扩充测试后，后者以 67.1% 超过前者的 64.6%。差值从领先 1.9 个百分点变成落后 2.5 个百分点。题目相同并不能保证两次评测给出相同排序。

### 边界　交接时保留什么

对每道题同时保存原始输出、生成配置、测试集版本、超时状态与失败用例。复查名次变化时，先定位哪些题的判定改变，再检查新增用例、参考实现或运行环境分别起了什么作用。

${handoff("回归清单有两组模型的名次反转。尚未取得逐题失败记录，具体原因待查。", "把按任务、按版本分别核对的办法用于 LoRA 的投影消融。")}

*资料　J. Liu et al.　[Is Your Code Generated by ChatGPT Really Correct? Rigorous Evaluation of Large Language Models for Code Generation](${papers.evalplus[3]}).　§3，表 2–3。*`,
];
await paper({
  id: "test",
  title: "代码评测工作日志 · HumanEval",
  name: "评测工作日志 · 靛蓝实验簿",
  english: "Evaluating generated code",
  description:
    "还原八组 Codex 结果，按组合计数复算 pass@k，再追踪 EvalPlus 扩充测试后发生的名次反转。",
  capabilities: [
    "一天一页",
    "工作日志",
    "三系列折线",
    "组合计数",
    "逐题估计",
    "测试集敏感性",
  ],
  pages: 3,
  audience: "模型评测人员、测试工程师和基准维护者",
  render: {
    overrides: {
      ...chrome,
      "type.size.title": 20.5,
      "paper.margin.left": 18,
      "paper.margin.right": 18,
      "paper.margin.top": 17,
      "paper.margin.bottom": 17,
      "color.text": "#112340",
      "color.accent": "#234780",
    },
  },
  instructions: `# 代码评测工作日志

先声明候选生成次数、采样设置、题目数量及测试集版本。使用相同版本和评分条件比较模型。以一道可验算的边界题说明估计量。区分公式推算的曲线与生成程序后的实测结果。交付时保留逐题记录以及超时分类，并把新增测试引发的改变写成可复核的例子。${guide("lab")}`,
  format: `# 逐日评测簿

按模型结果、估计量复算、测试覆盖依次展开。封面标记为 edition-code-audit，先放图、两组读数和图注，再放 Markdown 数据表与解读。图的坐标、图例和数据都写入本地 SVG。内页原数用 text-table，保留表号、列单位与百分数精度。输入数据变动时同步替换插图。估计量与空稿使用 log-lab，换测试集时使用先表后图的 log-retest。`,
  starter: blankDay("lab"),
  example: audit.join(br),
});
