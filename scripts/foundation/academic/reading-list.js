// A short editorial annotation and a deliberately chosen page for each item.
// The generator cross-checks this list against the live taxonomy and file hashes.
export const issues = [
  // ID, focus page, source keys, annotation
  [
    "study-spectral",
    6,
    ["sc"],
    "同一道骑行题，三种解法给出两个答案。用五组模型的热图检验采样表决的收益，再看结论在哪些任务上失效。",
  ],
  [
    "slides",
    5,
    ["gqa", "llama"],
    "在 T5 上比较多头、单键值头和分组注意力的实测耗时。换到 Llama 3.1 后，根据层数和头数推导缓存用量。",
  ],
  [
    "research-briefing",
    9,
    ["rdt", "pi"],
    "把两种机器人策略放在同一条控制流程中。沿着观测、训练样本和动作序列，追踪一次操作从输入到评分的过程。",
  ],
  [
    "style-paper",
    3,
    ["sc", "wei", "gsm"],
    "五组模型、六项算术任务。逐一删去模型或任务，观察等权均值的变化。附数据、公式和可执行的 Python 复核代码。",
  ],
  [
    "edition-methods",
    2,
    ["compute", "resolution", "refit"],
    "从三种拟合方法读出不同的规模指数，对照 Gopher 和 Chinchilla 的实际训练配置，追溯后来研究对拟合结果的质疑。",
  ],
  [
    "paper-rdt",
    9,
    ["rdt"],
    "英文节选保留原作者、图号和脚注。随文英文图表把三项判据拆开，将成功率还原为每组八次试验中的成功次数。",
  ],
  [
    "paper-pi",
    7,
    ["pi"],
    "英文双栏节选配跨栏原图。方法节的英文图表拆解推理耗时，解释动作执行频率、网络时延与下次观测之间的关系。",
  ],
  [
    "study-acoustics",
    1,
    ["sc"],
    "用数轴还原一道算术题，配对点图标出六项任务的增量。表中每个单元对应一个模型与任务组合。",
  ],
  [
    "study-robot",
    1,
    ["rdt"],
    "原论文连续画面和成功次数并排呈现。左手倒出正确水量与完整任务成功采用不同的判据。",
  ],
  [
    "study-sound",
    2,
    ["sc"],
    "在两组任务间切换，逐格查看 60 组对照。固定模型与题目后，可选择查看贪心解码、采样表决或两者的差值。",
  ],
  [
    "style-signal",
    3,
    ["gqa", "llama"],
    "调整查询头分组，再改变批量、上下文长度和存储精度。计算器显示完整代入过程，实验计时独立列出。",
  ],
  [
    "research-board",
    3,
    ["rdt", "pi"],
    "切换相机序列、策略和测试条件，逐项比较成功次数。切换本机与异机部署，查看推理占控制周期的比例。",
  ],
  [
    "role-service",
    6,
    ["dpr"],
    "评测工程师逐项交代三份底稿。对照两种指标选出的第一名，解释原先判断在哪些测试集上改变，以及还需要哪些回放材料。",
  ],
  [
    "role-curator",
    7,
    ["fine", "datatrove", "fineCurves"],
    "语料审核岗位的基准复核。用五个边界算例检查阈值分歧，对齐八项测试的同一步数，列出教育筛选后需要复查的三个任务。",
  ],
  [
    "annual-city",
    11,
    ["llama", "l3", "l31", "connect", "l32", "l32v", "l33"],
    "对照年度内四次发布和九项同规模评测。逐项列明版本差异、证据限制和回放条件。",
  ],
  [
    "annual-network",
    6,
    ["deep", "moepaper", "d2", "release25", "d25", "release3"],
    "沿着四个季度回看结构、版本合并和实际用量。分开核算正式训练与前期研发，说明披露范围和核算缺口。",
  ],
  [
    "record",
    3,
    ["dpr"],
    "逐项核对训练样本、候选集和答案得分。朱墨台账把五个测试集的命中率与答案得分对齐，留下反例和追查记录。",
  ],
  [
    "daily",
    2,
    ["long"],
    "先画证据在长文里的位置，再用镜像条形图比较闭卷与单段问答。松绿手记把读表的疑问留给下一次复查。",
  ],
  [
    "test",
    2,
    ["code", "evalplus"],
    "从候选样本推导 pass@k，逐步验算组合概率。靛蓝实验簿记录测试集换版前后的读数和仍待检查的用例。",
  ],
  [
    "style-brief",
    3,
    ["lora"],
    "固定参数预算，比较投影位置，再改变秩。藤紫批注逐项记下选择依据、存储成本和需要复评的配置。",
  ],
];

// The workbench and the printed contact sheet should lead with the same
// evidence as the reader. HTML cards use the publisher's captured viewport.
export const focusPages = new Map(issues.map(([id, page]) => [id, page]));

// Distinguish model cards with the same organization and publication year.
export const sourceLabels = {
  sc: "自一致性解码",
  gqa: "分组查询注意力",
  llama: "Llama 3 技术报告",
  l3: "3.0 模型卡",
  l31: "3.1 模型卡",
  l32: "3.2 文本",
  connect: "Connect 公告",
  l32v: "3.2 视觉",
  l33: "3.3 指令版",
  moepaper: "DeepSeekMoE",
  d2: "DeepSeek-V2",
  d25: "V2.5 模型卡",
  release25: "V2.5 发布",
  release3: "V3 发布",
  datatrove: "DataTrove v0.6.0",
  dpr: "稠密段落检索",
  fine: "FineWeb",
  fineCurves: "FineWeb 作图数据",
  deep: "DeepSeek-V3 报告",
  code: "HumanEval",
  evalplus: "EvalPlus",
  long: "长上下文",
  lora: "低秩适配",
  compute: "训练算力分配",
  rdt: "RDT-1B",
  pi: "π₀",
  wei: "思维链提示",
  gsm: "GSM8K",
  resolution: "规模律的差异",
  refit: "Chinchilla 重拟合",
};
export const scAbstract = "https://arxiv.org/abs/2203.11171";
