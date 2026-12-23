// Semantic keys travel in slide.master.label. The palette is shared by
// template generation, editable slide masters and the authoring contract.
export const academicMasters = {
  // New edition labels are intentionally separate. Saved reports keep
  // their original chapter bands, colors and cover crops.
  ROBOTICS: {
    paper: "FCFDFC",
    ink: "102F37",
    brand: "12635C",
    soft: "E0EFED",
    mark: "AC4622",
    bright: "FFBE80",
    cover: "index",
    note: "青绿标示基线，朱红标记比较条件。保留原论文方法图和图注，在旁边写清操作对象、采样单位和分母。",
  },
  REASONING: {
    paper: "FFFFFF",
    ink: "0B1835",
    brand: "244B89",
    soft: "E5EDFA",
    mark: "784497",
    bright: "FFB347",
    cover: "paths",
    note: "深蓝用于贪心基线，紫色用于另一个条件。用深浅序列读差值，保留单元格里的精确数值。右侧主图应保留图例及全部路径。",
  },
  GROUPED: {
    paper: "FBFDFE",
    ink: "112F48",
    brand: "006778",
    soft: "DCEFF0",
    mark: "B34718",
    bright: "F6B05A",
    cover: "blueprint",
    note: "青蓝标结构，陶橙提示代价与反例。通栏页眉与图注共用左边线。结构图用完整图框，实测和理论预算分列。",
  },
  RETRIEVAL: {
    paper: "FCFDFB",
    ink: "123E3C",
    brand: "24695F",
    soft: "DFEEEA",
    mark: "AE452D",
    bright: "FFBD89",
    cover: "index",
    note: "深绿与陶红表示两种检索方法。成对条带共用零起点和百分比尺度。报告岗位职责时注明实际交付物与评价条件。",
  },
  CORPUS: {
    paper: "FDFAF4",
    ink: "302238",
    brand: "5A426E",
    soft: "ECE5EC",
    mark: "9C4522",
    bright: "F5BD74",
    cover: "folio",
    note: "暖白纸面、紫褐衬线题名与赭色数据。图版左侧留给语料层次，正文先给筛选条件，再展示分布变化。",
  },
  SCALE: {
    paper: "0C1930",
    ink: "F7F9FF",
    brand: "99CCFB",
    soft: "213655",
    mark: "FFB969",
    bright: "F8CA88",
    cover: "panorama",
    note: "深海蓝底，亮蓝与杏色区分两组读数。封面幅宽约为高度的三倍，正文把模型规格、训练记录与任务分数分开。",
  },
  EXPERTS: {
    paper: "FFFFFF",
    ink: "122E53",
    brand: "225991",
    soft: "E4EEFA",
    mark: "AC401B",
    bright: "F4A64F",
    cover: "grid",
    note: "以普蓝定位训练阶段，朱红标出后一个条件。成本页保留硬件、币种与折算假设，性能页逐列注明版本。",
  },
  STACKS: {
    paper: "FBFAF5",
    ink: "143F3B",
    brand: "17635D",
    soft: "D3E7DF",
    mark: "BB4D35",
    bright: "FFC6A8",
    note: "松石绿写服务基线，陶红写改变。书脊式窄栏固定页码，对照页保持两个周期等宽。",
  },
  WEFT: {
    paper: "F8F4EC",
    ink: "27233E",
    brand: "443763",
    soft: "E6DBCC",
    mark: "995218",
    bright: "F4C888",
    note: "织物档案的暖白纸、深紫衬线和黄铜题号。全景交代馆藏，局部展示证据，台账列出复核责任。",
  },
  NIGHT: {
    paper: "101E30",
    ink: "F5F4EC",
    brand: "87C9F6",
    soft: "243A50",
    mark: "FF9E58",
    bright: "FFB765",
    note: "以深蓝夜色为底，橙色标关键站点。按线路读时间，按季度读运量。数字、地点与下一班时刻相邻。",
  },
  OFFSHORE: {
    paper: "FFFFFF",
    ink: "123B54",
    brand: "006888",
    soft: "D7EDF1",
    mark: "B94814",
    bright: "FFC980",
    note: "瓷白工程图版以海蓝引导，橙色专指瓶颈和偏差。先看系统关系，再核停机记录与复机条件。",
  },
  KINEMATIC: {
    paper: "F8FBFD",
    ink: "102C44",
    brand: "005D74",
    soft: "D9EBEE",
    mark: "C44D17",
    bright: "FBBC77",
    note: "用蓝图底色定位观察条件。深青标理论轨迹，琥珀标误差与超限。图中长度保留量纲，图注分开仿真与实测。",
  },
  RESONANCE: {
    paper: "FBFCFF",
    ink: "101F40",
    brand: "203F80",
    soft: "E4EAF8",
    mark: "754093",
    bright: "FFC36D",
    note: "深蓝章眉和短横线反复定位实验阶段。对照组用蓝，处理组用紫，暖色只标需要复查的读数。坐标单位跟图，不用颜色代替数值。",
  },
};

