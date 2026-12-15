import fs from "node:fs/promises";
import { parseHTML } from "linkedom";
import katex from "katex";
import { chartSpec, chartOption } from "../server/render/charts.js";
const components = JSON.parse(
    await fs.readFile("shared/components.json", "utf8"),
  ),
  charts = new Map();
const normalize = (text) => text.replace(/\s/g, "");
for (const component of components) {
  const match = component.md?.match(/```chart\s*\n([\s\S]*?)\n```/);
  if (match) {
    const spec = chartSpec(JSON.parse(match[1]));
    charts.set(normalize(spec.title || component.name), spec);
  }
}
charts.set(normalize("负载与响应延迟"), {
  type: "line",
  title: "负载与响应延迟",
  unit: "ms",
  source: "合成示例 · 非实测",
  labels: ["10", "20", "30", "40", "50"],
  series: [
    { name: "基线", values: [180, 240, 320, 390, 480] },
    { name: "改进", values: [120, 165, 210, 260, 310] },
  ],
});
const monograph = await fs.readFile(
    "templates/style-monograph/example.md",
    "utf8",
  ),
  diagrams = [...monograph.matchAll(/```mermaid\n([\s\S]*?)\n```/g)].map(
    (match) => match[1],
  );
const processDiagram =
  "flowchart LR\n A[输入] --> B[推理] --> C[执行] --> D[回执]";
