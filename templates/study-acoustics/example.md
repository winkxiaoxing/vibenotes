---
title: "多条推理路径如何改变答案？"
subtitle: "自一致性解码的五组模型对照与六项算术评测"
author: "LANGUAGE MODELS     /     SELF-CONSISTENCY     ·     ICLR 2023"
---
<!-- layout: cover -->

<!-- block: {"id":"edition-study-vote"} -->
```component
component: text-image
variant: frontispiece
source: assets/vn-vote-panel.svg
data:
  alt: "左图按比例画出两站间的 25 英里，右图比较 PaLM 的六组准确率。"
```

+17.9 pp

PaLM-540B 在 GSM8K 上的准确率从 56.5% 提高到 74.4%。每题采样 40 次，按答案频数表决，报告十轮平均准确率。

## C　自一致性相对贪心解码的准确率增量（百分点）

| 模型 | AddSub | MultiArith | ASDiv | AQuA | SVAMP | GSM8K | 均值 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| UL2-20B | 6.6 | 4.3 | 4.6 | 3.3 | 6.8 | 3.2 | 4.80 |
| LaMDA-137B | 10.6 | 23.9 | 9.2 | 9.1 | 14.4 | 10.6 | 12.97 |
| PaLM-540B | 1.8 | 4.6 | 7.9 | 12.5 | 7.6 | 17.9 | 8.72 |
| GPT-3 · 001 | 10.6 | 23.2 | 9.2 | 6.7 | 14.7 | 8.8 | 12.20 |
| GPT-3 · 002 | 2.2 | 3.8 | 7.7 | 12.2 | 11.0 | 17.9 | 9.13 |
| 等权均值 | 6.36 | 11.96 | 7.72 | 8.76 | 10.90 | 11.68 | 9.56 |

色深表示增幅。GPT-3 对应 code-davinci-001 / 002。末行按配置、末列按任务等权。

## D　同一答案的两种推法

贪心解码遗漏末段 15 英里。采样 A 扣除首尾两段，B 先求第二站位置，两条路径都得到 25。原表只节选两条路径，无法复原 40 票的分布。

## E　增益有边界

MultiArith 的增幅均值为 11.96，中位数仅为 4.6。换到四词末字母拼接，UL2 和 LaMDA 投票前后分别持平于 0% 和 8.2%。

Wang et al.  Self-Consistency Improves Chain of Thought Reasoning in Language Models.  ICLR 2023, Tables 2–4.　图 A 据表 4 重绘，图 B 与表 C 的差值据表 2 计算。arXiv 2203.11171