// Used by both the renderer and the portable authoring guide.
export const studioLimits = Object.freeze({
  title: 32,
  lead: 88,
  motif: 24,
  pointTitle: 21,
  pointBody: 85,
});
export const splitStudyTitles = [
  "study-delta",
  "study-ledger",
  "study-action",
  "study-route",
];

export const academicLayouts = {
  // Number of images, minimum and maximum number of observations.
  "study-front": [1, 0, 0],
  "study-index": [1, 3, 3],
  "study-story": [1, 2, 3],
  "study-plate": [1, 3, 3],
  "study-delta": [0, 2, 2],
  "study-route": [0, 4, 4],
  "study-hub": [0, 4, 4],
  "study-ledger": [0, 3, 3],
  "study-chart": [0, 2, 2],
  "study-matrix": [0, 2, 2],
  "study-action": [0, 3, 3],
};
export const studyMedia = {
  "study-chart": "chart",
  "study-matrix": "table",
};

// The same column contracts drive validation, Markdown drafts and the
// machine-readable page guides. Cells, evidence and labels belong to the
// document. Nothing in a master is tied to a particular project or figure.
export const reviewTables = {
  pairs: [
    3,
    7,
    3,
    "任务 | 基线 | 对照。后两列为 0–100 的百分数。圆点和方块给原值，差值按对照减基线计，单位为百分点。变化率以基线为分母，基线为零时留作破折号。",
  ],
  range: [
    3,
    7,
    3,
    "对象 | 条件一 | 条件二。两列填同一单位的非负数值。绝对差按第二列条件减第一列计算，变化率以第一列条件为基数。导语注明单位和优劣方向。",
  ],
  wings: [
    3,
    7,
    0,
    "分组 | 甲 | 乙，可再加一对丙、丁。各项填 0–100 的百分数。三列镜像对照，五列在两边各画一对，分别列乙减甲、丁减丙的百分点差。",
  ],
  benchmark: [
    3,
    9,
    4,
    "对象 | 基线 A | 基线 B | 目标 C。每行三个同量纲读数。右图逐行画 C−A 与 C−B，导语中写清分差单位，禁止对异质任务求平均。",
  ],
  measures: [
    3,
    8,
    0,
    "对象 | 条件 | 读数一 | 读数二，可再加一至两列读数。每列的单位写入表头。各列按自己的数轴画点，不跨列比较距离。",
  ],
  fraction: [
    3,
    7,
    5,
    "对象 | 总数 | 部分 | 单位 | 计量范围。各行有独立分母，总数大于零，部分不能超过总数。",
  ],
  effects: [
    3,
    9,
    5,
    "对象 | 甲基线 | 甲处理 | 乙基线 | 乙处理。同一行两组成对读数，右图只画各自处理减基线的差，并按统一刻度对照。",
  ],
  heat: [
    3,
    8,
    0,
    "行名与 3–6 个数值列。全表使用同一单位。正负两侧以零为界，深浅对应绝对值，保留原始精度。",
  ],
  targets: [
    4,
    4,
    6,
    "指标 | 单位 | 基线 | 目标 | 实际 | 方向（≥ 或 ≤）。中间三项写数字，单位单列。",
  ],
  budget: [
    3,
    6,
    3,
    "科目 | 预算 | 实际。预算为正，实际非负。金额须用同一单位，偏差等于实际减预算。",
  ],
  mix: [
    3,
    5,
    4,
    "类别 | 数量 | 责任或范围 | 核对说明。数量非负，同一单位且可相加。",
  ],
  bridge: [
    3,
    6,
    3,
    "环节 | 上期 | 本期。各环节可加，累计差额从上期总量走到本期总量。",
  ],
  counts: [
    3,
    5,
    5,
    "组别 | 次数 | 条件一 | 条件二 | 条件三。每列填成功次数，共用整数分母 2–12。只表示次数，不表达发生次序或试验配对。",
  ],
  sensitivity: [
    3,
    6,
    3,
    "组别 | 成功 | 次数。同分母 3–20 次，列出至少一次成功且至少一次失败的组。按两种剔除情形复算，结果不是置信区间。",
  ],
  cycle: [
    4,
    8,
    4,
    "项目 | 类别 | 读数 | 动作数。环节类别为计算或网络，读数填毫秒，动作数用破折号。另列两个至三个控制周期，类别填控制，读数填 Hz，末列填正整数动作数。",
  ],
  curve: [
    4,
    10,
    0,
    "横轴 | 系列一 | 系列二，可再加一列。横坐标严格递增，横轴不等距时仍按实数位置画点。列的单位写入表头。",
  ],
  trials: [
    3,
    5,
    4,
    "组别 | 成功 | 次数 | 评分对象。每组 2–12 次，同一分母，成功数为不超过总数的整数。",
  ],
  rates: [
    2,
    2,
    5,
    "条件 | 命中数 | 样本数 | 观察条件 | 解释。前两列数字为计数，命中数不大于样本数。",
  ],
  photo: [
    2,
    4,
    3,
    "记录 | 观察 | 交付物。配一幅可裁切场景照，读数只写在表里。",
  ],
  plate: [
    2,
    7,
    0,
    "变量 | 已知量 | 说明。共三至六列，附完整图版和图例。表头写单位，图版按原比例展示。",
  ],
  route: [
    4,
    4,
    0,
    "时间 | 事项 | 证据 | 读数。可再附两列，如条件与限制。四个节点按顺序排，等距不表示等时长。",
  ],
  plan: [3, 4, 5, "节点 | 交付物 | 负责人 | 验收办法 | 未达处理。按列对读。"],
  cross: [3, 5, 4, "追问 | 材料 | 判断 | 限制。每行围绕同一个评审问题。"],
  check: [
    3,
    9,
    0,
    "对象 | 读数一 | 读数二 | 读数三 | 动作。共五至八列，单位标在表头，派生项注明算法。",
  ],
  matrix: [
    3,
    5,
    5,
    "组别 | 01 | 02 | 03 | 04。四次重复，逐行求均值并作极差分析。",
  ],
  sweep: [3, 6, 3, "条件 | 数值 | 参考线。数字非负，参考线须为同一正数。"],
};
// A second composition may use the same source fields. Keep validation and
// draft generation tied to the data shape, never to the position of a slide.
export const reviewForms = {
  brief: ["cross", "横向任务分解。首列为各栏题，其余三列逐项对照。"],
  directory: ["cross", "索引页。首列作编号索引，后三列作核查清单。"],
  branches: [
    "cross",
    "分支复核图。四组依据分列在同一主轴的上下两侧，末列单独标出限制。",
  ],
  verdict: [
    "cross",
    "结论与证据表。母版决定结论的位置和证据的阅读方向，表后写两条后续问题。",
  ],
  mirror: [
    "cross",
    "两面比较。第一列为比较对象，中间两列左右对照，末列标注限制。",
  ],
  calculation: [
    "cross",
    "逐步核算。第一列为步骤，其余三列列出算式、结果和说明。",
  ],
  calendar: ["route", "时间轴。第一列填写日期或阶段，按发生顺序排列。"],
  steps: [
    "route",
    "分阶段流程。每行写一步，首列填写序号。四行六列可按母版呈现筛选顺序、采样分支或阶梯。",
  ],
  runway: ["plan", "分轨计划。将工作项、执行与验收逐行对应。"],
  handoff: ["plan", "交接路径。每行一项任务，最后一列为交接条件。"],
  window: ["plate", "图版对读。左边放数据，右边放等比原图，图下并列两条说明。"],
  workflow: ["plate", "图解操作。左侧放图，右侧顺序列出各步骤，最多四步。"],
  spread: ["plate", "图表与边注。保留完整原图，表格和两条说明左右对读。"],
  bands: ["check", "分栏核对表。首列作索引，同组数据以色带对应。"],
  slope: ["pairs", "配对斜率图。左右两次观测共享 0–100 刻度，附精确值。"],
  multiples: [
    "profile",
    "原值图、分差条形图和点图，附原值表与组内或相邻组分差表。",
  ],
  difference: [
    "compare",
    "原值与差值各有图表，中央分列两张数据表，末组减去各基线。",
  ],
};
export const baseReview = (key) =>
  Object.hasOwn(reviewForms, key) ? reviewForms[key][0] : key;
