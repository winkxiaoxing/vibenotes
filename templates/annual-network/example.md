<!-- layout: study-front -->
<!-- section: 训练系统评估组     /     2024 年终总结 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     Technical Report　·　arXiv 2412.19437 -->
# DeepSeek 系列｜训练核算年终总结

V3 正式训练用了 278.8 万 H800 卡时，研发总开销尚未披露。

### 2024

![一个共享专家与 256 个路由专家。高亮的 8 个位置仅作示意。](assets/vn-experts.svg)

<!-- notes: 据公开技术报告编写。每个词元激活约 370 亿个参数。封面展示一层中选择八个路由专家的机制，位置不对应实测路由轨迹。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   Technical Report　·　arXiv 2412.19437 -->

---

<!-- layout: review-brief -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 年度目标 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     年度核算任务　·　依据 2024 年 12 月首版报告，金额按原文假设换算 -->
## 正式训练用量可核算，研发总账仍有缺口

从参数、卡时和任务成绩入手，核查哪些变化能归因于训练方法。

### 2024

| 跟踪事项 | 完成的材料 | 年末读数 | 仍待核实 |
| --- | ---: | ---: | ---: |
| 模型规模 | V2 与 V3 参数对照 | 激活量由 21B 到 37B | 实测访存及吞吐 |
| 训练投入 | 三阶段用量表 | 278.8 万 H800 卡时 | 研发试错与设备折旧 |
| 任务表现 | 八项基座评测 | 六项上升，两项下降 | 逐题错误分布 |
| 方法归因 | 两档模型消融 | 两档均有反例 | 671B 同预算对照 |

#### 已完成的核算
三阶段用量按相同的每卡时租价换算，合计 557.6 万美元。这个数字能从公开表格逐项复算。

#### 未披露的信息
试验、失败重跑和前期研发投入缺少完整明细。下一轮决策要把这部分单独列为未知。

<!-- notes: 年终总结示例的工作内容是公开技术资料核算，设备和模型来自 DeepSeek。八项指本次摘录的八个 EM 任务，未覆盖整张表。两档的反例分别为 NQ 与 MMLU。    DeepSeek-AI (2024). DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model. https://arxiv.org/abs/2405.04434    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   年度核算任务　·　依据 2024 年 12 月首版报告，金额按原文假设换算 -->

---

<!-- layout: review-calendar -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 年度进展 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     一、二季度取初稿提交日，三、四季度取正式发布日　·　各版本按当时披露范围列示 -->
## 从专家分工到正式训练成本，四个季度各查一项

上半年跟踪专家结构和激活参数。三季度对照通用版与代码版合并前的指标。年末转向 V3，按阶段复算训练投入。

### Q1 — Q4

| 季度 | 代表进展 | 对照范围 | 本季核对 | 判断依据 | 解释边界 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Q1 · 01.11 | DeepSeekMoE | 细分专家与共享专家 | 16B 模型 | 与 LLaMA 2 7B 对照 | 总参数不等于单次计算 |
| Q2 · 05.07 | DeepSeek-V2 | 每词元激活 21B / 236B | 约 8.90% 激活 | 按总参数量相除 | 参数比不能代替延迟 |
| Q3 · 09.05 | DeepSeek-V2.5 | 通用与代码模型合并 | Aider 得分 72.2 | 较代码版低 0.7 分 | 合并后未逐项提升 |
| Q4 · 12.26 | DeepSeek-V3 | 每词元激活 37B / 671B | 278.8 万卡时 | 汇总三个正式训练阶段 | 不含前期探索和消融 |

<!-- notes: Q1、Q2 是预印本首次提交日期。Q3、Q4 是模型公告日期，V3 论文首稿在 12 月 27 日提交。技术主线来自各期的公开材料。    Dai et al. (2024). DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models. https://arxiv.org/abs/2401.06066    DeepSeek-AI (2024). DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model. https://arxiv.org/abs/2405.04434    DeepSeek-AI (2024). DeepSeek-V2.5 · Model card. https://huggingface.co/deepseek-ai/DeepSeek-V2.5    DeepSeek (2024). DeepSeek-V2.5: A New Open-Source Model Combining General and Coding Capabilities. https://api-docs.deepseek.com/news/news0905/    DeepSeek (2024). Introducing DeepSeek-V3. https://api-docs.deepseek.com/news/news1226/    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   一、二季度取初稿提交日，三、四季度取正式发布日　·　各版本按当时披露范围列示 -->

