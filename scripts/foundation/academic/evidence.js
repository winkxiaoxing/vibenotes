// Source values are transcribed at the precision of the identified tables.
// Keep reported values separate from calculations. These are publishing
// inputs, never defaults in the renderer or a request to fetch a remote asset.
export const papers = {
  sc: [
    "Wang et al.",
    "Self-Consistency Improves Chain of Thought Reasoning in Language Models",
    "ICLR 2023",
    "https://openreview.net/pdf/9d06013867701125040af03996c3aefddc8d58d1.pdf",
    "§§2–3，表 2–5、8",
  ],
  gqa: [
    "Ainslie et al.",
    "GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints",
    "EMNLP 2023",
    "https://aclanthology.org/2023.emnlp-main.298.pdf",
    "图 1–2、表 1、§3.1",
  ],
  dpr: [
    "Karpukhin et al.",
    "Dense Passage Retrieval for Open-Domain Question Answering",
    "EMNLP 2020",
    "https://aclanthology.org/2020.emnlp-main.550.pdf",
    "§§3–6，表 1–4",
  ],
  fine: [
    "Penedo et al.",
    "The FineWeb Datasets: Decanting the Web for the Finest Text Data at Scale",
    "2024",
    "https://arxiv.org/pdf/2406.17557",
    "§4，图 10–11，附录表 2–3",
  ],
  llama: [
    "Dubey et al.",
    "The Llama 3 Herd of Models",
    "2024",
    "https://arxiv.org/pdf/2407.21783",
    "表 1–3、5–7，§3.3.4",
  ],
  deep: [
    "DeepSeek-AI",
    "DeepSeek-V3 Technical Report",
    "2024",
    "https://arxiv.org/pdf/2412.19437v1",
    "表 1、3、4，§§2–4",
  ],
  code: [
    "Chen et al.",
    "Evaluating Large Language Models Trained on Code",
    "2021",
    "https://arxiv.org/pdf/2107.03374",
    "§2，式 1，图 3、6，表 1",
  ],
  long: [
    "Liu et al.",
    "Lost in the Middle: How Language Models Use Long Contexts",
    "TACL 2024",
    "https://aclanthology.org/2024.tacl-1.9.pdf",
    "表 1，图 2、7、9",
  ],
  lora: [
    "Hu et al.",
    "LoRA: Low-Rank Adaptation of Large Language Models",
    "ICLR 2022",
    "https://arxiv.org/pdf/2106.09685",
    "§§4、7，表 5、6",
  ],
  compute: [
    "Hoffmann et al.",
    "Training Compute-Optimal Large Language Models",
    "2022",
    "https://arxiv.org/pdf/2203.15556",
    "§§3–4，表 2–4、6、8",
  ],
  rdt: [
    "S. Liu et al.",
    "RDT-1B: a Diffusion Foundation Model for Bimanual Manipulation",
    "ICLR 2025",
    "https://arxiv.org/pdf/2410.07864",
    "§5.1，表 2–3，图 3、5、10",
  ],
  pi: [
    "Black et al.",
    "π₀: A Vision-Language-Action Flow Model for General Robot Control",
    "2024",
    "https://arxiv.org/pdf/2410.24164",
    "图 1、3、4，附录推理时延表",
  ],
};
export const reading = (id) => {
  const [authors, title, year, url] = papers[id];
  return authors + " (" + year + "). " + title + ". " + url;
};
export const delta = (a, b) => +(b - a).toFixed(5);
export const signed = (v, places = 1) =>
  (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(places);
export const differences = (a, b) => b.map((n, i) => delta(a[i], n));

// Wang et al. Tables 2 and 3. Within each model, greedy CoT comes first.
// The SC column is the mean over ten runs of 40 samples per question.
export const arithmetic = [
  "AddSub",
  "MultiArith",
  "ASDiv",
  "AQuA",
  "SVAMP",
  "GSM8K",
];
export const symbolic = [
  "CSQA",
  "StrategyQA",
  "ARC-e",
  "ARC-c",
  "Letter (4)",
  "Coinflip (4)",
];
export const reasoning = [
  {
    model: "UL2-20B",
    sampling: "T = 0.5, top-k = 40",
    math: [
      [18.2, 10.7, 16.9, 23.6, 12.6, 4.1],
      [24.8, 15.0, 21.5, 26.9, 19.4, 7.3],
    ],
    other: [
      [51.4, 53.3, 61.6, 42.9, 0, 50.4],
      [55.7, 54.9, 69.8, 49.5, 0, 50.5],
    ],
  },
  {
    model: "LaMDA-137B",
    sampling: "T = 0.5, top-k = 40",
    math: [
      [52.9, 51.8, 49.0, 17.7, 38.9, 17.1],
      [63.5, 75.7, 58.2, 26.8, 53.3, 27.7],
    ],
    other: [
      [57.9, 65.4, 75.3, 55.1, 8.2, 72.4],
      [63.1, 67.8, 79.3, 59.8, 8.2, 73.5],
    ],
  },
  {
    model: "PaLM-540B",
    sampling: "T = 0.7, top-k = 40",
    math: [
      [91.9, 94.7, 74.0, 35.8, 79.0, 56.5],
      [93.7, 99.3, 81.9, 48.3, 86.6, 74.4],
    ],
    other: [
      [79.0, 75.3, 95.3, 85.2, 65.8, 88.2],
      [80.7, 81.6, 96.4, 88.7, 70.8, 91.2],
    ],
  },
  {
    model: "code-davinci-001",
    sampling: "T = 0.7, 无 top-k 截断",
    math: [
      [57.2, 59.5, 52.7, 18.9, 39.8, 14.6],
      [67.8, 82.7, 61.9, 25.6, 54.5, 23.4],
    ],
    other: [
      [46.6, 56.7, 63.1, 43.1, 7.8, 71.4],
      [54.9, 61.7, 72.1, 53.7, 10.0, 75.9],
    ],
  },
  {
    model: "code-davinci-002",
    sampling: "T = 0.7, 无 top-k 截断",
    math: [
      [89.4, 96.2, 80.1, 39.8, 75.8, 60.1],
      [91.6, 100, 87.8, 52, 86.8, 78],
    ],
    other: [
      [79, 73.4, 94, 83.6, 70.4, 99],
      [81.5, 79.8, 96, 87.5, 73.4, 99.5],
    ],
  },
];
export const inference = [
  // Table 5, PaLM-540B
  ["任务", "直接作答", "贪心 CoT", "自一致性"],
  ["ANLI R1", 69.1, 68.8, 78.5],
  ["ANLI R2", 55.8, 58.9, 64.5],
  ["ANLI R3", 55.8, 60.6, 63.4],
  ["e-SNLI", 85.8, 81.0, 88.4],
  ["RTE", 84.8, 79.1, 86.3],
  ["BoolQ", 71.3, 74.2, 78.4],
];

// Ainslie et al. Table 1. Timing is per sample per TPUv4 chip. The mean
// given by the authors combines unlike metrics, keep it as a score.
export const t5 = [
  [
    "模型",
    "秒",
    "均分",
    "CNN",
    "arXiv",
    "PubMed",
    "MediaSum",
    "MultiNews",
    "WMT",
    "TriviaQA",
  ],
  ["MHA-L", 0.37, 46.0, 42.9, 44.6, 46.2, 35.5, 46.6, 27.7, 78.2],
  ["MHA", 1.51, 47.2, 43.8, 45.6, 47.5, 36.4, 46.9, 28.4, 81.9],
  ["MQA", 0.24, 46.6, 43.0, 45.0, 46.9, 36.1, 46.5, 28.5, 81.3],
  ["GQA-8", 0.28, 47.1, 43.5, 45.4, 47.7, 36.3, 47.2, 28.4, 81.6],
];
export const llamaShapes = [
  // Dubey et al. Table 3
  {
    id: "8B",
    layers: 32,
    width: 4096,
    ffn: 14336,
    peak: 0.0003,
    queries: 32,
    kv: 8,
  },
  {
    id: "70B",
    layers: 80,
    width: 8192,
    ffn: 28672,
    peak: 0.00015,
    queries: 64,
    kv: 8,
  },
  {
    id: "405B",
    layers: 126,
    width: 16384,
    ffn: 53248,
    peak: 0.00008,
    queries: 128,
    kv: 8,
  },
];
export const cacheBytes = (m, length, groups = m.kv, batch = 1, bytes = 2) =>
  2 * m.layers * batch * length * groups * (m.width / m.queries) * bytes;
export const cacheGiB = (...args) => cacheBytes(...args) / 2 ** 30;

// Karpukhin et al., test sets in Table 2, training ablations in Table 3,
// end-to-end exact match in Table 4. Do not pool development and test.
export const tasks = ["NQ", "TriviaQA", "WQ", "TREC", "SQuAD"];
// Karpukhin et al., Table 1. Columns are original train, retained train,
// development and test questions. A removed training question is not a
// retrieval miss on the test split.
export const dprSplits = [
  [79168, 58880, 8757, 3610],
  [78785, 60413, 8837, 11313],
  [3417, 2474, 361, 2032],
  [1353, 1125, 133, 694],
  [78713, 70096, 8886, 10570],
];
export const retrieval = {
  bm25: [
    [59.1, 66.9, 55.0, 70.9, 68.8],
    [73.7, 76.7, 71.1, 84.1, 80.0],
    [32.6, 52.4, 29.9, 24.9, 38.1],
  ],
  dpr: [
    [78.4, 79.4, 73.2, 79.8, 63.2],
    [85.4, 85.0, 81.4, 89.1, 77.2],
    [41.5, 56.8, 34.6, 25.9, 29.8],
  ],
  hybrid: [
    [76.6, 79.8, 71.0, 85.2, 71.5],
    [83.8, 84.5, 80.5, 92.7, 81.3],
    [39.0, 57.0, 35.2, 28.0, 36.7],
  ],
  multi: [
    [79.4, 78.8, 75.0, 89.1, 51.6],
    [86.0, 84.7, 82.9, 93.9, 67.6],
    [41.5, 56.8, 42.4, 49.4, 24.1],
  ],
};
export const negatives = [
  ["批内负例", "Top-5", "Top-20", "Top-100", "难负例 / 问"],
  ["7", 51.1, 69.1, 80.8, 0],
  ["31", 52.1, 70.8, 82.1, 0],
  ["127", 55.8, 73.0, 83.1, 0],
  ["31 + 32", 65.0, 77.3, 84.4, 1],
  ["31 + 64", 64.5, 76.4, 84.0, 2],
  ["127 + 128", 65.8, 78.0, 84.9, 1],
];

// Hu et al. Tables 5 and 6. Every column of Table 5 has the same
// parameter budget, while columns of Table 6 change the rank.
export const adapterBudget = [
  ["Q", 8, 70.4, 91.0],
  ["K", 8, 70.0, 90.8],
  ["V", 8, 73.0, 91.0],
  ["O", 8, 73.2, 91.3],
  ["Q + K", 4, 71.4, 91.3],
  ["Q + V", 4, 73.7, 91.3],
  ["Q + K + V + O", 2, 73.7, 91.7],
];
export const adapterRanks = [1, 2, 4, 8, 64];
export const adapterScores = [
  ["WikiSQL", "Q", [68.8, 69.6, 70.5, 70.4, 70.0]],
  ["WikiSQL", "Q + V", [73.4, 73.3, 73.7, 73.8, 73.5]],
  ["WikiSQL", "全部", [74.1, 73.7, 74.0, 74.0, 73.9]],
  ["MultiNLI", "Q", [90.7, 90.9, 91.1, 90.7, 90.7]],
  ["MultiNLI", "Q + V", [91.3, 91.4, 91.3, 91.6, 91.4]],
  ["MultiNLI", "全部", [91.2, 91.7, 91.7, 91.5, 91.4]],
];
export const humanEval = [
  // Chen et al., Table 1, Codex only
  ["12M", 2.0, 3.62, 8.58],
  ["25M", 3.21, 7.1, 12.89],
  ["42M", 5.06, 8.8, 15.55],
  ["85M", 8.22, 12.81, 22.4],
  ["300M", 13.17, 20.37, 36.27],
  ["679M", 16.22, 25.7, 40.95],
  ["2.5B", 21.36, 35.42, 59.5],
  ["12B", 28.81, 46.81, 72.31],
];
export const contextQA = [
  // Liu et al., TACL, Table 1. Closed book / oracle.
  ["LongChat-13B (16K)", 35.0, 83.4],
  ["MPT-30B-Instruct", 31.5, 81.9],
  ["GPT-3.5-Turbo", 56.1, 88.3],
  ["GPT-3.5-Turbo (16K)", 56.0, 88.6],
  ["Claude-1.3", 48.3, 76.1],
  ["Claude-1.3 (100K)", 48.2, 76.4],
];
export const robots = [
  // RDT Table 2. Only the third column tests volume alone.
  ["回归", 12.5, 50, 12.5],
  ["小模型", 37.5, 62.5, 25],
  ["从头训练", 0, 25, 62.5],
  ["完整模型", 50, 62.5, 100],
];
// RDT Table 3. Only the Total columns; do not confuse a grasp or
// correct volume with completion. The population is eight per condition.
export const robotTotals = [
  ["已见杯 1", 0, 0, 0, 0, 50],
  ["新杯 1", 0, 0, 0, 0, 75],
  ["新杯 2", 0, 0, 0, 0, 50],
  ["房间 1", 0, 0, 0, 25, 62.5],
  ["房间 2", 37.5, 0, 0, 75, 100],
  ["房间 3", 12.5, 0, 0, 25, 62.5],
];
export const timing = [14, 32, 27, 13]; // π₀, p. 16. Last term off-board only.

// Penedo et al. Appendix F.4, Table 3. Lower perplexity indicates a
// better fit. These columns are not success rates.
export const paloma = [
  // Scores are read per domain.
  ["arXiv", 32.338, 23.368],
  ["Books", 22.095, 23.953],
  ["C4", 12.685, 15.599],
  ["Common Crawl", 8.0, 8.979],
  ["GitHub", 5.613, 5.247],
  ["Stack Exchange", 9.055, 8.862],
  ["Wikipedia", 8.741, 8.608],
];
// Table 2, filters evaluated separately. The removed token shares overlap.
export const filters = [
  ["标点结尾行", "≥ 12%", 42.85, 10.14],
  ["重复行字符", "≤ 1%", 42.78, 12.47],
  ["短行占比", "≤ 67%", 42.65, 3.37],
  ["每行均词数", "≥ 7", 42.56, 2.32],
  ["每行均词数", "≥ 9", 42.27, 4.47],
];

// Dubey et al. Table 2, only post-trained 3.1 models. Preserve each
// prompting condition when changing the subset shown.
export const llamaBench = [
  ["MMLU", "5-shot", 69.4, 83.6, 87.3],
  ["MMLU-Pro", "5-shot CoT", 48.3, 66.4, 73.3],
  ["HumanEval", "0-shot", 72.6, 80.5, 89.0],
  ["MBPP+", "0-shot", 72.8, 86.0, 88.6],
  ["GSM8K", "8-shot CoT", 84.5, 95.1, 96.8],
  ["MATH", "0-shot CoT", 51.9, 68.0, 73.8],
  ["GPQA", "0-shot CoT", 32.8, 46.7, 51.1],
  ["MGSM", "0-shot CoT", 68.9, 86.9, 91.6],
];
// Dubey et al. Table 5 and §3.3.4. Keep the typeset shares even where
// they disagree with the event counts. Never silently "fix" the paper.
export const llamaInterruptions = [
  ["GPU 故障", "Faulty GPU", 148, 30.1],
  ["HBM3 显存", "GPU HBM3 Memory", 72, 17.2],
  ["软件缺陷", "Software Bug", 54, 12.9],
  ["交换机或线缆", "Network Switch/Cable", 35, 8.4],
  ["主机维护", "Host Maintenance", 32, 7.6],
  ["GPU SRAM", "GPU SRAM Memory", 19, 4.5],
  ["GPU 系统处理器", "GPU System Processor", 17, 4.1],
  ["网卡", "NIC", 7, 1.7],
  ["NCCL 超时", "NCCL Watchdog Timeouts", 7, 1.7],
  ["静默数据损坏", "Silent Data Corruption", 6, 1.4],
  ["散热或传感器", "GPU Thermal Interface + Sensor", 6, 1.4],
  ["固态硬盘", "SSD", 3, 0.7],
  ["电源", "Power Supply", 3, 0.7],
  ["机箱", "Server Chassis", 2, 0.5],
  ["扩展板", "IO Expansion Board", 2, 0.5],
  ["依赖项", "Dependency", 2, 0.5],
  ["CPU", "CPU", 2, 0.5],
  ["系统内存", "System Memory", 2, 0.5],
];
export const unexpectedCount = llamaInterruptions.reduce((n, r) => n + r[2], 0);
export const llamaSft = [
  // Table 7. % examples, turns, tokens / example, context, final response.
  // Keep the three independently reported lengths, including the small
  // residual between the total and the two components in the source.
  ["通用英语", 52.66, 6.3, 974.0, 656.7, 317.1],
  ["代码", 14.89, 2.7, 753.3, 378.8, 374.5],
  ["多语言", 3.01, 2.7, 520.5, 230.8, 289.7],
  ["考试类", 8.14, 2.3, 297.8, 124.4, 173.4],
  ["推理与工具", 21.19, 3.1, 661.6, 359.8, 301.9],
  ["长上下文", 0.11, 6.7, 38135.6, 37395.2, 740.5],
];

// DeepSeek-V3 report, Table 1, thousands of H800 GPU hours.
export const deepHours = [
  ["预训练", 2664],
  ["上下文扩展", 119],
  ["后训练", 5],
];
export const deepBase = [
  // Table 3, base models only, V2 then V3
  ["MMLU", 5, 78.4, 87.1],
  ["MMLU-Pro", 5, 51.4, 64.4],
  ["GSM8K", 8, 81.6, 89.3],
  ["MATH", 4, 43.4, 61.6],
  ["C-Eval", 5, 81.4, 90.1],
  ["CMMLU", 5, 84.0, 88.8],
  ["RACE-M", 5, 73.1, 67.1],
  ["CMRC", 1, 77.4, 76.3],
];
// DeepSeek-V3 v1 Table 3 has two further base-model columns on the
// very same rows: Qwen2.5 72B and Llama 3.1 405B. Preserve the task key.
export const baseComparators = {
  MMLU: [85, 84.4],
  "MMLU-Pro": [58.3, 52.8],
  GSM8K: [88.3, 83.5],
  MATH: [54.4, 49],
  "C-Eval": [89.2, 72.5],
  CMMLU: [89.5, 73.7],
  "RACE-M": [68.1, 74.2],
  CMRC: [75.8, 76.0],
};
// DeepSeek-V3 v1, §4.3. Nominal lengths use the explicit
// 1024 tokens per K assumption in the illustration, never chip timing.
export const contextPhases = [
  [32, 1920, 1000],
  [128, 480, 1000],
];
export const mtpRuns = [
  [15.7, 2.4, 1330],
  [228.7, 20.9, 540],
];
export const mtp = [
  // Table 4, two *smaller* systems. Baseline, +MTP.
  ["BBH", 39.0, 41.4, 70.0, 70.7],
  ["MMLU", 50.0, 53.3, 67.5, 66.6],
  ["DROP", 39.2, 41.3, 68.5, 70.6],
  ["TriviaQA", 56.9, 57.7, 67.0, 67.3],
  ["NQ", 22.7, 22.3, 27.2, 28.5],
  ["HumanEval", 20.7, 26.8, 44.5, 53.7],
  ["MBPP", 35.8, 36.8, 61.6, 62.2],
  ["GSM8K", 25.4, 31.4, 72.3, 74.0],
  ["MATH", 10.7, 12.6, 38.6, 39.8],
];
export const scaling = [
  // Hoffmann et al. Table 2, exponents a, b
  ["训练曲线包络", 0.5, 0.5],
  ["等算力剖面", 0.49, 0.51],
  ["参数化损失", 0.46, 0.54],
  ["Kaplan 等", 0.73, 0.27],
];
export const commonSense = [
  // Table 8, 0-shot, Gopher then Chinchilla
  ["HellaSwag", 79.2, 80.8],
  ["PIQA", 81.8, 81.8],
  ["WinoGrande", 70.1, 74.9],
  ["SIQA", 50.6, 51.3],
  ["BoolQ", 79.3, 83.7],
];

export const projections = [
  // Hoffmann et al. Table 3 only, approach 1.
  [0.4, 1.92e19, 8],
  [1, 1.21e20, 20.2],
  [10, 1.23e22, 205.1],
  [67, 5.76e23, 1500],
  [175, 3.85e24, 3700],
  [280, 9.9e24, 5900],
  [520, 3.43e25, 11000],
  [1000, 1.27e26, 21200],
  [10000, 1.3e28, 216200],
];
papers.resolution = [
  "Porian et al.",
  "Resolving Discrepancies in Compute-Optimal Scaling of Language Models",
  "NeurIPS 2024",
  "https://proceedings.nips.cc/paper_files/paper/2024/hash/b6341525cd84f3be0ef203e4d7cd8556-Abstract-Conference.html",
  "摘要及论文",
];
papers.refit = [
  "Besiroglu et al.",
  "Chinchilla Scaling: A Replication Attempt",
  "2024",
  "https://arxiv.org/abs/2404.10102",
  "摘要，方法三的重拟合",
];

papers.evalplus = [
  "J. Liu et al.",
  "Is Your Code Generated by ChatGPT Really Correct? Rigorous Evaluation of Large Language Models for Code Generation",
  "2023",
  "https://arxiv.org/pdf/2305.01210",
  "§3、表 2–3",
];
export const strongerTests = [
  // EvalPlus Table 3, greedy pass@1 (star) only.
  ["GPT-4", 88.4, 76.2],
  ["Phind-CodeLlama 34B", 71.3, 67.1],
  ["WizardCoder-CodeLlama 34B", 73.2, 64.6],
  ["ChatGPT", 73.2, 63.4],
  ["CodeLlama 34B", 51.8, 42.7],
  ["StarCoder 15B", 34.1, 29.3],
];
export function passAtK(n, correct, k) {
  if (
    ![n, correct, k].every(Number.isSafeInteger) ||
    n < 1 ||
    correct < 0 ||
    correct > n ||
    k < 1 ||
    k > n
  )
    throw RangeError("Invalid n, c, or k");
  if (n - correct < k) return 1;
  let miss = 1;
  for (let i = 0; i < k; i++) miss *= (n - correct - i) / (n - i);
  return 1 - miss;
}

// The annual reports close on 31 Dec 2024. Link to contemporary disclosures,
// keeping announcement dates distinct from initial arXiv submission dates.
const modelCard = (id, scope) => [
  "Meta",
  id + " · Model card",
  "2024",
  "https://huggingface.co/meta-llama/" + id,
  scope,
];
Object.assign(papers, {
  l3: modelCard("Meta-Llama-3-8B", "4 月 18 日，模型规模与上下文规格"),
  l31: modelCard("Llama-3.1-8B", "7 月 23 日，三种规模及上下文长度"),
  connect: [
    "Meta",
    "Meta’s AI Products Just Got Smarter and More Useful",
    "2024",
    "https://about.fb.com/news/2024/09/metas-ai-product-news-connect/",
    "9 月 25 日 Connect 公告，3.2 的图文能力",
  ],
  l32: modelCard("Llama-3.2-1B", "小型文本模型与后续量化版本"),
  l32v: modelCard("Llama-3.2-11B-Vision", "9 月 25 日，图文模型的输入和输出"),
  l33: modelCard(
    "Llama-3.3-70B-Instruct",
    "12 月 6 日，Benchmarks – English Text",
  ),
  moepaper: [
    "Dai et al.",
    "DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models",
    "2024",
    "https://arxiv.org/abs/2401.06066",
    "1 月 11 日，初稿摘要与共享专家",
  ],
  d2: [
    "DeepSeek-AI",
    "DeepSeek-V2: A Strong, Economical, and Efficient Mixture-of-Experts Language Model",
    "2024",
    "https://arxiv.org/abs/2405.04434",
    "5 月 7 日，初稿日期与模型参数",
  ],
  d25: [
    "DeepSeek-AI",
    "DeepSeek-V2.5 · Model card",
    "2024",
    "https://huggingface.co/deepseek-ai/DeepSeek-V2.5",
    "§1，通用与代码模型合并及评测对照",
  ],
  release25: [
    "DeepSeek",
    "DeepSeek-V2.5: A New Open-Source Model Combining General and Coding Capabilities",
    "2024",
    "https://api-docs.deepseek.com/news/news0905/",
    "9 月 5 日，版本发布",
  ],
  release3: [
    "DeepSeek",
    "Introducing DeepSeek-V3",
    "2024",
    "https://api-docs.deepseek.com/news/news1226/",
    "12 月 26 日，版本发布",
  ],
});

// Instruct results from the *same table* in the December model card.
// Columns: 3.1 8B, 3.1 70B, 3.3 70B, 3.1 405B. These are heterogeneous
// metrics. Don't pool them or splice in July's GPQA / non-CoT MMLU rows.
export const decemberBench = [
  ["MMLU", "0-shot CoT", "macro accuracy", 73.0, 86.0, 86.0, 88.6],
  ["MMLU-Pro", "5-shot CoT", "macro accuracy", 48.3, 66.4, 68.9, 73.3],
  ["IFEval", "未列", "按模型卡", 80.4, 87.5, 92.1, 88.6],
  ["GPQA Diamond", "0-shot CoT", "accuracy", 31.8, 48.0, 50.5, 49.0],
  ["HumanEval", "0-shot", "pass@1", 72.6, 80.5, 88.4, 89.0],
  ["MBPP+", "0-shot", "pass@1", 72.8, 86.0, 87.6, 88.6],
  ["MATH", "0-shot CoT", "sympy_intersection_score", 51.9, 68.0, 77.0, 73.8],
  [
    "BFCL v2",
    "0-shot",
    "overall_ast_summary/macro_avg/valid",
    65.4,
    77.5,
    77.3,
    81.1,
  ],
  ["MGSM", "0-shot", "EM", 68.9, 86.9, 91.1, 91.6],
];
export const septemberBench = [
  // DeepSeek-V2.5 card. V2-0628, Coder-V2-0724 and V2.5, in that order.
  ["AlpacaEval 2.0", 46.6, 44.5, 50.5],
  ["ArenaHard", 68.3, 66.3, 76.2],
  ["AlignBench", 7.88, 7.91, 8.04],
  ["MT-Bench", 8.85, 8.91, 9.02],
  ["HumanEval Python", 84.5, 87.2, 89.0],
  ["HumanEval Multi", 73.8, 74.8, 73.8],
  ["LiveCodeBench (01–09)", 36.6, 39.7, 41.8],
  ["Aider", 69.9, 72.9, 72.2],
  ["SWE-verified", "N/A", 19, 16.8],
  ["DS-FIM-Eval", "N/A", 73.2, 78.3],
  ["DS-Arena-Code", "N/A", 49.5, 63.1],
];

papers.datatrove = [
  "Hugging Face",
  "DataTrove · FineWebQualityFilter",
  "v0.6.0",
  "https://raw.githubusercontent.com/huggingface/datatrove/v0.6.0/src/datatrove/pipeline/filters/fineweb_quality_filter.py",
  "第 12–17、30–45 行，默认参数与拒绝条件。该版本不能代替原实验日志。",
];

// Compare method ranks using only the three Single settings. This is an
// ex-post audit of published numbers, not a rule for choosing on the test set.
const methods = [retrieval.bm25, retrieval.dpr, retrieval.hybrid];
export const selectionAudit = tasks.map((name, i) => {
  const best = (j) => {
    const values = methods.map((method) => method[j][i]);
    return values.indexOf(Math.max(...values));
  };
  const match = best(0),
    answer = best(2);
  return [name, match, answer, methods[match][2][i], methods[answer][2][i]];
});
// Normalized values are arithmetic boundary cases, not measured web pages.
// Isolate the duplicated line rule, holding all other tests constant.
export const thresholdAudit = [0.0099, 0.01, 0.0101, 0.05, 0.1].map((ratio) => {
  const result = (drop) => (drop ? "剔除" : "保留");
  return [
    (ratio * 100).toFixed(2),
    result(ratio >= 0.1),
    result(ratio > 0.01),
    result(ratio > 0.01),
  ];
});

// Hoffmann et al., Table A6. The appendix prints Chinchilla first.
// Store Gopher first to keep the direction of change consistent with Table 8.
export const mmluSubjects = [
  ["abstract_algebra", 25.0, 31.0],
  ["anatomy", 56.3, 70.4],
  ["astronomy", 65.8, 73.0],
  ["business_ethics", 70.0, 72.0],
  ["clinical_knowledge", 67.2, 75.1],
  ["college_biology", 70.8, 79.9],
  ["college_chemistry", 45.0, 51.0],
  ["college_computer_science", 49.0, 51.0],
  ["college_mathematics", 37.0, 32.0],
  ["college_medicine", 60.1, 66.5],
  ["college_physics", 34.3, 46.1],
  ["computer_security", 65.0, 76.0],
  ["conceptual_physics", 49.4, 67.2],
  ["econometrics", 43.0, 38.6],
  ["electrical_engineering", 60.0, 62.1],
  ["elementary_mathematics", 33.6, 41.5],
  ["formal_logic", 35.7, 33.3],
  ["global_facts", 38.0, 39.0],
  ["high_school_biology", 71.3, 80.3],
  ["high_school_chemistry", 47.8, 58.1],
  ["high_school_computer_science", 54.0, 58.0],
  ["high_school_european_history", 72.1, 78.8],
  ["high_school_geography", 76.8, 86.4],
  ["high_school_gov_and_politics", 83.9, 91.2],
  ["high_school_macroeconomics", 65.1, 70.5],
  ["high_school_mathematics", 23.7, 31.9],
  ["high_school_microeconomics", 66.4, 77.7],
  ["high_school_physics", 33.8, 36.4],
  ["high_school_psychology", 81.8, 86.6],
  ["high_school_statistics", 50.0, 58.8],
  ["high_school_us_history", 78.9, 83.3],
  ["high_school_world_history", 75.1, 85.2],
  ["human_aging", 66.4, 77.6],
  ["human_sexuality", 67.2, 86.3],
  ["international_law", 77.7, 90.9],
  ["jurisprudence", 71.3, 79.6],
  ["logical_fallacies", 72.4, 80.4],
  ["machine_learning", 41.1, 41.1],
  ["management", 77.7, 82.5],
  ["marketing", 83.3, 89.7],
  ["medical_genetics", 69.0, 69.0],
  ["miscellaneous", 75.7, 84.5],
  ["moral_disputes", 66.8, 77.5],
  ["moral_scenarios", 40.2, 36.5],
  ["nutrition", 69.9, 77.1],
  ["philosophy", 68.8, 79.4],
  ["prehistory", 67.6, 81.2],
  ["professional_accounting", 44.3, 52.1],
  ["professional_law", 44.5, 56.5],
  ["professional_medicine", 64.0, 75.4],
  ["professional_psychology", 68.1, 75.7],
  ["public_relations", 71.8, 73.6],
  ["security_studies", 64.9, 75.9],
  ["sociology", 84.1, 91.0],
  ["us_foreign_policy", 81.0, 92.0],
  ["virology", 47.0, 53.6],
  ["world_religions", 84.2, 87.7],
];
export const bySubject = mmluSubjects.map(([name, g, c]) => [
  name,
  g,
  c,
  delta(g, c),
]);
export const modelGap = bySubject.toSorted((a, b) => a[3] - b[3]);

// Percentage bounds from the two marginals. No independence or synthetic
// problem-level outcomes. Printed accuracies are treated as exact inputs.
export function changes(before, after) {
  return {
    both: [Math.max(0, delta(100, before + after)), Math.min(before, after)],
    fixed: [
      Math.max(0, delta(before, after)),
      Math.min(after, delta(before, 100)),
    ],
    lost: [
      Math.max(0, delta(after, before)),
      Math.min(before, delta(after, 100)),
    ],
  };
}
export const palmArithmetic = arithmetic.map((task, j) => {
  const [before, after] = reasoning[2].math.map((row) => row[j]);
  return {
    task,
    before,
    after,
    gain: delta(before, after),
    ...changes(before, after),
  };
});

// Possible retained success rates after omitting exactly one observation.
// Enumerate feasible outcomes of the omitted trial, never assume its order.
export function omitTrial(k, n = 8) {
  if (
    !Number.isSafeInteger(k) ||
    !Number.isSafeInteger(n) ||
    n < 2 ||
    k < 0 ||
    k > n
  )
    throw Error("Invalid trial count");
  return [Math.max(0, k - 1), Math.min(k, n - 1)].map(
    (v) => (100 * v) / (n - 1),
  );
}
export const roomAudit = robots.map(([name, , p]) => {
  const k = (p * 8) / 100;
  return [name, k, 8 - k, p, ...omitTrial(k)];
});
export const onboard = timing.slice(0, 3).reduce((s, x) => s + x, 0);
export const remote = onboard + timing[3];
// Round only after division, at 0.01 percentage point precision.
export const durationShare = (time, window) =>
  (Math.round((time * 10000) / window) / 100).toFixed(2);

// Use printed tenths as integers before aggregating. Models and tasks
// are weighted equally here, irrespective of test-set size.
export function mathSummary(values) {
  const xs = values.map((x) => Math.round(x * 10)).toSorted((a, b) => a - b);
  const n = xs.length;
  return {
    mean: xs.reduce((a, b) => a + b, 0) / (10 * n),
    median: (xs[Math.floor((n - 1) / 2)] + xs[Math.floor(n / 2)]) / 20,
    min: xs[0] / 10,
    max: xs[n - 1] / 10,
  };
}
export const modelGains = reasoning.map(({ model, math }, i) => {
  const row = differences(...math);
  return {
    name: i < 3 ? model : "GPT-3 · 00" + (i - 2),
    row,
    ...mathSummary(row),
  };
});
export const taskGains = arithmetic.map((task, j) => ({
  task,
  ...mathSummary(modelGains.map((m) => m.row[j])),
}));
export const allGains = mathSummary(modelGains.flatMap((m) => m.row));

// Wang et al., GSM8K. Conventional few-shot CoT from Table 2,
// the three alternative prompts from Table 8.
const usual = (i) => [
  "常规示范",
  i,
  2,
  ...reasoning[i].math.map((row) => row.at(-1)),
];
export const promptPairs = [
  usual(1),
  ["有误示范", 1, 8, 14.9, 23.4],
  ["仅列算式", 1, 8, 5.0, 6.5],
  usual(2),
  ["零样本 CoT", 2, 8, 43.0, 69.2],
];

// Forward KV tensors only. Bytes exclude any quantization metadata.
export const cacheCurve = [8, 16, 32, 48, 64, 80, 96, 112, 128].map((k) => [
  k,
  ...llamaShapes.map((m) => cacheGiB(m, k * 1024)),
]);
// One causal self-attention head in the prefill. Count visible pairs,
// including the diagonal, with no cross-sequence attention.
export const causalPairs = (length, batch) =>
  (batch * length * (length + 1)) / 2;
export const cacheLengths = [8192, 32768, 65536, 131072];
export const cacheHeads = cacheLengths.map((t) => [
  t,
  ...[64, 1, 8].map((groups) => cacheGiB(llamaShapes[1], t, groups)),
]);
export const cacheScenarios = [8192, 32768, 131072].flatMap((t) =>
  [1, 4].map((b) => {
    const model = llamaShapes[1];
    const f16 = cacheGiB(model, t, model.kv, b);
    const one = cacheGiB(model, t, model.kv, b, 1);
    return [t, b, t * b, f16, one];
  }),
);

// HuggingFaceFW/blogpost-fineweb-v1, assets/data/plots/edu_ablations.
// Last observed y at the shared x=350.224384 billion training tokens,
// without applying the plotting UI's smoothing window. Store fractions as
// published so the CSV preserves the source precision. Slides use percent.
papers.fineCurves = [
  "HuggingFaceFW",
  "FineWeb · Educational filtering ablations",
  "2024",
  "https://huggingface.co/spaces/HuggingFaceFW/blogpost-fineweb-v1/tree/main/assets/data/plots/edu_ablations",
  "八项 acc_norm，末次检查点",
];
export const educationSplit = {
  train: 410000,
  validation: 50000,
  epochs: 20,
  cutoff: 3,
  score: 82,
};
export const fineEndpoint = [
  [
    "MMLU",
    "mmlu_acc_norm",
    0.3162081837654114,
    0.3296935856342315,
    0.3744533956050873,
  ],
  [
    "ARC",
    "arc_acc_norm",
    0.4435000121593475,
    0.4600000083446502,
    0.5734999775886536,
  ],
  [
    "OBQA",
    "openbookqa_acc_norm",
    0.3720000088214874,
    0.3959999978542328,
    0.4180000126361847,
  ],
  [
    "PIQA",
    "piqa_acc_norm",
    0.7710000276565552,
    0.7609999775886536,
    0.7689999938011169,
  ],
  [
    "WinoG",
    "winogrande_acc_norm",
    0.5609999895095825,
    0.5640000104904175,
    0.578000009059906,
  ],
  [
    "SIQA",
    "siqa_acc_norm",
    0.4009999930858612,
    0.414000004529953,
    0.4040000140666961,
  ],
  [
    "CSQA",
    "commonsense_qa_acc_norm",
    0.3680000007152557,
    0.3680000007152557,
    0.3619999885559082,
  ],
  [
    "HSwag",
    "hellaswag_acc_norm",
    0.6389999985694885,
    0.6269999742507935,
    0.597000002861023,
  ],
];
