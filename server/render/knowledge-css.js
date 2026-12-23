// Use a typographic hierarchy and alignment before adding a tint or an edge.
export function knowledgeCSS(root, { typography: t, semantic: v }, print) {
  const u = (k) => v[k] + (print ? "pt" : "px");
  const normal = u("graphic.stroke.normal"),
    fine = u("graphic.stroke.thin"),
    pad = u("space.component.inner"),
    heading = t[t.headingRole],
    sans = t.sans,
    medium = v["type.weight.medium"],
    weight = v["type.weight.strong"];
  const styles = `
@ .vn-knowledge{display:block;box-sizing:border-box;text-align:left;text-indent:0;margin:${u("space.figure.block")} 0;line-height:1.58;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;--vn-step:${pad};--vn-rule:${fine} solid var(--m-rule);--vn-accent:${normal} solid var(--m-accent)}
@ .vn-knowledge *{box-sizing:border-box;min-width:0}
@ .vn-headline{font:${weight} 1.05em/1.5 ${heading};margin-bottom:.6em;break-after:avoid}
@ .vn-key{font:${weight} 1em/1.5 ${sans};color:var(--m-ink)}
@ :is(.vn-meta,.vn-group-head,.vn-kicker,.vn-delta){font:${u("type.size.note")}/1.55 ${sans};color:var(--vn-muted)}
@ .vn-group-head{margin-block:1em .45em;font-weight:${weight};color:var(--m-accent);letter-spacing:.08em;break-after:avoid}
@ .vn-item-detail{margin-top:.2em;white-space:pre-line}
@ .vn-cluster{display:grid;grid-template-columns:repeat(var(--vn-cols),minmax(0,1fr));column-gap:var(--vn-step);break-inside:avoid}
@ .vn-metric-reading{padding:.5em 0 .8em;break-inside:avoid}
@ .vn-meter{position:relative;display:block;height:.42em;margin:.6em .1em .7em;background:var(--m-rule)}
@ .vn-meter b{display:block;height:100%;background:var(--m-accent)}
@ .vn-meter i{position:absolute;top:-.36em;height:1.14em;border-left:1.5pt solid var(--m-ink);box-shadow:-1px 0 var(--m-paper,#fff)}
@ .vn-metric-reading .vn-key{font-weight:${medium};font-size:.9em}
@ .vn-value{font:${weight} 2.12em/1.3 ${sans};letter-spacing:-.02em;color:var(--m-accent);margin-block:.1em}
@ .vn-value small{font-size:.49em;font-weight:${medium};letter-spacing:0;margin-left:.32em;color:var(--vn-muted)}
@ .vn-indicator[data-shape=single] .vn-value{font-size:3.55em;line-height:1.18}
@ .vn-delta{color:var(--m-ink);font-weight:${medium};margin-bottom:.15em}
@ .vn-indicator[data-preset=ruled] .vn-metric-reading{border-top:var(--vn-accent);padding-top:.72em}
@ .vn-indicator[data-preset=ledger] .vn-metric-reading{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:.65em;align-items:baseline;border-top:var(--vn-rule);padding-block:.42em}
@ .vn-indicator[data-preset=ledger] .vn-value{font-size:1.35em;text-align:right;margin:0}
@ .vn-comparison table.vn-matrix{table-layout:fixed;margin:.25em 0!important;border-top:var(--vn-accent)!important;border-bottom:var(--vn-rule)!important}
@ .vn-matrix :is(th,td){padding:.72em .8em!important;vertical-align:top!important;text-align:left!important;border:0!important;border-bottom:var(--vn-rule)!important;white-space:pre-line;background:none!important}
@ .vn-matrix tr{background:none!important;break-inside:avoid}
@ .vn-matrix thead th:first-child{width:18%}
@ .vn-matrix thead th{font-size:1.08em!important}
@ .vn-matrix .vn-priority{background:var(--m-wash)!important}
@ .vn-matrix thead .vn-priority{color:var(--m-accent)!important}
@ .vn-comparison[data-preset=parallel] .vn-matrix :is(th,td)+:is(td,th){border-left:var(--vn-rule)!important}
@ .vn-comparison[data-preset=matrix] .vn-matrix :is(th,td){padding:.46em .58em!important}
@ .vn-comparison[data-preset=matrix] .vn-matrix :is(tbody th,thead th){background:var(--m-wash)!important}
@ .vn-comparison[data-preset=editorial] .vn-matrix thead th:not(:first-child){font:${weight} 1.36em/1.4 ${heading}!important}
@ .vn-comparison[data-preset=editorial] .vn-matrix td{padding-bottom:1.1em!important}
@ .vn-verdict{margin-top:.64em;break-before:avoid}
@ .vn-entry{display:flex;gap:.8em;align-items:baseline;border-top:var(--vn-rule);padding:.72em 0;break-inside:avoid}
@ .vn-entry .vn-terms{flex:0 0 27%}
@ .vn-entry .vn-item-detail{flex:1;margin:0}
@ .vn-entry img{width:25%;align-self:center;height:auto}
@ .vn-item-index{color:var(--m-accent);font:${weight} 1.25em/1.3 ${heading}}
@ .vn-collection[data-shape=grid] .vn-entry{display:block}
@ .vn-collection[data-shape=grid] .vn-item-detail{margin-top:.37em}
@ .vn-collection[data-shape=grid] img{width:100%;max-height:10em}
@ .vn-collection[data-shape=index] .vn-entry{align-items:baseline;border-top:0;padding:.45em 0}
@ .vn-collection[data-shape=index] .vn-terms{display:flex;align-items:baseline;flex-basis:48%;gap:.7em}
@ .vn-collection[data-shape=index] .vn-key{order:-2}
@ .vn-collection[data-shape=index] .vn-terms:after{content:"";flex:1;border-bottom:${fine} dotted var(--m-rule);order:-1}
@ .vn-collection[data-preset=compact] .vn-entry{padding:.36em 0;font-size:.93em}
@ .vn-collection[data-preset=editorial] .vn-entry{border-top:0;padding-bottom:1em}
@ .vn-collection[data-preset=editorial] .vn-key{font-family:${heading};font-size:1.14em}
@ .vn-phase{--tick:2.85em;position:relative;display:grid;grid-template-columns:var(--tick) 1fr;gap:1.5em;break-inside:avoid}
@ .vn-phase[data-current]{--vn-pin:var(--m-accent)}
@ .vn-chronology .vn-phase{--tick:clamp(7.5em,25%,14em)}
@ .vn-chronology .vn-tick{text-wrap:balance;font-variant-numeric:tabular-nums}
@ .vn-tick{position:relative;padding:.12em .78em .58em 0;font:${medium} .92em/1.52 ${sans};text-align:right;color:var(--vn-pin,var(--vn-muted))}
@ .vn-tick span{display:block;font-size:.76em;line-height:1.5;font-weight:${weight}}
@ .vn-events{padding-bottom:1.12em}
@ .vn-phase:last-child .vn-events{padding-bottom:0}
@ .vn-events .vn-meta{margin-top:.32em}
@ .vn-phase:before{content:"";position:absolute;top:.8em;bottom:-.83em;left:var(--tick);border-left:var(--vn-rule)}
@ .vn-phase:last-child:before,@ .vn-phase:has(+.vn-group-head):before{display:none}
@ .vn-phase:after{content:"";position:absolute;top:.79em;left:var(--tick);transform:translate(-50%,-50%);height:.52em;width:.52em;border-radius:50%;background:var(--vn-pin,var(--m-bg));border:${normal} solid var(--vn-pin,var(--vn-muted))}
@ .vn-phase[data-milestone]:after{border-radius:0;transform:translate(-50%,-50%) rotate(45deg);border-color:var(--m-accent)}
@ .vn-phase[data-current] .vn-key{color:var(--m-accent)}
@ .vn-cluster .vn-phase{display:block}
@ .vn-cluster .vn-tick{text-align:left;padding:1.02em 0 .4em}
@ .vn-cluster .vn-tick span{display:inline;margin-left:.4em}
@ .vn-cluster .vn-phase:before{top:.34em;left:.32em;height:0;right:calc(-1 * var(--vn-step) - .32em);border:0;border-top:var(--vn-rule)}
@ .vn-cluster .vn-phase:after{top:.34em;left:.32em}
@ .vn-cluster .vn-events{padding:0}
@ :is(.vn-steps,.vn-chronology)[data-preset=editorial] .vn-tick{font:${weight} 1.29em/1.2 ${heading};padding-right:.7em;color:var(--m-accent)}
@ [data-preset=manual] .vn-phase{gap:.55em}
@ [data-preset=manual] .vn-events{border-top:var(--vn-rule);padding:.43em 0 .65em}
@ [data-preset=manual] .vn-tick{padding:.53em 0;text-align:left;color:var(--m-accent);font-weight:${weight}}
@ [data-preset=manual] .vn-phase:before,@ [data-preset=manual] .vn-phase:after{display:none}
@ [data-preset=schedule] .vn-events{padding-bottom:.82em}
@ [data-preset=schedule] .vn-events .vn-key{font-size:.95em}
@ .vn-span{height:.58em;background:var(--m-wash);margin-top:.5em}
@ .vn-span div{height:100%;background:var(--vn-pin,var(--vn-muted));min-width:1px}
@ .vn-chronology[data-preset=schedule] .vn-span{height:.8em;background-image:repeating-linear-gradient(90deg,transparent 0,transparent calc(10% - 1px),var(--m-rule) calc(10% - 1px),var(--m-rule) 10%)}

@ .vn-algorithm{border-block:${normal} solid var(--m-ink);padding:.55em 0;break-inside:auto}
@ .vn-algorithm .vn-headline{border-bottom:var(--vn-rule);padding-bottom:.45em}
@ .vn-signature{display:grid;grid-template-columns:4em 1fr;gap:.4em;padding:.12em 0;break-inside:avoid}
@ .vn-signature b{font-family:${sans};color:var(--vn-heading)}
@ .vn-signature:has(+.vn-program){break-after:avoid}
@ .vn-program+.vn-signature{break-before:avoid}
@ .vn-program{margin:.42em 0;padding-block:.32em;border-block:var(--vn-rule)}
@ .vn-instruction{display:flex;gap:1em;align-items:baseline;break-inside:avoid;padding:.16em .38em;line-height:${v["code.lineHeight"]}}
@ .vn-instruction[data-current]{background:var(--m-wash)}
@ .vn-ln{flex:0 0 2.25em;font-size:.86em;color:var(--vn-muted);text-align:right;font-family:${sans}}
@ .vn-instruction>div{flex:1;margin-left:min(39%,calc(var(--vn-indent) * 1.6em));display:flex;align-items:baseline;flex-wrap:wrap;gap:.12em 1em}
@ .vn-statement{white-space:pre-wrap;font:${u("code.size")}/${v["code.lineHeight"]} ${t.mono}}
@ .vn-statement b{color:var(--m-accent)}
@ .vn-comment{margin-left:auto;font:${u("type.size.note")}/1.46 ${sans};color:var(--vn-muted)}
@ .vn-algorithm[data-preset=technical] .vn-instruction>div{border-left:var(--vn-rule);padding-left:.65em}
@ .vn-algorithm[data-preset=technical] .vn-instruction{padding-block:.1em}
@ .vn-algorithm[data-preset=editorial]{border-bottom:none;border-top:var(--vn-accent)}
@ .vn-algorithm[data-preset=editorial] .vn-instruction{padding:.43em 0}
@ .vn-algorithm[data-preset=editorial] .vn-comment{flex-basis:32%}
@ .vn-algorithm[data-shape=steps] .vn-instruction{padding:.62em 0}
@ .vn-algorithm[data-shape=steps] .vn-ln{color:var(--m-accent);font-size:1.08em;font-weight:${weight}}
@ .vn-algorithm[data-shape=steps] .vn-statement{font:inherit}
@ .vn-static-program{margin-inline:auto;overflow:hidden;width:100%}
@ figure .vn-static-program>svg{display:block;width:100%!important;height:auto!important;max-height:none!important;overflow:hidden}
@ .vn-experiment [data-vn-scene]{font-family:${sans};border-radius:0;--scene-rule:${fine} solid #d5e1e6}
@ .vn-experiment [data-stage]>svg{display:block;width:100%;height:auto}
@ .vn-experiment [data-vn-scene] output{font-size:1.1em;line-height:1.64;margin-block:.32em;color:var(--scene-accent)}
@ .vn-experiment[data-preset=guided] [data-vn-scene]{display:flex;flex-direction:column-reverse}
@ .vn-experiment[data-preset=guided] [data-vn-scene]>div:last-child{border-bottom:var(--scene-rule)}
@ .vn-experiment[data-preset=compact] [data-vn-scene]{display:grid;grid-template-columns:minmax(0,1.88fr) minmax(14em,1fr);align-items:center}
@ .vn-experiment[data-preset=compact] [data-vn-scene]>div:last-child{min-width:0;border-left:var(--scene-rule)}
@ .vn-composition{font:400 .85em/1.5 ${sans};text-align:left;font-variant-numeric:tabular-nums;color:var(--m-ink)}
@ .vn-composition [data-frame]{position:relative;width:100%;overflow:hidden}
@ .vn-composition [data-frame]>:is(svg,canvas){width:100%;height:100%;inset:0;position:absolute;display:block}
@ .vn-composition [data-frame][data-touch=drag]{cursor:grab;touch-action:pan-y}
@ .vn-composition [data-frame][data-touch=drag]:active{cursor:grabbing}
@ .vn-composition [data-frame]:focus-visible{outline-offset:-4px}
@ .vn-composition [data-tools]{padding-block:.65em .45em;border-bottom:var(--vn-rule)}
@ .vn-composition [data-tools][hidden]{display:none}
@ .vn-composition :is([data-transport],[data-cues],label){display:flex;align-items:center;gap:.7em;flex-wrap:wrap}
@ .vn-composition label{flex:1 1 11em;white-space:nowrap;font-weight:500}
@ .vn-composition [data-tools]>label{margin-top:.35em}
@ .vn-composition input{flex:1;min-width:4.5em;accent-color:var(--m-accent)}
@ .vn-composition output{min-width:5.7em;color:var(--m-accent);text-align:right}
@ .vn-composition button{font:inherit;font-weight:500;padding:.33em .82em;background:none;border:1px solid var(--m-rule);border-radius:2px;color:var(--m-ink);cursor:pointer}
@ .vn-composition [data-play],@ .vn-composition [aria-pressed=true],@ .vn-composition [data-jump][aria-current=true]{border-color:var(--m-accent);color:var(--m-accent);background:var(--m-wash)}
@ .vn-composition [data-cues]{margin-top:.4em;gap:.25em}
@ .vn-composition [data-jump]{border-width:0 0 2px;flex:auto}
@ .vn-composition details{margin-top:.5em;font-size:.91em;color:var(--vn-muted);overflow-wrap:anywhere}
@ .vn-composition summary{cursor:pointer}
@ .vn-composition code{display:block;white-space:pre-wrap;user-select:all;padding:.36em 0;color:var(--m-ink)}
@ .vn-experiment[data-preset=guided] .vn-composition{display:flex;flex-direction:column-reverse}
@ .vn-experiment[data-preset=guided] .vn-composition [data-tools]{padding-top:0}
@ .vn-experiment[data-preset=compact] .vn-composition{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(14rem,1fr);gap:1em;align-items:center}
@ figure:has(>svg[data-relation]){max-width:100%}
@ figure>svg[data-relation]{max-height:${print ? "109mm" : "540px"}!important;width:100%;height:auto}
`;
  const narrow = `
@ .vn-cluster{display:block}
@ .vn-cluster .vn-phase{display:grid;grid-template-columns:var(--tick) 1fr;gap:1em;border-top:var(--vn-rule)}
@ .vn-cluster .vn-phase:before,@ .vn-cluster .vn-phase:after{display:none}
@ .vn-cluster .vn-events,@ .vn-cluster .vn-tick{padding:.5em 0}
@ .vn-entry{display:block}
@ .vn-entry img{width:56%;margin-bottom:.55em}
@ .vn-indicator[data-preset=ledger] .vn-metric-reading{grid-template-columns:1fr 1fr}
@ .vn-indicator[data-preset=ledger] .vn-metric-reading>div:last-child{grid-column:1/-1}
@ .vn-experiment[data-preset=compact] [data-vn-scene],@ .vn-experiment[data-preset=compact] .vn-composition{display:block}
@ .vn-composition [data-transport]>label{flex-basis:100%}
@ .vn-composition [data-tools] button{padding:.38em .72em}
@ .vn-algorithm[data-preset=editorial] .vn-comment{flex-basis:100%}
`;
  const scope = (s, r = root) => s.replaceAll("@ ", r + " ");
  if (print) return scope(styles) + scope(narrow, root + " .m-columns");
  return (
    scope(styles) +
    "@media (max-width:" +
    v["flow.breakpoint.tablet"] +
    "px){" +
    scope(
      narrow +
        `
@ .vn-matrix-wrap{max-width:100%;overflow-x:auto}
@ table.vn-matrix{min-width:28em}
@ figure:has(>svg[data-relation]){overflow-x:auto}
@ figure>svg[data-relation]{min-width:420px}
`,
    ) +
    "}"
  );
}
