// A working draft preserves the demonstration's layout grammar and an
// explicitly-labelled, replaceable graphic instead of claiming its results.
const questions = {
  "role-service": [
    "检索评测｜岗位述职",
    "写清任职周期、个人职责、实际交付和需要主管决定的事项。",
  ],
  "role-curator": [
    "语料质量｜岗位述职",
    "从个人负责的语料范围说起，报告本期验收结果与尚待协作的复核任务。",
  ],
  "annual-city": [
    "模型研发｜年终总结",
    "写明报告年度、负责团队、年初目标和年末最重要的变化。",
  ],
  "annual-network": [
    "训练系统｜年终总结",
    "按年度回顾训练投入、交付结果、实际与计划的差异和明年安排。",
  ],
  "study-spectral": [
    "研究问题｜与主要发现",
    "指明研究对象、比较方法和要复核的现象。",
  ],
  slides: [
    "工程课题｜与验证结果",
    "先报量纲、测试范围和验收要求，再解释要做的判断。",
  ],
};
const layouts = {
  range: [
    "同一对象的两次观察",
    "记录两列的测量单位、数值方向与对应关系。",
    "读数差异",
    "同时核对两组原值及其差值。",
    "结论边界",
    "说明哪些波动可能在测量误差之内。",
  ],
  pairs: [
    "两种方法相差多少个百分点",
    "写明测试集与分母，依照表头从左向右作差。",
    "最大绝对差",
    "核对该行的原值与差值符号。",
    "相反的证据",
    "说明哪些任务在同等设置下结果相反。",
  ],
  wings: [
    "相同尺度下的成对结果",
    "注明两组结果采用的计量单位、基准和评测范围。",
    "共同变化",
    "说明分组依据和同一个任务的原始读数。",
    "解释边界",
    "核查两侧样本构成是否一致。",
  ],
  benchmark: [
    "同一结果相对两条基线的变化",
    "列出评测范围和每个分数的单位，最后一组分别与前两组比较。",
    "哪些基线影响判断",
    "选择差值方向相反的一行作解释。",
    "需要进一步验证的因素",
    "写清模型、数据与评价口径中同时改变的条件。",
  ],
  measures: [
    "在相同设置下逐项核查指标",
    "首两列标明对象和设置，数值列各自写清单位。",
    "最值得复查的记录",
    "结合条件和具体数字说明差异。",
    "比较范围",
    "说明哪些列的读数不能合并。",
  ],
  fraction: [
    "分母不同，结果如何解释",
    "每行明确统计范围与单位，核对分子是否属于同一组。",
    "差异来自哪里",
    "说明分母与组成对占比的影响。",
    "仍缺什么证据",
    "解释哪一步仍需要原始记录。",
  ],
  curve: [
    "横坐标变化时，几个系列如何响应",
    "注明横纵轴的单位和观测范围。按横坐标递增填写数据。",
    "相同横坐标下的读数",
    "指出两组读数具体相差多少。",
    "取值范围",
    "说明哪些区间采用了插值，哪些还需要测量。",
  ],
  effects: [
    "两个条件下的变化能否重复",
    "每一对使用自己的基线，记录相同指标和计量单位。",
    "方向一致的项目",
    "逐行复核两组的差值，说明哪些结果可以互相印证。",
    "如何解释反例",
    "标明更换条件后方向相反的项目，说明还需补充什么证据。",
  ],
  heat: [
    "不同条件下结果如何分布",
    "说明读数单位。用一套色标覆盖所有条件。",
    "高值区",
    "从行列标签定位数值最大的区域。",
    "对照条件",
    "复查反向差异和接近零的读数。",
  ],
  targets: [
    "考核目标与实际完成情况",
    "记录对象、条件、时间范围和能够追溯的样本编号。",
    "这些指标怎样算",
    "说明分母、时间范围，以及哪几项需要控制上限。",
    "未达到哪一项",
    "按同一单位写出差距、责任人和复核日期。",
  ],
  mix: [
    "总量由哪些部分组成",
    "写清总量的单位与分组方法，同一条记录只归入一组。",
    "先处理哪一类",
    "对照数量和占比，说明先做这一项的理由。",
    "还缺哪些信息",
    "列出没有纳入的样本，说清判断适用于哪些人或物。",
  ],
  rates: [
    "两批记录如何比较",
    "先交代两组条件，再按相同定义记录分子和分母。",
    "差多少个百分点",
    "用后一组减前一组。若分母变化，说明原因。",
    "可比性的限制",
    "两组还存在哪些差异？给出下一轮复核条件。",
  ],
  budget: [
    "预算和实际支出差在哪里",
    "说明金额单位、记账期间和已发生但尚未入账的事项。",
    "主要偏差",
    "找出金额变化最大的科目，列出本次核查的单号。",
    "如何处理",
    "区分一次性支出和长期变动，给出复核时间。",
  ],
  bridge: [
    "逐项核对总量的变化",
    "写出两期总量和累计差额。只保留相互独立且能够相加的环节。",
    "主要贡献",
    "复算单项变化占总变化的比例。总变化为零时报告各项差额。",
    "核查范围",
    "说明是否排除了重复记录，以及可能抵消的其他变动。",
  ],
  matrix: [
    "逐个核对重复测量值",
    "同一行只保留一个条件，各列放入同单位的重复读数。",
    "哪一组差异最大",
    "按行比较极差，定位需要复查的读数。",
    "对结论有什么影响",
    "核查原始记录，列出下一步需要补取的样本。",
  ],
  sweep: [
    "按同一上限核对候选方案",
    "注明单位、阈值来源和测量范围。填入不同条件下的结果。",
    "还剩多少余量",
    "比较同一上限下各项的剩余量，说明如何处理超限。",
    "尚未覆盖的条件",
    "分清推算与现场表现，指出需要复验的情形。",
  ],
  photo: [
    "一个实例怎样解释结果",
    "换入实例和对应的记录表，说明输入与判定依据。",
    "从哪里读起",
    "指明图中要看哪一处，引用相应记录。",
    "哪些判断需要复核",
    "说明画面本身无法证明的事项，列出所需证据。",
  ],
  plate: [
    "怎样核对图中的条件",
    "换入带完整图例的技术图，按读图顺序列出条件与含义。",
    "输入与边界",
    "说明哪些变量变化，哪些变量固定。",
    "结果怎样验证",
    "写出接收人、核对方法和本图没有覆盖的条件。",
  ],
  cross: [
    "回应评审的关键问题",
    "一行回答一个问题。保留支撑材料的标识和结论成立的条件。",
    "可确认的部分",
    "选一条能从记录直接验证的结论。",
    "请评审决定",
    "列出处置建议与需要对方明确的事项。",
  ],
  check: [
    "逐项核对配置与评价条件",
    "用同一组输入复核设置差异，逐列注明版本和单位。",
    "哪些需要先查",
    "找到影响最大的记录，说明复核依据。",
    "交接条件",
    "确定下一次核对日期与交付材料。",
  ],
  route: [
    "沿时间线还原关键节点",
    "按时间写入四次变动。每一项配上当时的条件、决定和可核对的记录。",
  ],
  plan: [
    "下一阶段的交付与验收",
    "替换节点日期，写入每一步的责任人、交付物及未通过时的行动。",
    "何时继续",
    "说明下一阶段启动所需的证据。",
    "何时停下复查",
    "标出未达条件和下一次决策时间。",
  ],
  hub: [
    "一件工作如何在四个岗位之间交接",
    "把工单号写在图心。按发生顺序记录两项输入和两项交付。",
    "谁提出问题",
    "写下发起人的需求，附上记录编号。",
    "怎样核实",
    "说明初查动作和需要的补充证据。",
    "谁接手",
    "列出接手人、时间和交接材料。",
    "何时完成",
    "给出结单条件与可以追溯的签收记录。",
  ],
  trend: [
    "全年变化集中在哪几个月",
    "两条序列保持相同单位和采样间隔，再报告总量与主要波动。",
    "先读全年",
    "用正确的汇总方法核对年度变化。",
    "再查局部",
    "指出峰值或例外，列出能够验证原因的记录。",
  ],
  signal: [
    "沿同一时轴核对信号",
    "按等间距采样。注明横轴、纵轴单位和对照线的含义。",
    "读出特征",
    "报告特征出现的位置和数值，说明判断方法。",
    "与基准比较",
    "写清参照值和误差方向，标出仍需重测的条件。",
  ],
  profile: [
    "按类别对照原值与差值",
    "左图列示原值，右图按标明的两行求差。注明指标的定义、单位与来源。",
    "发现了什么",
    "说明最大差值所在组，回到源记录检查分母。",
    "是否存在反例",
    "核查变化方向不同的类别，标明外推边界。",
  ],
  compare: [
    "对照多组同口径结果",
    "给出分组、单位和样本来源，写出需要解释的差异。",
    "主要发现",
    "选一个类别，同时写下两组原数和有方向的差值。",
    "例外条件",
    "指出相反的读数或未覆盖的样本，说明可能影响。",
  ],
};
// Use the same editable masters for role appraisals and year-end reviews,
// while giving the writer a different question and column schema in each.
function reportingDraft(genre, index, last, key, chapter) {
  if (!genre || !index) return;
  const annual = genre === "年终总结";
  if (index === 1 && key === "cross")
    return annual
      ? [
          "年初目标与年末完成情况",
          "逐项对照年初任务和年末交付，列出未完成事项及其影响。",
          "本年最重要的成果",
          "注明验收范围、基准日期和资料位置。",
          "没有完成的工作",
          "说明原因和带入下一年的事项。",
        ]
      : [
          "本期岗位职责和个人交付",
          "从我负责的工作写起，区分本人产出、团队协作和仍需补齐的材料。",
          "我作出的判断",
          "指出自己负责的关键选择及其依据。",
          "当前责任边界",
          "写清哪些工作由协作方负责，哪些尚未实测。",
        ];
  if (last && key === "cross")
    return [
      "个人复盘与下一阶段申请",
      "用本期遇到的具体问题解释自己要改进的做法和需要的协助。",
      "我将如何改进",
      "说明下次用哪一份记录验收改进。",
      "需要主管决定",
      "列出所需资源、协作岗位和交付时间。",
    ];
  if (annual && last && key === "plan")
    return [
      "下一年度按季度推进的工作",
      "承接本年度遗留问题，逐季确定交付物、负责人和核验方法。",
      "优先交付",
      "写明第一个可以独立验收的成果。",
      "调整条件",
      "写清资源变化或计划受阻后的应对方式。",
    ];
  if (annual && key === "route" && index === 2)
    return [
      "全年进展与关键节点",
      "用四个日期记录会改变年度判断的事件，分别列出依据和影响。",
    ];
  if (annual && key === "cross")
    return [
      "年底仍待解决的问题",
      "追溯年度偏差，区分可验证的原因和推测。",
      "经验",
      "说明哪些做法值得保留。",
      "教训",
      "解释哪项决策下次应当改变。",
    ];
  if (!annual && key === "plan")
    return [
      "我的下期交付与协作安排",
      "写明自己负责的动作和需要其他岗位提供的材料。",
      "验收",
      "用哪些结果判断交付完成？",
      "协作",
      "遇到阻塞需要谁作决定？",
    ];
  if (chapter && key === "check")
    return [
      "逐项核查" + chapter + "的依据",
      annual
        ? "以年初的指标定义核对版本和读数，列出本年最大的偏差。"
        : "记录自己发现的异常、改动前后读数和采用的判断标准。",
      ...layouts.check.slice(2),
    ];
}
import { baseReview } from "../../../shared/academic-masters.js";
import {
  draftChart,
  draftValue,
  fieldNames,
  pageTopics,
} from "./draft-fields.js";
export function slideDraft(id, story) {
  const seen = {},
    chapters = new Map(),
    genre = id.startsWith("annual-")
      ? "年终总结"
      : id.startsWith("role-")
        ? "述职汇报"
        : "";
  return story
    .split("\n\n---\n\n")
    .map((page, i, pages) => {
      const layout = /layout: (?:study|review)-(\w+)/.exec(page)[1];
      const k = baseReview(layout);
      const chapter = /<!-- chapter: (.+?) -->/.exec(page)?.[1];
      const spec = reportingDraft(genre, i, i === pages.length - 1, k, chapter);
      const [title, lead, ...details] =
        pageTopics[layout] || spec || (i ? layouts[k] : questions[id]);
      const seq = (seen[title] = (seen[title] || 0) + 1);
      let n = 0;
      return page
        .replace(/^<!-- chapter: .*$/m, (old) => {
          if (genre) return old;
          if (!chapters.has(old)) chapters.set(old, chapters.size + 1);
          return "<!-- chapter: 第" + chapters.get(old) + "节 -->";
        })
        .replace(/^\"?\| .+(?:\n\| .+)+/m, (table) => {
          const cells = table.split("\n").map((r) =>
            r
              .slice(1, -1)
              .split("|")
              .map((s) => s.trim()),
          );
          const headers = {
            ...(genre
              ? {
                  cross:
                    i === 1
                      ? genre === "年终总结"
                        ? ["年初目标", "年度交付", "实际结果", "差距及原因"]
                        : ["岗位职责", "个人行动", "我的交付", "验收反馈"]
                      : ["待解问题", "已有证据", "改进措施", "所需协作"],
                  plan: ["节点", "交付物", "主责", "验收标准", "未达处理"],
                  route: [
                    "时间",
                    "事项",
                    "材料",
                    "当时的决定",
                    "执行条件",
                    "遗留问题",
                  ],
                  plate: [
                    "对象",
                    "实际记录",
                    "核对依据",
                    "样本数",
                    "对照",
                    "差值",
                  ],
                }
              : {}),
            ...(!genre
              ? { route: ["步骤", "操作", "依据", "读数", "实验条件", "限制"] }
              : {}),
            check: [
              "项目",
              "配置一",
              "配置二",
              "配置三",
              "依据",
              "读数",
              "条件",
              "复核",
            ],
            pairs: ["任务", "基线", "对照"],
            wings: ["任务", "甲组", "乙组", "丙组", "丁组"],
            benchmark: ["任务", "参照一", "参照二", "待测组"],
            measures: ["项目", "条件", "指标一", "指标二", "指标三", "指标四"],
            fraction: ["对象", "总数", "部分", "单位", "计量范围"],
            effects: ["任务", "甲基线", "甲处理", "乙基线", "乙处理"],
            mix: ["阶段", "数量", "范围", "说明"],
            trials: ["对象", "成功", "次数", "判据"],
          };
          return cells
            .map(
              (row, j) =>
                "| " +
                row
                  .map((v, k2) => {
                    if (j === 1) return v;
                    if (!j) {
                      const prompts = fieldNames[layout] || headers[k];
                      return prompts?.[k2] || (k2 ? "条件 " + k2 : "项目");
                    }
                    return draftValue(layout, j - 1, k2);
                  })
                  .join(" | ") +
                " |",
            )
            .join("\n");
        })
        .replace(/\x60\x60\x60chart\n([\s\S]*?)\n\x60\x60\x60/g, (_, raw) => {
          const spec = draftChart(id, layout, JSON.parse(raw));
          return (
            "\x60\x60\x60chart\n" +
            JSON.stringify(spec, null, 2) +
            "\n\x60\x60\x60"
          );
        })
        .replace(
          /^<!-- citation: .*$/m,
          "<!-- citation: 署名与来源　 /　 案例、图表和读数为示例，发布前请替换 -->",
        )
        .replace(
          /^<!-- section: .*$/m,
          "<!-- section: " +
            (i
              ? genre
                ? "汇报单位　 /　 " + genre
                : "课题名称　 /　 " + String(i).padStart(2, "0")
              : "汇报单位　 /　 期间与汇报人") +
            " -->",
        )
        .replace(
          /^#{1,2} [^\n]+\n\n[^\n]+/m,
          (i ? "## " : "# ") +
            title +
            (seq > 1 ? " · " + seq : "") +
            "\n\n" +
            lead,
        )
        .replace(
          /^### .+$/m,
          "### " +
            (i
              ? k === "hub"
                ? "工单号"
                : String(i).padStart(2, "0")
              : id === "study-spectral"
                ? "Study"
                : "20XX"),
        )
        .replace(
          /^#### [^\n]+\n[^\n]+/gm,
          () => "#### " + details[n++] + "\n" + details[n++],
        )
        .replace(
          /^<!-- notes: .*$/m,
          "<!-- notes: " +
            lead +
            " 用自己的资料替换本页示例。说明来源和需要现场回答的问题。 -->",
        );
    })
    .join("\n\n---\n\n");
}

