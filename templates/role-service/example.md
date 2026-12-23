<!-- layout: study-front -->
<!-- section: 检索评测工程师     /     DPR 基准复核 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 1–4 -->
# 检索评测工程师｜阶段述职汇报

五组测试中，两组的首选方法随指标改变。保留三种候选方法，逐题核对段落命中与最终答案。

### DPR

![问题与段落的空间关系示意。点的位置不代表检索实验。](assets/vn-index.svg)

<!-- notes: 本报告的交付物是公开结果的复核表和迁移试验设计。模型训练、检索和阅读器实验出自 Karpukhin 等。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 1–4 -->

---

<!-- layout: review-brief -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 职责 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     本期工作底稿　·　表 1、2、4 与检索工作日志，模型实验归论文作者 -->
## 三张核查表支撑检索选型

按样本、候选深度与方法排序逐层核对 DPR 基准结果。列出两组指标分歧与离线回放方案，线上流量效果仍待实测。

### 3 份

| 职责 | 复核操作 | 本期交付 | 评审用途 |
| --- | ---: | ---: | ---: |
| 样本核对 | 核查五组数据的四列题数 | 训练筛选表 | 分清训练与测试分母 |
| 检索评估 | 对齐两个截断点的 20 个值 | 候选深度表 | 划定需回放的深度 |
| 选型建议 | 核对三种方法的最终答案 | 方法排序表 | 定位两组排序分歧 |
| 协作事项 | 列出逐题数据的必要字段 | 待取回实测记录 | 交由时延复核 |

#### 选型建议
保留 BM25，加入 DPR 与融合检索做并行对照。五组测试里有两组按命中率和答案准确率会选出不同方法。

#### 未验证的部分
交付表可从论文逐行重算。线上答对多少、是否拖慢响应，要等目标请求的逐题预测和时延记录。

<!-- notes: 三张核查表对应本套资料中的样本、检索与方法排序记录。Karpukhin 等负责模型训练、索引与原始测评。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   本期工作底稿　·　表 1、2、4 与检索工作日志，模型实验归论文作者 -->

---

<!-- layout: review-plate -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 职责 -->
<!-- motion: wipe+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     §§3–4，表 1　·　语料规模按切分后的段落计 -->
## 检索命中与最终答对分开验收

问题与文档分别编码，向量内积决定候选顺序。即使正确段落排进前列，阅读器也可能从中抽出错误的词。

### 21.0 M

![图 1　保留率为筛选后的训练题数除以原训练题数。](assets/vn-dual.svg)

| 任务 | 原训练题 | 保留题 | 开发题 | 测试题 |
| --- | ---: | ---: | ---: | ---: |
| NQ | 79,168 | 58,880 | 8,757 | 3,610 |
| TriviaQA | 78,785 | 60,413 | 8,837 | 11,313 |
| WQ | 3,417 | 2,474 | 361 | 2,032 |
| TREC | 1,353 | 1,125 | 133 | 694 |
| SQuAD | 78,713 | 70,096 | 8,886 | 10,570 |

#### 固定索引版本
语料切成不重叠的 100 词段。筛选发生在训练集，例如 NQ 去掉 20,288 题，不能把它们计为测试时漏检。

#### 以问题为分母
Natural Questions（NQ）测试集共 3,610 题。前 k 段出现答案算命中，每题最多计一次。最终回答另算精确匹配率。

<!-- notes: 完整评测还要记录检索器、阅读器、测试集版本和答案规范化规则。图中 Q 与 P 各自为独立的 BERT 编码器。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   §§3–4，表 1　·　语料规模按切分后的段落计 -->

---

<!-- layout: review-pairs -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 段落命中 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 2　·　测试集 Top-20，DPR 采用 Single 训练 -->
## 换用 DPR，五个测试集里有四个提高

Top-20 命中率按问题计算。前二十个候选段落中只要有一个含答案，该问题就记作命中。

### +19.3 pp

| 数据集 | BM25 | DPR |
| --- | ---: | ---: |
| NQ | 59.1 | 78.4 |
| TriviaQA | 66.9 | 79.4 |
| WQ | 55.0 | 73.2 |
| TREC | 70.9 | 79.8 |
| SQuAD | 68.8 | 63.2 |

#### 增幅最大的是 NQ
从 59.1% 到 78.4%。WebQuestions（WQ）也提高了 18.2 个百分点。

#### SQuAD 方向相反
BM25 达到 68.8%，DPR 为 63.2%。用一个跨任务平均数会掩盖这 5.6 个百分点的下降。

<!-- notes: 各行 DPR 只用相应任务训练。BM25 使用 Lucene，论文参数为 b = 0.4、k1 = 0.9。pp 表示百分点。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 2　·　测试集 Top-20，DPR 采用 Single 训练 -->

---

