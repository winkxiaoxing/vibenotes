// Tidy, portable tables are built from the same inputs that feed the artwork.
// Each download remains traceable on its own, even outside the reading room.
import assert from "node:assert/strict";
import * as d from "./evidence.js";

export const sources = {
  ...d.papers,
  wei: [
    "Wei et al.",
    "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models",
    "NeurIPS 2022",
    "https://arxiv.org/abs/2201.11903",
    "思维链提示的实验设计",
  ],
  gsm: [
    "Cobbe et al.",
    "Training Verifiers to Solve Math Word Problems",
    "2021",
    "https://arxiv.org/abs/2110.14168",
    "GSM8K 任务与数据集",
  ],
};

const differences = [];
for (const { model, sampling, math, other } of d.reasoning) {
  for (const [table, labels, [first, second]] of [
    [2, d.arithmetic, math],
    [3, d.symbolic, other],
  ]) {
    for (const [i, task] of labels.entries())
      differences.push([
        table,
        model,
        sampling,
        task,
        first[i].toFixed(1),
        second[i].toFixed(1),
        d.delta(first[i], second[i]).toFixed(1),
      ]);
  }
}
const models = {
  bm25: "BM25",
  dpr: "DPR · Single",
  hybrid: "BM25 + DPR · Single",
  multi: "DPR · Multi",
};

export const datasets = [];
function data(id, key, title, locator, description, header, rows) {
  assert.ok(!datasets.some((t) => t.id === id) && sources[key]);
  assert.ok(
    rows.length > 0 && rows.every((r) => r.length === header.length),
    id,
  );
  datasets.push({ id, key, title, locator, description, header, rows });
}

