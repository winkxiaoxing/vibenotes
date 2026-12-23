<!-- layout: study-front -->
<!-- section: 语料质量审核员     /     FineWeb-Edu -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     FineWeb-Edu　·　§4 与附录 F -->
# 语料质量审核｜岗位述职汇报

对照五项过滤规则和七个领域的结果，重复行阈值有两种写法。建议先抽检临界样本，再决定是否采用。

### 1.3 trillion

![用错落的纸页表示网页语料。条带长度不代表数据量。](assets/vn-folio.svg)

<!-- notes: 数据团队需要说明保留哪些文本、为什么这样筛，以及被筛掉的领域是否仍有代表性。以下数字来自论文首发版本所述语料规模。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   FineWeb-Edu　·　§4 与附录 F -->

---

<!-- layout: review-directory -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 岗位职责 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     语料筛选复核记录　·　依据论文 §3.6、§4 与附录 E、F 制表 -->
## 两张核查表和一组临界值算例

FineWeb-Edu 的教育筛选方法能否迁移到另一批语料？对照论文、附表和公开实现，从阈值、标签质量和领域覆盖三个角度复核。

### 5 项

| 岗位任务 | 核查材料 | 完成情况 | 对发布的影响 |
| --- | ---: | ---: | ---: |
| 核对过滤规则 | 五项规则清单 | 逐行核查阈值和用量 | 记录两处口径差异 |
| 检查临界值 | 五个比例算例 | 对照论文和实现 | 暂缓照抄阈值 |
| 核查领域偏移 | 七个领域差值表 | 四项降低、三项升高 | 单列书籍与网页 |
| 复评教育标签 | 人工复评方案 | 尚无独立人工标注 | 保留抽检环节 |

#### 本期的处理意见
先在固定版本上对边界样本抽检，暂缓把机器打分当作教师认可率。即使知识问答提高，部分领域的拟合仍会下降。

#### 证据范围
本次整理论文读数和筛选条件。网页标注、分类器训练和下游任务评测由原论文团队完成。

<!-- notes: 规则清单见附录 E.4 表 2 节选，领域差值由表 3 换算，边界算例见临界值表。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   语料筛选复核记录　·　依据论文 §3.6、§4 与附录 E、F 制表 -->

---

<!-- layout: review-steps -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 规则复核 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     §§2–4，附录 E.3　·　全量筛选用量按 H100 GPU 小时计 -->
## 按快照去重后，再给网页的教育价值打分

FineWeb 汇集 96 个 Common Crawl 快照。作者在各快照内做 MinHash 去重，随后才对留下的网页进行教育价值筛选。

### 96

| 环节 | 处理 | 操作对象 | 读数 | 条件 | 需要区分 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 01 | 网页抽取 | Common Crawl 网页归档 | 96 个快照 | 逐页提取正文 | 同一站点可多次出现 |
| 02 | 清洗与去重 | FineWeb 原始语料 | 15 万亿词元 | 各快照内做 MinHash | 跨快照仍可能重复 |
| 03 | 教育打分 | 对保留网页运行回归器 | 6,000 H100 卡时 | 用 41 万条样本拟合 | 卡时只计全量推理 |
| 04 | 阈值筛选 | FineWeb-Edu 英文子集 | 1.3 万亿词元 | 0–5 分，取整后至少 3 分 | 验证集 F1 为 82% |

<!-- notes: 这里的 6,000 指分类器在整个 FineWeb 上的推理成本。Llama-3-70B-Instruct 给 46 万条抽样文本打分，其中 41 万条用于拟合线性回归器。F1 以这些合成标注为参照，无法直接代表人工评价或下游任务准确率。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   §§2–4，附录 E.3　·　全量筛选用量按 H100 GPU 小时计 -->

---

<!-- layout: review-measures -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 规则复核 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     附录 E.4，表 2　·　不同过滤规则的独立试验，选列五项 -->
## 重复行规则会移除多少文本？

按文档分别应用候选规则，比较移除的词元比例与训练后的汇总准确率。行间可能剔除同一份文档，移除比例不能相加。

### 12.47%