<!-- layout: review-profile -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 段落命中 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 2　·　Single，前 20 与前 100 个候选段落 -->
## 候选数增加到五倍，NQ 命中率提高七个百分点

把截断点从第 20 名移到第 100 名。NQ 上 DPR 多覆盖 7.0% 的问题，BM25 多覆盖 14.6%。新增命中来自第 21 至第 100 位的段落。

### 20 → 100

```chart
{
  "type": "bar",
  "title": "段落命中率",
  "unit": "%",
  "labels": [
    "NQ",
    "TriviaQA",
    "WQ",
    "TREC",
    "SQuAD"
  ],
  "series": [
    {
      "name": "BM25 · 20",
      "values": [
        59.1,
        66.9,
        55,
        70.9,
        68.8
      ]
    },
    {
      "name": "BM25 · 100",
      "values": [
        73.7,
        76.7,
        71.1,
        84.1,
        80
      ]
    },
    {
      "name": "DPR · 20",
      "values": [
        78.4,
        79.4,
        73.2,
        79.8,
        63.2
      ]
    },
    {
      "name": "DPR · 100",
      "values": [
        85.4,
        85,
        81.4,
        89.1,
        77.2
      ]
    }
  ],
  "source": "Karpukhin 等，EMNLP 2020"
}
```

#### SQuAD 对候选数更敏感
从 63.2% 到 77.2%，增加 14.0 个百分点。在前 100 名，BM25 仍以 80.0% 领先。

#### 新增命中与阅读开销分列
除 SQuAD 外，扩大候选集对 BM25 的增益更大。能否据此节省成本，还取决于阅读器实际检查的段落数与耗时。

<!-- notes: 前一页沿同一行更换方法，本页保持方法不变只改变截断点。增加候选数不代表阅读时间必然按相同比例增加。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 2　·　Single，前 20 与前 100 个候选段落 -->

---

<!-- layout: review-wings -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 融合 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     §5.1，表 2　·　单任务 DPR 与 BM25 线性融合　·　按相同候选深度比较 -->
## 融合检索在 TREC 和 SQuAD 上更有利

分别取 BM25 与 DPR 的前 2,000 个段落，合并去重。用 BM25 得分加 1.1 倍向量内积重新排序。

### λ = 1.1

| 测试集 | 前 20 · DPR | 前 20 · 融合 | 前 100 · DPR | 前 100 · 融合 |
| --- | ---: | ---: | ---: | ---: |
| NQ | 78.4 | 76.6 | 85.4 | 83.8 |
| TriviaQA | 79.4 | 79.8 | 85.0 | 84.5 |
| WQ | 73.2 | 71.0 | 81.4 | 80.5 |
| TREC | 79.8 | 85.2 | 89.1 | 92.7 |
| SQuAD | 63.2 | 71.5 | 77.2 | 81.3 |

#### 前 20 段里的增幅更大
SQuAD 在两个深度分别提高 8.3 和 4.1 个百分点。TREC 对应提高 5.4 和 3.6 个百分点。两项都值得保留融合组做回放。

#### TriviaQA 的差值跨过零线
前 20 段时，融合多覆盖 0.4 个百分点。扩大到 100 段后，融合少覆盖 0.5 个百分点。迁移时应把权重和截断深度一起重新选择。

<!-- notes: 作者认为 SQuAD 标注者读过文章再提问，问题与原文的词汇重叠可能较多。这是待验证的解释。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   §5.1，表 2　·　单任务 DPR 与 BM25 线性融合　·　按相同候选深度比较 -->

---

<!-- layout: review-measures -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 训练 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 3　·　Natural Questions 开发集，Top-5、Top-20、Top-100 为命中率（%） -->
## 同一批次加入难负例，比单纯扩大批次更有效吗？

批内训练会把其他问题的正段落当作当前问题的负例。BM25 还能提供词面相似却不含答案的片段。

### +6.5 pp

| 批内负例 | 难负例 / 问 | Top-5 | Top-20 | Top-100 |
| --- | ---: | ---: | ---: | ---: |
| 7 | 0 | 51.1 | 69.1 | 80.8 |
| 31 | 0 | 52.1 | 70.8 | 82.1 |
| 127 | 0 | 55.8 | 73.0 | 83.1 |
| 31 + 32 | 1 | 65.0 | 77.3 | 84.4 |
| 31 + 64 | 2 | 64.5 | 76.4 | 84.0 |
| 127 + 128 | 1 | 65.8 | 78.0 | 84.9 |

#### 32 个问题一批
Top-20 从 70.8% 到 77.3%。每题加入一个难负例，全批共享，因此每题增加 32 个候选负例。

#### 再加一个并未继续改善
同批每题加两个时为 76.4%。仅把普通批内负例从 31 个增至 127 个，结果为 73.0%。

