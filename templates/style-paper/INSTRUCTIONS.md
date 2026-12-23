# 编写可核查的再分析论文

题名与摘要给出研究问题、范围、统计单位和主要发现。区分原论文报告的数值、作者二次整理的派生量和未解决的问题。参考文献写入文首，正文用 [@id] 引用。使用 [](#标识) 指向有编号的图、表或公式。

先定义比较基线，再报告每一组配对结果。用一致的单位区分相对百分比和绝对百分点。说明原始数据能支持的推断，不能仅凭总分构造置信区间。公开的二次计算应提供输入、运算过程、核对值与舍入规则。若转为原创研究，请同时替换署名、论文数据和引文，并按目标会议核查匿名与版式要求。

## 插入公共组件

从 `list_components` 的 foundation 视图选案例，用 `describe_expression` 获取声明。把完整的 JSON 或 YAML 放进标有 `component` 的 Markdown 代码围栏，前后各空一行。围栏内使用实际组件标识。下面的说明行可以直接改写。

```component
component: info-block
variant: tip
preset: rule
data:
  title: 复核范围
  text: 一次只改变一个条件。记录输入、输出和仍未排除的原因。
```

## 样例依据

据原始百分数重算各组增量、等权平均和留一分析。未重新训练模型。

- [自一致性解码 · Wang et al. (ICLR 2023)](https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf)　§§2–3，表 2–5、8
- [思维链提示 · Wei et al. (NeurIPS 2022)](https://arxiv.org/abs/2201.11903)　思维链提示的实验设计
- [GSM8K · Cobbe et al. (2021)](https://arxiv.org/abs/2110.14168)　GSM8K 任务与数据集
- [同文预印本 · arXiv 2203.11171](https://arxiv.org/abs/2203.11171)
