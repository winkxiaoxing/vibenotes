// Blank reports demonstrate the editable data model. Keep signed changes,
// crossings and category rankings visible even before a writer enters data.
// These are fictional, explicitly labelled examples, not research readings.
const samples = {
  "role-service/profile": [
    "不同深度的命中率",
    "%",
    ["问答", "查找", "多跳", "比较", "长文"],
    ["浅层甲", "深层甲", "浅层乙", "深层乙"],
    [
      [64, 73, 49, 58, 45],
      [72, 75, 61, 66, 52],
      [73, 79, 56, 67, 55],
      [81, 83, 70, 72, 61],
    ],
  ],
  "role-service/difference": [
    "答案复核通过率",
    "%",
    ["问答", "查找", "多跳", "比较", "长文"],
    ["检索甲", "检索乙", "融合", "复排"],
    [
      [41, 54, 34, 46, 38],
      [48, 58, 32, 50, 36],
      [45, 62, 38, 49, 42],
      [51, 61, 36, 54, 41],
    ],
  ],
  "role-curator/multiples": [
    "各领域样本的合格率",
    "%",
    ["A", "B", "C", "D", "E", "F", "G", "H"],
    ["原样本", "去重", "精筛"],
    [
      [52, 46, 69, 64, 72, 60, 59, 77],
      [60, 49, 72, 62, 77, 65, 59, 71],
      [68, 61, 73, 65, 75, 64, 66, 76],
    ],
  ],
  "annual-network/compare": [
    "年度验收通过率",
    "%",
    ["计算", "存储", "网络", "容错", "监控", "服务"],
    ["年初", "年中", "试运行", "年末"],
    [
      [62, 70, 40, 58, 64, 65],
      [71, 75, 56, 66, 73, 70],
      [80, 78, 65, 69, 87, 77],
      [84, 86, 74, 67, 91, 85],
    ],
  ],
  "annual-city/multiples": [
    "不同版本的评测结果",
    "分",
    ["检索", "生成", "推理", "代码", "多语", "视觉"],
    ["年初版", "年中版", "年末版"],
    [
      [67, 76, 63, 51, 47, 49],
      [74, 73, 66, 67, 62, 64],
      [79, 78, 77, 65, 71, 72],
    ],
  ],
  "study-spectral/profile": [
    "两组任务的实验表现",
    "%",
    ["常识", "演绎", "数列", "计数", "空间", "符号"],
    ["甲对照", "甲处理", "乙对照", "乙处理"],
    [
      [64, 52, 70, 66, 53, 80],
      [68, 60, 74, 64, 59, 88],
      [78, 60, 77, 71, 62, 85],
      [80, 71, 79, 76, 61, 92],
    ],
  ],
  "slides/multiples": [
    "分组方法的任务得分",
    "分",
    ["新闻", "论文", "问答", "访谈", "摘要"],
    ["方法甲", "方法乙", "方法丙"],
    [
      [56, 67, 49, 72, 58],
      [64, 65, 57, 81, 63],
      [66, 70, 61, 77, 62],
    ],
  ],
  "slides/difference": [
    "单序列的缓存占用",
    "GiB",
    ["8K", "32K", "64K", "128K"],
    ["全量", "共享", "分组"],
    [
      [4, 16, 32, 64],
      [0.5, 2, 4, 8],
      [1, 4, 8, 16],
    ],
  ],
};

export function draftChart(id, layout, spec) {
  const [title, unit, labels, names, rows] = samples[id + "/" + layout];
  if (
    rows.length !== spec.series.length ||
    labels.length !== spec.labels.length ||
    rows.some((r) => r.length !== labels.length)
  )
    throw Error("空稿图表与示例维度不一致 " + id + " " + layout);
  return {
    ...spec,
    title,
    source: "示例数据，待替换",
    unit,
    labels,
    series: rows.map((values, j) => ({ name: names[j], values })),
  };
}

