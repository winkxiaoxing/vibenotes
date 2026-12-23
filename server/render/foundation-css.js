import { knowledgeCSS } from "./knowledge-css.js";
// Local presentation strategies consume the resolved S02 roles. Keep paper
// fragmentation and web reflow independent of any example, title or template ID.
export function foundationCSS(root, tokens, print) {
  const { typography: t, semantic: v } = tokens;
  const size = (key) => v[key] + (print ? "pt" : "px");
  const thin = size("graphic.stroke.thin"),
    normal = size("graphic.stroke.normal"),
    strong = size("graphic.stroke.strong"),
    gap = size("space.figure.block"),
    pad = size("space.component.inner"),
    small = size("type.size.note"),
    sans = t.sans;
  const table = root + " table[data-table-preset]";
  return `
${knowledgeCSS(root, tokens, print)}
${table}{width:100%!important;break-inside:auto;border-collapse:collapse!important;font-variant-numeric:tabular-nums lining-nums}
${table} caption{font-weight:${v["type.weight.medium"]}!important;text-align:left!important;caption-side:top}
${table} :is(th,td){text-align:start!important;font-variant-numeric:tabular-nums;vertical-align:middle}
${table} :is(th,td).vn-number{text-align:right!important;font-family:${sans}!important}
${table} thead .vn-colgroup{text-align:center!important;border-inline:${thin} solid var(--m-rule)!important;color:var(--vn-heading)!important}
${table}[data-table-preset="academic"]{border-block:${normal} solid var(--m-ink)!important}
${table}[data-table-preset="academic"] :is(th,td,tr){background:transparent!important;border-inline:none!important;border-bottom:none!important}
${table}[data-table-preset="academic"] th{border-bottom:${thin} solid var(--m-ink)!important}
${table}[data-table-preset="technical"] :is(th,td){border:${thin} solid var(--m-rule)!important;padding:.38em .65em!important;font-family:${sans}!important}
${table}[data-table-preset="technical"] th{background:var(--m-wash)!important}
${table}[data-table-preset="analytical"] :is(th,td){border-bottom:${thin} solid var(--m-rule)!important;background:none!important;padding:.51em .76em!important}
${table}[data-table-preset="analytical"] th{color:var(--vn-heading)!important;border-bottom:${normal} solid var(--m-accent)!important}
${table}[data-table-preset="analytical"] tbody tr{background:none!important}
${table}[data-table-preset="analytical"] tbody tr td[data-best]{background:var(--m-wash)!important;color:var(--m-accent)!important}
${table} tr td[data-best]{font-weight:${v["type.weight.strong"]}!important}
${table} tr.vn-table-group td{border-top:${normal} solid var(--m-ink)!important}
${table}[data-table-variant="parameters"] tbody tr:not(.vn-table-note)>td:first-child{background:var(--m-wash)!important;font-weight:${v["type.weight.medium"]};width:32%}
${table}[data-compact="true"] :is(th,td){padding:.24em .52em!important}
${table} tbody tr.vn-table-note>td{border-top:${thin} solid var(--m-rule)!important;border-bottom:none!important;padding:.55em 0!important;text-align:left!important;background:none!important;color:var(--vn-muted)!important;font:${small}/1.5 ${sans}!important}
${table} .vn-decimal-gap{display:inline-block;visibility:hidden}
${table} .vn-decimal-gap[data-dot]::before{content:".";display:inline}
${root} .vn-information{display:block;box-sizing:border-box;margin:${gap} 0;text-align:start;line-height:inherit;break-inside:avoid;--vn-mark:var(--m-accent)}
${root} .vn-information[data-meaning=risk]{--vn-mark:var(--vn-warning)}
${root} .vn-information[data-preset=rule]{border-inline-start:${strong} solid var(--vn-mark);padding:.15em 0 .15em ${pad}}
${root} .vn-information[data-preset=wash]{background:var(--m-wash);padding:${pad}}
${root} .vn-information .vn-info-label{font:${v["type.weight.strong"]} ${small}/1.5 ${sans};color:var(--vn-mark);letter-spacing:.09em;margin-bottom:.42em}
${root} .vn-information>strong{display:block;line-height:1.46;font-family:${t[t.headingRole]};font-size:1.12em;margin-bottom:.26em}
${root} .vn-information[data-preset=editorial]>strong{font-size:1.29em;text-wrap:pretty}
${root} .vn-information .vn-prose{white-space:pre-line;orphans:2;widows:2}
${root} .vn-proof{font-size:.93em;margin-top:.34em;color:var(--vn-muted);white-space:pre-line}
${root} .vn-information .m-source{margin-top:.5em}
${root} .vn-plate{width:100%;text-align:start;break-inside:avoid;position:relative}
${root} .vn-plate-grid{display:grid;grid-template-columns:repeat(var(--vn-count),minmax(0,1fr));align-items:center;gap:${pad};min-width:0}
${root} .vn-plate-cell{min-width:0}
${root} .vn-plate-view{position:relative;width:100%;overflow:hidden}
${root} .vn-plate-view img{display:block;width:100%;margin:0!important;max-height:none!important;box-shadow:none!important;border:0!important}
${root} .vn-plate-view svg.vn-leader{position:absolute;inset:0;width:100%!important;height:100%!important;max-height:none!important;pointer-events:none;fill:none;stroke:var(--m-accent);stroke-width:${normal}}
${root} .vn-tip-point{position:absolute;transform:translate(-50%,-50%);width:.43em;height:.43em;background:var(--m-accent);border-radius:50%}
${root} .vn-tip-text{position:absolute;font:${v["type.weight.medium"]} ${small}/1.3 ${sans};background:var(--m-bg);color:var(--m-ink);padding:.15em .4em;max-width:46%;border-bottom:${thin} solid var(--m-accent)}
${root} .vn-panel-name{font:${size("type.size.caption")}/1.5 ${sans};margin:.5em 0 0}
${root} .vn-panel-name b{color:var(--m-accent)}
${root} .vn-plate[data-preset=annotated]{padding-block:.55em;border-block:${thin} solid var(--m-rule)}
${root} .vn-plate[data-preset=editorial]:has(.vn-explanation){display:grid;align-items:center;grid-template-columns:minmax(0,2.15fr) minmax(0,1fr);gap:${pad}}
${root} .vn-explanation{margin-block:.55em;line-height:1.65;text-align:left;font-size:.92em}
${root} .vn-plate[data-preset=editorial] .vn-explanation{padding-top:.7em;border-top:${normal} solid var(--m-accent)}
${root} .vn-chart-note{display:block;text-align:left;font:${small}/1.5 ${sans};color:var(--vn-muted);margin-top:.52em}
${print ? "" : `@media(max-width:${v["flow.breakpoint.tablet"]}px){${root} .vn-plate .vn-plate-grid,${root} .vn-plate[data-preset=editorial]:has(.vn-explanation){grid-template-columns:1fr}}`}
`;
}