<!-- notes: 所有读数来自开发集。31 + 32 指其他 31 个问题的正段落，加上全批贡献的 32 个 BM25 负段落。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 3　·　Natural Questions 开发集，Top-5、Top-20、Top-100 为命中率（%） -->

---

<!-- layout: review-heat -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 最终答案 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 2、4　·　Single 设置，差值均按 DPR 减 BM25 计算 -->
## TREC 命中率与答案匹配率的增幅相差 7.9 个百分点

前两列比较候选段落命中率，第三列比较答案精确匹配率（EM）。TREC 的前 20 段命中率提高 8.9 个百分点，EM 只提高 1.0 个百分点。

### Δ EM

| 数据集 | Top-20 | Top-100 | 答案 EM |
| --- | ---: | ---: | ---: |
| NQ | 19.3 | 11.7 | 8.9 |
| TriviaQA | 12.5 | 8.3 | 4.4 |
| WQ | 18.2 | 10.3 | 4.7 |
| TREC | 8.9 | 5.0 | 1.0 |
| SQuAD | -5.6 | -2.8 | -8.3 |

#### 最明显的落差
WQ 的 Top-20 增加 18.2 个百分点，EM 只增加 4.7 个百分点。

#### 不能按列相除
阅读器的候选深度在开发集上选择。两列差值的比值不能当作阅读器的转化率。

<!-- notes: 表 2 给出含答案片段的命中率，表 4 给出规范化后的答案精确匹配率。缺少逐题预测时无法计算哪类新增命中导致最终答对。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 2、4　·　Single 设置，差值均按 DPR 减 BM25 计算 -->

---

<!-- layout: review-difference -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 最终答案 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     §6，表 4　·　端到端精确匹配率，Multi 不使用 SQuAD 训练数据 -->
## 多任务训练后，TREC 的答案匹配率接近翻倍

同为 DPR 问答管线，改用多个数据集训练，TREC 的 EM 从 25.9% 增至 49.4%。这里的变化还涉及阅读器训练。

### +23.5 pp

```chart
{
  "type": "bar",
  "title": "端到端答案精确匹配率",
  "unit": "%",
  "labels": [
    "NQ",
    "TriviaQA",
    "WQ",
    "TREC",
    "SQuAD"
  ],
  "series": [
    {
      "name": "BM25",
      "values": [
        32.6,
        52.4,
        29.9,
        24.9,
        38.1
      ]
    },
    {
      "name": "融合",
      "values": [
        39,
        57,
        35.2,
        28,
        36.7
      ]
    },
    {
      "name": "DPR 单项",
      "values": [
        41.5,
        56.8,
        34.6,
        25.9,
        29.8
      ]
    },
    {
      "name": "DPR 多项",
      "values": [
        41.5,
        56.8,
        42.4,
        49.4,
        24.1
      ]
    }
  ],
  "source": "Karpukhin 等，EMNLP 2020"
}
```

#### 用哪组作对照
TREC 上多任务版比单任务高 23.5 个百分点，比融合高 21.4 个百分点。NQ 的两个 DPR 版本都得 41.5%。

#### 为什么单列 SQuAD
合并训练只含前四组数据。SQuAD 未进入训练集，多任务结果比 BM25 低 14.0 个百分点。WQ 与 TREC 的阅读器也经过迁移。

<!-- notes: NQ 与 TriviaQA 在表中精度下持平。TREC 的大幅提升属于整个问答管线，不能全部归因于向量检索。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   §6，表 4　·　端到端精确匹配率，Multi 不使用 SQuAD 训练数据 -->

---

<!-- layout: review-check -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 最终答案 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     表 2、表 4　·　只在 BM25、Single DPR 与两者融合之间比较，EM 单位为 % -->
## 五组测试中，两组的首选方法发生变化

先按 Top-20 排序。再用最终答案 EM 核对后，WQ 和 SQuAD 的第一名都变了。末列给出同一测试集中最高 EM 与按命中率选出的方案之差。

### 2 / 5

| 数据集 | 命中第一 | EM 第一 | 两者的 EM | 相差 / pp |
| --- | ---: | ---: | ---: | ---: |
| NQ | DPR | DPR | 41.5 / 41.5 | 0.0 |
| TriviaQA | 融合 | 融合 | 57.0 / 57.0 | 0.0 |
| WQ | DPR | 融合 | 34.6 / 35.2 | 0.6 |
| TREC | 融合 | 融合 | 28.0 / 28.0 | 0.0 |
| SQuAD | 融合 | BM25 | 36.7 / 38.1 | 1.4 |

#### WQ 应保留哪组对照
DPR 的命中率为 73.2%，比融合高 2.2 个百分点。最终答案 EM 则由融合以 35.2% 领先。

