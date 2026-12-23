<!-- layout: study-front -->
<!-- section: LANGUAGE MODELS     /     论文答辩 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     ICLR 论文研读　·　图示为 40 次采样汇入一次表决 -->
# 多条推理路径｜如何选出答案

在同一模型、同一提示下，改用采样和表决，哪些问题最可能答得更好？

### Self-consistency

![四十条推理路径汇入同一次表决。曲线只表示采样次数。](assets/vn-paths.svg)

<!-- notes: 这是一份对公开实验的再分析。先观察一个错误，再考察任务、模型和提示的变化。封面每条线对应一次采样，不表示答案分布。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   ICLR 论文研读　·　图示为 40 次采样汇入一次表决 -->

---

<!-- layout: review-photo -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 动机 -->
<!-- motion: wipe+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 4　·　GSM8K 个案，据题意重绘 -->
## 两次停靠之间，骑了多少英里？

全程 60 英里。第一次停靠时已骑了 20 英里，第二次停靠时离终点还有 15 英里。

### 25 mi

![图 1　行程按英里等比例绘制。橙色段落在第二次停靠之后。](assets/vn-miles.svg)

| 解码 | 计算过程 | 所得距离 |
| --- | ---: | ---: |
| 贪心 | 60 − 20 | 40 英里 |
| 采样 A | 60 − 20 − 15 | 25 英里 |
| 采样 B | (60 − 15) − 20 | 25 英里 |

#### 40 英里量到了终点
贪心解码漏掉了第二次停靠后的路段。图 B 的橙色部分正好多出 15 英里。

#### 两种算法给出相同答案
一种扣去首尾两段，一种先定位第二站。两条推理的文字不同，末尾的数值相同。

<!-- notes: 请听众先回答再揭示左侧三行。论文展示两条采样结果以说明机制。贪心行只作对照，不参与投票，也无法用这张摘录还原四十份选票。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 4　·　GSM8K 个案，据题意重绘 -->

---

<!-- layout: review-steps -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 方法 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     §2、§3.1–3.2　·　PaLM-540B 的默认条件 -->
## 按最终答案计票，允许推理路径不同

固定少样本提示，分别生成 40 条推理路径。每条路径只计一票，得票最多的答案胜出，无需超过 20 票。

### 40 → 1

| 步骤 | 操作 | 依据 | 输出 | 控制条件 | 解释限制 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01 | 固定提示 | 少样本解题示范 | 同一问题 x | 示范和顺序保持不变 | 换题时重置统计 |
| 02 | 独立采样 | 温度 0.7，top-k 为 40 | 40 条完整路径 | 每步从候选词中采样 | 40 个候选词只限单步 |
| 03 | 抽取答案 | 从推理过程提取结果 | 每条路径一票 | 相同答案的票数相加 | 理由不同也可合票 |
| 04 | 按频次选取 | 使答案计数最大 | 一个最终答案 | 每轮单独计分，重复十轮 | 最高票可低于半数 |

<!-- notes: top-k 约束单步候选词，40 次采样指每题生成的完整输出数。两个 40 不同义。原文把采样视为在推理路径上近似边缘化，每轮按答案比较频数，再将十轮的准确率取平均。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   §2、§3.1–3.2　·　PaLM-540B 的默认条件 -->

---

<!-- layout: review-slope -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 主结果 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 2　·　PaLM-540B，按原始百分数相减 -->
## 六项算术任务中，GSM8K 的增幅最大

贪心解码逐步选概率最高的词元。投票列给出自一致性解码的十轮平均准确率，每轮每题采样 40 次。

### +17.9 pp

| 任务 | 贪心 | 投票 |
| --- | ---: | ---: |
| AddSub | 91.9 | 93.7 |
| MultiArith | 94.7 | 99.3 |
| ASDiv | 74.0 | 81.9 |
| AQuA | 35.8 | 48.3 |
| SVAMP | 79.0 | 86.6 |
| GSM8K | 56.5 | 74.4 |

#### 看基线，也看改变量
GSM8K 从 56.5% 升至 74.4%。AddSub 的起点已达 91.9%，升幅只有 1.8 个百分点。

#### 高增幅仍可能伴随低得分
AQuA 提高 12.5 个百分点，最终准确率为 48.3%。如果关心答错多少题，应看右列原值。

<!-- notes: pp 为百分点。差值等于投票准确率减去贪心准确率。原表未给出每道题的配对预测，这里不作显著性断言。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 2　·　PaLM-540B，按原始百分数相减 -->

---

<!-- layout: review-heat -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 主结果 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 2　·　30 项逐格相减，单位为百分点 -->
## 同一种解码策略，在哪些任务上更有用？

前五行逐格计算投票与贪心的差。末两行按列汇总五个配置，全部 30 格的等权均值为 9.56 个百分点。

### 5 × 6