---

<!-- layout: review-benchmark -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 年度进展 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     模型卡 §1　·　V2-0628、Coder-V2-0724 与合并版 V2.5 同表比较 -->
## 第三季度合并版本后，代码任务的变化有升有降

将 V2.5 分别与通用版和代码版比较。以 Aider 为例，合并版比通用版高 2.3 分，却比代码版低 0.7 分。各任务按原指标逐行求差。

### V2.5

| 评测 | V2 | Coder-V2 | V2.5 |
| --- | ---: | ---: | ---: |
| AlpacaEval 2.0 | 46.6 | 44.5 | 50.5 |
| ArenaHard | 68.3 | 66.3 | 76.2 |
| HumanEval Python | 84.5 | 87.2 | 89.0 |
| HumanEval Multi | 73.8 | 74.8 | 73.8 |
| LiveCodeBench | 36.6 | 39.7 | 41.8 |
| Aider | 69.9 | 72.9 | 72.2 |

#### 同一任务的两种切分
HumanEval Python 比代码版高 1.8 分，HumanEval Multi 却低 1.0 分。只看 Python 会漏掉另一方向的变化。

#### 与年底的基座得分分开
这页比较的是对话与代码模型合并后的表现。下文 V2-Base 与 V3-Base 采用另一套评测，不画在同一条趋势线上。

<!-- notes: 表中 LiveCodeBench 是模型卡记为 01-09 的子集。未报告 V2-0628 数值的另外三项在数据表中保留 N/A，不能当作零。    DeepSeek (2024). DeepSeek-V2.5: A New Open-Source Model Combining General and Coding Capabilities. https://api-docs.deepseek.com/news/news0905/    DeepSeek-AI (2024). DeepSeek-V2.5 · Model card. https://huggingface.co/deepseek-ai/DeepSeek-V2.5   模型卡 §1　·　V2-0628、Coder-V2-0724 与合并版 V2.5 同表比较 -->

---

<!-- layout: review-fraction -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 投入 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     摘要、§4.2　·　专家数量按单个 MoE 层统计 -->
## 671B 是总参数量，37B 是每个词元的激活量

模型有 61 层。前三层使用稠密前馈网络，后 58 层采用混合专家（MoE）。每个词元只走过一部分路由专家。

### 8 / 256

| 对象 | 总量 | 参与量 | 单位 | 统计范围 |
| --- | ---: | ---: | ---: | ---: |
| 模型参数 | 671 | 37 | 十亿 | 每个词元 |
| 共享专家 | 1 | 1 | 个 | 每个 MoE 层 |
| 路由专家 | 256 | 8 | 个 | 每个 MoE 层 |
| 前馈层 | 61 | 58 | 层 | 采用 MoE 的层 |

#### 两个比例的分母不同
单个词元在每个 MoE 层选择 3.125% 的路由专家。它在整个模型中激活约 5.5% 的参数，还要算入共享专家、注意力与稠密层。

#### 计算与存储分开核对
稀疏激活降低单次计算参与量。部署时仍需安排全部专家权重的存放、传输和调度。

<!-- notes: 模型隐藏宽度为 7,168。单个路由层中，每个词元被送往至多四个节点。表中 58 层由 61 减去前三层得到。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   摘要、§4.2　·　专家数量按单个 MoE 层统计 -->

---

<!-- layout: review-mix -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 投入 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 1　·　单位为千 H800 GPU 小时，费用按每小时 2 美元折算 -->
## 预训练占正式训练 GPU 小时的 95.6%

三阶段合计 278.8 万个 H800 GPU 小时。其中 266.4 万用于预训练，11.9 万用于上下文扩展，0.5 万用于后训练。

### 2.788M h

| 阶段 | 千卡时 | 折算费用 | 所含训练 |
| --- | ---: | ---: | ---: |
| 预训练 | 2664 | 5.328 M USD | 14.8T 预训练词元 |
| 上下文扩展 | 119 | 0.238 M USD | 32K 与 128K 两段 |
| 后训练 | 5 | 0.010 M USD | 指令与偏好训练 |

#### 上下文扩展用时是后训练的 23.8 倍
扣除预训练后，剩余 12.4 万卡时。上下文扩展占其中的 95.97%，后训练占 4.03%。若用全部卡时作分母，后者只占 0.18%。

