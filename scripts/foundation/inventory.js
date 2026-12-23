// A dated snapshot is intentional. Comparing the upgraded registry to itself
// would silently rewrite the initial gap analysis on every future run.
import fs from "node:fs";
const old = JSON.parse(fs.readFileSync("docs/foundation/before.json"));
const rows = [];
const out = (...s) => rows.push(...s);
const groups = {
  C01: [
    "专业表格",
    "精修",
    "合并表头只在底层 table 围栏可用，普通数据结构缺少比较依据",
    "合并头、分段、带方向的最优值、小数对齐、三种表格策略",
  ],
  C02: [
    "专业数据图表",
    "精修",
    "只按图种切换，区间定义与系列差异依赖作者补写",
    "保留全部图种，增加区间带、共轴子图、黑白和标注规则",
  ],
  C03: [
    "信息块",
    "归并",
    "提示依赖引文，无法区分结论、证据和边界",
    "将段落语义和无框、侧线、浅底分离",
  ],
  C04: [
    "指标",
    "精修",
    "指标和时间都落成三列表格",
    "分离值、单位、变化基准和目标",
  ],
  C05: [
    "解释性对比",
    "归并",
    "数值比较与方案论证共用表格",
    "使用同维度的解释矩阵和前后版式",
  ],
  C06: [
    "信息集合",
    "补充",
    "索引靠手写段落或静态排版",
    "分组、图文、网格和索引共用条目",
  ],
  C07: [
    "步骤",
    "补充",
    "只有固定的演示流程，无法表达阶段交接",
    "步骤支持阶段、输入、输出和重点",
  ],
  C08: [
    "时间轴",
    "归并",
    "时间标签未独立建模，难以解释阶段",
    "分离瞬时事件、计划区间与里程碑",
  ],
  C09: [
    "关系图",
    "精修",
    "原图语法强但路径和分组全靠手工",
    "保留 Mermaid，增加结构化节点、类型、分组和连线",
  ],
  C10: [
    "技术插图",
    "精修",
    "单图有来源，缺少多图、标注和局部放大",
    "复用 SVG/位图，允许同图取景、编号、引线和说明",
  ],
  C11: [
    "算法",
    "补充",
    "代码块无法说明输入、输出及复杂度",
    "独立伪代码行、步骤和复杂度，普通代码留在正文",
  ],
  C12: [
    "交互场景",
    "归并",
    "场景、动画和控件入口分散",
    "现有向量与关节为起点，保留高级交互，核对初始化、边界和降级",
  ],
  正文: [
    "S01 排印",
    "保留",
    "基础语法不应挤占组件入口",
    "保留语法例与原 ID，普通正文继续使用 Markdown",
  ],
  版式: [
    "S04 版式",
    "保留",
    "页面能力与知识对象混列",
    "留在兼容库作为纸面、画布与屏幕布局示范",
  ],
};
const classify = (id, f) => {
  if (f.id.startsWith("motion-") || f.id === "asset-scene") return "C12";
  if (/shared-callout|ppt-statement|ppt-summary/.test(id)) return "C03";
  if (/timeline|gantt/.test(id)) return "C08";
  if (/comparison/.test(id)) return "C05";
  if (/process/.test(id)) return "C07";
  if (/html-table/.test(id)) return "C01";
  if (/shared-infographic|style-atlas/.test(id)) return "C06";
  if (/ppt-evidence/.test(id)) return "C02";
  return (
    {
      "text-table": "C01",
      "chart-line": "C02",
      "shared-metrics": "C04",
      "text-image": "C10",
      "diagram-flow": "C09",
      "html-controls": "C12",
      "text-headings": "正文",
      "text-math": "正文",
    }[f.id] || "版式"
  );
};
const plan = [
  [
    "record",
    "T01",
    "精修",
    "独立事项缺少周期和结果口径",
    "同一份记录可选日、周或阶段跨度",
  ],
  [
    "tech",
    "T02",
    "精修",
    "缺少图解、推导和可复算的证据链",
    "技术报告以同一符号贯穿总图、展开图、推导及验证",
  ],
  [
    "tpl-whitepaper",
    "T03",
    "精修",
    "研究问题和方法容易被系统架构淹没",
    "从研究范围和取样方式引出比较与建议",
  ],
  [
    "style-paper",
    "T04",
    "精修",
    "原样稿未形成独立实验复核路径",
    "保留期刊主题，增加双栏方法、误差分析、脚注与附录",
  ],
  [
    "slides",
    "T05",
    "精修",
    "通用骨架不足以组织一场演示",
    "八种页型从问题、机制走到证据和决策",
  ],
  [
    "style-brief",
    "T06",
    "精修",
    "方案对照和验收责任不够明确",
    "把需求、方法、里程碑和可检查的验收配对",
  ],
  [
    "style-monograph",
    "T07",
    "精修",
    "通用长篇缺少从读图到迁移的活动",
    "以啮合几何为主图，逐层展开传动与约束",
  ],
  [
    "lab",
    "T08",
    "精修",
    "两个示范之间缺少待检验的问题",
    "改变端点、观察图形与数值、复位及静态复算",
  ],
  [
    "daily",
    "T01",
    "归并",
    "单日与周期记录结构重合",
    "保留快捷 ID，主入口指向工作记录",
  ],
  [
    "weekly",
    "T01",
    "归并",
    "周报与阶段记录结构重合",
    "保留团队汇总用途，主入口合并周期",
  ],
  [
    "test",
    "T03",
    "保留",
    "验收用例不等同于研究问题",
    "保留测试报告的场景和证据边界",
  ],
  ["style-field", "T01", "保留", "个人记录有独立风格", "保留晨笺的纸面语言"],
  [
    "style-prism",
    "T05",
    "保留",
    "答辩与发布演讲目的不同",
    "保留科研对比与证据版式",
  ],
  [
    "style-meridian",
    "T05",
    "保留",
    "深色会场有独立需要",
    "保留深色演示，不派生新主题",
  ],
  ["style-clarity", "T05", "保留", "极简发布用途不同", "保留产品说明入口"],
  [
    "style-folio",
    "T07",
    "保留",
    "原生 HTML 含自定义导航",
    "保留原生手册与脚本边界",
  ],
  [
    "style-signal",
    "T03",
    "保留",
    "数据并列需要屏幕宽度",
    "保留在线阅读的数据版式",
  ],
  [
    "style-observatory",
    "T03",
    "保留",
    "仪表盘不宜套入报告",
    "保留深色独立画布",
  ],
  [
    "style-kinetic",
    "T08",
    "保留",
    "交互实验已有原生代码",
    "保留 HTML 路线，分享使用 VNOTE 入口",
  ],
  [
    "tpl-interactive",
    "T08",
    "保留",
    "作者自定义布局需求",
    "不替换原生 HTML 执行环境",
  ],
  [
    "blank",
    "S01",
    "保留",
    "从正文开始无需专业模板",
    "保留空白创作与设计默认值",
  ],
];
out(
  "# 资产盘点与治理计划",
  "",
  "2026-12-16 · 升级前快照见 [before.json](before.json)。盘点覆盖 " +
    old.components.length +
    " 个示例、18 个展示族、1 个独立场景适配器、35 个有名动画预设和 " +
    old.templates.length +
    " 个内置模板。工作区私人文稿不参与盘点。原有调用保留，新目录以表达任务分组。",
  "",
  "## 模板与样稿",
  "",
  "精修的八套沿用原 ID。其旧六件套保存在 [classic](../../examples/foundation/classic)，可按原配置与公共资产读取。已存 Note 使用各自的快照。",
  "",
  "| 原 ID 与名称 | 格式与样例字节 | 用途 | 处理 | 问题或边界 | 计划 |",
  "|---|---|---|---|---|---|",
);
for (const [id, code, action, issue, change] of plan) {
  const t = old.templates.find((x) => x.id === id);
  out(
    "| " +
      id +
      " · " +
      t.name +
      " | " +
      t.type +
      " · " +
      t.bytes +
      " | " +
      code +
      " | " +
      action +
      " | " +
      issue +
      " | " +
      change +
      " |",
  );
}
out(
  "",
  "## 能力差距",
  "",
  "| 能力 | 处理 | 当前问题 | 实现方向 |",
  "|---|---|---|---|",
);
for (const [k, [n, a, b, c]] of Object.entries(groups))
  out("| " + k + " " + n + " | " + a + " | " + b + " | " + c + " |");