| 模型 | AddSub | MultiArith | ASDiv | AQuA | SVAMP | GSM8K |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| UL2-20B | 6.6 | 4.3 | 4.6 | 3.3 | 6.8 | 3.2 |
| LaMDA-137B | 10.6 | 23.9 | 9.2 | 9.1 | 14.4 | 10.6 |
| PaLM-540B | 1.8 | 4.6 | 7.9 | 12.5 | 7.6 | 17.9 |
| GPT-3 · 001 | 10.6 | 23.2 | 9.2 | 6.7 | 14.7 | 8.8 |
| GPT-3 · 002 | 2.2 | 3.8 | 7.7 | 12.2 | 11.0 | 17.9 |
| 等权均值 | 6.36 | 11.96 | 7.72 | 8.76 | 10.90 | 11.68 |
| 中位数 | 6.6 | 4.6 | 7.9 | 9.1 | 11.0 | 10.6 |

#### 最高均值与中位数
MultiArith 的 23.9 和 23.2 把均值拉至 11.96，中位数只有 4.6。SVAMP 的中位数最高，达 11.0。

#### 采样条件并不相同
前两行温度为 0.5，后三行为 0.7。仅末两个模型取消 top-k 截断，分别为 code-davinci-001 和 002。

<!-- notes: 先逐格相减，再跨配置求均值。30 格等权均值为 9.56，中位数为 8.95。MultiArith 的两个最高增量为 23.9 与 23.2，其余三项均低于 5。模型和采样参数同时变化，不宜归因于模型规模。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 2　·　30 项逐格相减，单位为百分点 -->

---

<!-- layout: review-profile -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 对照 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 3　·　PaLM-540B 与 code-davinci-002（简称 002）　·　组内比较两种解码 -->
## StrategyQA 上，两组模型的增幅只差 0.1 个百分点

投票后，PaLM 从 75.3% 升至 81.6%，002 从 73.4% 升至 79.8%。换到抛硬币任务，两者的增幅相差 2.5 个百分点。

### 6.3 / 6.4

```chart
{
  "type": "bar",
  "title": "常识与符号推理准确率",
  "unit": "%",
  "labels": [
    "CSQA",
    "StrategyQA",
    "ARC-e",
    "ARC-c",
    "Letter",
    "Coinflip"
  ],
  "series": [
    {
      "name": "PaLM 贪心",
      "values": [
        79,
        75.3,
        95.3,
        85.2,
        65.8,
        88.2
      ]
    },
    {
      "name": "PaLM 表决",
      "values": [
        80.7,
        81.6,
        96.4,
        88.7,
        70.8,
        91.2
      ]
    },
    {
      "name": "002 贪心",
      "values": [
        79,
        73.4,
        94,
        83.6,
        70.4,
        99
      ]
    },
    {
      "name": "002 表决",
      "values": [
        81.5,
        79.8,
        96,
        87.5,
        73.4,
        99.5
      ]
    }
  ],
  "source": "Wang 等，表 3"
}
```

#### 先看起点有多高
在 Coinflip 上，002 的贪心基线已达 99.0%，即使全答对也只能再提高 1.0 个百分点。PaLM 的起点为 88.2%。

#### 同温度，不同候选池
两组采样温度均为 0.7。PaLM 每步只从概率最高的 40 个词元中抽取，002 没有限制候选数。外推题的示范长度为 2，测试长度为 4。

<!-- notes: CSQA 用开发集，StrategyQA 用 BIG-bench 的 question-only 子集。后两列为 Letter (4) 与 Coinflip (4)。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 3　·　PaLM-540B 与 code-davinci-002（简称 002）　·　组内比较两种解码 -->

---

<!-- layout: review-wings -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 对照 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 3　·　Letter (4) 与 Coinflip (4)　·　后两行为 code-davinci-001 和 002 -->
## 同为四词拼接，两组模型得分持平

同样把示范长度从 2 外推到 4。左侧拼接四个词的末字母，右侧追踪抛硬币后的朝向。两边各自比较表决与贪心解码的准确率。

### 2 / 5

| 模型 | 拼接 · 贪心 | 拼接 · 表决 | 硬币 · 贪心 | 硬币 · 表决 |
| --- | ---: | ---: | ---: | ---: |
| UL2-20B | 0.0 | 0.0 | 50.4 | 50.5 |
| LaMDA-137B | 8.2 | 8.2 | 72.4 | 73.5 |
| PaLM-540B | 65.8 | 70.8 | 88.2 | 91.2 |
| GPT-3 · 001 | 7.8 | 10.0 | 71.4 | 75.9 |
| GPT-3 · 002 | 70.4 | 73.4 | 99.0 | 99.5 |

#### UL2 与 LaMDA
UL2 在两种解码下均为 0.0%，LaMDA 均为 8.2%。相同准确率也可能来自不同的答对题目。

#### 换到硬币任务，最大增幅出现在 001
001 从 71.4% 到 75.9%，上升 4.5 个百分点。在拼接任务上它只提高 2.2 个百分点。两种任务的增幅相差 2.3 个百分点。