export function paperDraft(dual) {
  const number = (i) => (dual ? ["I", "II", "III", "IV"][i - 1] : i);
  const plate = `![Reference plate to replace](assets/${dual ? 'pi0-original-teaser-fig.jpg "wide"' : "rdt-original-head.jpg"})

**Figure 1.** Original figure from ${dual ? "Black et al., π₀, Fig. 1, arXiv 2410.24164" : "Liu et al., RDT-1B, Fig. 1, arXiv 2410.07864"}. Replace this plate and its caption together. Identify each panel and define the units used in the comparison.`;
  return `# Research question and principal finding

Author names, affiliations and corresponding author

${dual ? plate + "\n\n" : ""}## Abstract

State the question, the population of interest and the comparison. Give the sample size, the main result with units, and one limit on its interpretation. Check the byline, running heads and citations before submission.

## ${number(1)}  Introduction

Describe the observation that motivates this study. Cite the most relevant baseline and identify the condition under which it may fail. State which outcome would challenge the proposed explanation.

## ${number(2)}  Methods

Define the inputs, the outcome and the trial protocol. Describe the initial state and the observation window. Explain when a run ends and how resets or missing measurements enter the analysis.

${
  dual
    ? `### A  Matched observations

Explain how the sensing and control streams were aligned. Identify which quantities were directly observed and which were estimated. Give the clock, sampling frequency and synchronization procedure used for every sensor.

### B  Evaluation

For a binary outcome, let $n$ denote the number of trials and $k$ the number meeting the predefined success criterion. Report both counts alongside the estimated rate.

$$
p = k / n, \\qquad n > 0.
$$`
    : plate
}

## ${number(3)}  Results

**Table 1.** Comparison under matched conditions. Replace each blank with the observed value and include the denominator or uncertainty where applicable.

| Condition | Baseline | Proposed method |
| :--- | ---: | ---: |
| Standard | — | — |
| Held out | — | — |

${dual ? "Choose one failure and trace the sequence from observation to command and final state. Identify any additional sensor reading that could resolve the cause.\n\n" : ""}## ${number(4)}  Discussion

Return to the initial question. State where the comparison holds, what evidence runs counter to it and which additional observations would reduce the remaining uncertainty.

## References

Cite verified sources in order of first appearance. Include the authors, full title, year and a stable public identifier.`;
}