data(
  "prompt-comparison",
  "sc",
  "GSM8K 提示方式与解码策略",
  "表 2、表 8",
  "常规示范取自表 2，其余取自表 8。差值按同一提示相减，每组读数采用各自模型的采样设置。",
  ["模型", "提示", "原表", "贪心 (%)", "表决 (%)", "差值 (pp)"],
  d.promptPairs.map(([name, i, table, a, b]) => [
    d.reasoning[i].model,
    name,
    table,
    ...[a, b, d.delta(a, b)].map((n) => n.toFixed(1)),
  ]),
);
data(
  "task-gains",
  "sc",
  "算术任务的增量分布",
  "表 2，五个模型配置",
  "各配置取采样表决减贪心解码，任务内等权汇总。末行以全部 30 个差值为样本，不按测试集题量加权。",
  ["任务", "对照数", "均值 (pp)", "中位数 (pp)", "最小 (pp)", "最大 (pp)"],
  [...d.taskGains, { task: "全部", ...d.allGains }].map(
    ({ task, mean, median, min, max }, i) => [
      task,
      i === d.taskGains.length
        ? d.taskGains.length * d.reasoning.length
        : d.reasoning.length,
      mean.toFixed(2),
      median.toFixed(2),
      min.toFixed(1),
      max.toFixed(1),
    ],
  ),
);
data(
  "answer-bounds",
  "sc",
  "PaLM 六项任务 · 改对与改错的可行范围",
  "表 2，按边际比例推导",
  "将表列精度的两项准确率当作给定边际值，求彼此相容的配对比例上下界。属于代数约束，不表示实测逐题结果或统计置信区间。",
  [
    "任务",
    "贪心 (%)",
    "表决 (%)",
    "净差 (pp)",
    "错转对下界 (%)",
    "错转对上界 (%)",
    "对转错下界 (%)",
    "对转错上界 (%)",
  ],
  d.palmArithmetic.map(({ task, before, after, gain, fixed, lost }) => [
    task,
    ...[before, after, gain, ...fixed, ...lost].map((v) => v.toFixed(1)),
  ]),
);
data(
  "reasoning",
  "sc",
  "自一致性解码的配对结果",
  "表 2、3",
  "每道题采样 40 条路径，每个设置运行 10 次。最后一列按表决减贪心换算。",
  [
    "表号",
    "模型",
    "采样条件",
    "任务",
    "贪心 CoT (%)",
    "自一致性 (%)",
    "差值 (pp，换算)",
  ],
  differences,
);
data(
  "inference",
  "sc",
  "PaLM-540B 推断任务的三种基线",
  "表 5",
  "在同一任务内选择基线，三个得分均为百分数。",
  d.inference[0],
  d.inference.slice(1),
);
data(
  "attention",
  "gqa",
  "T5 的计时与七项得分",
  "表 1",
  "MHA-L 是 Large，其他三行为 XXL。前五个摘要任务用 ROUGE-1，WMT 用 BLEU，TriviaQA 用 F1。混合均分照录。",
  [
    "模型",
    "秒 / 样本 / TPUv4 芯片",
    "原文均分",
    "CNN/Daily Mail",
    "arXiv",
    "PubMed",
    "MediaSum",
    "MultiNews",
    "WMT",
    "TriviaQA",
  ],
  d.t5
    .slice(1)
    .map(([model, time, ...scores]) => [
      model,
      time.toFixed(2),
      ...scores.map((x) => x.toFixed(1)),
    ]),
);
data(
  "kv-cache",
  "llama",
  "Llama 3.1 的形状与缓存占用",
  "表 3",
  "容量只计 K、V 张量，按单序列 8,192 词元、每元素 2 字节推算。未包含模型权重或分配器开销。",
  [
    "模型",
    "层",
    "隐藏维度",
    "查询头",
    "键值头",
    "每头维度（换算）",
    "KV 缓存 (GiB，换算)",
    "FFN 维度",
    "峰值学习率",
    "每组查询头（换算）",
    "每词元 KV (KiB，换算)",
  ],
  d.llamaShapes.map((m) => [
    m.id,
    m.layers,
    m.width,
    m.queries,
    m.kv,
    m.width / m.queries,
    d.cacheGiB(m, 8192),
    m.ffn,
    m.peak,
    m.queries / m.kv,
    d.cacheBytes(m, 1) / 1024,
  ]),
);
data(
  "cache-groups",
  "llama",
  "70B 的键值头数与缓存",
  "表 3，改变键值头数的算例",
  "单序列，每个元素 2 字节。实际配置为 8 组，另两组保持其他维度相同，只用于比较张量规模。",
  ["词元数", "64 头 (GiB)", "1 头 (GiB)", "8 头 (GiB)"],
  d.cacheHeads,
);
data(
  "deepseek-context",
  "deep",
  "YaRN 两段扩展的词元预算",
  "§4.3",
  "长度按 1K=1,024 词元，假设所有序列填满。末两列由序列长度、每步序列条数和步数换算。",
  ["窗口 (K)", "批量", "步数", "每步词元数", "本阶段词元数"],
  d.contextPhases.map(([k, b, s]) => [k, b, s, k * 1024 * b, k * 1024 * b * s]),
);
data(
  "deepseek-mtp-design",
  "deep",
  "多词元预测消融的规模与计量条件",
  "表 4",
  "每个规模各包含基线与多词元预测。参数量按推理阶段统计，激活比例按表中参数量计算。",
  ["总参数 (B)", "激活参数 (B)", "训练词元 (B)", "激活比例 (%)"],
  d.mtpRuns.map(([n, v, t]) => [n, v, t, ((100 * v) / n).toFixed(2)]),
);
data(
  "cache-series",
  "llama",
  "三种规格的单序列键值张量",
  "表 3，按结构参数换算",
  "单序列，每元素 2 字节，1K 为 1,024 个词元。八组键值，只计张量本身。",
  ["词元数 (K)", "8B (GiB)", "70B (GiB)", "405B (GiB)"],
  d.cacheCurve,
);
data(
  "cache-scenarios",
  "llama",
  "70B 推理缓存的六种容量估算",
  "表 3，按层数与头维度换算",
  "假定每条序列等长，每层保存 8 个键值头，只计 K、V 张量。不含模型权重、量化元数据和分配器开销。",
  [
    "每序列词元数",
    "并发序列数",
    "词元总数",
    "每元素 2 字节 (GiB)",
    "每元素 1 字节 (GiB)",
    "单头因果可见位置对（含对角线）",
  ],
  d.cacheScenarios.map((r) => [...r, d.causalPairs(r[0], r[1])]),
);
data(
  "llama-interruptions",
  "llama",
  "405B 训练中断的十八项原因",
  "表 5、§3.3.4",
  "54 天内共 466 次中断，47 次计划内中断不在本表。按原表的 18 项计数求和为 419。原文比例和以 419 为分母的复算值分别保留。",
  [
    "原因",
    "原表名称",
    "事件数",
    "原表占比 (%)",
    "复算占比 (%)",
    "意外中断合计",
  ],
  d.llamaInterruptions.map(([label, k, count, p]) => [
    label,
    k,
    count,
    p.toFixed(1),
    ((100 * count) / d.unexpectedCount).toFixed(2),
    d.unexpectedCount,
  ]),
);
data(
  "llama-december",
  "l33",
  "年末同表对照 · Llama 3.1 与 3.3",
  "Benchmarks – English Text",
  "均为指令模型。增量取 3.3 减 3.1，固定 70B。不同指标分别解读。MBPP+ 指 MBPP EvalPlus (base)。",
  [
    "任务",
    "提示",
    "判分",
    "3.1 8B",
    "3.1 70B",
    "3.3 70B",
    "3.1 405B",
    "70B 增量（换算）",
  ],
  d.decemberBench.map(([id, prompt, metric, a, b, c, e]) => [
    id,
    prompt,
    metric,
    ...[a, b, c, e, d.delta(b, c)].map((n) => n.toFixed(1)),
  ]),
);
data(
  "deepseek-september",
  "d25",
  "三季度版本评估 · DeepSeek-V2.5",
  "模型卡 §1",
  "原表的 N/A 保留为缺测。各项指标量纲不同，只在同一行比较。最后一列用合并版减去代码版。",
  ["任务", "V2-0628", "Coder-V2-0724", "V2.5", "与代码版差值（换算）"],
  d.septemberBench.map(([id, a, b, c]) => [id, a, b, c, d.delta(b, c)]),
);
data(
  "llama-bench",
  "llama",
  "Llama 3.1 后训练模型的得分",
  "表 2",
  "保留各自的提示条件，按任务比较三个规模。",
  ["任务", "提示条件", "8B", "70B", "405B"],
  d.llamaBench,
);
data(
  "llama-sft",
  "llama",
  "监督微调样本的构成",
  "表 7",
  "上下文含此前全部对话。总长度、上下文与末次回答均照录原表，三者可能有小幅差异。",
  [
    "领域",
    "样本占比 (%)",
    "平均轮数",
    "平均词元数 / 样本",
    "上下文词元 / 样本",
    "末次回答词元 / 样本",
  ],
  d.llamaSft,
);
data(
  "dpr-splits",
  "dpr",
  "五组问答数据的样本筛选",
  "表 1、§4",
  "以问题为单位。留存率只在训练集上计算，开发和测试题数分别照录。",
  [
    "任务",
    "初始训练",
    "实际训练",
    "筛除（换算）",
    "留存率 (%)",
    "开发",
    "测试",
  ],
  d.dprSplits.map(([n, k, dev, test], i) => [
    d.tasks[i],
    n,
    k,
    n - k,
    ((100 * k) / n).toFixed(2),
    dev,
    test,
  ]),
);
data(
  "dpr-test",
  "dpr",
  "段落命中与答案精确匹配",
  "表 2、4",
  "测试集。Multi 的联合训练排除 SQuAD。EM 还受后续阅读器影响。",
  ["检索方法", "任务", "Top-20 (%)", "Top-100 (%)", "答案 EM (%)"],
  Object.entries(d.retrieval).flatMap(([key, [k20, k100, em]]) =>
    d.tasks.map((name, i) => [models[key], name, k20[i], k100[i], em[i]]),
  ),
);
data(
  "dpr-selection",
  "dpr",
  "检索评测述职 · 按不同指标选择时的排序变化",
  "表 2、4，Single",
  "仅比较 BM25、DPR 与融合检索，按论文报告精度取最高值。最后一列衡量只看 Top-20 会漏掉多少 EM，不是上线收益。",
  [
    "测试集",
    "Top-20 最高",
    "EM 最高",
    "前一方案 EM (%)",
    "最高 EM (%)",
    "差值 (pp)",
  ],
  d.selectionAudit.map(([k, x, y, a, b]) => {
    const label = ["BM25", "DPR", "BM25 + DPR"];
    return [
      k,
      label[x],
      label[y],
      a.toFixed(1),
      b.toFixed(1),
      d.delta(a, b).toFixed(1),
    ];
  }),
);
data(
  "filter-boundaries",
  "datatrove",
  "语料审核述职 · 重复行字符比例的边界算例",
  "FineWeb §3.6、附录表 2 与 DataTrove v0.6.0",
  "按原文比较符逐项代入的理论算例，独立考察一条规则。实际语料中的重合与移除比例无法据此估计。",
  [
    "重复行字符比例 (%)",
    "正文 ≥ 0.1 剔除",
    "表 2 ≤ 0.01 保留",
    "实现 > 0.01 剔除",
  ],
  d.thresholdAudit,
);
data(
  "dpr-negatives",
  "dpr",
  "批内负例与难负例",
  "表 3",
  "Natural Questions 开发集。加号后是批内共享的难负例总数。Top-k 为百分数。",
  d.negatives[0],
  d.negatives.slice(1),
);
data(
  "lora-budget",
  "lora",
  "固定预算下的投影选择",
  "表 5",
  "GPT-3 175B。七组设置的可训练参数量相同，只改变投影数和每个投影的秩。",
  ["投影", "秩", "WikiSQL (%)", "MultiNLI (%)"],
  d.adapterBudget,
);
data(
  "lora-rank",
  "lora",
  "改变低秩适配器的秩",
  "表 6",
  "逐项保留表 6 的读数。即使设置同名，也不以表 5 覆盖表 6。",
  ["任务", "投影", "秩", "得分 (%)"],
  d.adapterScores.flatMap(([task, which, values]) =>
    values.map((value, i) => [task, which, d.adapterRanks[i], value]),
  ),
);
data(
  "codex",
  "code",
  "Codex 在 HumanEval 上的通过率",
  "表 1",
  "按论文各 k 的配置照录百分数，同一行不同列的采样温度可能不同。",
  ["参数量", "pass@1 (%)", "pass@10 (%)", "pass@100 (%)"],
  d.humanEval.map(([id, ...r]) => [id, ...r.map((v) => v.toFixed(2))]),
);
data(
  "evalplus",
  "evalplus",
  "扩充单元测试前后的通过率",
  "表 3",
  "取贪心解码的 pass@1*，与多次采样估计分开报告。",
  ["模型", "HumanEval (%)", "HumanEval+ (%)"],
  d.strongerTests,
);
data(
  "long-context",
  "long",
  "闭卷与只读相关段落的问答正确率",
  "表 1",
  "两种输入条件分别测量。此表没有多文档的位置扫描结果。",
  ["模型", "闭卷 (%)", "仅相关段落 (%)"],
  d.contextQA,
);
data(
  "rdt",
  "rdt",
  "RDT-1B 的三种操作判据",
  "表 2",
  "每格八次试验。前两列任务看整体成功，第三列只检查左手倒水量。次数由比例换算，未提供逐次顺序。",
  ["配置", "条件", "成功率 (%)", "试验次数", "成功次数（换算）"],
  d.robots.flatMap(([method, ...values]) =>
    values.map((v, i) => [
      method,
      ["洗杯 · 未见杯 2", "倒水 · 未见房间 3", "左手定量"][i],
      v,
      8,
      (v * 8) / 100,
    ]),
  ),
);
data(
  "rdt-total",
  "rdt",
  "洗杯与倒水的六组完整任务",
  "表 3，Wash Cup 与 Pour Water 的 Total 列",
  "前三行分别为已见杯 1 和两只未见杯，后三行为三个未见房间。均按八次完整任务计，单位为百分数。",
  ["条件", "ACT", "OpenVLA", "Octo", "RDT scratch", "RDT 预训练版", "试验次数"],
  d.robotTotals.map((r) => [...r, 8]),
);
data(
  "pi-timing",
  "pi",
  "π₀ 推理时延的分项",
  "附录 D，表 I",
  "27 ms 已包含十次动作前向。网络项仅计入异机部署。",
  ["阶段", "毫秒", "本机计入", "异机计入"],
  d.timing.map((v, i) => [
    ["图像编码", "观测前向", "动作前向 × 10", "网络"][i],
    v,
    i === 3 ? "否" : "是",
    "是",
  ]),
);
data(
  "pi-windows",
  "pi",
  "π₀ 推理时长与执行窗口",
  "附录 D，表 I 及执行频率",
  "分子采用一次推理总时长，分母为执行步数除以控制频率。比值不代表设备利用率，也不能据此推出空闲时间。",
  [
    "部署",
    "设备组",
    "一次推理 (ms)",
    "步数",
    "频率 (Hz)",
    "执行窗口 (ms)",
    "时长比 (%)",
  ],
  [
    ["本机", d.onboard],
    ["异机", d.remote],
  ].flatMap(([placement, time]) =>
    [
      ["其余设备", 25, 50],
      ["UR5e 和 Franka", 16, 20],
    ].map(([robot, steps, hz]) => {
      const window = (steps * 1000) / hz;
      return [
        placement,
        robot,
        time,
        steps,
        hz,
        window,
        d.durationShare(time, window),
      ];
    }),
  ),
);
data(
  "fineweb-endpoints",
  "fineCurves",
  "同一训练步的八项归一化准确率",
  "edu_ablations · 350.224384B",
  "文件名为指标列加 .json。取 x 轴最后一个公共检查点，y 为未平滑的原始比例。图中先换算成百分数再按两位小数相减。",
  ["任务简称", "指标", "C4", "FineWeb", "FineWeb-Edu", "Edu − FineWeb (pp)"],
  d.fineEndpoint.map(([k, file, c, a, b]) => [
    k,
    file,
    c,
    a,
    b,
    ((b * 100).toFixed(2) - (a * 100).toFixed(2)).toFixed(2),
  ]),
);
data(
  "fineweb-filters",
  "fine",
  "独立过滤规则的消融",
  "附录表 2",
  "分别应用的规则可能移除同一批词元，因此移除率不能相加。",
  ["指标", "保留条件", "平均准确率 (%)", "移除率 (%)"],
  d.filters,
);
data(
  "paloma",
  "fine",
  "RedPajama 七个领域的困惑度",
  "附录表 3",
  "各领域留出文本上的困惑度越小越好，不按百分比解释。",
  ["领域", "FineWeb PPL", "FineWeb-Edu PPL"],
  d.paloma.map(([id, a, b]) => [id, a.toFixed(3), b.toFixed(3)]),
);
data(
  "deepseek-hours",
  "deep",
  "DeepSeek-V3 的正式训练用量",
  "表 1",
  "仅包含三段正式训练，未含前期研究和消融。",
  ["阶段", "千 H800 GPU 小时"],
  d.deepHours,
);
data(
  "deepseek-base",
  "deep",
  "DeepSeek 基座模型的八项评测",
  "表 3",
  "四列均为该报告同表基础模型的读数。按任务读取对应的少样本条件。",
  ["任务", "示例数", "V2 Base", "Qwen2.5 72B", "Llama 3.1 405B", "V3 Base"],
  d.deepBase.map(([k, n, v2, v3]) => [k, n, v2, ...d.baseComparators[k], v3]),
);
data(
  "mtp",
  "deep",
  "多词元预测的两组对照",
  "表 4",
  "分别在两个较小规模上对照，不将差值归给 671B 正式模型。",
  [
    "任务",
    "15.7B 基线",
    "15.7B + MTP",
    "228.7B 基线",
    "228.7B + MTP",
    "指标",
    "提示示例数",
    "15.7B 分差",
    "228.7B 分差",
  ],
  d.mtp.map(([name, a, b, c, e], i) => [
    name,
    a,
    b,
    c,
    e,
    name === "DROP"
      ? "F1"
      : ["HumanEval", "MBPP"].includes(name)
        ? "pass@1"
        : "EM",
    [3, 5, 1, 5, 5, 0, 3, 8, 4][i],
    d.delta(a, b),
    d.delta(c, e),
  ]),
);
data(
  "mmlu-subjects",
  "compute",
  "MMLU 的 57 个学科",
  "表 A6，对照表 6、图 6",
  "五样本准确率。原附表先列 Chinchilla，本文改为先列 Gopher。末列为 Chinchilla 减 Gopher，等权均值由各科分别计算。",
  ["原始科目标识", "Gopher (%)", "Chinchilla (%)", "差值 (pp)"],
  d.bySubject.map(([k, ...row]) => [k, ...row.map((n) => n.toFixed(1))]),
);
data(
  "rdt-omission",
  "rdt",
  "房间 3 · 删除一次试验后的读数",
  "表 2，单次剔除计算",
  "用成功次数 k 推导 (k−1)/7 与 k/7。数值仅检验小样本粒度，不表示置信区间。",
  [
    "模型",
    "成功",
    "失败",
    "原成功率 (%)",
    "去掉一次成功 (%)",
    "去掉一次失败 (%)",
  ],
  d.roomAudit.map(([k, n, f, ...xs]) => [
    k,
    n,
    f,
    ...xs.map((v) => v.toFixed(1)),
  ]),
);
data(
  "scaling",
  "compute",
  "训练算力的分配指数",
  "表 2",
  "模型参数量对应指数 a，训练词元量对应指数 b。",
  ["方法", "参数指数 a", "词元指数 b"],
  d.scaling,
);
data(
  "scaling-projections",
  "compute",
  "方法一的预算外推",
  "表 3",
  "论文预测值。Chinchilla 实际训练量另见表 4。",
  ["参数量 (十亿)", "算力 (FLOPs)", "训练词元量 (十亿)"],
  d.projections.map(([p, f, n]) => [p, f.toExponential(2), n]),
);
data(
  "commonsense",
  "compute",
  "零样本常识任务",
  "表 8",
  "按数据集逐行比较 Gopher 和 Chinchilla 的准确率。",
  ["任务", "Gopher (%)", "Chinchilla (%)"],
  d.commonSense,
);

// BOM and CRLF let spreadsheet applications open the Chinese text directly.
export function csv(rows) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((v) => {
            assert.ok(typeof v === "string" || Number.isFinite(v));
            const s = String(v);
            assert.ok(
              !/^[=+@\t\r\n]/.test(s) &&
                (!s.startsWith("-") || Number.isFinite(Number(s))),
              s,
            );
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(","),
      )
      .join("\r\n") +
    "\r\n"
  );
}
export function exportTable(t) {
  return csv([
    [...t.header, "位置", "文献链接"],
    ...t.rows.map((row) => [...row, t.locator, sources[t.key][3]]),
  ]);
}