for (const [name, [source, help]] of Object.entries(reviewForms)) {
  if (!Object.hasOwn(reviewTables, source)) continue;
  const [min, max, cols, guide] = reviewTables[source];
  const limits =
    name === "branches" ? [4, 4] : [min, name === "workflow" ? 4 : max];
  reviewTables[name] = [...limits, cols, help + guide];
}
export const reviewLayouts = {
  ...Object.fromEntries(
    Object.keys(reviewTables).map((k) => [
      "review-" + k,
      [
        ["photo", "plate"].includes(baseReview(k)) ? 1 : 0,
        baseReview(k) === "route" ? 0 : 2,
        baseReview(k) === "route" ? 0 : 2,
      ],
    ]),
  ),
  "review-trend": [0, 2, 2],
  "review-profile": [0, 2, 2],
  "review-multiples": [0, 2, 2],
  "review-difference": [0, 2, 2],
  "review-compare": [0, 2, 2],
  "review-signal": [0, 2, 2],
  "review-hub": [0, 4, 4],
};
for (const k of Object.keys(reviewLayouts)) {
  academicLayouts[k] = reviewLayouts[k];
  if (k !== "review-hub")
    studyMedia[k] = Object.hasOwn(reviewTables, k.slice(7)) ? "table" : "chart";
}