export const fieldNames = {
  calendar: ["季度", "事件", "记录", "决定", "执行条件", "遗留问题"],
  steps: ["序号", "步骤", "操作对象", "读数", "控制条件", "复核项目"],
  calculation: ["步骤", "计算依据", "金额", "计费范围"],
  workflow: ["阶段", "输入", "处理结果"],
  window: ["变量", "实测读数", "核对依据", "允许偏差", "结论"],
  spread: ["规模", "数量", "单位成本", "总用量", "总费用", "说明"],
  mirror: ["问题", "支持证据", "相反证据", "尚缺材料"],
  branches: ["观察对象", "资料来源", "发现", "解释范围"],
  verdict: ["结论", "佐证材料", "适用条件", "下一步"],
  bands: [
    "类别",
    "占比",
    "轮次",
    "输入量",
    "输出量",
    "合计",
    "输入占比",
    "倍率",
  ],
  slope: ["对象", "更新前", "更新后"],
  range: ["样本组", "首轮", "复测"],
  curve: ["时长", "方案甲", "方案乙", "方案丙"],
  plate: ["对象", "实际记录", "核对依据", "样本数", "对照", "差值"],
  heat: ["类别", "条件甲", "条件乙", "条件丙", "条件丁", "条件戊", "条件己"],
};

export const pageTopics = {
  window: [
    "测量值如何与图示对应",
    "把表中的变量对应到图中标记。说明读数来自哪个实验条件。",
    "如何读图",
    "从一个明确的变量说明图中变化。",
    "还缺什么",
    "指出需要加测的条件或样本。",
  ],
  workflow: [
    "操作顺序与中间结果",
    "按操作顺序换入过程图。在右侧记录每一步的输入和产出。",
    "先检查输入",
    "写明开始操作的条件。",
    "再检查输出",
    "解释怎样判断结果合格。",
  ],
  spread: [
    "样本规模如何影响用量",
    "换入对照图。给出每种规模下的用量和单位，并检查推算与实测的差距。",
    "单位换算",
    "说明累计用量的测算方式。",
    "比较边界",
    "写清哪些用量没有计入。",
  ],
  steps: [
    "四个环节如何衔接",
    "按顺序列出操作、条件和读数。图中序号表示处理顺序，各环节的数量单独列在表中。",
  ],
  calculation: [
    "从资源用量推算年度费用",
    "列出每一步的单价、时长和乘数。金额采用同一币种，折扣与附加费单列。",
    "计费范围",
    "说明哪些费用来自账单，哪些属于估算。",
    "与预算对照",
    "指出差异最大的项目及调整办法。",
  ],
  mirror: [
    "同一判断有哪些相反证据",
    "并列支持与反对的观测结果。写明还缺哪组材料能区分两种解释。",
    "可以确认",
    "选一项证据说明适用范围。",
    "需要复查",
    "写清复核人、时间和判定标准。",
  ],
  branches: [
    "从四类观察追溯依据",
    "写清样本来源，逐项列出能够支持的发现和结论的限制。",
    "可以推广的发现",
    "列出不同来源共同支持的结果。",
    "需要单独解释",
    "说明样本构成如何影响结论。",
  ],
  slope: [
    "更新前后的表现如何变化",
    "用同一单位对齐两次测量，标出变化最大的对象。",
    "变化方向",
    "找到上升和下降的项目。",
    "复测条件",
    "核查前后两次的样本和设置是否相同。",
  ],
};

// Separate observations from one another and vary the sign of differences.
export function draftValue(form, row, col) {
  if (form === "calendar" && !col) return "Q" + row;
  if (form === "steps" && !col) return String(row).padStart(2, "0");
  if (form === "curve")
    return col ? 7 * row + 3 * col + ((row * col * 5) % 11) : row * 5;
  if (!col) return "项目 " + row;
  if (form === "mix" && col === 1) return [42, 11, 32, 15, 7, 18][row - 1];
  if (form === "fraction")
    return ["", 80 + row * 10, 12 + row * 7, "件", "待填写"][col];
  if (form === "measures" && col === 1) return "设置 " + row;
  if (form === "trials") return ["", row, 8, "待填写"][col];
  if (form === "slope")
    return [0, 42 + 5 * row, 39 + 5 * row + ((row * 7) % 13)][col];
  if (
    [
      "pairs",
      "range",
      "wings",
      "measures",
      "heat",
      "effects",
      "benchmark",
    ].includes(form)
  ) {
    const index = [
      "pairs",
      "range",
      "wings",
      "measures",
      "heat",
      "effects",
      "benchmark",
    ].indexOf(form);
    const start = 30 + ((row * 13 + index * 5) % 46);
    return start + (((row + 3) * (col + index + 2) + col * 3) % 17) - 6;
  }
  return "待填写";
}
