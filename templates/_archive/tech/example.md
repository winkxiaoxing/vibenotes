---
title: Transformer 架构与注意力机制深度解析
shortTitle: Transformer 与注意力机制
subtitle: 从一个查询看懂四个位置的权重
author: 开放技术文库
date: 2026-12-16
language: zh-CN
version: "研究笔记 01"
---
<!-- layout: cover -->

```component
component: text-image
source: assets/vn-weights-B.svg
caption: 线束的宽度表示四个位置分到的权重。图中数值来自本文的单头算例。
variant: frontispiece
data:
  alt: 四束连线对应缩放后的 1、2、1、4 份权重
```

**读图问题**　如果把分数最高的位置暂时遮住，其余位置各能多读到多少？从这八份权重出发，可以一路推到掩码、多头拼接和存储成本。

<!-- pagebreak -->

<!-- layout: preface -->

<!-- block: {"toc":false} -->
## 摘要

注意力计算中的两个动作常被混在一起。一个动作是决定读哪些位置，另一个动作是取回并混合这些位置携带的值。本文从原始 Transformer 的编码器与解码器出发，将一次跨注意力缩小为可手算的一行，再讨论掩码、多头组合和数值实现。

```component
component: info-block
variant: conclusion
preset: editorial
data:
  title: 缩放保留次序，却改变了读出的内容
  text: 构造四个键后，最高权重从 72.73% 降为 50%。同一组值的加权和随之从 6.36 变成 5。若四个值完全相同，权重再怎么改变也不会影响加权和。
  evidence: 这里检验的是算子的一致性。没有使用真实语料、训练模型或比较下游精度。
```

<!-- toc -->

### 先在纸上算一行

先在图版上找到查询、键和值的来源，再用纸笔复算四个指数项。检查程序实现时，重点核对归一化维度、掩码顺序及有无全被遮蔽的行。每节沿用相同的记号与位置顺序。

```component
component: text-table
variant: standard
preset: academic
caption: 读者可以独立核对的三个量
data:
  headers: [从哪一步开始, 在哪里停下, 应当得到]
  widths: [31, 34, 35]
  rows:
    - [沿图读出 Q 与 K 的来源, 点积矩阵的一行, 每个源位置一个分数]
    - [将点积除以 2, 指数项求和, 总数为 8，第四项占 4]
    - [只让前三个键可见, 将可见权重重新归一化, 输出从 5 降到 2]
```

<!-- pagebreak -->

## 一个词需要哪些上下文

读到“研究员把镜头装到支架上，因为它太重了”时，“它”指哪个物件？单看字面很难判断。如果后面补上一句“手持拍摄会抖”，我们就有了新的线索。对序列模型而言，关键问题是如何让当前位置利用分散在不同位置的信息。

Transformer 将这件事分成两个动作。第一个动作是计算相关程度，第二个动作是从相应位置取回内容。两者分别由键和值承担。分开理解它们，有助于解释为什么一张注意力热图还不足以还原模型的判断。

### 先决定到哪里读

令当前位置发出一个查询（query）。每个可见位置都给出一个键（key）。查询与各键做点积，得到一行分数。在自注意力中，这两种表示由同一串输入经不同矩阵投影而来，所以两个位置即使内容相近，互相给出的分数也未必对称。

### 再决定取回什么

每个键还配有一个值（value）。将分数归一化为若干非负权重，再对值做加权求和，得到这个头在当前位置的输出。多头结构允许不同投影同时工作，随后再把各头的结果组合起来。

```component
component: info-block
variant: finding
preset: rule
data:
  title: 改变权重不一定会改变输出
  text: 如果所有位置的值恰好相同，任何一组和为 1 的权重都返回同一个值。读图时要同时追问，被分配到较高权重的位置究竟提供了什么内容。
```

### 本文的观察范围

下文按 Vaswani 等人 2017 年论文第 3 节的编码器与解码器结构展开。为便于手算，只截取一个头的一行，固定四个可见位置，并暂时关闭随机失活。原文的翻译实验与这里的构造算例应分开理解。

