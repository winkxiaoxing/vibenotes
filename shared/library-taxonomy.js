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
  chart: "shared-metrics chart-line",
  math: "text-math",
  figure: "text-image diagram-flow",
  publication: "pdf-toc pdf-page",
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

// The public keys stay stable for saved filters and portable templates.
// A purpose belongs to one field, so a purpose search can open the right branch.
export const templateStyles = {
  grid: "学术",
  pptx: "PPTX",
  posters: "海报",
  business: "商业商务",
  poster: "广告创意",
  graphic: "平面设计",
  architecture: "建筑空间",
  product: "产品设计",
  engineering: "工程技术",
  art: "艺术创作",
};

const catalogue = {
  grid: {
    daily: ["工作日志", "record", "daily", "test", "style-brief"],
    role: ["述职汇报", "role-service", "role-curator"],
    annual: ["年终总结", "annual-city", "annual-network"],
    research: ["学术论文", "paper-rdt", "paper-pi", "edition-methods", "style-paper"],
    defense: ["论文成果汇报", "study-spectral", "slides", "research-briefing"],
    exhibit: ["论文海报", "study-robot", "study-acoustics"],
    outreach: ["成果宣传", "research-board", "study-sound", "style-signal"],
  },
  pptx: {
    photobook: ["摄影与影集", "deck-boundary", "deck-hush"],
    illustration: ["插画与分镜", "deck-atlas", "deck-graphic"],
    exhibition: ["展览与典礼", "deck-form", "deck-vow"],
    performance: ["实验与舞台", "deck-revival", "deck-stage"],
  },
  posters: {
    culture: ["展览与工艺", "poster-court", "poster-crane", "poster-wave", "poster-palace"],
    stage: ["演出与出版", "poster-dance", "poster-type", "poster-alice", "poster-sonic"],
    event: ["运动与科普", "poster-climb", "poster-orbit", "poster-ocean", "poster-voyager"],
    release: ["餐饮与科技", "poster-pear", "poster-synth", "poster-blender", "poster-merlin"],
  },
  business: {
    decision: ["决策简报", "edition-decision"],
    pitch: ["商业路演", "edition-pitch"],
    forecast: ["情景测算", "studio-forecast"],
  },
  poster: {
    campaign: ["营销海报", "edition-campaign"],
    concept: ["创意提案", "edition-launch"],
    spot: ["互动广告", "style-kinetic"],
  },
  graphic: {
    identity: ["视觉手册", "edition-identity"],
    system: ["视觉提案", "edition-brand"],
    typeplay: ["字体实验", "studio-type"],
  },
  architecture: {
    booklet: ["空间图册", "edition-space"],
    scheme: ["建筑方案", "edition-walk"],
    model: ["交互模型", "studio-space"],
  },
  product: {
    manual: ["产品手册", "edition-product"],
    launch: ["产品介绍", "style-clarity"],
    prototype: ["交互原型", "tpl-interactive"],
  },
  engineering: {
    diagram: ["技术图解", "edition-engineering"],
    review: ["技术评审", "style-meridian"],
    experiment: ["系统仿真", "style-observatory"],
  },
  art: {
    portfolio: ["作品画册", "edition-portfolio"],
    artist: ["创作自述", "edition-artist"],
    generative: ["生成艺术", "style-folio"],
  },
};
export const templatePurposes = {};
export const purposesByStyle = {};
const styleFor = {};
const builtinFacets = {
  // Kept addressable for earlier projects and standalone imports only.
  blank: ["daily", "grid"],
  "edition-folio": ["portfolio", "art"],
  "edition-weekly": ["decision", "business"],
  "edition-dispatch": ["decision", "business"],
  "edition-fieldwork": ["diagram", "engineering"],
  "style-field": ["daily", "grid"],
  tech: ["diagram", "engineering"],
  weekly: ["decision", "business"],
  "style-monograph": ["diagram", "engineering"],
  "style-prism": ["review", "engineering"],
  "tpl-whitepaper": ["diagram", "engineering"],
  "rdt-reference": ["research", "grid"],
  "pi0-reference": ["research", "grid"],
  "robotics-briefing": ["review", "engineering"],
  "robotics-board": ["experiment", "engineering"],
};
for (const [field, entries] of Object.entries(catalogue)) {
  purposesByStyle[field] = Object.keys(entries);
  for (const [purpose, [name, ...ids]] of Object.entries(entries)) {
    templatePurposes[purpose] = name;
    styleFor[purpose] = field;
    for (const id of ids) builtinFacets[id] = [purpose, field];
  }
}

// Older packages keep their source, fonts and colors. Only their shelf
// placement changes. Unknown values still reach the store's enum check.
const oldPurposes = {
  summary: "daily",
  analysis: "research",
  technical: "research",
  blank: "daily",
  diary: "portfolio",
  reading: "artist",
  weekly: "decision",
  feature: "portfolio",
  bulletin: "campaign",
  brief: "review",
};
const oldStyles = {
  restrained: "grid",
  editorial: "art",
  briefing: "business",
  dark: "engineering",
  practical: "engineering",
  custom: "grid",
  paper: "art",
  magazine: "art",
  collage: "engineering",
};
const legacy = (v, names) =>
  typeof v === "string" && Object.hasOwn(names, v) ? names[v] : v;

export function templateFacets(template) {
  const preset =
    Object.hasOwn(builtinFacets, template.id) && builtinFacets[template.id];
  if (preset) return { purpose: preset[0], visualStyle: preset[1] };
  const use = legacy(template.purpose, oldPurposes);
  const inferred =
    typeof use === "string" && Object.hasOwn(styleFor, use)
      ? styleFor[use]
      : "grid";
  const visualStyle = legacy(template.visualStyle, oldStyles) ?? inferred;
  if (
    typeof visualStyle !== "string" ||
    !Object.hasOwn(purposesByStyle, visualStyle)
  )
    return { purpose: use, visualStyle };
  const allowed = purposesByStyle[visualStyle];
  // Personal files from the previous independent selectors may combine
  // any style and purpose. Keep their look and the nearest applicable use.
  const known = typeof use === "string" && Object.hasOwn(templatePurposes, use);
  const slot = { pdf: 0, pptx: 1, html: 2 }[template.type];
  const fallback = visualStyle === "grid"
    ? ({ pdf: "daily", pptx: "defense", html: "outreach" })[template.type]
    : allowed[slot];
  const purpose =
    known && !allowed.includes(use)
      ? fallback || allowed[0]
      : (use ?? fallback ?? allowed[0]);
  return { purpose, visualStyle };
}

export const libraryTaxonomy = {
  componentTypes,
  templatePurposes,
  templateStyles,
  purposesByStyle,
};