#### 什么没有计入
按每卡时 2 美元计算，三阶段共折合 557.6 万美元。论文排除了前期研究，以及架构、算法和数据消融的开销。

<!-- notes: 1 卡时指一张 GPU 使用一小时。M USD 为百万美元。第一幅图以全部卡时为分母，第二幅只取扩展和后训练，合计折算 24.8 万美元。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 1　·　单位为千 H800 GPU 小时，费用按每小时 2 美元折算 -->

---

<!-- layout: review-calculation -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 投入 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 1、§1　·　按 H800 用量复算，天数为等效值 -->
## 557.6 万美元是怎样算出来的？

把 2,788,000 个 H800 GPU 小时乘以每小时 2 美元。估算对应正式训练用量，不能据此推断实际财务支出。

### $5.576M

| 核算对象 | 原始条件 | 计算 | 结果 |
| --- | ---: | ---: | ---: |
| 预训练用量 | 每万亿词元 18 万卡时 | 18 万 × 14.8 | 266.4 万卡时 |
| 等效天数 | 2,048 张 H800 | 2,664,000 ÷ 2,048 ÷ 24 | 约 54.2 天 |
| 其他阶段 | 扩展与后训练 | 119,000 + 5,000 | 12.4 万卡时 |
| 租价折算 | 2 美元 / 卡时 | 2,788,000 × 2 | 557.6 万美元 |

#### 天数的前提
54.2 天假设全部 2,048 张卡连续工作。重启、调度和利用率波动会影响实际日历时间。

#### 换一个租价
总用量不变时，假设单价每变化 1 美元，估算金额就变化 278.8 万美元。

<!-- notes: 按报告费率折算，不是价格调查。实际成本核算还涉及机器购置、运维、研发与失败试验等项目，不能从表 1 逆推出这些金额。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 1、§1　·　按 H800 用量复算，天数为等效值 -->

---

<!-- layout: review-plate -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 投入 -->
<!-- motion: wipe+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     §4.3　·　YaRN 扩展，两阶段各 1,000 步 -->
## 窗口扩大四倍时，批量从 1,920 降到 480

预训练后先把上下文从 4K 扩到 32K，再扩到 128K。两阶段的批量与序列长度反向调整，名义词元预算相同。

### 32K → 128K

![图 1　矩形宽为序列长度，高为批量，面积表示每步词元数。](assets/vn-expansion.svg)

| 扩展参数 | 第一阶段 | 第二阶段 |
| --- | ---: | ---: |
| 序列长度 | 32K | 128K |
| 批量 | 1,920 | 480 |
| 训练步数 | 1,000 | 1,000 |
| 序列合计 | 192 万条 | 48 万条 |
| 满窗词元¹ | 62.915 B | 62.915 B |

#### ¹ 满窗时每步约 6,291 万词元
两阶段的长度与批量乘积相等。若每条序列填满窗口，训练 1,000 步后，每阶段约处理 629 亿词元。

#### 等量词元不保证等时
注意力矩阵规模和通信行为都随长度变化。报告列出了扩展阶段的总卡时，没有按这两段拆分。

<!-- notes: 学习率在两个阶段均为 7.3 × 10⁻⁶。上式是形状计算，不能当作两个阶段实际吞吐量的测量。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   §4.3　·　YaRN 扩展，两阶段各 1,000 步 -->

---

<!-- layout: review-compare -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 基准 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 3　·　基础模型，MATH 为 4-shot，GSM8K 为 8-shot，其余 5-shot -->
## 相对 V2，V3 在 MATH 的增幅最大

MATH 上 V3 得 61.6%，比 V2 高 18.2 个百分点。换用 Qwen2.5 与 Llama 3.1 作基线，分差分别为 7.2 和 12.6 个百分点。

### +18.2 pp

```chart
{
  "type": "bar",
  "title": "基础模型精确匹配率",
  "unit": "%",
  "labels": [
    "MMLU",
    "MMLU-Pro",
    "GSM8K",
    "MATH",
    "C-Eval",
    "CMMLU"
  ],
  "series": [
    {
      "name": "V2-Base",
      "values": [
        78.4,
        51.4,
        81.6,
        43.4,
        81.4,
        84
      ]
    },
    {
      "name": "Qwen · 72B",
      "values": [
        85,
        58.3,
        88.3,
        54.4,
        89.2,
        89.5
      ]
    },
    {
      "name": "Llama · 405B",
      "values": [
        84.4,
        52.8,
        83.5,
        49,
        72.5,
        73.7
      ]
    },
    {
      "name": "V3-Base",
      "values": [
        87.1,
        64.4,
        89.3,
        61.6,
        90.1,
        88.8
      ]
    }
  ],
  "source": "DeepSeek-V3，表 3"
}
```

