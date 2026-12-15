import fs from "node:fs/promises";
import { md } from "../server/render/markdown.js";
import { chartSpec, chartOption } from "../server/render/charts.js";
import { escape } from "../server/core/utils.js";
const components = JSON.parse(
  await fs.readFile("shared/components.json", "utf8"),
);
const selection = process.argv
  .find((arg) => arg.startsWith("--only="))
  ?.slice(7)
  .split(",");
const technical = new Set([
  "text-table",
  "shared-evidence",
  "shared-matrix",
  "text-math",
  "text-math-derive",
  "shared-metrics",
  "chart-line",
  "chart-bar",
  "chart-heat",
  "chart-scatter",
]);
const technicalCSS = `body{max-width:1040px;margin:0 auto;padding:24px 26px;background:#eff4f8;color:#22344c}
main{padding:23px 26px;border-top:3px solid #275174;border-radius:5px}
h1,h2{color:#23435e;letter-spacing:-.025em;line-height:1.22;margin:0 0 13px}
h1{font-size:27px}h2{font-size:19px}h3{font-size:16px}p{margin:7px 0 11px}
table{font-size:14px;font-variant-numeric:tabular-nums}
th,td{padding:8px 10px}th{color:#214a68;background:#e9f1f7;border-bottom-color:#b5c9db}
tbody tr:nth-child(even){background:#f3f7fa}
.note{margin:0 0 12px;color:#4b6682;font:650 11px/1.55 system-ui;letter-spacing:.07em}
.katex-display{margin:10px 0;padding:10px;background:#edf4f8;border-inline-start:2px solid #286d79}
blockquote{border-color:#286d79;background:#edf5f4;margin:10px 0}
@media(max-width:530px){body{padding:12px}main{padding:13px}th,td{padding:5px 6px}table{font-size:12px}}`;
for (const c of components) {
  if (selection && !selection.includes(c.id)) continue;
  if (process.argv.includes("--charts") && !c.id.startsWith("chart-")) continue;
  c.version = "1.0.0";
  c.parameters = c.parameters?.length
    ? c.parameters
    : [
        {
          name: "source",
          type:
            c.group === "html"
              ? "HTML/CSS/JavaScript"
              : "Markdown / Markdown Slides",
          description: "使用当前格式源码；按当前 Note 的双规范组织真实内容。",
        },
      ];
  c.notes =
    c.group === "html"
      ? "HTML 专有：脚本在隔离 iframe 中运行，导出包含离线依赖。不能在 PDF/PPTX 中保留交互。"
      : c.group === "pdf"
        ? "PDF 出版能力由实际 Chromium 执行；长内容需结合真实 PDF 检查；不声明 PDF/UA 认证。"
        : c.group === "pptx"
          ? "PPTX 原生文字、表格和基础图表可编辑；图示与数学公式使用高清图形。"
          : "PDF 保留文字与矢量图；PPTX 保留原生文字、表格及柱/折/饼图，复杂图形静态降级；HTML 使用本地依赖。";
  if (c.formats.includes("html") && c.group !== "html" && c.md) {
    let scripts = "",
      deps = "",
      content = "";
    const chart = c.md.match(/```chart\s*\n([\s\S]*?)\n```/);
    if (chart) {
      const spec = chartSpec(JSON.parse(chart[1])),
        option = chartOption(spec),
        custom = option.series?.[0]?.renderItem;
      if (custom) delete option.series[0].renderItem;
      content = `<h1>${escape(spec.title || c.name)}</h1><div id="chart" style="height:280px"></div><p>单位：${escape(spec.unit || "未标明")} · 来源：${escape(spec.source || "未提供")}</p>`;
      content += md.render(c.md.slice(chart.index + chart[0].length));
      deps = '<script src="vibenotes:echarts"></script>';
      scripts = `const option=${JSON.stringify(option)};const colors=option.color;${custom ? "option.series[0].renderItem=" + custom.toString() + ";" : ""}window.__VIBENOTES_READY__=document.fonts.ready.then(()=>{if(option.xAxis?.name)Object.assign(option.xAxis,{nameLocation:'middle',nameGap:30});const chart=echarts.init(document.getElementById('chart'),null,{renderer:'svg'});chart.setOption({...option,tooltip:{trigger:'item'}});window.addEventListener('resize',()=>chart.resize());});`;
    } else {
      const tokens = md.parse(c.md, {});
      let diagrams = false,
        math = false;
      for (const t of tokens) {
        if (t.type === "fence" && t.info.trim() === "mermaid") {
          t.type = "html_block";
          t.content = '<pre class="mermaid">' + escape(t.content) + "</pre>";
          diagrams = true;
        }
        if (
          t.type.startsWith("math") ||
          t.children?.some((t) => t.type.startsWith("math"))
        )
          math = true;
        if (t.type === "vn_comment") t.content = "";
      }
      content = md.renderer.render(tokens, md.options, {});
      if (diagrams) {
        deps += '<script src="vibenotes:mermaid"></script>';
        scripts +=
          'mermaid.initialize({startOnLoad:false,securityLevel:"strict",flowchart:{htmlLabels:false}});window.__VIBENOTES_READY__=mermaid.run();';
      }
      if (math) deps += '<script src="vibenotes:katex"></script>';
    }
    const hasTechnicalStyle = technical.has(c.id);
    if (hasTechnicalStyle && chart)
      content = content.replace("height:280px", "height:240px");
    if (hasTechnicalStyle) c.version = "1.1.0";
    c.snippets.html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(c.name)}</title><style>body{margin:0;padding:40px;max-width:1100px;font:16px/1.8 'Noto Sans CJK SC',sans-serif;color:#243b51;background:#f5f8fa}main{background:white;padding:32px;border:1px solid #dce6eb}h1,h2{color:#167d84}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #dce6eb;padding:9px;text-align:left}th{color:#167d84}pre{white-space:pre-wrap}img,svg{max-width:100%;height:auto}blockquote{border-left:3px solid #167d84;padding:10px 18px;background:#edf5f5}.note{font-size:12px;color:#65788a}${hasTechnicalStyle ? technicalCSS : ""}</style>${deps}</head><body><main>${chart ? "" : '<p class="note">EXPRESSION LIBRARY / 合成示例 · 非真实研发数据</p>'}${content}</main><script>${scripts}</script></body></html>`;
  }
}
await fs.writeFile(
  "shared/components.json",
  JSON.stringify(components, null, 2),
);
console.log("Normalized", components.length, "production components");
