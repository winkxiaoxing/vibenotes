<!-- layout: study-front -->
<!-- section: TRANSFORMERS     /     技术报告 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     EMNLP 论文研读　·　图中 32 个查询头分为 8 组 -->
# 分组查询注意力｜能省多少缓存？

让多个查询头共用键和值，能省下多少缓存？在 T5 实测中，速度和任务分数又如何变化？

### GQA

![32 个查询头分为 8 组。每组共用一对键头和值头。](assets/vn-grouped.svg)

<!-- notes: 先看键和值如何共享，再看 T5 结果，最后换成 Llama 结构做容量核算。封面为 32 个查询头的分组示意，并非 T5-XXL 头数。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   EMNLP 论文研读　·　图中 32 个查询头分为 8 组 -->

---

<!-- layout: review-plate -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 结构 -->
<!-- motion: wipe+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     §2，图 2　·　示意固定 8 个查询头 -->
## 共享键和值，保留各自的查询

生成下一个词元时，注意力层要读取前文的键和值。分组查询注意力让同组的查询头读取同一对键值头。

### 8 / 2 / 1

![图 1　固定 8 个查询头，比较三种键值分组。仿 Ainslie 等图 2 重绘。](assets/vn-heads.svg)

| 结构 | 键值头数 | 每组查询头 | KV 元素¹ | 占 MHA |
| --- | ---: | ---: | ---: | ---: |
| MHA | 8 | 1 | 2048 | 100% |
| GQA-4 | 4 | 2 | 1024 | 50% |
| GQA-2 | 2 | 4 | 512 | 25% |
| MQA | 1 | 8 | 256 | 12.5% |

#### ¹ 每头宽度取 128 的算例
一个词元在一层的每组键值需存两份向量，每份 128 个元素。图中 GQA-2 共存 512 个元素。表中另加四组作为中间对照。

#### 哪些层受影响
T5 实验改动解码器的自注意力和交叉注意力，保留编码器自注意力。

<!-- notes: 左图每个编号表示一个查询头，底部深浅两色分别表示键和值。示意图只用于解释分组，实验所用的 GQA-8 有八组。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   §2，图 2　·　示意固定 8 个查询头 -->

---

<!-- layout: review-workflow -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 结构 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     §§2–3.1，图 1、4　·　α 表示相对原预训练步数 -->
## 怎样从多头注意力检查点得到分组模型

将同组的键投影矩阵逐元素取均值，对值投影独立做同样的操作。转换后沿用原预训练设置继续训练。

### α = 0.05

![图 2　用 2 × 2 子块演算均值，数字仅用于展示计算。](assets/vn-pool.svg)

| 阶段 | 保留项 | 发生的变化 |
| --- | ---: | ---: |
| 初始化 | 查询投影 | 分组平均 K、V |
| 续训 | 数据与超参数 | 追加 5% 步数 |
| 微调 | 任务定义 | 选择开发集检查点 |

#### 均值提供起点
T5-Large 在相同续训比例下对照三种初始化。均值池化的开发集均分高于选单个头或随机初始化。

#### 转换本身也有成本
α 为 0.05 时，作者报告约 600 个 TPUv3 芯片日。推理计时使用另一代硬件。

<!-- notes: 公共检查点为 T5.1.1。图中示例将四个头汇成一组，矩阵只截取 2 × 2 子块。图中数字用于演算，不是模型权重。5% 指追加训练步数相对原步数的比值。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   §§2–3.1，图 1、4　·　α 表示相对原预训练步数 -->

---

<!-- layout: review-window -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 实测 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     表 1、§3.1　·　点为原表值，用时比由 1.51 ÷ 0.28 得到 -->
## GQA-8 用时接近 MQA，均分接近 MHA

同为 T5-XXL，GQA-8 每样本每芯片用时 0.28 秒，MHA 为 1.51 秒。七项开发集均分分别为 47.1 和 47.2。

### 5.39×

![图 3　T5 四种配置的计时与开发集均分。纵轴从 45.8 分起。](assets/vn-trade.svg)

| 配置 | 秒¹ | 均分 | 分差² | 用时比² |
| --- | ---: | ---: | ---: | ---: |
| MHA-L | 0.37 | 46.0 | -1.2 | 24.5% |
| MHA | 1.51 | 47.2 | 0.0 | 100.0% |
| MQA | 0.24 | 46.6 | -0.6 | 15.9% |
| GQA-8 | 0.28 | 47.1 | -0.1 | 18.5% |

