---
title: 大模型推理性能研究报告
shortTitle: 推理性能研究
subtitle: 固定批量的吞吐收益与延迟边界
author: 开放技术文库 · 系统研究
date: 2026-12-16
version: "情景分析 01"
language: zh-CN
---
<!-- layout: cover -->

```component
component: shared-metrics
variant: single
preset: display
data:
  items:
    - label: 基准情景下，通过两项时延约束的最大候选批量
      value: 16
      unit: 条请求
      detail: 首次输出只剩 4 ms 余量。把提示长度增至四倍，最大可行候选回落到 8 条。
```

```component
component: chart-line
variant: bar
preset: analytical
caption: 四种情景可以接受的最大候选批量
data:
  labels: [短提示, 长提示, 长等待, 两者叠加]
  values: [16, 8, 8, 4]
  unit: 条
  source: 本文情景方程。在 1、2、4、8、16、32 条中选择。
```

**阅读范围**　报告讨论一个确定性模型。系数为公开的教学假设，全文没有 GPU 跑分、客户日志或厂商排名。

### 先看合格批次，再看产出

一批请求要同时通过两道门槛。首个词元须在 **120 ms** 内返回，后续词元的平均间隔不能超过 **18 ms**。图中的台阶来自有限候选集。它提示我们，等待多几毫秒也可能让可用批量整档下降。

<!-- pagebreak -->

## 执行摘要

把更多请求合成一批，服务端可以在每个解码步输出更多词元。用户却要等待同批提示处理完毕。两种体验指标同时受限时，值得比较的量是满足约束的输出速率。

```component
component: shared-metrics
variant: row
preset: ruled
caption: 基准选择 B = 16
data:
  items:
    - {label: 首个词元用时, value: 116, unit: ms, detail: 上限 120 ms}
    - {label: 后续词元间隔, value: 16.2, unit: ms, detail: 上限 18 ms}
    - {label: 批次平均产出, value: 942.3, unit: 词元/s, detail: 包含批前等待}
```

```component
component: text-image
variant: image
preset: plate
source: assets/vn-limits.svg
caption: 虚线对应各自的时延上限。B = 32 的两项读数都越过了预算线。
data:
  alt: 虚线对应各自的时延上限。B = 32 的两项读数都越过了预算线。
```

### 发现一　最大吞吐落在约束之外

32 条一批可达到每秒 1 306.2 个输出词元，较 16 条多约 38.6%。此时首个词元需要 164 ms，后续间隔为 23.4 ms，两项都超过上限。若只列服务端峰值，会把这个不可用的工作点排在第一。

### 发现二　首个词元是更早遇到的限制

固定提示 512 个词元，等待 20 ms。首个词元约束要求批量不超过 17.33，间隔约束要求批量不超过 20。本次只比较 2 的整数次幂，故最后一个可行候选是 16。不能将它称为任意整数批量下的最优值。

```component
component: info-block
variant: conclusion
preset: rule
data:
  title: 建议优先测量等待分布
  text: 在目标工作点上，把等待从 20 ms 增至 25 ms 就会越过首个词元的红线。实际回放应同步记录排队时间、输入长度与完成时刻，再决定分桶策略。
  evidence: 以下各页依次给出模型、完整候选、敏感性与验证方案。
```

```component
component: text-table
variant: standard
preset: analytical
caption: 让建议发生变化的最小观察
data:
  headers: [沿用基准中的 16 条, 首次输出, 余量, 判断]
  widths: [38, 21, 17, 24]
  rows:
    - [等待 20 ms, "116 ms", "+4 ms", 可继续]
    - [等待 24 ms, "120 ms", "0 ms", 贴近边界]
    - [等待 25 ms, "121 ms", "−1 ms", 退回小批量]
  notes: 三次计算只改变等待，提示长度均为 512。间隔仍为 16.2 ms。
```

<!-- pagebreak -->

## 用什么口径比较两个批量

**研究问题**　在提示等长、输出等长、整批同步完成的条件下，哪个候选批量能在首次响应和持续输出两个约束内提供最高产出？本文只考察单一服务实例。一个批次从等待开始到最后一个词元生成才算完成。

### 时间轴上的三个量