#### CMMLU 是例外
V3 相比 V2 从 84.0% 升到 88.8%，但比 Qwen2.5 低 0.7 个百分点。四列均取自同一报告的基础模型评测。

#### 分数差不能拆成贡献率
架构、模型规模、数据质量和训练量都改变了。单项技术的作用要到消融试验中判断。

<!-- notes: 均为基础模型的 EM 指标，未引用对话模型排行榜。表 3 的作者把差距不超过 0.3 分的成绩视为同一水平。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 3　·　基础模型，MATH 为 4-shot，GSM8K 为 8-shot，其余 5-shot -->

---

<!-- layout: review-slope -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 基准 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 3　·　C-Eval、CMMLU、RACE-Middle 为 5-shot，CMRC 为 1-shot -->
## 阅读理解并未同步提高

同在基础模型对照中，RACE-Middle 回落 6.0 个百分点，CMRC 回落 1.1 个百分点。两项中文知识测试则都提高。

### −6.0 pp

| 任务 | V2-Base | V3-Base |
| --- | ---: | ---: |
| C-Eval | 81.4 | 90.1 |
| CMMLU | 84.0 | 88.8 |
| RACE-M | 73.1 | 67.1 |
| CMRC | 77.4 | 76.3 |

#### RACE-Middle
表中简写为 RACE-M。原文报告 73.1% 与 67.1%，均为相同评测框架内的精确匹配率。

#### 分开报告题型
C-Eval 和 CMMLU 的得分不能代替 CMRC 的阅读理解表现。应用评审应保留接近实际请求的题型。

<!-- notes: 四行用于展示方向差异。这里没有逐题预测，尚无法定位性能下降的具体错误类型。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 3　·　C-Eval、CMMLU、RACE-Middle 为 5-shot，CMRC 为 1-shot -->

---

<!-- layout: review-window -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 消融 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     §2.2、§4.2、§4.5.1　·　表 4 消融在推理时移除附加模块 -->
## 训练时多预测一个词元，消融评测时移除附加模块

多词元预测（MTP）把主模型的隐状态与下一个真实词元的嵌入交给附加模块，要求它再向前预测一步。

### D = 1

![图 2　按式 21–23 绘制。下方为完整 V3 的训练设置。](assets/vn-mtp.svg)

| 推理与训练 | 小规模 MoE | 大规模 MoE |
| --- | ---: | ---: |
| 总参数 | 15.7B | 228.7B |
| 激活参数 | 2.4B | 20.9B |
| 激活占比 | 15.29% | 9.14% |
| 训练词元 | 1330B | 540B |
| 评测时 MTP | 移除 | 移除 |

#### 对照的关键
在每个规模内，基础组与 MTP 组使用相同词元预算。做消融评测时去掉额外预测模块。

#### 没有直接测量的量
两组消融都小于 671B。它们可以检验训练目标的影响，不能直接给出完整 V3 的净增量。

<!-- notes: 主模型在位置 i 预测下一个词元，附加模块再预测 i+2。图下方的损失权重来自完整 V3 的训练配置，不用于推定表 4 的消融超参数。右表列出推理时参数量与各组的训练词元数。报告还讨论了把附加模块用于推测解码的可能性。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   §2.2、§4.2、§4.5.1　·　表 4 消融在推理时移除附加模块 -->

---

<!-- layout: review-effects -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 消融 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 4　·　A 为 15.7B，B 为 228.7B，各组加 MTP 后减基线，差值按原表分值计 -->
## HumanEval 在两个规模上均有提升

九项任务中，两种规模各有八项提高，但下降的任务不同。DROP 用 F1，HumanEval 与 MBPP 用 pass@1，其余任务用精确匹配率。

### +6.1 / +9.2