#### 这次如何修正选型表
SQuAD 的最高命中来自融合，答案 EM 却比 BM25 低 1.4 个百分点。因此要单列答案质量。

<!-- notes: 这是对已发表表格的事后核查。在同一测试集上挑最高值会产生选择偏差。两处排序差异都未做显著性检验，不能声称新策略一定更好。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   表 2、表 4　·　只在 BM25、Single DPR 与两者融合之间比较，EM 单位为 % -->

---

<!-- layout: review-mirror -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 交付 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     综合表 2–4　·　以下为迁移评审建议 -->
## 哪些请求应当保留词面检索？

公开基准显示，任务不同会改变方法排序。迁移前应按问题和来源分层，单独检验词面重合、候选深度与融合权重。

### BM25 + DPR

| 复核对象 | 论文观察 | 工作假设 | 需补证据 |
| --- | ---: | ---: | ---: |
| 精确术语 | SQuAD 更偏向 BM25 | 专名可能依赖词面重合 | 按专名和别名分层 |
| 自然问句 | NQ 上 DPR 占优 | 改写影响词面匹配 | 人工配对同义问句 |
| 候选深度 | 命中随 k 增加 | 多读段落可能拖慢响应 | 记录端到端时延分布 |
| 混合打分 | 权重来自开发集 | 固定系数未必能迁移 | 留出独立评测集 |

#### 优先抽查分歧题
对同一题保留两种方法各自的前二十段，标记错在召回、排序还是答案抽取。

#### 避免提前看测试结果
用开发集选权重和阅读深度，测试集只用于冻结配置后的比较。

<!-- notes: 这四个判断是面向产品迁移的工作假设，不能将它们写成线上实验结论。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   综合表 2–4　·　以下为迁移评审建议 -->

---

<!-- layout: review-handoff -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 交付 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     复核方案　·　依据 §5 与 §6 设计，尚未做本地部署评测 -->
## 下一轮回放还要收集三类原始记录

评审依据应覆盖未命中的问题、召回成功但答错的问题以及各阶段耗时。只有聚合得分，无法定位下一步该改哪一环。

### Top-k / EM

| 阶段 | 交付物 | 负责岗位 | 核查办法 | 退回条件 |
| --- | ---: | ---: | ---: | ---: |
| 建库 | 索引清单 | 数据工程 | 校验语料版本和切分 | 段落编号不稳定 |
| 离线对照 | 逐题排名与答案 | 检索评测 | 按题号重算命中率和 EM | 测试集参与调参 |
| 受控回放 | 时延与错误清单 | 服务工程 | 同负载比较两种配置 | 长尾问题缺少样本 |

#### 本次能给出的建议
将 BM25、DPR 与两者融合纳入同一组候选，不预设所有问题共用一个检索器。

#### 何时作出选择
取得目标语料逐题结果后，同时检查答案质量与延迟约束，再决定是否替换现有系统。

<!-- notes: 本页列出执行阶段与角色，并未声称这些部署步骤已经完成。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   复核方案　·　依据 §5 与 §6 设计，尚未做本地部署评测 -->

---

<!-- layout: review-verdict -->
<!-- section: 检索评测    /    述职汇报 -->
<!-- chapter: 复盘 -->
<!-- motion: fade+objects -->
<!-- citation: Karpukhin et al.   ·   EMNLP 2020     /     复盘与资源申请　·　改动针对评测流程，本期没有线上增益数据 -->
## 配对回放需要四类逐题记录

汇总表无法回答哪些问题因召回改变而答对。配对回放需要保留相同的题号和阅读器设置，按下表分别核查检索、抽取、时延和样本重叠。

### 下一阶段

| 目前缺口 | 回放所需材料 | 复核方法 | 交付标准 |
| --- | ---: | ---: | ---: |
| 召回分歧 | 检索 · 候选编号与排序 | 同题比较两套前 20 名 | 能还原命中差值 |
| 抽取分歧 | 阅读 · 文段与预测答案 | 逐题归因到检索或阅读 | 保留无法判定项 |
| 上线代价 | 平台 · 同负载用时 | 按请求长度分层统计 | 给出中位数与 P95 |
| 样本偏差 | 数据 · 独立测试集 | 复查调参与测试的交集 | 交集为空再验收 |

#### 选型顺序
只按检索命中排序会掩盖答案质量的差异。先定义任务的决策指标，再选辅助指标。

#### 回放前提
需要去标识的配对回放集和阅读器输出。在两类记录齐备前，无法据此决定替换。

<!-- notes: 复核结果指出两处排序不一致并将目标任务的最终判分纳入交付要求。    Karpukhin et al. (EMNLP 2020). Dense Passage Retrieval for Open-Domain Question Answering. https://aclanthology.org/2020.emnlp-main.550.pdf   复盘与资源申请　·　改动针对评测流程，本期没有线上增益数据 -->