| 保留条件 | 阈值 | 准确率 % | 移除 % |
| --- | ---: | ---: | ---: |
| 标点结尾行 | ≥ 12% | 42.85 | 10.14 |
| 重复行字符 | ≤ 1% | 42.78 | 12.47 |
| 短行占比 | ≤ 67% | 42.65 | 3.37 |
| 每行均词数 | ≥ 7 | 42.56 | 2.32 |
| 每行均词数 | ≥ 9 | 42.27 | 4.47 |

#### 重复如何计量
附录表 2 写的是重复行字符占比不超过 1% 时保留，移除词元占 12.47%。正文对阈值另有写法。

#### 收紧规则的反例
行均词数从至少 7 调到至少 9，移除比例从 2.32% 升至 4.47%，汇总准确率却下降 0.29 个百分点。

<!-- notes: 这些是候选规则的消融结果，不能当作最终数据管线中连续各步的留存漏斗。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   附录 E.4，表 2　·　不同过滤规则的独立试验，选列五项 -->

---

<!-- layout: review-check -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 规则复核 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     §3.6 与附录表 2　·　DataTrove v0.6.0，第 17、42–45 行，单规则推演 -->
## 同一条过滤规则出现两个阈值

重复行字符占比在正文中达到 10% 才剔除，附表则只保留不超过 1% 的文档。按两处写法和公开实现分别代入五个比例，其他过滤条件保持通过。

### 1% / 10%

| 字符占比 | 论文正文 | 附录表 2 | 公开默认值 | 判断 |
| --- | ---: | ---: | ---: | ---: |
| 0.99% | 保留 | 保留 | 保留 | 三者一致 |
| 1.00% | 保留 | 保留 | 保留 | 三者一致 |
| 1.01% | 保留 | 剔除 | 剔除 | 正文与表不符 |
| 5.00% | 保留 | 剔除 | 剔除 | 正文与表不符 |
| 10.00% | 剔除 | 剔除 | 剔除 | 三者一致 |

#### 记录阈值差异
DataTrove v0.6.0 默认阈值为 0.01，严格大于才剔除。五个算例中有两个落在规则分歧区间。

#### 还缺什么材料
代码默认值无法证明论文实验时的配置。复现时还需补充提交版本、启动参数和当时的移除日志。

<!-- notes: 附表与正文都写了 12.47% 的移除比例，但条件不同。算例不代表网页频率。另一处是短行规则移除量，正文 3.73%，表 2 阈值 0.67 对应 3.37%。    Hugging Face (v0.6.0). DataTrove · FineWebQualityFilter. https://raw.githubusercontent.com/huggingface/datatrove/v0.6.0/src/datatrove/pipeline/filters/fineweb_quality_filter.py    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   §3.6 与附录表 2　·　DataTrove v0.6.0，第 17、42–45 行，单规则推演 -->

---

<!-- layout: review-window -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 教育打分 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     §4 与附录 F.1–F.2　·　验证集标签由 Llama 3 生成 -->
## 82% 的 F1 衡量模型对机器标注的拟合

从一个快照随机抽取 46 万个网页，用 Llama-3-70B-Instruct 打 0 至 5 分。提示侧重小学和初中阶段的知识。

### F1 = 82%

![图 1　FineWeb-Edu 对网页教育价值的筛选阈值。](assets/vn-quality.svg)

| 环节 | 样本或词元 | 核对依据 |
| --- | ---: | ---: |
| 机器打分 | 460,000 页 | Llama 3 · 70B |
| 拟合 | 410,000 页 | 只更新回归头 |
| 验证 | 50,000 页 | 按 F1 选择检查点 |
| 全库运行 | 15T 词元 | 6,000 H100 卡时 |
| 保留语料 | 1.3T 词元 | 取整后 ≥ 3 分 |

#### 哪些参数参与训练
冻结 Snowflake-arctic-embed-m 的嵌入和编码器。按词元量估算，筛选后保留原语料的约 8.7%。

#### 没有回答的问题
验证集沿用机器打分。要评估与教师判断的一致性，仍需独立的人工标注样本。

<!-- notes: 标注来自 CC-MAIN-2024-10。阈值的选择还用了 1.71B 模型的 28B 词元试验，见附录图 17。教育价值是由这套提示定义的。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   §4 与附录 F.1–F.2　·　验证集标签由 Llama 3 生成 -->

---

