export const componentTypes = {
  text: "正文与注释",
  table: "表格与对照",
  chart: "数据图表与指标",
  math: "公式与推导",
  figure: "插图与技术图示",
  publication: "页面编排与导航",
  control: "筛选与动态控件",
  advanced: "高级交互与仿真",
};

const expressionTypes = {
  text: "text-headings",
  table: "text-table shared-comparison",
  chart:
    "shared-metrics chart-line",
  math: "text-math",
  figure:
    "text-image diagram-flow",
  publication:
    "pdf-toc pdf-page",
  control: "html-controls html-filter",
};
const typeByComponent = new Map(
  Object.entries(expressionTypes).flatMap(([type, ids]) =>
    ids.split(" ").map((id) => [id, type]),
  ),
);

export function expressionType({ id, group }) {
  return group === "advanced" ? "advanced" : typeByComponent.get(id);
}

export const templatePurposes = {
  daily: "日报与工作记录",
  summary: "周报与阶段总结",
  research: "论文与研究报告",
  defense: "答辩与成果汇报",
  analysis: "数据分析与交互实验",
  technical: "技术说明与手册",
  blank: "空白与自定义",
};

export const templateStyles = {
  editorial: "文献与编辑排版",
  restrained: "清爽简约",
  briefing: "专业汇报",
  dark: "深色控制台",
  practical: "工坊与实验",
  custom: "自定义风格",
};

const builtinFacets = {
  blank: ["blank", "restrained"],
  daily: ["daily", "restrained"],
  record: ["daily", "practical"],
  slides: ["defense", "briefing"],
  "style-brief": ["summary", "briefing"],
  "style-clarity": ["defense", "restrained"],
  "style-field": ["daily", "restrained"],
  "style-folio": ["technical", "editorial"],
  "style-kinetic": ["analysis", "practical"],
  "style-meridian": ["defense", "dark"],
  "style-monograph": ["technical", "editorial"],
  "style-observatory": ["analysis", "dark"],
  "style-paper": ["research", "editorial"],
  "style-prism": ["defense", "briefing"],
  "style-signal": ["analysis", "restrained"],
  tech: ["technical", "restrained"],
  test: ["summary", "briefing"],
  "tpl-interactive": ["analysis", "practical"],
  "tpl-whitepaper": ["research", "editorial"],
  weekly: ["summary", "restrained"],
};

export function templateFacets(template) {
  const [purpose, visualStyle] = builtinFacets[template.id] || [
    "blank",
    "custom",
  ];
  return {
    purpose: template.purpose ?? purpose,
    visualStyle: template.visualStyle ?? visualStyle,
  };
}

export const libraryTaxonomy = {
  componentTypes,
  templatePurposes,
  templateStyles,
};