<!-- notes: 用两个反例限定算术任务上的观察。不要把汇总准确率持平理解为逐题预测完全一致。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 3　·　Letter (4) 与 Coinflip (4)　·　后两行为 code-davinci-001 和 002 -->

---

<!-- layout: review-benchmark -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 对照 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 5　·　PaLM-540B，三列为准确率（%），分差按百分点计 -->
## RTE 的增幅取决于选哪条基线

在文本蕴含任务 RTE 上，直接作答为 84.8%。加入思维链并贪心解码后降至 79.1%，对多条路径投票后为 86.3%。

### +1.5 pp

| 任务 | 直接 | 贪心 | 投票 |
| --- | ---: | ---: | ---: |
| ANLI R1 | 69.1 | 68.8 | 78.5 |
| ANLI R2 | 55.8 | 58.9 | 64.5 |
| ANLI R3 | 55.8 | 60.6 | 63.4 |
| e-SNLI | 85.8 | 81.0 | 88.4 |
| RTE | 84.8 | 79.1 | 86.3 |
| BoolQ | 71.3 | 74.2 | 78.4 |

#### 对贪心思维链
同一类提示下换解码策略，RTE 相差 7.2 个百分点。这回答了怎样利用已有推理提示。

#### 对直接作答
整体方案相差 1.5 个百分点。是否值得生成额外文本，还要计入生成长度和等待时间。

<!-- notes: ANLI 有三轮评测，分别列示。区分直接作答、思维链提示和自一致性解码，避免把两个不同的问题写成同一个结论。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 5　·　PaLM-540B，三列为准确率（%），分差按百分点计 -->

---

<!-- layout: review-pairs -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 边界 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     表 2、8　·　GSM8K，同一模型内对读常规示范与变体 -->
## 示范有误时，表决能补回多少损失？

前三行用 LaMDA-137B，后两行用 PaLM-540B。常规示范来自表 2，每行在同一提示下比较两种解码方式。

### +8.5 pp

| 提示方式 | 贪心 | 投票 |
| --- | ---: | ---: |
| LaMDA 常规 | 17.1 | 27.7 |
| 有误示范 | 14.9 | 23.4 |
| 仅列算式 | 5.0 | 6.5 |
| PaLM 常规 | 56.5 | 74.4 |
| 零样本 CoT | 43.0 | 69.2 |

#### 有误示范的代价
LaMDA 在有误示范下靠投票提高 8.5 个百分点。固定为投票后，它仍落后常规示范 4.3 个百分点。

#### 增量更大，终点更低
PaLM 零样本时提高 26.2 个百分点，最终得分仍比常规示范低 5.2 个百分点。

<!-- notes: LaMDA 仅列算式时的结果较低，表决不能替代有效提示。第四、五行只在 PaLM 内比较。避免将改变模型和改变提示的效果混为一谈。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   表 2、8　·　GSM8K，同一模型内对读常规示范与变体 -->

---

<!-- layout: review-verdict -->
<!-- section: SELF-CONSISTENCY    /    解码策略 -->
<!-- chapter: 边界 -->
<!-- motion: fade+objects -->
<!-- citation: Wang et al.   ·   ICLR 2023     /     §§2–3，表 2、3、5、8　·　文献结果与待验证问题 -->
## 把准确率收益放回推理预算中

现有证据足以证明若干基准上的得分变化。要选择线上采样次数，还缺同一批请求上的成本与时延测量。

### 40 × 10

| 需要回答 | 已有证据 | 可以判断 | 仍需核对 |
| --- | ---: | ---: | ---: |
| 选哪条基线 | 表 5 · RTE | 比较对象改变增幅 | 直接作答或贪心思维链 |
| 何时有收益 | 表 2 · 算术 | 30 个点估计均为正 | 同一任务的五组差异 |
| 改对了多少 | PaLM · GSM8K | 可行范围 17.9%–43.5% | 按题配对核对改错数 |
| 是否总有效 | 表 3 · 末字母 | 两个配置读数持平 | 候选中是否有正确答案 |
| 需要多少次 | 主实验每题 40 次 | 论文汇总十轮结果 | 同预算下的时延与成本 |

#### 复核时保留每一道题
在固定输入上保存抽取后的答案、票数、正确性、词元数和端到端时延。

#### 可检验的后续问题
若多条错误路径集中在同一答案，增加采样次数是否反而会稳定地选错？

<!-- notes: 40 × 10 是试验重复结构。一次预测使用四十条输出，十轮用于汇报稳定的平均准确率。把汇总准确率当成给定边际，改对的比例下限为 74.4% 减 56.5%，上限是原先的错误率 43.5%。这是数学约束，逐题转移仍需原始记录。    Wang et al. (ICLR 2023). Self-Consistency Improves Chain of Thought Reasoning in Language Models. https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf   §§2–3，表 2、3、5、8　·　文献结果与待验证问题 -->