<!-- layout: review-multiples -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 下游表现 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     §4、图 10　·　HuggingFaceFW 公开曲线末点　·　约 350B 训练词元，各项取 acc_norm -->
## 教育筛选后，八项测试中五升三降

取三个语料版本在同一训练步的读数。FineWeb-Edu 相比 FineWeb，ARC 提高 11.35 个百分点，HellaSwag 下降 3.00 个百分点。

### 5 ↑   3 ↓

```chart
{
  "type": "bar",
  "title": "末次检查点的归一化准确率",
  "unit": "%",
  "labels": [
    "MMLU",
    "ARC",
    "OBQA",
    "PIQA",
    "WinoG",
    "SIQA",
    "CSQA",
    "HSwag"
  ],
  "series": [
    {
      "name": "C4",
      "values": [
        31.62,
        44.35,
        37.2,
        77.1,
        56.1,
        40.1,
        36.8,
        63.9
      ]
    },
    {
      "name": "FineWeb",
      "values": [
        32.97,
        46,
        39.6,
        76.1,
        56.4,
        41.4,
        36.8,
        62.7
      ]
    },
    {
      "name": "FW-Edu",
      "values": [
        37.45,
        57.35,
        41.8,
        76.9,
        57.8,
        40.4,
        36.2,
        59.7
      ]
    }
  ],
  "source": "HuggingFaceFW，edu_ablations，350.224384B"
}
```

#### 同一基准，换一条参照线
ARC 上，C4 到 FineWeb 只差 1.65 个百分点。换用教育筛选语料后，得分从 46.00% 升至 57.35%。这是八项中最大的升幅。

#### 哪些任务需要回查
HellaSwag、SIQA 和 CommonsenseQA 都有回落。下轮抽检要保留常识与日常情境样本，单看知识题会漏掉这三项变化。

<!-- notes: 三组均取 1.71B 模型末次检查点（350.224384B 训练词元）。与论文正文的取整摘要相比，本页用公开 JSON 各任务的末点，不作窗口平滑。先将 acc_norm 换成百分数保留两位，再计算相邻差值。OBQA、WinoG、CSQA、HSwag 分别为 OpenBookQA、WinoGrande、CommonsenseQA、HellaSwag。上升和下降仅按观测方向计数。    HuggingFaceFW (2024). FineWeb · Educational filtering ablations. https://huggingface.co/spaces/HuggingFaceFW/blogpost-fineweb-v1/tree/main/assets/data/plots/edu_ablations    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   §4、图 10　·　HuggingFaceFW 公开曲线末点　·　约 350B 训练词元，各项取 acc_norm -->

---

<!-- layout: review-range -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 领域偏移 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     附录 F.4，表 3　·　Paloma 的 RedPajama 七个领域，差值为 Edu 减原版 -->
## 学术论文更易预测，书籍与网页更难预测

用同一领域的留出文本比较困惑度（PPL），数值越小表示对该领域的拟合越好。七个领域中有四个下降，三个上升。

### PPL ↓

| 领域 | FineWeb | Edu |
| --- | ---: | ---: |
| arXiv | 32.338 | 23.368 |
| Books | 22.095 | 23.953 |
| C4 | 12.685 | 15.599 |
| Common Crawl | 8.000 | 8.979 |
| GitHub | 5.613 | 5.247 |
| Stack Exchange | 9.055 | 8.862 |
| Wikipedia | 8.741 | 8.608 |

#### arXiv 降幅最大
从 32.338 降至 23.368。GitHub、Stack Exchange 与 Wikipedia 的降幅都小于 0.4。

#### C4 的变化方向相反
从 12.685 升至 15.599。跨域结果需要分开看，无法用一项知识问答得分取代。

<!-- notes: 优先比较同一行的两个点。困惑度不同于百分比，不能把 8.970 的下降读成百分点。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   附录 F.4，表 3　·　Paloma 的 RedPajama 七个领域，差值为 Edu 减原版 -->

---

<!-- layout: review-branches -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 领域偏移 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     附录图 18 与表 3　·　前两行是主题构成，后两行是域内拟合 -->
## 主题占比和领域困惑度分别衡量什么？

教育筛选改变了语料中各主题的比例。比例描述训练分布，困惑度来自另一套留出文本，两者不能逐行互相换算。

### 4 / 7