| 任务 | A 基线 | A + MTP | B 基线 | B + MTP |
| --- | ---: | ---: | ---: | ---: |
| BBH | 39.0 | 41.4 | 70.0 | 70.7 |
| MMLU | 50.0 | 53.3 | 67.5 | 66.6 |
| DROP | 39.2 | 41.3 | 68.5 | 70.6 |
| TriviaQA | 56.9 | 57.7 | 67.0 | 67.3 |
| NQ | 22.7 | 22.3 | 27.2 | 28.5 |
| HumanEval | 20.7 | 26.8 | 44.5 | 53.7 |
| MBPP | 35.8 | 36.8 | 61.6 | 62.2 |
| GSM8K | 25.4 | 31.4 | 72.3 | 74.0 |
| MATH | 10.7 | 12.6 | 38.6 | 39.8 |

#### 按同一规模相减
HumanEval 的两个差值分别为 26.8 − 20.7 和 53.7 − 44.5，均为百分点。

#### 也有逆向变化
在大规模组，MMLU 从 67.5 降到 66.6。在小规模组，NQ 从 22.7 降到 22.3。

<!-- notes: NQ 为 Natural Questions。BBH 与 MBPP 采用三个示范，MMLU、TriviaQA、NQ 为五个，DROP 为一个，HumanEval 为零，GSM8K 为八个，MATH 为四个。两个规模训练量不同，只在各自组内比较。Pile-test 按每字节比特数计，未与这九项混列。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 4　·　A 为 15.7B，B 为 228.7B，各组加 MTP 后减基线，差值按原表分值计 -->

---

<!-- layout: review-mirror -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 回顾 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     表 1、3、4　·　按测量范围分别引用 -->
## 年末复盘，公开报告能回答哪四个问题？

参数量要区分总量与激活量，卡时表用于核算正式训练成本。对比两个版本能看出整体变化，判断单项策略的效果还需要同规模消融。

### V2 → V3

| 问题 | 证据 | 支持的判断 | 超出证据的说法 |
| --- | ---: | ---: | ---: |
| 模型多大 | 摘要与 §4.2 | 每个词元激活约 37B | 只需存放 37B 权重 |
| 训练多贵 | 表 1 · 正式训练 | 按假设租价折算 5.576M 美元 | 已算入前期研发 |
| 哪一版更好 | 表 3 · 同任务对照 | MATH 提升，RACE-M 回落 | 所有阅读任务都提升 |
| MTP 有用吗 | 表 4 · 两组消融 | 两组 HumanEval 均提高 | 671B 一定增加 9.2 分 |

#### 成本复核
保留设备型号、GPU 小时和费率，任何一项变化都需要重新计算。

#### 后续实验
若要估计完整模型的 MTP 收益，需要在 671B 规模、同训练预算和相同评测设置下增加对照。

<!-- notes: 评审时请把同一套指标放在相同条件下。技术报告没有提供完整研发预算或 671B 的对应 MTP 消融。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   表 1、3、4　·　按测量范围分别引用 -->

---

<!-- layout: review-handoff -->
<!-- section: DEEPSEEK    /    2024 年终总结 -->
<!-- chapter: 复核清单 -->
<!-- motion: fade+objects -->
<!-- citation: DeepSeek-AI   ·   2024     /     核算底稿　·　列出复核所需凭据，未取得内部作业记录 -->
## 如何从作业记录核对卡时与单价

正式训练和前期探索分开记账。优先补收训练任务编号、卡型与起止时间，再复核失败重跑。若缺数据，明确写出核算下界和未覆盖的环节。

### 04

| 步骤 | 核查表 | 输入 | 验收记录 | 例外处理 |
| --- | ---: | ---: | ---: | ---: |
| 01 | 字段清单 | 作业记录 | 卡型、任务号、阶段 | 无法配对则单列 |
| 02 | 用量明细 | 调度日志 | 按作业核对卡时 | 检查重跑和空转 |
| 03 | 任务回归表 | 评测版本 | 冻结版本与提示 | 重测不一致项 |
| 04 | 年度核算表 | 结算凭证 | 租价与实际支出分列 | 缺项注明范围 |

#### 如何验收用量
抽取一个跨阶段任务，从调度日志重算卡时，和分阶段汇总逐笔勾稽。失败重跑保留原任务编号。

#### 如何解释得分变化
先排查输入与判分版本。若无法取得模型规模和预算相同的成对实验，保留版本差异，暂不归因。

<!-- notes: 外部模型的内部作业记录未在报告中披露。该核对方法需要作业日志和结算凭证，公开资料只支持按假设单价换算。    DeepSeek-AI (2024). DeepSeek-V3 Technical Report. https://arxiv.org/pdf/2412.19437v1   核算底稿　·　列出复核所需凭据，未取得内部作业记录 -->