#### ¹ 每样本每芯片的秒数
在 8 个 TPUv4 上，作者为各模型分别优化并行策略。每芯片取能容纳的最大批量，上限 32。

#### ² 以 MHA-XXL 为参照
GQA-8 用时占参照的 18.5%，开发集均分低 0.1 分。MHA-L 是较小的 Large 模型，规模不同，单列作参照。

<!-- notes: MHA-L 指 T5-Large，另外三种为 XXL。相同规模 MHA 用时除以 GQA-8 用时约 5.39。基于 xprof 的样本计时不等于单用户在线延迟。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   表 1、§3.1　·　点为原表值，用时比由 1.51 ÷ 0.28 得到 -->

---

<!-- layout: review-multiples -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 实测 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     表 1　·　T5-XXL，同一任务沿 MHA → MQA → GQA-8 依次对读　·　非连续训练 -->
## 从 MQA 换到 GQA-8，五项摘要得分均有回升

把所有查询头压到一组后，五个开发集的 ROUGE-1 都低于 MHA。改用八组后，PubMed 回升 0.8 分，超过 MHA 0.2 分。

### +0.2–0.8

```chart
{
  "type": "bar",
  "title": "摘要任务得分",
  "unit": "ROUGE-1",
  "labels": [
    "CNN",
    "arXiv",
    "PubMed",
    "MediaSum",
    "MultiNews"
  ],
  "series": [
    {
      "name": "MHA",
      "values": [
        43.8,
        45.6,
        47.5,
        36.4,
        46.9
      ]
    },
    {
      "name": "MQA",
      "values": [
        43,
        45,
        46.9,
        36.1,
        46.5
      ]
    },
    {
      "name": "GQA-8",
      "values": [
        43.5,
        45.4,
        47.7,
        36.3,
        47.2
      ]
    }
  ],
  "source": "Ainslie 等，表 1"
}
```

#### 摘要输入长度有差别
CNN/Daily Mail 的输入长度设为 512，输出 256。其余四项采用 2,048 输入、512 输出。

#### 再与原始多头配置对照
GQA-8 相比 MHA 两升三降。MultiNews 高 0.3 分，CNN 低 0.3 分。按表中一位小数计算，无法据此判断统计等效。

<!-- notes: 逐列看同一任务，PubMed 增加 0.2 分。表中精度为一位小数，不从尾数差推断统计等效。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   表 1　·　T5-XXL，同一任务沿 MHA → MQA → GQA-8 依次对读　·　非连续训练 -->

---

<!-- layout: review-measures -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 实测 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     表 1、§3.1　·　微调按开发集选检查点，推理使用贪心解码 -->
## 从 MQA 增至八组，翻译和问答的变化方向相反

同为 T5-XXL，GQA-8 每样本每芯片多用 0.04 秒。WMT 低 0.1 BLEU，TriviaQA 高 0.3 F1。两项的分值单位不同。

### 0.04 s

| 注意力 | 规模 | 时间 / s | WMT · BLEU | TriviaQA · F1 |
| --- | ---: | ---: | ---: | ---: |
| MHA | Large | 0.37 | 27.7 | 78.2 |
| MHA | XXL | 1.51 | 28.4 | 81.9 |
| MQA | XXL | 0.24 | 28.5 | 81.3 |
| GQA-8 | XXL | 0.28 | 28.4 | 81.6 |

#### 输入与输出的上限
WMT 为 512 与 256 个词元，TriviaQA 为 2,048 与 32 个词元。表中计时按每颗芯片报告。

#### 检查点如何选取
微调学习率为 0.001，批量 128，随机失活率为 0.1。开发集参与选模，表内差值不能外推为独立测试集收益。

<!-- notes: 同表的秒数是各配置的总体样本计时，没有给每个任务单列速度。TTFT 与逐词延迟均未在此表报告。数值采用 EMNLP 正式发表版。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   表 1、§3.1　·　微调按开发集选检查点，推理使用贪心解码 -->

---

<!-- layout: review-check -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 容量 -->
<!-- motion: fade+objects -->
<!-- citation: Dubey et al.   ·   2024     /     表 3　·　前四行录自 Llama 3.1 架构表，后四行按每元素两字节推算 -->
## 换到 Llama 3.1，三种规模都使用八组键值

架构给出了每层需要保存多少对键值向量。固定词元数后，还要计入层数、每个头的维度、序列条数与数据类型。

### d = 128