[原论文第 3.2 节与图 2](https://arxiv.org/pdf/1706.03762#page=4)　·　注意力的定义与多头组合。

### 一个可以带到下一页的问题

假设我们只改变“支架”位置的值，保留它的键。此时寻址分数不变，读出的内容却可能改变。若值增加 $\Delta$，对应权重为 $a$，这个头的输出就增加 $a\Delta$。下一页可沿图中两条路径分别找到这两个量。

<!-- pagebreak -->

## 沿两条路径追踪一个查询

源句进入编码器后，得到每个位置的上下文表示。解码器则从已经给出的目标前缀形成查询，经过跨注意力读入源句的信息。两条路径在这里汇合。

```component
component: text-image
source: assets/vn-transformer.svg
caption: 原始 Transformer 的编码与解码路径
id: architecture
preset: plate
data:
  alt: 编码器输出为跨注意力提供键和值，查询来自目标前缀
```

### 把跨注意力展开到一个头

固定解码器的一个位置，令它看到四个源位置。下面从左到右展示同一次读取。前两列给出分数，最后一列才引入值。每个位置都贡献一项。

```component
component: text-image
source: assets/vn-head-flow.svg
caption: 从一行点积到一个输出，按列从左向右读取。
id: head
preset: plate
data:
  alt: 点积经缩放、指数、归一化后得到四个权重，乘值后求和
```

图中省略了各头的拼接与输出投影。第四个值为 8，乘以权重 4/8，贡献为 4。

<!-- pagebreak -->

## 为什么要除以键维度的平方根

设查询有 $m$ 个，键和值各有 $n$ 个。投影后 $Q\in\mathbb{R}^{m\times d_k}$，$K\in\mathbb{R}^{n\times d_k}$，$V\in\mathbb{R}^{n\times d_v}$。每个查询都要和所有可见键比较，所以分数矩阵的形状为 $m\times n$。

$$
S=\frac{QK^\top}{\sqrt{d_k}},\qquad A=\operatorname{softmax}_{\rm row}(S),\qquad Z=AV
$$

### 量纲与方差

先考察一个查询与一个键。在各乘积项相互独立、两个分量独立且各自零均值、单位方差的简化假设下，每一项的方差是 1。相加 $d_k$ 项以后，原始点积的方差随维度增长。

$$
\mathrm{Var}\!\left(\sum_{r=1}^{d_k}q_r k_r\right)=d_k,\qquad
\mathrm{Var}\!\left(\frac{q^\top k}{\sqrt{d_k}}\right)=1
$$

这给出了缩放因子的一个解释。它控制进入指数函数的分数尺度。训练后的投影未必符合独立性假设，所以实际分布仍需测量。

### 从四个分数得到一行概率

取 $d_k=4$，原始点积为 $(0,\ln 4,0,\ln 16)$。除以 2 后，指数项从 $(1,4,1,16)$ 变为 $(1,2,1,4)$。按行归一化，分母是这一行指数项的和。

$$
\alpha_j=\frac{\exp(s_j)}{\sum_{\ell=1}^4\exp(s_\ell)},\qquad
\alpha=\frac{1}{8}(1,2,1,4)
$$

```component
component: text-image
variant: image
preset: plate
source: assets/vn-softmax-bars.svg
caption: 两行总宽相同。色块内为指数项，块宽为每项占该行总和的比例。
data:
  alt: 两行总宽相同。色块内为指数项，块宽为每项占该行总和的比例。
```

再取 $d_v=1$，让四个值依次为 0、2、4 和 8。权重矩阵与值矩阵内侧的维度都是 4，可以直接相乘。

$$
z=\frac{1\cdot0+2\cdot2+1\cdot4+4\cdot8}{8}=5
$$

```component
component: info-block
variant: tip
preset: rule
data:
  title: 复算时先减去行内最大值
  text: 所有分数同时减去相同常数，分子与分母中的公共因子会消去。这能避免对很大的正数直接求指数。
```

**独立构造输入。** 令 $q=(1,0,0,0)$，四个键的第一列依次为 $0,\ln4,0,\ln16$，其余三列全置零。这样就能从向量直接得到本页的点积。把四个键的最后一列同时加 1，分数和输出应当保持不变。

<!-- pagebreak -->

## 第四个位置仍然排在首位

缩放没有改变四个键的相对次序，却改变了它们之间的差距。第四个位置原先独占近四分之三的权重，缩放后恰好占一半。其余三个位置都分到了更多权重。

```component
component: chart-line
variant: bar
preset: analytical
caption: 缩放前后的权重分布
data:
  labels:
    - K1
    - K2
    - K3
    - K4
  unit: "%"
  series:
    - name: 未缩放
      values:
        - 4.55
        - 18.18
        - 4.55
        - 72.73
    - name: 缩放后
      values:
        - 12.5
        - 25
        - 12.5
        - 50
  source: 教学构造，按指数项总和归一化
  focus: 2
  annotation:
    series: 2
    point: 4
    text: 50%
```

```component
component: text-table
caption: 四个位置的权重与变化
variant: grouped
preset: analytical
data:
  headers:
    - 键
    - 点积
    - 原始占比
    - 缩放后占比
    - 变化量
  rows:
    - - K1
      - "0"
      - 4.55
      - 12.5
      - 7.95
    - - K2
      - ln 4
      - 18.18
      - 25
      - 6.82
    - - K3
      - "0"
      - 4.55
      - 12.5
      - 7.95
    - - K4
      - ln 16
      - 72.73
      - 50
      - -22.73
  groups:
    - title: 输入
      span: 2
    - title: 归一化权重
      span: 2
    - title: 缩放后减原值
      span: 1
  numbers:
    - column: 3
      precision: 2
      best: max
      unit: "%"
    - column: 4
      precision: 2
      best: max
      unit: "%"
    - column: 5
      precision: 2
      unit: 百分点
  notes: 各项由未舍入值计算。显示到小数点后两位，各列合计可能略有偏差。
```

### 复核第四个位置

原始分数下，第四项的权重为 $16/22$。缩放后变为 $4/8$，两者相差约 22.73 个百分点。若保留相同的值，未缩放时输出为 $140/22\approx6.36$，缩放后输出为 5。

```component
component: info-block
variant: risk
preset: rule
data:
  title: 只在这组输入中比较
  text: 这些读数来自四个指定点积，未使用训练数据或实测模型。权重更分散是否有利，需要在相同条件下另做任务评估。
```

<!-- pagebreak -->

## 从一行权重到完整模型

训练解码器时，目标序列右移一个位置。第 $i$ 个查询只允许看到当前及较早的输入。在归一化前给未来位置加上负无穷，指数项就变成零。填充位置也要排除。若先归一化再置零，必须重新归一化，否则保留下来的权重和小于 1。

```component
component: algorithm
variant: annotated
preset: academic
caption: 可见集合上的单头读取
data:
  input: 查询 q、键和值的配对、可见下标集合 J、正整数 dₖ
  output: 长度为 dᵥ 的值向量
  complexity: 单查询用时 O(|J| · (dₖ + dᵥ))，暂存分数 O(|J|)
  lines:
    - {text: "assert |J| > 0", comment: "空行交给调用方约定"}
    - {text: "for j ∈ J"}
    - {indent: 1, text: "s[j] ← dot(q, K[j]) / √dₖ"}
    - {text: "m ← max(s)", comment: "只对可见位置求最大值"}
    - {text: "for j ∈ J"}
    - {indent: 1, text: "u[j] ← exp(s[j] − m)"}
    - {text: "return (Σⱼ u[j] V[j]) / (Σⱼ u[j])", focus: true}
```

将前面的单行算例写成矩阵时，Q 为 1 × 4，K 的转置为 4 × 4，A 为 1 × 4，V 为 4 × 1。最终的 Z 为 1 × 1。

### 多头如何合并

第 $r$ 个头有各自的查询、键、值投影。每个头独立得到 $Z_r$，按最后一维拼接，再乘输出矩阵。头数为 $h$ 时，拼接宽度是 $h d_v$。输出投影将其变回模型宽度，才能与残差路径相加。

$$
Y=\operatorname{Concat}(Z_1,\ldots,Z_h)W^O,\qquad
W^O\in\mathbb R^{h d_v\times d_{\rm model}}
$$

### 何时会遇到平方开销

自注意力中 $m=n$。若显式保存每个头的全部分数，单层单样本需要 $h n^2$ 个元素。取 $h=8$、$n=2048$ 和每元素 2 字节，分数一项就有 64 MiB。这个数不含梯度、投影与其他激活。分块计算可以改变临时存储量，因此不能据此预测整机峰值。

若长度增至 4096，头数和精度不变，单存分数就要 256 MiB。若只保留一行与全部键比较，则只需 64 KiB。两种估计的关键区别在于同时驻留多少行。

<!-- pagebreak -->

## 如何判断实现是否可信

让程序先通过有闭式结果的输入。第一组复现 [](#head)，第二组把第四个位置遮去，第三组暴露权重与值顺序错位的风险。三组都固定键维数为 4，先查权重和，再查最终输出。

```component
component: text-table
variant: standard
preset: academic
caption: 可以进入单元检查的三组输入
data:
  widths: [26, 31, 18, 25]
  headers: [改动, 非零权重比, 期望输出, 核对项]
  rows:
    - [全部可见, "1 ∶ 2 ∶ 1 ∶ 4", "5", 缩放与加权]
    - [遮去位置四, "1 ∶ 2 ∶ 1", "2", 重新归一化]
    - [仅交换值一和四, "1 ∶ 2 ∶ 1 ∶ 4", "2", 键值次序]
  notes: 第三行只交换 V 的两行，键的次序不动。若同步置换 K 与 V，输出应保持为 5。
```

### 读数相同不代表机制相同

遮去最后一项后，输出是 $(0+4+4)/4=2$。仅交换两个值时，输出是 $(8+4+4+0)/8=2$。同一读数来自两条不同路径。只看输出会漏掉掩码出错，只看权重会漏掉值的映射错误。

### 结论与适用范围

点积缩放控制分数尺度，逐行归一化负责分配权重，值的内容决定取回什么。测试时应同时观察可见集合、行和与读出值。真实模型还叠加位置编码、前馈层、残差、归一化与训练噪声。这里的单头证据不足以说明某个词对最终预测有多大因果影响。

### 参考资料与复算入口

1. Vaswani 等，[Attention Is All You Need](https://arxiv.org/abs/1706.03762)，NeurIPS 2017。第 3.1 节与图 1 给出总体架构，第 3.2 节及图 2 定义多头注意力和缩放。
2. [论文第 4 页](https://arxiv.org/pdf/1706.03762#page=4)的公式与脚注给出缩放直觉。本文的四组点积、权重图和反例均为独立构造，表中读数可由文内公式复算。

### 留给实现者的一处检查

给所有可见分数同时加上 1000。先减最大值的实现应当给出相同权重。再把所有位置都遮住，确认调用方遵守第 6 节的非空约定。把两次输入、行和与返回值一起记下，便能判断出现的是数值溢出还是空行处理错误。
