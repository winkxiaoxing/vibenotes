---
title: "多路径表决对算术推理的影响"
shortTitle: "多路径表决对算术推理的影响"
subtitle: "五组模型配置与六项算术任务的配对再分析"
authors: ["文献再分析"]
version: "原始实验　/　Wang 等，ICLR 2023，表 2–5"
language: "zh-CN"
abstract: "自一致性解码的增量在多大程度上取决于任务选择？本文从已发表的实验表中提取 30 对结果。固定模型与任务后，采样表决相对贪心解码的准确率增量为 1.8 至 23.9 个百分点。各单元等权均值为 9.56 个百分点，逐一移除任务后为 9.08 至 10.20 个百分点。该范围描述组成变化，不衡量抽样误差。"
keywords: ["解码策略","思维链","自一致性","敏感性分析"]
references: [{"id":"wei","author":"Jason Wei et al.","title":"Chain-of-Thought Prompting Elicits Reasoning in Large Language Models","year":2022,"publisher":"NeurIPS","url":"https://arxiv.org/abs/2201.11903"},{"id":"sc","author":"Xuezhi Wang et al.","title":"Self-Consistency Improves Chain of Thought Reasoning in Language Models","year":2023,"publisher":"ICLR","url":"https://arxiv.org/abs/2203.11171"},{"id":"gsm","author":"Karl Cobbe et al.","title":"Training Verifiers to Solve Math Word Problems","year":2021,"publisher":"arXiv 2110.14168","url":"https://arxiv.org/abs/2110.14168"}]
---

<!-- layout: journal -->

## 引言

一段推理可以先定位第二次停靠的地点，也可以直接从总路程中扣除首尾两段。两段文字的生成概率不同，答案却可能相同。若解码只保留一条路径，就无法利用这种一致性。

思维链提示通过示范中间步骤引导模型作答 [@wei]。Wang 等固定提示，采样多条输出，把相同答案的票数相加 [@sc]。本文考察这种改变在不同任务上的收益。

### 一个可核查的例子

GSM8K 收录小学数学文字题 [@gsm]。原论文表 4 给出一道行程题。骑行全程 60 英里，第一站在第 20 英里，第二站距终点 15 英里。贪心路径答 40，漏掉了终点前的一段。两条采样路径虽有不同的减法顺序，都答 25。[^case]

### 本文的问题

个案只说明表决可能起作用。若移除某一项贡献较大的任务，其余任务的平均增量还能保持多少？以原文表 2 的全部模型与任务组合为范围，本文逐格复算，不调用模型生成新答案。另一个问题是，只有两列汇总准确率时，能否推断出原来答错的题有多少被改对？

```component
component: text-image
variant: image
preset: plate
layout: {width: full}
id: trip
source: assets/vn-sc-paths.svg
caption: "行程题的两条采样路径得到同一个答案。右图并列 PaLM-540B 在六项任务上的两种准确率，柱下列出增量。图据原文表 2、4 重绘。"
data:
  alt: "两条采样路径都得到 25，贪心得到 40。右图逐项比较六个任务中两种解码方式的准确率。"
```

[^case]: 图 A 只列出论文用于说明机制的两条采样路径。贪心结果是对照条件，不参加投票。三行算式无法用来估计原实验的投票比例或单题置信度。图 B 的增量由同一任务的两个百分数直接相减。



<!-- pagebreak -->

<!-- layout: paper-protocol -->

## 观测单位与统计量

原表包括 UL2-20B、LaMDA-137B、PaLM-540B，以及 GPT-3 的 code-davinci-001 和 002。下文把两个接口版本分别记为两个配置。共有四个模型家族、五个配置，每个配置都在六项算术任务上评测。

### 从推理路径到答案