| 输入与推算 | 8B | 70B | 405B | 记号与单位 |
| --- | ---: | ---: | ---: | ---: |
| 层数 | 32 | 80 | 126 | L |
| 隐藏宽度 | 4096 | 8192 | 16384 | H |
| 查询头数 | 32 | 64 | 128 | Q |
| KV 头数 | 8 | 8 | 8 | G |
| 单头宽度 d | 128 | 128 | 128 | H ÷ Q |
| 每层每词元 | 4096 | 4096 | 4096 | 2 × G × d × 2 B |
| 全部层每词元 | 128 | 320 | 504 | 4 × L  KiB |
| 单条 8K 容量 | 1 | 2.5 | 3.9375 | GiB，8,192 词元 |

#### 先求单个头的维度
以 70B 为例，8,192 除以 64 得到 128。每个词元在每层保存 8 个键向量和 8 个值向量。

#### 再求每个词元的字节数
单序列按每元素 2 字节，70B 全部 80 层共需 2 × 80 × 8 × 128 × 2，即 320 KiB。

<!-- notes: 这里转向 Dubey 等报告的解码器结构。矩阵中不再使用 T5 的实测数据。KiB、GiB 采用 1024 进制。    Dubey et al. (2024). The Llama 3 Herd of Models. https://arxiv.org/pdf/2407.21783   表 3　·　前四行录自 Llama 3.1 架构表，后四行按每元素两字节推算 -->

---

<!-- layout: review-curve -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 容量 -->
<!-- motion: fade+objects -->
<!-- citation: Dubey et al.   ·   2024     /     表 3　·　按公式推算，B = 1，每元素 2 字节，单位 GiB -->
## 缓存随序列长度线性增加

三种规格都保留八组键值。横轴以 K 为单位（1K = 1,024 个词元），纵轴只计 KV 张量的 GiB 数。每多存 16K，三条线分别增加 2、5 和 7.875 GiB。

### 128K

| 长度 / K | 8B | 70B | 405B |
| --- | ---: | ---: | ---: |
| 8 | 1 | 2.5 | 3.9375 |
| 16 | 2 | 5 | 7.875 |
| 32 | 4 | 10 | 15.75 |
| 48 | 6 | 15 | 23.625 |
| 64 | 8 | 20 | 31.5 |
| 80 | 10 | 25 | 39.375 |
| 96 | 12 | 30 | 47.25 |
| 112 | 14 | 35 | 55.125 |
| 128 | 16 | 40 | 63 |

#### 70B 的 128K 场景
每词元 320 KiB 乘以 131,072 个词元，得到 40 GiB。这里不含模型权重与激活。

#### 同为八组，斜率由层数决定
405B 有 126 层，70B 有 80 层。在相同精度、头数和头宽下，两者的缓存量之比始终为 1.575。这里给的是容量推算。

<!-- notes: KV 字节数等于 2 × 层数 × 序列数 × 词元数 × 键值头数 × 每头维度 × 元素字节数。按 2 的 30 次方折算为 GiB。    Dubey et al. (2024). The Llama 3 Herd of Models. https://arxiv.org/pdf/2407.21783   表 3　·　按公式推算，B = 1，每元素 2 字节，单位 GiB -->

---

<!-- layout: review-difference -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 容量 -->
<!-- motion: fade+objects -->
<!-- citation: Dubey et al.   ·   2024     /     表 3　·　70B 结构的反事实容量对照，横轴为缓存词元数 -->
## 若每个查询头独占键值，缓存需原来的八倍

保持 80 层、头宽 128、每元素 2 字节。A 和 B 分别假设每头独占或全部共享，C 为实际的八组结构。三者均按同一公式推算。

### 8×

```chart
{
  "type": "bar",
  "title": "70B 单序列键值缓存",
  "unit": "GiB",
  "labels": [
    "8K",
    "32K",
    "64K",
    "128K"
  ],
  "series": [
    {
      "name": "64 头假设",
      "values": [
        20,
        80,
        160,
        320
      ]
    },
    {
      "name": "1 头假设",
      "values": [
        0.3125,
        1.25,
        2.5,
        5
      ]
    },
    {
      "name": "8 头配置",
      "values": [
        2.5,
        10,
        20,
        40
      ]
    }
  ],
  "source": "Dubey 等，表 3，按配置计算"
}
```

#### 在 128K 读数处
64 头假设需要 320 GiB，8 头配置需要 40 GiB。少存的 280 GiB 仅指键值。

