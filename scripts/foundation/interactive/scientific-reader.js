// The printed figures and the browser edition share the reported data.
// Every edition embeds its controller and stays independent of the workspace.
import { json, save, writeEdition } from "../academic/source.js";
import { papers } from "../academic/evidence.js";

export function references(keys) {
  return (
    '<div class="bibliography">' +
    keys
      .map((id, i) => {
        const [authors, title, year, url, where] = papers[id];
        return `<p><b>[${i + 1}]</b> ${authors} (${year}). <a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>　${where}。</p>`;
      })
      .join("\n") +
    "</div>"
  );
}
export function switches(name, caption, values, initial = 0) {
  return `<div class="selector" role="group" aria-label="${caption}"><span>${caption}</span>${values
    .map((value, i) => {
      const [id, label] = Array.isArray(value) ? value : [i, value];
      return `<button type="button" data-${name}="${id}" aria-pressed="${i === initial}">${label}</button>`;
    })
    .join("")}</div>`;
}
export function running(ordinal, english, source) {
  return `<div class="rubric"><span><b>${ordinal}</b>　${english}</span><span>${source}</span></div>`;
}
export function next(note, anchor, label) {
  return `<div class="foot"><span>${note}</span><a href="#${anchor}">${label}　${anchor === "opening" ? "↑" : "↓"}</a></div>`;
}
function start(run, data) {
  const get = (id) => document.getElementById(id);
  const put = (id, value) => {
    get(id).textContent = value;
  };
  const toggle = (key, update) => {
    const controls = [...document.querySelectorAll("button[data-" + key + "]")];
    function select(button) {
      for (const control of controls)
        control.setAttribute("aria-pressed", String(control === button));
      update(button.dataset[key]);
    }
    for (const button of controls)
      button.addEventListener("click", () => select(button));
    select(
      controls.find((b) => b.getAttribute("aria-pressed") === "true") ||
        controls[0],
    );
  };
  run({ get, put, toggle }, data);
}
const css = `
:root{--ink:#0b1936;--body:#202f48;--muted:#49607d;--brand:#204b8e;--accent:#74418f;--bright:#ffbd62;--line:#bfcede;--pale:#ebf1fa;--paper:#fff;--serif:Georgia,"Liberation Serif","Noto Serif CJK SC",serif;--sans:"Liberation Sans","Noto Sans CJK SC","Microsoft YaHei",sans-serif;--mono:"Liberation Mono",monospace;--side:max(5vw,50vw - 590px)}
*{box-sizing:border-box}
body{color:var(--body);background:var(--paper);margin:0;font:16px/1.72 var(--sans);font-variant-numeric:tabular-nums}
body,main{min-width:0}
html{scroll-behavior:smooth}
figure,figcaption,h1,h2,h3,p,dl,dd{margin:0}
h1,h2,h3,th{color:var(--ink)}
h1,h2{font-family:var(--serif);line-height:1.32;letter-spacing:-.04em;font-weight:800}
h1{font-size:clamp(35px,4.68vw,70px)}
h2{font-size:clamp(29px,3.13vw,46px)}
h3{font-size:clamp(17px,1.55vw,23px);line-height:1.5}
p{text-wrap:pretty}
p+p{margin-top:.65em}
a{color:var(--brand);text-underline-offset:.21em;text-decoration-thickness:1px}
a:hover,button:hover{color:var(--accent)}
a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible,select:focus-visible{outline:3px solid #c75b17;outline-offset:3px;position:relative;z-index:2}
button,select,input{font:inherit;color:inherit;cursor:pointer;accent-color:var(--brand)}
button{background:none;border:0}
img{height:auto;max-width:100%;display:block}
summary{cursor:pointer}
[hidden]{display:none!important}
.leaf{padding:clamp(24px,3.1vw,52px) var(--side)}
.leaf+.leaf{border-top:1.5px solid var(--ink)}
.headline,.rubric,.foot,.lineup{display:flex;align-items:baseline;justify-content:space-between;gap:16px}
.headline{align-items:center;padding-bottom:16px;border-bottom:2px solid var(--ink)}
.brand{font:bold clamp(25px,2.32vw,38px)/1.07 var(--serif);color:var(--ink);letter-spacing:-.035em}
.brand span{display:inline-block;margin-left:16px;padding-left:16px;border-left:1px solid var(--line);font:600 14px/1.2 var(--sans);letter-spacing:.03em}
.headline nav{display:flex;gap:clamp(14px,2.3vw,42px);font-size:14px;font-weight:bold}
nav a,.foot a{text-decoration:none}
.headline a:hover,.foot a:hover{text-decoration:underline}
.rubric,.kicker,.figureid{font:600 13px/1.52 var(--mono);letter-spacing:.065em;color:var(--brand)}
.rubric{margin-bottom:14px}
.rubric b{font:bold 1.45em var(--serif)}
.rubric span:last-child{color:var(--muted);font-weight:400;letter-spacing:0}
.subtitle{margin:12px 0 24px;max-width:64em;color:var(--body);font-size:clamp(16px,1.4vw,19px)}
.spread{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,3.55vw,70px);align-items:start}
.spread>*{min-width:0}
.foot,figcaption,.note,.bibliography{color:var(--muted);font-size:13px;line-height:1.64}
figcaption{margin-top:10px}
figcaption b,.note b{color:var(--ink)}
.foot{padding-top:14px;margin-top:28px;border-top:1px solid var(--line);align-items:center}
.foot a{font-size:14px;font-weight:600;white-space:nowrap}
.bibliography{margin-top:22px;padding-top:14px;border-top:1px solid var(--line);overflow-wrap:anywhere}
.bibliography p+p{margin-top:7px}
.bibliography a{font-family:var(--serif);font-size:1.13em}
.selector{display:flex;align-items:baseline;flex-wrap:wrap;gap:0;line-height:1.45}
.selector>span{font-size:13px;color:var(--muted);margin-right:15px}
.selector button{border-bottom:3px solid transparent;font-size:15px;padding:7px 14px 8px;font-weight:600}
.selector button[aria-pressed="true"]{border-color:var(--accent);color:var(--accent);background:var(--pale)}
.selector button:hover{background:var(--pale)}
table{font-size:15.5px;line-height:1.42;text-align:right;width:100%;border-collapse:collapse;border-block:1.6px solid var(--ink)}
th,td{padding:10px 9px;border-bottom:1px solid var(--line)}
tbody tr:last-child>*{border-bottom:0}
thead th{font-size:13px;font-weight:600;color:var(--muted);border-bottom:1px solid var(--ink)}
th:first-child{text-align:left}
tbody th{font-weight:600}
caption{font-weight:600;text-align:left;padding-bottom:12px;color:var(--ink);font-size:16px}
.scroller{overflow:auto;padding:4px;margin:-4px}
.metric{font:500 clamp(39px,4.55vw,69px)/1.08 var(--serif);color:var(--brand);letter-spacing:-.035em}
.metric small{font:600 .35em var(--sans);letter-spacing:0}
.sidenote{border-top:2px solid var(--ink);padding-top:14px}
.sidenote p{font-size:15px;margin-top:8px}
.kicker{margin-bottom:16px}
.reuse{display:block;font:600 14px var(--sans);background:#f6e8c8;color:#5d381a;padding:10px var(--side)}
@media screen and (max-width:900px){.headline{align-items:start;flex-direction:column;gap:12px}.spread{gap:24px}.brand span{font-size:12px}.selector button{padding-inline:9px}.lineup{flex-wrap:wrap;gap:10px}th,td{padding-inline:6px}}
@media screen and (max-width:760px){.spread{grid-template-columns:minmax(0,1fr)!important}.leaf{padding-block:26px}.rubric{align-items:start;gap:8px;flex-wrap:wrap}.rubric,.kicker,.figureid{font-size:12px}.foot{align-items:start;flex-direction:column;gap:10px}.headline nav{flex-wrap:wrap;gap:9px 20px}.selector button{font-size:14px;padding-block:10px}.selector>span{margin-right:8px}.subtitle{margin-bottom:18px}.metric{font-size:45px}.brand span{margin-left:9px;padding-left:9px}.scroller{scrollbar-width:thin}th,td{font-size:14px}.brand{font-size:24px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
@page{size:A4 landscape;margin:10mm 12mm}
@media print{
:root{--side:0px}
body{font-size:14px;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.leaf{padding-block:6px;break-before:page}
header.leaf{display:flex;min-height:186mm;flex-direction:column;justify-content:space-between}
.leaf:first-of-type:not(section){break-before:auto}
.leaf+.leaf{border:none}
.headline nav,.foot a,.noprint,.selector button[aria-pressed=false]{display:none}
.foot{margin-top:14px;padding-top:9px}
h1{font-size:45px}h2{font-size:32px}h3{font-size:17px}
.kicker,.rubric{margin-bottom:10px}
.selector button{padding-block:4px}
.spread{gap:26px}
.subtitle{margin:9px 0 15px;font-size:15px}
.scroller{overflow:visible}
td,th{font-size:14px;padding:7px}
table,figure,.bibliography{break-inside:avoid}
.bibliography{margin-top:14px;padding-top:8px;font-size:12px}
}
`;
export async function publishReader(book) {
  const build = (draft) => {
    const data = JSON.stringify(book.data).replaceAll("<", "\\u003c");
    const title = draft ? book.draft : book.title;
    return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>${css}
${book.css}</style>
</head><body>
<main>
${draft ? '<div class="reuse">研读样稿　·　保留原文数据供校验。改写时请一并替换文献、图注和计算条件。</div>' : ""}
${book.body(draft)}
</main>
<script>
(${start.toString()})(${book.run.toString()},${data});
</script>
${book.supplement || ""}
</body></html>`;
  };
  const { id, name, english, pages, features, description, audience, order } =
    book;
  const dir = "templates/" + id + "/";
  await writeEdition({
    id,
    type: "html",
    name,
    english,
    version: "4.1.0",
    pages,
    description,
    capabilities: features,
    order,
    audience,
    example: build(false),
    starter: build(true),
    editionTitle: book.title,
    synthetic: false,
    instructions: `# ${name} · 编写说明

${book.instructions}

初稿保留了可核算的示范数据和出处。改写时，删除开头的 reuse 提示条，更新题名、图注、引用和文末内联脚本的数据。检查有意义的反例与边界条件。保持键盘操作、窄屏阅读和减少动态效果时的功能。
`,
    format: `# ${name} · 版式

${book.format}

每节保留 data-vn-page、data-vn-title 及对应的锚点。首节使用 data-edition-cover，第一幅正文图版使用 data-edition-body。使用本地资源与真实文字，打印为横向。原文链接需要网络，数值、图版与运算随文档离线使用。
`,
    render: { ...(await json(dir + "render.json")), revision: 6 },
  });
  if (book.motion) {
    const template = await json(dir + "template.json");
    const placements = (await json("shared/motion-placements.json"))[id];
    template.motionExamples = placements.map(({ scene, title }) => ({
      componentId: "motion-" + scene,
      title,
    }));
    await save(dir + "template.json", template);
    const { buildStudies } = await import("../../build-studies.js");
    await buildStudies();
  }
}