设问题和提示为 $x$，一次解码得到路径 $r_i$，抽取函数 $g$ 读取最终答案。对生成的 $m$ 条路径，选择票数最多的答案。[](#trip) 的行程题说明为什么先抽取答案再计数。

<!-- block: {"id":"vote"} -->

$$
\hat a(x) \in \mathop{\rm arg\,max}_{a} \sum_{i=1}^{m} \mathbf 1\{g(r_i)=a\}.
$$

每轮每题独立采样 40 条路径，十轮准确率取平均。UL2、LaMDA 的采样温度为 0.5，PaLM 为 0.7，三者均取 top-k 为 40。GPT-3 同样使用 0.7，不施加 top-k 截断。每步候选词数与整题生成次数含义不同。

```component
component: text-table
variant: standard
preset: academic
id: settings
caption: "配置与采样。末两列是六项算术任务的等权准确率（%），按原表 2 的显示精度复算。"
data:
  headers: ["配置","温度","top-k","路径 / 轮","轮数","贪心均值","表决均值"]
  rows:
    - ["UL2-20B","0.5","40",40,10,"14.35","19.15"]
    - ["LaMDA-137B","0.5","40",40,10,"37.90","50.87"]
    - ["PaLM-540B","0.7","40",40,10,"71.98","80.70"]
    - ["GPT-3 · 001","0.7","不限",40,10,"40.45","52.65"]
    - ["GPT-3 · 002","0.7","不限",40,10,"73.57","82.70"]
```

### 准确率的绝对差

令 $B_{ij}$ 与 $S_{ij}$ 分别为配置 $i$ 在任务 $j$ 上的贪心与自一致性准确率，均以 0 至 100 计。先在单元内作差，再对单元等权平均，结果以百分点（pp）表示。[](#settings) 的两列均值已舍入，以下运算直接使用逐任务读数，避免重复舍入。

<!-- block: {"id":"mean"} -->

$$
d_{ij}=S_{ij}-B_{ij}, \qquad \bar d=\frac{1}{30}\sum_{i=1}^{5}\sum_{j=1}^{6} d_{ij}.
$$

[](#mean) 给每个任务相同权重。若想估计把所有测试题汇在一起的平均改善，应另给各任务的样本权重。本文也没有把五个配置的输出合并成跨模型投票。

### 留一分析

记第 $j$ 个任务的五个增量之和为 $D_j$，第 $i$ 个配置的六个增量之和为 $M_i$。每次只移除一列或一行，其余格子重新等权，分母分别变成 25 和 24。

<!-- block: {"id":"omit"} -->

$$
\bar d_{-j}=\frac{30\bar d-D_j}{25},\qquad
\bar d_{-i}=\frac{30\bar d-M_i}{24}.
$$

如果某个任务的均值高于总均值，移除它会使统计量下降。这个方向关系提供了一条不依赖绘图程序的核验办法。全部计算都从报告到一位小数的准确率出发，最后再对均值舍入。



<!-- pagebreak -->

<!-- layout: research-wide -->

## 算术任务的逐项比较

30 个差值均为正。最小值出现在 PaLM 的 AddSub，最大值出现在 LaMDA 的 MultiArith。两格相差 22.1 个百分点，远大于原表显示到一位小数的精度。

```component
component: text-table
id: increments
variant: grouped
preset: academic
caption: 自一致性相对贪心解码的绝对增量（百分点）
data:
  groups: [{title: "配置", span: 1},{title: "算术任务", span: 6},{title: "等权", span: 1}]
  headers: ["模型","AddSub","MultiArith","ASDiv","AQuA","SVAMP","GSM8K","均值"]
  rows:
    - ["UL2-20B",6.6,4.3,4.6,3.3,6.8,3.2,4.8]
    - ["LaMDA-137B",10.6,23.9,9.2,9.1,14.4,10.6,12.97]
    - ["PaLM-540B",1.8,4.6,7.9,12.5,7.6,17.9,8.72]
    - ["GPT-3 · 001",10.6,23.2,9.2,6.7,14.7,8.8,12.2]
    - ["GPT-3 · 002",2.2,3.8,7.7,12.2,11,17.9,9.13]
  numbers:
    - {column: 2, precision: 1}
    - {column: 3, precision: 1}
    - {column: 4, precision: 1}
    - {column: 5, precision: 1}
    - {column: 6, precision: 1}
    - {column: 7, precision: 1}
    - {column: 8, precision: 2}
  notes: 每行来自同一提示条件下的配对结果。GPT-3 版本简写为 001 与 002。原始读数见 Wang 等表 2。
```

### 哪个任务对模型选择更敏感

MultiArith 的增量横跨 3.8 至 23.9 个百分点。按配置看，LaMDA 与 GPT-3 的 001 版本分别为 23.9、23.2，余下三种都低于 5。等权均值 11.96 并不接近其中任何一种配置的实际结果。

```component
component: text-image
variant: image
preset: plate
layout: {width: full}
id: spread
source: assets/vn-sc-deltas.svg
caption: "逐任务的五个增量，竖虚线为全部单元的等权均值。为分辨重叠点，同一任务的五个标记按固定顺序上下错开。横线只连接最小值与最大值。"
data:
  alt: "同一任务的五个绝对增量。形状与颜色标明模型版本。"
```

### 增量相同，准确率并不相同

GSM8K 上，PaLM 从 56.5% 到 74.4%，GPT-3 的 002 版本从 60.1% 到 78.0%。两者都提高 17.9 个百分点，最终得分仍差 3.6 个百分点。以各自最初的错误率为分母，错误率的相对降幅分别为 41.1% 和 44.9%。若以服务错误率为约束，应保留起点和终点，不能只看增量排序。



<!-- pagebreak -->

<!-- layout: paper-interval -->

## 准确率提高，有多少题从错变对？

PaLM 在 GSM8K 上提高了 17.9 个百分点。若所有原先答对的题都仍答对，这个增量就等于改对比例。可只要同时出现新的错误，每新增一个错误，便需要额外改对一道题，才会保持同一净增量。

### 由两列准确率限定可行范围

把题目和采样轮次等权展开，贪心结果在各轮重复。用 $B$、$S$ 表示两种方法的正确比例，用 $u$ 表示原来错、现在对的比例，$v$ 表示原来对、现在错的比例。所有量均以 0 至 100 计。

<!-- block: {"id":"bounds"} -->

$$
u-v=S-B,\qquad \max(0,S-B)\le u\le\min(S,100-B).
$$

改对的题目须同时属于贪心错题和表决对题，因此上界取二者中较小的比例。以论文的一位小数读数为给定边际值，可得下列范围。原始读数若有舍入，端点也会相应移动。

```component
component: text-table
variant: standard
preset: analytical
id: limits
caption: "PaLM-540B 的六项算术任务。准确率与转变比例以百分数表示，净增量的单位为百分点。"
data:
  headers: ["任务","贪心 / %","表决 / %","净增量 / pp","错转对 / %","对转错 / %"]
  rows:
    - ["AddSub","91.9","93.7","1.8","1.8–8.1","0.0–6.3"]
    - ["MultiArith","94.7","99.3","4.6","4.6–5.3","0.0–0.7"]
    - ["ASDiv","74.0","81.9","7.9","7.9–26.0","0.0–18.1"]
    - ["AQuA","35.8","48.3","12.5","12.5–48.3","0.0–35.8"]
    - ["SVAMP","79.0","86.6","7.6","7.6–21.0","0.0–13.4"]
    - ["GSM8K","56.5","74.4","17.9","17.9–43.5","0.0–25.6"]
```

```component
component: text-image
variant: image
preset: plate
source: assets/vn-sc-bounds.svg
caption: "GSM8K 的两种可行配对构成。两条带的贪心正确率均为 56.5%，表决正确率均为 74.4%。图中分配由边际数推导，原论文未公布这两种逐题记录。"
data:
  alt: "GSM8K 的两种可行配对构成。两条带的贪心正确率均为 56.5%，表决正确率均为 74.4%。图中分配由边际数推导，原论文未公布这两种逐题记录。"
```

### 上界和下界各对应什么情况

在上界情形中，原先答错的 43.5% 全部改对，同时有 25.6% 从对变错，两者相减仍为 17.9 个百分点。在下界情形中，25.6% 的题在两种方法下都错。仅凭原表，无法区分这两种情况及其间的可能配对。

这组范围描述信息缺失，不衡量统计显著性。若能获得每题每轮的判分，应直接按题号配对，并在跨轮汇总时保留同一题的重复测量结构。



<!-- pagebreak -->

<!-- layout: research -->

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

```component
component: text-image
variant: image
preset: plate
layout: {width: full}
id: omitted
source: assets/vn-sc-leave-out.svg
caption: "虚线为全部 30 个单元的均值。左侧看留出一项任务后的均值，右侧看留出一种配置后均值的增减。"
data:
  alt: "逐一剔除任务或配置，展示剩余单元的等权均值。"
```



<!-- pagebreak -->

<!-- layout: paper-replication -->

## 附录　从公开表格复算

程序使用 Python 标准库。输入按 [](#increments) 的顺序排列，每行对应一种配置，每列对应一项任务。代码先核查单元数和极值，再将任务转成行，复用同一个留一函数。

```python
from statistics import mean

# Rows follow the order in Table 1. Unit: percentage points.
d = [
    [ 6.6,  4.3,  4.6,  3.3,  6.8,  3.2],
    [10.6, 23.9,  9.2,  9.1, 14.4, 10.6],
    [ 1.8,  4.6,  7.9, 12.5,  7.6, 17.9],
    [10.6, 23.2,  9.2,  6.7, 14.7,  8.8],
    [ 2.2,  3.8,  7.7, 12.2, 11.0, 17.9],
]
assert len(d) == 5 and all(len(r) == 6 for r in d)
flat = [v for row in d for v in row]
assert min(flat) == 1.8 and max(flat) == 23.9
assert sum(v > 0 for v in flat) == 30
print(round(mean(flat), 2))

def omit(rows):
    for i in range(len(rows)):
        kept = rows[:i] + rows[i+1:]
        ticks = [round(10*v) for r in kept for v in r]
        yield round(10*sum(ticks)/len(ticks))/100

print(list(omit(list(zip(*d)))))
print(list(omit(d)))
```

### 两个独立核对点

首行输出应为 9.56。第二行按 AddSub 至 GSM8K 排列，开头为 10.20、9.08。第三行按配置排列，移除 PaLM 后的精确均值为 9.775，保留两位小数得 9.78。程序先用十分之一个百分点的整数刻度求和，避免在舍入临界值附近累积误差。

这段代码仅复算公开统计量。逐题答案、提示格式和随机状态不在汇总表内，无法由差值矩阵恢复。