| 观察对象 | 资料来源 | 原文观察 | 不能据此断言 |
| --- | ---: | ---: | ---: |
| 教育与教学 | 主题分析 · 图 18 | 相对占比上升 | 每一篇材料都适合教学 |
| 商业与法律 | 主题分析 · 图 18 | 相对占比下降 | 该领域内容全部被删除 |
| 书籍 | RedPajama · Books | 困惑度增加 1.858 | 所有长文能力都退化 |
| 代码 | RedPajama · GitHub | 困惑度下降 0.366 | 程序生成通过率提高 |

#### 抽查对象
优先抽取教育与商业主题交界的网页，保留打分前的正文，核查分类器偏好。

#### 为什么要留原文
同一段文字可能兼具教学和行业用途。只看一个整数分数，很难解释被过滤的原因。

<!-- notes: 4 / 7 指上一页七个 RedPajama 领域中困惑度下降的数量。主题方向依据附录图 18，不从图片读出不存在的精确数值。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   附录图 18 与表 3　·　前两行是主题构成，后两行是域内拟合 -->

---

<!-- layout: review-plan -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 交付 -->
<!-- motion: push+objects -->
<!-- citation: Penedo et al.   ·   2024     /     数据复核建议　·　参照 §4 与附录 F 设计 -->
## 语料发布前需要核查三项条件

针对教育筛选的三处不确定性，分别保留打分依据、边界样本和域外评测。所有材料都需要绑定语料版本。

### 2 ↔ 3

| 核查点 | 交付物 | 负责岗位 | 核查动作 | 重审条件 |
| --- | ---: | ---: | ---: | ---: |
| 标签 | 标注提示与版本 | 标注负责人 | 双人独立复评 | 机器与人工分歧集中 |
| 阈值 | 2 分与 3 分样本 | 语料维护人 | 按主题抽查边界 | 某一主题系统性漏选 |
| 覆盖 | 分领域评测表 | 评测负责人 | 固定词元与训练设置 | 目标领域持续退化 |

#### 已知的变化
在报告的模型与词元预算下，两项知识测试得分提高，七个领域的困惑度有升有降。

#### 仍需决定的取舍
用目标业务的文本分布选择阈值。如果需要保留专业语料，应单独验证相关文本的覆盖。

<!-- notes: 本页是建议的审计步骤。论文以机器标注评估分类器，人工复评与业务验收均缺少证据。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   数据复核建议　·　参照 §4 与附录 F 设计 -->

---

<!-- layout: review-verdict -->
<!-- section: 语料质量    /    述职汇报 -->
<!-- chapter: 复盘 -->
<!-- motion: fade+objects -->
<!-- citation: Penedo et al.   ·   2024     /     规则复核与待办　·　依据附录 F.1–F.4 设计，人工复评尚未执行 -->
## 先抽检临界样本，再定阈值

仅有过滤量和汇总准确率，无法解释哪些网页会被误删。下表列出临界比例、短行统计、教育评分和领域偏移四项复查所需的证据。

### 下一阶段

| 复盘事项 | 已有证据 | 核验步骤 | 需要的配合 |
| --- | ---: | ---: | ---: |
| 阈值差异 | 保留原文和附表两种写法 | 重放五个临界值 | 工程组核对运行参数 |
| 短行占比 | 分开登记 3.73% 和 3.37% | 确认语料快照及分母 | 作者或维护方说明 |
| 标签质量 | 区分机器与人工的一致性 | 整理 2、3 分交界网页 | 标注组双人独立复评 |
| 领域覆盖 | 单列困惑度上升的三类 | 再检书籍和网页样本 | 业务组给出使用比例 |

#### 临界值测试
规则表需同时记录比较符和阈值。恰好等于阈值时的保留方式，也要作为独立用例检查。

#### 抽样设计
按领域分层抽样，由两位标注者独立判断。记录分歧后，再按领域评估保留、调整或撤回规则的必要性。

<!-- notes: 短行比例在正文与附表的移除量存在差异。正文给出 3.73%，本次单规则复算沿用表 2 对应的 3.37%。对这一差异不作未经证实的归因。    Penedo et al. (2024). The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale. https://arxiv.org/pdf/2406.17557   规则复核与待办　·　依据附录 F.1–F.4 设计，人工复评尚未执行 -->