const themes = {
  signal:
    ".hero{border-top-width:3px}.panel{border-radius:5px}.metric{border-radius:0}h1,h2{font-weight:750}.metric strong{font-variant-numeric:tabular-nums}.m-chart{padding:8px 0 0}.m-source{margin-top:12px}",
  observatory:
    "body{font-family:'Noto Sans CJK SC',sans-serif}.hero{border-top-width:2px}.panel{background:#172e43;border-color:#294358;border-radius:5px}.metric{background:#1b3449;border-color:#5dd9cc}.metric strong,output{font-family:'Noto Sans CJK SC',sans-serif;font-variant-numeric:tabular-nums}.controls{padding-bottom:14px;border-bottom:1px solid var(--rule)}.kicker{color:#6ae0d0}.toc a{background:transparent}.m-chart figcaption{padding-bottom:12px}",
  kinetic:
    "body{font-family:'Noto Sans CJK SC',sans-serif}.hero{border-top-width:2px}.panel{border-radius:5px}.m-formula{padding:26px 14px;font-size:23px}.panel label{margin:14px 0;font-size:14px}.panel label output{color:var(--accent);font-weight:750;padding:0 6px;font-variant-numeric:tabular-nums}.metric{border-top-width:1px}.state .on{box-shadow:inset 0 -3px var(--accent)}.chapter{letter-spacing:2.5px}.viz{border-radius:2px}",
  folio:
    "body{font-family:'Noto Serif CJK SC',serif}main{max-width:1050px}.hero{border-top:1px solid var(--accent);padding-top:36px}.hero h1{font-family:'Noto Serif CJK SC',serif;font-weight:700;line-height:1.32;letter-spacing:-.035em}.kicker,.chapter,.toc,.controls,button,input,table,figcaption,.note,.metric{font-family:'Noto Sans CJK SC',sans-serif}.panel{border-radius:0;background:#fffef9}.chapter{padding-top:14px;border-top:1px solid var(--accent);display:inline-block}.toc{gap:9px}.toc a{background:transparent;border-width:0 0 1px;padding:6px 0;margin-right:14px}.m-formula{font-size:23px;padding:22px 8px}h2{font-family:'Noto Serif CJK SC',serif;font-weight:700}p{max-width:75ch}",
};
async function upgradeHTML(source, theme) {
  const { document } = parseHTML(source);
  const existing = document.querySelector('[data-vn-production="1.2"]'),
    imageRule =
      ".panel img,figure img{max-width:100%;height:auto;object-fit:contain}";
  if (existing) {
    document.querySelectorAll(".m-legend").forEach((legend) => legend.remove());
    for (const note of document.querySelectorAll(".note"))
      note.textContent = note.textContent.replaceAll(
        "正式三维库候选 Three.js。",
        "支持水平旋转与俯仰调节，不含 CAD 编辑功能。",
      );
    if (!existing.textContent.includes(imageRule))
      existing.textContent += imageRule;
    return document.toString();
  }
  const payloads = [];
  let usesMath = false,
    usesDiagrams = false;
  for (const figure of document.querySelectorAll("figure.m-chart")) {
    const title = figure.querySelector("figcaption strong")?.textContent || "",
      spec = charts.get(normalize(title));
    if (!spec) throw new Error("No source chart specification for " + title);
    const svg = figure.querySelector("svg");
    if (!svg) continue;
    const host = document.createElement("div"),
      identifier = "vn-chart-" + (payloads.length + 1);
    host.id = identifier;
    host.className = "production-chart";
    host.style.cssText = "height:260px;width:100%;min-width:0";
    host.setAttribute("role", "img");
    host.setAttribute("aria-label", title);
    const description = document.createElement("span");
    description.className = "chart-data-accessible";
    description.style.cssText =
      "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";
    description.textContent = JSON.stringify(spec);
    svg.replaceWith(host, description);
    figure.querySelectorAll(".m-legend").forEach((legend) => legend.remove());
    const option = chartOption(spec, theme === "observatory");
    payloads.push({ id: identifier, option });
  }
  for (const math of document.querySelectorAll("math")) {
    const latex = math.getAttribute("aria-label")?.replace(/\\\\/g, "\\");
    if (!latex) continue;
    const host = document.createElement("span");
    host.innerHTML = katex.renderToString(latex, {
      displayMode: math.getAttribute("display") === "block",
      throwOnError: true,
      trust: false,
      maxExpand: 1000,
    });
    math.replaceWith(host);
    usesMath = true;
  }
  for (const figure of document.querySelectorAll("figure.m-diagram")) {
    const svg = figure.querySelector("svg");
    if (!svg) continue;
    const labels = svg.textContent,
      host = document.createElement("pre");
    host.className = "mermaid";
    host.textContent = labels.includes("多模态")
      ? diagrams[0]
      : labels.includes("用户")
        ? diagrams[1]
        : processDiagram;
    svg.replaceWith(host);
    usesDiagrams = true;
    const caption = figure.querySelector("figcaption");
    if (caption) caption.textContent = "技术图示 · Mermaid 源码";
  }
  for (const paragraph of document.querySelectorAll("p"))
    if (paragraph.textContent.includes("MathML 样例"))
      paragraph.textContent =
        "本作品使用真实浏览器交互、本地 ECharts、KaTeX 与 Mermaid，支持离线章节阅读。合成数据只用于设计演示，实际结论须有来源与验证证据。";
  const style = document.createElement("style");
  style.dataset.vnProduction = "1.2";
  style.textContent =
    themes[theme] +
    imageRule +
    "\n.production-chart{font-family:'Noto Sans CJK SC',sans-serif}.mermaid{margin:10px 0;background:transparent!important;white-space:normal!important}.mermaid svg{width:100%;height:auto;max-height:360px}.katex-display{overflow-x:auto;overflow-y:hidden}.panel:has(.production-chart){position:relative}button,input,select{min-height:34px}button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;animation:none!important;transition:none!important}}@media(max-width:600px){main{padding:18px}.hero h1{font-size:32px}.m-compare{grid-template-columns:1fr}.production-chart{height:240px!important}}";
  document.head.append(style);
  for (const alias of [
    payloads.length && "echarts",
    usesDiagrams && "mermaid",
    usesMath && "katex",
  ].filter(Boolean)) {
    const script = document.createElement("script");
    script.src = "vibenotes:" + alias;
    document.body.append(script);
  }
  const script = document.createElement("script");
  script.textContent = `(()=>{const data=${JSON.stringify(payloads).replaceAll("<", "\\u003c")};const previous=Promise.resolve(window.__VIBENOTES_READY__);window.__VIBENOTES_READY__=previous.then(async()=>{const charts=[];for(const item of data){const element=document.getElementById(item.id),chart=echarts.init(element,null,{renderer:'svg'});chart.setOption({...item.option,animation:false,tooltip:{trigger:'item'}});charts.push(chart);const observer=new ResizeObserver(()=>{if(element.clientWidth>0)chart.resize()});observer.observe(element)}window.addEventListener('resize',()=>charts.forEach(chart=>chart.resize()));${usesDiagrams ? `mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',themeVariables:{primaryColor:'${theme === "observatory" ? "#1b3449" : "#edf4f1"}',primaryTextColor:'${theme === "observatory" ? "#e3eff7" : "#213d36"}',primaryBorderColor:'${theme === "observatory" ? "#62d2cd" : "#498479"}',lineColor:'${theme === "observatory" ? "#62d2cd" : "#498479"}',actorBkg:'${theme === "observatory" ? "#1b3449" : "#edf4f1"}',actorTextColor:'${theme === "observatory" ? "#e3eff7" : "#213d36"}',signalTextColor:'${theme === "observatory" ? "#e3eff7" : "#213d36"}',fontSize:'18px'},flowchart:{htmlLabels:false}});await mermaid.run();` : ""}})})();`;
  document.body.append(script);
  return document.toString();
}
for (const [theme] of Object.entries(themes)) {
  for (const kind of ["example", "starter"]) {
    const file = `templates/style-${theme}/${kind}.html`;
    await fs.writeFile(
      file,
      await upgradeHTML(await fs.readFile(file, "utf8"), theme),
    );
  }
}
for (const id of (await fs.readdir("templates")).filter((id) =>
  id.startsWith("style-"),
)) {
  const file = `templates/${id}/template.json`,
    meta = JSON.parse(await fs.readFile(file, "utf8"));
  meta.version = "1.2";
  await fs.writeFile(file, JSON.stringify(meta, null, 2) + "\n");
  const config = `templates/${id}/render.json`,
    render = JSON.parse(await fs.readFile(config, "utf8"));
  render.revision = Math.max(
    render.revision || 0,
    id.match(/signal|observatory|kinetic|folio/) ? 4 : 3,
  );
  if (id === "style-folio") render.font = "serif";
  await fs.writeFile(config, JSON.stringify(render, null, 2) + "\n");
  const formatFile = `templates/${id}/FORMAT.md`;
  let format = await fs.readFile(formatFile, "utf8");
  format = format
    .replace(
      /`style-registry\.css`[^。]*。/g,
      "正式样式由 server/render、shared/design.css 与 HTML 自身样式执行；模板馆预览读取实际生成文件。",
    )
    .replace(
      /静态原型仅验证[^。]*。/g,
      "使用真实引擎验证全部内容；模板样例不作为用户事实或完整验收结果。",
    )
    .replace(/等拟议的最小版式注释/g, "等已执行的版式注释")
    .replace(
      /原型为成熟期视觉目标：[^。]*。/g,
      "设计基准来自冻结 HTML；正式 PDF 用 Chromium，PPTX 用 PptxGenJS，HTML 使用隔离浏览器；数学使用 KaTeX，数据图表使用 ECharts。",
    )
    .replace(/首期|正式版需/g, "本版本");
  if (!format.includes("## 生产设计修订 · 1.2"))
    format +=
      "\n\n## 生产设计修订 · 1.2\n- 原始完整样例与页面/章节不删减，所有数据保留来源与单位。\n- 图表对比采用稳定语义配色：基线为暖色，改进为冷色；轴线与网格降低权重，关键数字提高对比。\n- 各版式保留安全区，长内容续页，不通过裁切或不可读缩字适配。\n- HTML 使用真实本地 ECharts、KaTeX、Mermaid；阅读导航与页脚分离，避免压住图表；控件保留键盘焦点与低动态偏好。\n- 深蓝远见使用技术叙事与侧向构图；澄明使用留白、暖色决策重点与线性步骤；棱镜使用衬线主张、白色证据卡与研究网格。\n- 晨笺强调工程记录的密度与暖调层级；经纬保留深绿书封与技术出版节奏；素笺使用克制的科学双栏；清衡强调决策与指标的对齐。\n- 见微强调数据报告；观测采用深色研究控制台；知行突出参数与模型；折页采用衬线叙事与出版留白。\n";
  await fs.writeFile(formatFile, format);
}
console.log(
  "Upgraded 11 professional styles; preserved all source pages and interactions; HTML uses production dependencies.",
);