#### 共享到一个头会怎样
128K 下单头只需 5 GiB，比八组结构少 35 GiB。差额未计跨卡复制、分块与分配器开销，也无法推断模型质量。

<!-- notes: 容量比与速度比含义不同。即使键值减少到八分之一，也不能把线上延迟按八分之一估计。    Dubey et al. (2024). The Llama 3 Herd of Models. https://arxiv.org/pdf/2407.21783   表 3　·　70B 结构的反事实容量对照，横轴为缓存词元数 -->

---

<!-- layout: review-spread -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 容量 -->
<!-- motion: fade+objects -->
<!-- citation: Dubey et al.   ·   2024     /     表 3　·　70B，缓存按 GiB 计，位置对按百万计　·　各序列独立，预填充按因果掩码换算 -->
## 同占 40 GiB，长序列的可见位置对约为四倍

一条 128K 和四条 32K 都有 131,072 个词元。但在提示预填充时，词元只能看本条序列的前缀。长序列中可见的位置对约为短序列组的四倍。

### ≈ 4×

![图 4　色块表示序列内可见区域。两图的行列范围均为 128K。](assets/vn-prefill.svg)

| 长度 | 条数 | 总词元 | 2 B | 1 B | 位置对 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 8K | 1 | 8192 | 2.5 | 1.25 | 33.6 |
| 8K | 4 | 32768 | 10 | 5 | 134.2 |
| 32K | 1 | 32768 | 10 | 5 | 536.9 |
| 32K | 4 | 131072 | 40 | 20 | 2147.5 |
| 128K | 1 | 131072 | 40 | 20 | 8590.0 |
| 128K | 4 | 524288 | 160 | 80 | 34360.0 |

#### 缓存由总词元数决定
每元素两字节时，每词元占 320 KiB。改成一字节，两种组合都从 40 降至 20 GiB。表中未计量化元数据。

#### 位置对按单层单头计
每条长度为 L，自身也可见，共 L(L+1)/2 对。四条短序列各算一次再相加。这个比例不能直接换算为用时。

<!-- notes: 两字节与一字节仅指 KV 元素。容量为 2 × 80 × 8 × 128 × 词元总数 × 字节数，忽略分配器、权重和工作区。因果位置对数按 B × L × (L + 1) ÷ 2 计算。一条 128K 为 8,590,000,128 对，四条 32K 为 2,147,549,184 对。图按块示意可见区域，精确数值见表。    Dubey et al. (2024). The Llama 3 Herd of Models. https://arxiv.org/pdf/2407.21783   表 3　·　70B，缓存按 GiB 计，位置对按百万计　·　各序列独立，预填充按因果掩码换算 -->

---

<!-- layout: review-verdict -->
<!-- section: GQA    /    解码与显存 -->
<!-- chapter: 验证 -->
<!-- motion: fade+objects -->
<!-- citation: Ainslie et al.   ·   EMNLP 2023     /     表 1 与 Dubey 等表 3　·　后两项为部署前建议 -->
## 从论文计时到在线服务，还要测哪两项？

T5 给出了实测的性能取舍，Llama 提供了估算缓存的结构参数。服务选择还需要对应硬件、并发与请求长度的测量。

### TTFT / TPOT

| 问题 | 比较条件 | 现有读数或指标 | 适用范围 |
| --- | ---: | ---: | ---: |
| 样本计时 | T5-XXL，TPUv4 | 1.51 秒与 0.28 秒 | 贪心解码，批量分别调优 |
| 缓存容量 | 70B，单序列 128K | 8 个 KV 头为 40 GiB | 只计两字节的键值张量 |
| 首词延迟 | 固定到达率与输入长度 | TTFT 中位数和第 95 分位 | 计入排队及预填充 |
| 逐词延迟 | 同步记录并发与输出长度 | TPOT 与每秒输出词元数 | 区分延迟和总吞吐 |

#### 对照试验
在同一硬件与精度下回放相同请求。按输入长度分层，并保留每一层的请求数。

#### 接受条件
预先确定任务分数下限与延迟预算。只有两项都满足，容量优势才支持部署决策。

<!-- notes: TTFT 为请求到首词元所需时间，TPOT 是首词元之后的平均逐词元时间，需明确排除只生成一个词元的样本。容量依据 Dubey 等报告 https://arxiv.org/pdf/2407.21783 。    Ainslie et al. (EMNLP 2023). GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints. https://aclanthology.org/2023.emnlp-main.298.pdf   表 1 与 Dubey 等表 3　·　后两项为部署前建议 -->