```component
component: timeline
variant: horizontal
preset: chronicle
data:
  items:
    - {time: "0 ms", title: 请求进入队列, detail: 批前等待 W 计入首次输出时间。}
    - {time: "116 ms", title: 第一个词元, detail: 此前的耗时记为 F，包含等待与预填充。}
    - {time: "2 173.4 ms", title: 第 128 个词元, detail: 其间有 127 个相同的解码间隔 D。}
  source: 基准情景，B = 16。三个位置按事件排列，间距不代表时长。
```

### 假设与可复算方程

记批量为 $B$，每条提示长度为 $P$，每条输出长度为 $N$。等待 $W$、首个词元用时 $F$ 与后续词元平均间隔 $D$ 都以毫秒计。约束为 $F\le120$ 与 $D\le18$。取以下线性近似，仅用于比较决策条件。

$$
F=W+48+(2.5+P/1024)B,\qquad D=9+0.45B
$$

一个批次共产出 $BN$ 个词元。第一个已计入 $F$，余下只有 $N-1$ 个间隔。将毫秒换成秒，得到批次平均产出 $R$。

$$
T=F+(N-1)D,\qquad R=\frac{1000BN}{T}
$$

### 资料来源与处理

[DistServe，OSDI 2024](https://www.usenix.org/conference/osdi24/presentation/zhong-yinmin)区分首次响应与后续生成的约束，为这里的分段计时提供参照。本文选择的系数、阈值与候选集均由作者设定。模型不估算该系统的速度，也未从论文图中反推参数。

### 怎样确定选择顺序

固定 $P,W,N$ 后，时长可以写成 $a+bB$，其中 $a=W+48+9(N-1)>0$。分子正比于批量，故产出随批量严格递增。先算下面的上界，再从候选集中取不超过它的最大值。如果连 1 都放不下，该情景没有可行候选。

$$
B_{\max}=\min\left(\frac{120-W-48}{2.5+P/1024},\ \frac{18-9}{0.45}\right)
$$

<!-- pagebreak -->

## 多出的产出要付出多少等待

基准取 $P=512$、$N=128$、$W=20$。将每一批的首次响应和后续间隔分别除以自己的约束值。两条线共用一个百分比轴，100% 表示刚好用满对应预算。

```component
component: chart-line
variant: line
preset: editorial
caption: 批量增至 32 时两项预算同时超支
id: budget
data:
  labels: ["1","2","4","8","16","32"]
  unit: "%"
  xLabel: 每批请求数（等距分类）
  series:
    - {name: 首次响应, values: [59.17, 61.67, 66.67, 76.67, 96.67, 136.67]}
    - {name: 词元间隔, values: [52.50, 55, 60, 70, 90, 130]}
    - {name: 预算上限, values: [100,100,100,100,100,100]}
  source: 对表中的 F 和 D 分别除以 120 ms 和 18 ms，按百分比显示。
```

```component
component: text-table
variant: grouped
preset: analytical
id: batches
caption: 所有候选的时间账本
data:
  groups: [{title: 工作点, span: 1},{title: 请求体验, span: 2},{title: 批次表现, span: 2},{title: 筛选, span: 1}]
  headers: [批量 B, 首次 F, 间隔 D, 时长 T, 产出 R, 通过]
  rows:
    - [1,71,9.45,1271.15,100.7,是]
    - [2,74,9.9,1331.3,192.3,是]
    - [4,80,10.8,1451.6,352.7,是]
    - [8,92,12.6,1692.2,605.1,是]
    - [16,116,16.2,2173.4,942.3,是]
    - [32,164,23.4,3135.8,1306.2,否]
  numbers:
    - {column: 2, precision: 0, unit: ms}
    - {column: 3, precision: 2, unit: ms}
    - {column: 4, precision: 2, unit: ms}
    - {column: 5, precision: 1, unit: 词元/s}
  groupStarts: [6]
  highlights: [{row: 5, column: 5}]
  notes: 强调项为通过两项限制的候选中产出最高的一项。按未舍入值筛选。
```

以 [](#batches) 的第五行为例，$T=116+127\times16.2=2173.4$ ms。用 $2048$ 个输出词元除以 $2.1734$ 秒，得到每秒约 942.3 个。这个分母包含批前等待，不能与只记录解码阶段的吞吐直接比较。

<!-- pagebreak -->

## 提示变长与等待增加同时挤占预算

保持原来的六个候选，改变两项输入。在每种情景中重新执行相同的筛选，先逐项判断约束，再按产出排序。输出长度仍为 128 个词元。

```component
component: text-table
variant: grouped
preset: technical
caption: 两个输入因素的组合
data:
  groups: [{title: 假设, span: 2},{title: 选定批量与对应读数, span: 4}]
  headers: [提示 P, 等待 W, 批量 B, 首次 F, 间隔 D, 产出 R]
  rows:
    - [512,20,16,116,16.2,942.3]
    - [2048,20,8,104,12.6,600.9]
    - [512,40,8,112,12.6,598.1]
    - [2048,40,4,106,10.8,346.5]
  numbers:
    - {column: 2, precision: 0, unit: ms}
    - {column: 4, precision: 0, unit: ms}
    - {column: 5, precision: 1, unit: ms}
    - {column: 6, precision: 1, unit: 词元/s}
  notes: 同时改变提示与等待时，B = 8 的首次响应达到 124 ms，因而被排除。
```

### 为何两种情景选中同一个批量

长提示提高了每条请求的处理成本，额外等待则对整批增加固定时间。两者分别把批量上界压到约 11.56 和 10.67。在稀疏候选集中，两个不同的上界都会落到 8。合并影响时，上界变成约 7.11，才需要再降一级。

```component
component: comparison
variant: paired
preset: parallel
caption: 两种干预改变不同的时间项
data:
  options: [按提示长度分桶, 提前结束组批]
  rows:
    - {label: 改变什么, values: [缩短短请求需要共同处理的提示长度。, 降低等待，但平均批量可能缩小。]}
    - {label: 如何验证, values: [按输入长度分层比较首次响应。, 按到达率比较等待分布与实际批量。]}
    - {label: 潜在代价, values: [冷门长度桶的请求可能等待更久。, 负载高时设备产出可能下降。]}
```

另将基准输出长度改为 32。此时可行集合不变，16 条一批的产出降为每秒 828.2 个。固定前置成本被更少的输出分摊，这个差异无法从单步解码时间看出来。

**留给调度的时间。** 对长提示、8 条一批的组合，等待至多为 36 ms。把 40 ms 缩短 4 ms 就能使这一档重新可行。此时首次响应刚好等于限额，没有为额外开销留出空间。

<!-- pagebreak -->

## 结论、建议与适用边界

在本文候选集内，基准工作点为 16，敏感情景会把建议值推至 8 或 4。结论只用于安排下一轮回放。拟上线服务若采用连续组批、流式到达或不同的分配策略，需要按请求记录每一个事件。

```component
component: steps
variant: vertical
preset: guide
caption: 如何从这份分析走到一次测量
data:
  items:
    - title: 固定输入与到达过程
      detail: 冻结分词器版本、提示集合、输出上限和到达时间序列。按提示长度分层，区分预热与稳态。
    - title: 用同一组请求比较工作点
      detail: 记录请求抵达、开始处理、首次输出和最终输出的时间。只输出一个词元时，后续间隔记为缺测。
    - title: 同时报告尾部体验与产出
      detail: 按请求计算首次用时和后续平均间隔，分别给出分位数。以同一观察窗计数同时达标的请求，并报告失败与截尾。
```

### 哪些结果还不能外推

这里每个批次内部完全同步，时间常数也固定。因此只有算术可行性，没有尾部概率和置信区间。真实系统中的缓存驻留、可用显存和调度抢占会改变可容纳的批量。即使平均间隔很短，个别输出停顿仍可能影响阅读。

[PagedAttention，SOSP 2023，第 4–5 页](https://arxiv.org/pdf/2309.06180#page=4)讨论了键值缓存的分配问题。本文没有建立内存模型。应先按设备和上下文长度剔除内存不可行的候选，再重算并对照计时结果。

```component
component: info-block
variant: note
preset: editorial
data:
  title: 可推翻的判断
  text: 如果真实等待分布在长提示桶中反而更短，按统一 W 推出的顺序就可能变化。先公布分层结果，再评估整体策略。
```

### 用两个计数器避免误判

在同一观察窗先数完成的请求，再数同时达标的请求。两者都除以窗口秒数，得到总完成率与达标完成率。将仍在队列中的请求另列。若总完成率上升、达标完成率下降，应暂停扩大批量，查清是队列等待变长，还是解码间隔超出限制。