export function checkReviewTable(layout, rows) {
  const name = layout.slice(7),
    key = baseReview(name);
  if (!Object.hasOwn(reviewTables, name) || !Array.isArray(rows)) return false;
  const [min, max, fixedColumns] = reviewTables[name];
  const columns = fixedColumns || rows[0]?.length;
  if (
    (key === "heat" && (columns < 4 || columns > 7)) ||
    (key === "plate" && (columns < 3 || columns > 6)) ||
    (key === "route" && ![4, 6].includes(columns)) ||
    (key === "curve" && (columns < 3 || columns > 4)) ||
    (key === "check" && (columns < 5 || columns > 8)) ||
    (key === "measures" && (columns < 4 || columns > 6)) ||
    (key === "wings" && ![3, 5].includes(columns)) ||
    rows.length - 1 < min ||
    rows.length - 1 > max ||
    rows.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== columns ||
        row.some((s) => typeof s !== "string" || !s.trim() || s.length > 36),
    )
  )
    return false;
  const cols =
    {
      pairs: [1, 2],
      range: [1, 2],
      wings: columns === 5 ? [1, 2, 3, 4] : [1, 2],
      effects: [1, 2, 3, 4],
      benchmark: [1, 2, 3],
      counts: [1, 2, 3, 4],
      sensitivity: [1, 2],
      curve: Array.from({ length: columns }, (_, i) => i),
      cycle: [2],
      fraction: [1, 2],
      measures: Array.from({ length: columns - 2 }, (_, i) => i + 2),
      heat: Array.from({ length: columns - 1 }, (_, i) => i + 1),
      targets: [2, 3, 4],
      budget: [1, 2],
      mix: [1],
      bridge: [1, 2],
      rates: [1, 2],
      trials: [1, 2],
      matrix: [1, 2, 3, 4],
      sweep: [1, 2],
    }[key] || [];
  const data = rows.slice(1);
  if (key === "cycle") {
    const modes = data.filter((r) => r[1] === "控制").length;
    const stages = data.length - modes;
    if (
      modes < 2 ||
      modes > 3 ||
      stages < 2 ||
      stages > 5 ||
      data.filter((r) => r[1] === "网络").length !== 1
    )
      return false;
  }
  return (
    data.every(
      (r, j) =>
        cols.every((i) => /^-?\d{1,8}(?:\.\d{1,5})?$/.test(r[i])) &&
        (!["pairs", "wings"].includes(key) ||
          cols.every((i) => +r[i] >= 0 && +r[i] <= 100)) &&
        (key !== "range" || (+r[1] >= 0 && +r[2] >= 0)) &&
        (key !== "targets" || ["≥", "≤"].includes(r[5])) &&
        (key !== "curve" || !j || +r[0] > +data[j - 1][0]) &&
        (key !== "cycle" ||
          (+r[2] > 0 &&
            (r[1] === "控制"
              ? /^[1-9]\d{0,5}$/.test(r[3])
              : ["计算", "网络"].includes(r[1]) &&
                ["—", "-"].includes(r[3])))) &&
        (key !== "sensitivity" ||
          (+r[2] === +data[0][2] &&
            +r[2] >= 3 &&
            +r[2] <= 20 &&
            Number.isInteger(+r[2]) &&
            Number.isInteger(+r[1]) &&
            +r[1] > 0 &&
            +r[1] < +r[2])) &&
        (key !== "counts" ||
          (+r[1] === +data[0][1] &&
            +r[1] >= 2 &&
            +r[1] <= 12 &&
            cols.every(
              (i) => Number.isInteger(+r[i]) && +r[i] >= 0 && +r[i] <= +r[1],
            ))) &&
        (key !== "trials" ||
          (+r[2] >= 2 && +r[2] <= 12 && +r[2] === +data[0][2])) &&
        (!["rates", "trials"].includes(key) ||
          (+r[1] >= 0 &&
            +r[2] > 0 &&
            +r[1] <= +r[2] &&
            Number.isInteger(+r[1]) &&
            Number.isInteger(+r[2]))) &&
        (key !== "fraction" || (+r[1] > 0 && +r[2] >= 0 && +r[2] <= +r[1])) &&
        (key !== "budget" || (+r[1] > 0 && +r[2] >= 0)) &&
        (key !== "bridge" || (+r[1] >= 0 && +r[2] >= 0)) &&
        (key !== "mix" || +r[1] >= 0) &&
        (key !== "sweep" || (+r[1] >= 0 && +r[2] > 0 && +r[2] === +data[0][2])),
    ) &&
    (key !== "mix" || data.some((r) => +r[1] > 0)) &&
    (key !== "bridge" || data.some((r) => +r[1] > 0 || +r[2] > 0))
  );
}