out(
  "",
  "## 调用族、全部结构与有名预设",
  "",
  "| 调用族 | 结构变体 | 预设 ID |",
  "|---|---|---|",
);
for (const f of old.families)
  out(
    "| " +
      f.name +
      " · " +
      f.id +
      " | " +
      f.variants.join("、") +
      " | " +
      (f.presets.map((v) => v.id).join("、") || "无") +
      " |",
  );
out(
  "",
  "## 旧样例逐项映射",
  "",
  "归并仅改变推荐入口。原始图种、专业排版和高级实验仍保留各自数据、源码及预览。旧 HTML 列是原生 HTML 示例，不能直接推断其支持 Markdown。",
  "",
  "| 示例 ID | 名称 | 原主入口 | 旧格式 | 归属 | 处理 | 主要问题 | 优化策略 |",
  "|---|---|---|---|---|---|---|---|",
);
for (const c of old.components) {
  const f = old.families.find((f) => f.examples.includes(c.id)),
    k = classify(c.id, f),
    [, a, b, strategy] = groups[k];
  const motion = f.id.startsWith("motion-");
  out(
    "| " +
      [
        c.id,
        c.name,
        f.id,
        c.formats.join(" / "),
        k,
        motion ? "保留" : a,
        motion ? "专用实验有独立时间或几何语义" : b,
        motion ? "高级目录保留，按原参数运行及降级" : strategy,
      ].join(" | ") +
      " |",
  );
}
out(
  "",
  "## 作品、程序与数据源",
  "",
  "| 现有文件 | 关联 | 处理 | 边界和用途 |",
  "|---|---|---|---|",
);
for (const path of old.samples) {
  const k = /slides|deck|briefing|seminar/.test(path)
    ? "T05"
    : /paper|reference|provenance/.test(path)
      ? "T04"
      : /lab|optics|board|\.html$/.test(path)
        ? "T08"
        : /atlas|plates/.test(path)
          ? "T07"
          : /brief/.test(path)
            ? "T01"
            : /report/.test(path)
              ? "T02"
              : "共用";
  out(
    "| [" +
      path +
      "](../../" +
      path +
      ") | " +
      k +
      " | 保留 | " +
      (/json$|js$/.test(path)
        ? "保留配置、生成逻辑或出处记录，按原版本复算"
        : "保留完整正文与其资源关系，不用作新模板的填充内容") +
      " |",
  );
}
if (old.templates.length !== new Set(plan.map((x) => x[0])).size)
  throw Error("template inventory");
fs.writeFileSync("docs/foundation/INVENTORY.md", rows.join("\n") + "\n");
