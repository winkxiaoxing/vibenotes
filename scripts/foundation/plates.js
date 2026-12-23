// An offline proof and exchange file for the eight new study programs and
// the twenty-four print figures. The player matches the publication runtime.
import fs from "node:fs/promises";
import JSZip from "jszip";
import sharp from "sharp";
import { posterPress } from "../../web/study-poster.js";
import { pressStudies } from "../../shared/press-studies.js";
import { drawingEngine } from "../../server/render/drawing.js";
import { mountCompositions } from "../../server/render/composition-reader.js";
import { compositionMarkup } from "../../server/render/composition.js";
import { escape, hash } from "../../server/core/utils.js";

const folder = "qa/foundation",
  target = folder + "/plates",
  zip = new JSZip();
await fs.mkdir(target, { recursive: true });
const pad = (k) => String(k).padStart(2, "0"),
  engine = drawingEngine();
const flat = {
  "query-crossing": [
    "200 条查询，四种归属",
    "按双方命中、新增、回退和均未命中分组。每格一条查询。",
  ],
  "softmax-bars": [
    "分数缩放改变注意力分配",
    "每段宽度表示归一化后的占比，段内标出归一化之前的权重。",
  ],
  limits: [
    "两道延迟预算",
    "首个词元与后续词元分别比较，两行的时间刻度各自独立。",
  ],
  steps: [
    "在一点的两侧取样",
    "中心差分采用对称的正负步长。沿图向内读，每次将步长减半。",
  ],
  transmission: [
    "齿数、啮合与转向",
    "从左到右分别有 20、30、40 齿。相邻外齿轮的转向相反。",
  ],
  pitch: [
    "同一线速度，两种转速",
    "对照大小齿轮的节圆。线速度相同时，半径越大，转速越低。",
  ],
  "trial-mix": [
    "80 项验收任务怎样分配",
    "评审开始前先说明任务数量和类别，再给出各类的判断规则。",
  ],
  "proof-chain": [
    "从修订记录找到交付版本",
    "把一次改动沿源稿、校订和交付追溯。修订号供排版演练。",
  ],
  release: [
    "交接记录要留下什么",
    "把输入、日志、复核和归档对应到同一个任务号，便于再次检查。",
  ],
  whisper: [
    "耳机何时发出第一声",
    "沿一条任务读出请求、首包、首声与结束。波形为说明用示意图。",
  ],
  quartiles: [
    "首包和首声相距多远",
    "两个区间从同一时刻开始，终点之间的间隔留给解码与缓冲。",
  ],
  buffers: [
    "队列里还剩多少片段",
    "沿接收、排队和消费依次读出片段状态。检查新片段能否按时接上。",
  ],
  cutover: [
    "切换前后，旧片段去了哪里",
    "对照两轮请求的执行区间，定位切换时刻和迟到的片段。",
  ],
  "voice-ledger": [
    "相同并发下的两项读数",
    "先固定并发条件再比较两组中位数，延迟均以毫秒计。",
  ],
  voiceprint: [
    "声纹　/　海军蓝",
    "以相位差和端点包络形成铜色波面。封面数字取并发 30 的构造数据。",
  ],
  resonance: [
    "环面　/　暖纸色",
    "依次画出环上的截面，按角度改变色版。封面标出模拟配对任务的数量。",
  ],
};
for (const key of ["stream", "batch"]) {
  const paper = key === "batch",
    tone = paper ? "暖纸" : "深蓝";
  for (const [id, title, body] of [
    [
      "delay",
      "首声中位数",
      "两条横线共享 350 ms 的量程，分别画出 320 ms 和 210 ms。",
    ],
    [
      "delta",
      "110 ms 的去向",
      "把 320 ms 拆成余下的 210 ms 和节省的 110 ms，暖色段占 34.375%。",
    ],
    [
      "pairs",
      "120 个配对任务",
      "每格一对，每排 24 对。暖色仅用于每六格分组，便于核对数量。",
    ],
    [
      "distribution",
      paper ? "延迟的五数概括" : "五档并发下的绝对差",
      paper
        ? "须线两端表示极值。箱内标出中位数，按毫秒读横轴。"
        : "横轴为并发数，点到零线的距离表示两组首声中位数之差，单位为毫秒。",
    ],
  ])
    flat[key + "-" + id] = [title + "　/　" + tone, body];
}
const header = (a, b) =>
  `<header><b>VibeNotes</b><span>${a}</span><span>${b}</span></header>`;
const plateNames = [
  "套印",
  "行进的声纹",
  "连续剖面",
  "双臂相位",
  "纸面折峰",
  "十二次采样",
  "曲面光影",
  "文字光栅",
];
const worklist = [
  "imprint",
  "voiceprint",
  "resonance",
  "phase-lock",
  "pleats",
  "alias",
  "enamel",
  "grating",
];
const scenes = [],
  thumbs = [],
  plates = [],
  fileList = [],
  posters = [],
  lookbook = [],
  press = posterPress(engine);
await fs.mkdir(folder + "/posters", { recursive: true });
const save = async (file, data) => {
  await fs.writeFile(target + "/" + file, data);
  zip.file("SVG/" + file, data);
  fileList.push({ file, sha256: hash(data) });
};
for (const [i, id] of worklist.entries()) {
  const c = pressStudies.find((c) => c.id === "case-" + id);
  const d = c.declaration.data,
    caption = c.declaration.caption,
    program = compositionMarkup(d, { interactive: true, colors: {} });
  const first = engine.svg(d, engine.initial(d)),
    file = "A" + pad(i + 1) + "-" + id;
  await save(file + ".svg", first);
  const format = [
    "portrait",
    "portrait",
    "wide",
    "square",
    "portrait",
    "wide",
    "portrait",
    "square",
  ][i];
  const plan = press.prepare(c.id, d);
  const tone = [
    "red",
    "night",
    "paper",
    "pine",
    "paper",
    "blue",
    "blue",
    "red",
  ][i];
  const face = [3, 5, 7].includes(i) ? "sans" : "serif";
  const product = plan.render(format, tone, plan.defaults, face);
  const bytes = await sharp(Buffer.from(product.svg))
    .resize(format === "wide" ? 964 : 672)
    .webp({ quality: 93 })
    .toBuffer();
  lookbook.push(
    `<button type="button" data-art="${id}" data-format="${format}" data-tone="${tone}" data-face="${face}" aria-label="编排海报　${plateNames[i]}"><img width="${product.width}" height="${product.height}" src="data:image/webp;base64,${bytes.toString("base64")}" loading="lazy" alt="${escape(plan.defaults.heading + plan.defaults.line)}"></button>`,
  );
  const posterName = file + "-" + format + ".svg";
  await fs.writeFile(folder + "/posters/" + posterName, product.svg);
  zip.file("品牌海报/" + posterName, product.svg);
  posters.push({
    file: posterName,
    id: c.id,
    layout: plan.layout,
    face,
    format,
    tone,
    width: product.width,
    height: product.height,
    sha256: hash(product.svg),
  });
  const cover = await sharp(Buffer.from(first))
    .resize(348)
    .webp({ quality: 91 })
    .toBuffer();
  const decl = { component: "asset-scene", ...c.declaration };
  zip.file("动态源稿/" + file + ".json", JSON.stringify(decl, null, 2) + "\n");
  zip.file(
    "动态源稿/" + file + ".md",
    "```component\n" + JSON.stringify(decl, null, 2) + "\n```\n",
  );
  scenes.push(`<section class="feature" id="${id}" data-label="${["形与字", "结构与相位", "折叠与采样", "光线与材质"][Math.floor(i / 2)]}　　 /　　 A${pad(i + 1)} – A${pad(i + 2)}" data-file="${file}" ${i ? "hidden" : ""}>
  <div class="caption"><div class="micro">A${pad(i + 1)}　/　${escape(c.collection)}</div>
    <h2>${escape(c.name)}</h2><p>${escape(caption)}</p>
    <div class="links"><button data-poster>编排海报</button><button data-svg>保存当前帧 SVG</button><button data-json>下载图层声明</button></div><small data-press-error role="alert" hidden></small>
    <small>${d.layers.length} 层　·　${d.duration} 秒　·　${d.fps} 帧 / 秒</small>
  </div><figure>${program}</figure></section>`);
  thumbs.push(
    `<button data-jump-scene="${i}" aria-controls="${id}" aria-pressed="${i === 0}"><img src="data:image/webp;base64,${cover.toString("base64")}" alt=""><span>${pad(i + 1)}　${plateNames[i]}</span></button>`,
  );
}
for (const [i, [key, [title, desc]]] of Object.entries(flat).entries()) {
  const name = "B" + pad(i + 1),
    svg = await fs.readFile("templates/_assets/vn-" + key + ".svg");
  const file = name + "-" + key + ".svg";
  await save(file, svg);
  plates.push(`<article><div class="id"><b>${name}</b><a download="${file}" href="#${name}">SVG ↓</a></div>
 <button class="still" aria-label="放大${title}"><img loading="lazy" src="data:image/svg+xml;base64,${svg.toString("base64")}" alt="${title}"></button>
 <h3>${title}</h3><p>${desc}</p></article>`);
}

const style = `
:root{--paper:#f9f7f0;--ink:#0e2c30;--faint:#bcc5bb;--rust:#a73318;--grey:#485c5d;color:var(--ink);background:var(--paper);font:16px/1.62 "Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
body{max-width:1510px;margin:auto;padding:0 clamp(17px,5vw,83px)}
[hidden]{display:none!important}
header,.links,footer,.id,.feature,[data-transport],[data-tools] label{display:flex;justify-content:space-between;align-items:center;gap:12px}
header{letter-spacing:.135em;text-transform:uppercase;font:650 .77rem/1.4 "Noto Sans CJK SC",sans-serif;letter-spacing:.1em;border-bottom:2px solid;padding:17px 0;gap:24px}
header b{margin-right:auto;letter-spacing:-.055em;font:700 33px/1.1 Georgia,serif;text-transform:none}
header span:last-child,.micro,.id b{color:var(--rust)}
h1,h2,h3,p,figure{margin:0}
button,a,summary{font:inherit;cursor:pointer;color:inherit}
a{text-decoration:none}
button{background:none;border:0;padding:0;text-align:left}
:focus-visible{outline:3px solid var(--rust);outline-offset:3px}
.feature{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,6.55fr);gap:4vw;padding:clamp(20px,2.6vw,40px) 0}
.micro{font-weight:700;font-size:.8rem;letter-spacing:.1em}
.caption h2{font-family:"Noto Serif CJK SC",serif;font-size:clamp(34px,3.9vw,63px);line-height:1.24;letter-spacing:-.063em;text-wrap:balance;max-width:9em;margin:.42em 0 .45em}
.caption p{font-size:clamp(15px,1.29vw,21px);text-wrap:pretty;line-height:1.7}
.links{justify-content:start;margin:23px 0 14px;gap:10px;flex-wrap:wrap}
.links button, [data-tools] button,dialog a,dialog button{padding:8px 16px;border:1px solid var(--ink);font-size:.86rem;font-weight:600}
.links button:first-child,[data-tools] [data-play],dialog a{background:var(--ink);color:var(--paper)}
button:hover,.links button:hover,[data-tools] button:hover{color:var(--rust)}
.links button:hover,[data-tools] button:hover,dialog button:hover{border-color:var(--rust);background:var(--rust);color:white}
small,summary,article p,footer{color:var(--grey)}
[data-frame]{width:100%;position:relative;overflow:hidden;touch-action:pan-y}
[data-frame]>*{width:100%;height:100%;position:absolute;inset:0;display:block}
[data-frame][data-touch=drag]{cursor:grab}
[data-tools]{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;position:relative;font-size:.82rem;padding-top:11px}
[data-transport]{width:100%;gap:8px}
[data-tools] button{padding:5px 11px}
[data-tools] label{min-width:0;flex:1}
input[type=range]{accent-color:var(--rust);flex:1;min-width:35px;margin:0}output{min-width:49px;text-align:right}
details{min-width:0;max-width:100%}details[open]{width:100%}code{display:block;overflow-wrap:anywhere;user-select:all}
nav{display:grid;grid-template-columns:repeat(8,1fr);gap:13px;border-block:1px solid var(--faint);padding:20px 0 17px;margin-bottom:36px}
nav button{display:grid;gap:7px;min-width:0;font-size:.8rem;font-weight:600;padding-bottom:9px;border-bottom:2px solid transparent}
nav button[aria-pressed=true]{color:var(--rust);border-color:currentColor}nav img{width:100%;display:block}nav span{white-space:nowrap}
.lead{display:flex;gap:30px;align-items:baseline;justify-content:space-between;padding:4px 0 20px}
.lead h1{font:700 clamp(25px,2.7vw,44px)/1.3 "Noto Serif CJK SC",serif;letter-spacing:-.048em}
.lead p{font-size:.92rem}
.sheets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:30px 25px;margin-bottom:32px}
article{border-top:1px solid var(--ink);padding-top:9px;break-inside:avoid}
article h3{font-size:1.08rem;letter-spacing:-.02em;margin:5px 0 3px}
article p{font-size:.9rem;text-wrap:pretty}
.id{font-size:.85rem;letter-spacing:.085em;color:var(--grey)}
.id a:hover{color:var(--rust)}
.still{display:block;width:100%;margin:9px 0 15px;background:#fffdf7;cursor:zoom-in}
.still img{display:block;width:100%;height:clamp(126px,12vw,190px);object-fit:contain}
dialog{background:#fffdf7;color:var(--ink);border:0;padding:23px;width:min(90vw,980px)}
dialog::backdrop{background:#071b20ad}
.links button{padding-inline:12px}
[data-press-error]{display:block;color:var(--rust);margin-bottom:7px}
@media(max-width:1160px) and (min-width:981px){.links button{padding-inline:8px;font-size:.78rem}}
dialog img{width:100%;max-height:56vh;object-fit:contain;margin:15px 0}
dialog h2{font-size:1.3em}dialog p{margin-bottom:13px}
footer{padding:18px 0 32px;font-size:.82rem;border-top:1px solid var(--ink)}
@media screen and (max-width:980px){.sheets{grid-template-columns:1fr 1fr}nav{grid-template-columns:repeat(4,minmax(0,1fr))}.feature{gap:25px;grid-template-columns:minmax(0,4fr) minmax(0,5fr)}.links button{padding:6px 10px}.lead{align-items:start}}
@media screen and (max-width:740px){
header b{font-size:25px}header span:last-child{display:none}
.feature,.lead{display:block}.feature figure{margin-top:18px}.caption h2{max-width:none;font-size:34px;margin:9px 0}
.links{margin:12px 0 6px}.links button{font-size:.85em}small{font-size:.78rem}
nav{margin-bottom:23px;gap:10px;grid-template-columns:repeat(4,minmax(0,1fr))}
nav span{display:flex;font-size:11px;white-space:normal}nav span:first-letter{font-size:0}
[data-tools] label{gap:5px}[data-tools] button{padding:4px 9px}
.lead p{margin-top:9px}.sheets{grid-template-columns:1fr}
.still img{height:auto;max-height:225px}footer{flex-wrap:wrap}
}
.prints{margin-bottom:45px;border-bottom:1px solid var(--faint);padding-bottom:32px}
.prints .row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.prints .row+.row{grid-template-columns:1fr 1.777778fr 1.777778fr 1fr;margin-top:16px}
.prints button{display:block;min-width:0;cursor:zoom-in}
.prints button:focus-visible,.prints button:hover{outline:2px solid var(--rust);outline-offset:3px}
.prints img{display:block;width:100%;height:auto}
@media(max-width:740px){.prints .row,.prints .row+.row{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:9px}
.prints .row+.row button[data-format="square"]{grid-row:1}
.prints .row+.row button[data-format="wide"]{grid-column:1/-1}
.prints .row+.row button:last-child{grid-column:2}}
@media print{
 .prints{display:none!important}
 @page{size:A4 landscape;margin:10mm 11mm 13mm;@bottom-left{content:"VibeNotes      /      FORM STUDIES      ·      01";font:600 9pt Georgia;color:#14393b}@bottom-right{content:counter(page) "     /     " counter(pages);font:600 9pt Georgia;color:#a73318}}
 body{padding:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 nav,dialog,.links,[data-tools],canvas,footer,.id a{display:none!important}
 header{padding:7px 0}header b{font-size:22px}
 .feature[hidden],.feature{display:grid!important;grid-template-columns:1fr 1.27fr;gap:22px;padding:14px 0;border-bottom:1px solid var(--ink);break-inside:avoid}
 [data-frame] svg{display:block!important;visibility:visible!important}
 .feature:nth-of-type(2n+3){break-before:page;position:relative;padding-top:56px}
 .feature:nth-of-type(2n+3):before,.sheets+.sheets:before{content:attr(data-label);position:absolute;left:0;top:0;right:0;font:700 18px/2 "Noto Sans CJK SC",sans-serif;border-bottom:2px solid var(--ink)}
 .sheets+.sheets:before{font-size:21px}
 .feature h2{font-size:32px} .feature p{font-size:16px;margin-bottom:9px}
 .lead{break-before:page}.lead h1{font-size:25px}.lead p{font-size:12px}
 .sheets{gap:16px;margin:0;grid-template-columns:repeat(3,1fr)}
 .sheets+.sheets{break-before:page;position:relative;padding-top:58px}
 .lead p{display:none}
 .lead::after{content:"各图使用教学算例或模拟数据　　 /　　 B01 – B06";font:500 15px/1.6 "Noto Sans CJK SC",sans-serif}
 .still img{height:155px}article h3{font-size:16px}article p{font-size:13px}
}
`;

function view(engine, mount, press) {
  const posters = press(engine);
  const all = (s) => Array.from(document.querySelectorAll(s));
  const save = (name, type, bytes) => {
    const a = document.createElement("a");
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
  };
  mount(engine);
  const scenes = all(".feature"),
    buttons = all("nav button");
  function show(n) {
    for (const [i, s] of scenes.entries()) {
      const host = s.querySelector("[data-vn-program]");
      if (i !== n) host.sceneController?.pause();
      s.hidden = i !== n;
      buttons[i].setAttribute("aria-pressed", String(i === n));
      if (
        i === n &&
        JSON.parse(host.dataset.vnProgram).autoplay &&
        !matchMedia("(prefers-reduced-motion:reduce)").matches
      )
        host.sceneController?.play();
    }
  }
  for (const [i, b] of buttons.entries()) {
    b.onclick = () => {
      show(i);
      if (document.querySelector("header").getBoundingClientRect().bottom < 0)
        window.scrollTo(0, 0);
    };
  }
  for (const scene of scenes) {
    const host = scene.querySelector("[data-vn-program]"),
      name = scene.dataset.file,
      d = JSON.parse(host.dataset.vnProgram);
    const freeze = () => {
      host.sceneController?.pause();
      const { time, px, py, value } =
        host.sceneController?.snapshot() || engine.initial(d);
      return { time, px, py, ...(d.parameter ? { value } : {}) };
    };
    scene.querySelector("[data-poster]").onclick = () => {
      const message = scene.querySelector("[data-press-error]");
      message.hidden = true;
      try {
        posters.open("case-" + scene.id, d, freeze());
      } catch (err) {
        message.textContent = err.message;
        message.hidden = false;
      }
    };
    scene.querySelector("[data-svg]").onclick = () =>
      save(
        name + ".svg",
        "image/svg+xml",
        engine.svg(d, { ...engine.initial(d), ...freeze() }),
      );
    scene.querySelector("[data-json]").onclick = () =>
      save(
        name + ".json",
        "application/json",
        JSON.stringify(
          {
            component: "asset-scene",
            variant: "composition",
            preset: "laboratory",
            caption: scene.querySelector("p").textContent,
            layout: { width: "full" },
            data: { ...d, state: freeze() },
          },
          null,
          2,
        ),
      );
  }
  for (const button of all(".prints [data-art]")) {
    button.onclick = () => {
      const { art, format, face, tone } = button.dataset;
      const d = JSON.parse(
        document.getElementById(art).querySelector("[data-vn-program]").dataset
          .vnProgram,
      );
      for (const host of all(".feature [data-vn-program]"))
        host.sceneController?.pause();
      posters.open("case-" + art, d, engine.initial(d), { format, face, tone });
    };
  }
  const dialog = document.querySelector("dialog");
  for (const item of all("article")) {
    const pic = item.querySelector("img"),
      link = item.querySelector("a");
    link.href = pic.src;
    item.querySelector("button").onclick = () => {
      const enlarge = dialog.querySelector("img"),
        a = dialog.querySelector("a");
      enlarge.src = pic.src;
      enlarge.alt = pic.alt;
      dialog.querySelector("h2").textContent = pic.alt;
      dialog.querySelector("p").textContent =
        item.querySelector("p").textContent;
      a.href = pic.src;
      a.download = link.download;
      dialog.showModal();
    };
  }
  dialog.querySelector("button").onclick = () => dialog.close();
}
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data: blob:;style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>VibeNotes　/　动态与出版图版</title><style>${style}</style></head>
<body>
${header("图形研究　 /　FORM STUDIES", "08　动态作品　 ＋　24　出版图版")}
<main>
${scenes.join("\n")}
<nav aria-label="选择动态画面">${thumbs.join("\n")}</nav>
<div class="prints" id="posters">
<div class="lead"><h1>海报成稿　/　08</h1><p>选一张海报，改写标题、换色或调整画幅。可保存 SVG 和高清 PNG。</p></div>
<div class="row">${[0, 1, 4, 6].map((i) => lookbook[i]).join("")}</div>
<div class="row">${[3, 2, 5, 7].map((i) => lookbook[i]).join("")}</div>
</div>
<div class="lead"><h1>出版图版　/　24</h1><p>点击图形放大，或选择 SVG 下载。图中读数来自教学算例与模拟记录。</p></div>
${[0, 6, 12, 18].map((i) => '<div class="sheets" data-label="' + ["", "交接与时序　　 /　　 B07 – B12", "首声与声场　　 /　　 B13 – B18", "统计与分布　　 /　　 B19 – B24"][i / 6] + '">' + plates.slice(i, i + 6).join("\n") + "</div>").join("\n")}
</main>
<dialog aria-labelledby="subject"><div class="id"><h2 id="subject"></h2><button>关闭</button></div><img alt=""><p></p><a>下载 SVG</a></dialog>
<footer><span>VibeNotes　 /　动态图形与信息设计</span><span>保存图层声明后，可在组件围栏中继续编辑。</span></footer>
<script>(${view.toString()})((${drawingEngine.toString()})(),${mountCompositions.toString()},${posterPress.toString()});</script>
</body></html>`;
const booklet = "VibeNotes-视觉图册.html";
await fs.writeFile(folder + "/" + booklet, html);
zip.file(booklet, html);
const guide = [
  "VibeNotes　/　出版图版　　第一辑",
  "",
  "打开「" +
    booklet +
    "」切换画面与参数。可保存当前 SVG 或复制 JSON 作为 Markdown 的 component 围栏内容。",
  "在「编排海报」选择竖版、方形或横版。品牌海报目录中的 8 张矢量成稿可直接编辑。品牌宣传版突出标题与图像。研究图版显示取景时间和图层参数。",
  "SVG 目录收录 8 幅程序初始帧与 24 张说明图。动态源稿保留创作参数，支持与 VibeNotes 继续协作。",
  "图中文字使用 Noto Sans CJK SC 或系统后备字体。模拟数值只用于版式、交互与方法演示。",
  "",
  ...fileList.map(
    (m, i) =>
      m.file + "    " + (i < 8 ? plateNames[i] : Object.values(flat)[i - 8][0]),
  ),
].join("\r\n");
zip.file("图版目录.txt", "\uFEFF" + guide);
zip.file(
  "SHA256SUMS",
  [
    ...fileList.map((r) => r.sha256 + "  SVG/" + r.file),
    ...posters.map((r) => r.sha256 + "  品牌海报/" + r.file),
  ].join("\n") + "\n",
);
const data = await zip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
  compressionOptions: { level: 6 },
});
await fs.writeFile(folder + "/VibeNotes-SVG.zip", data);
await fs.writeFile(
  folder + "/plates.json",
  JSON.stringify(
    {
      booklet,
      html: hash(html),
      sha256: hash(data),
      artwork: fileList,
      posters,
    },
    null,
    2,
  ) + "\n",
);
console.log(fileList.length, "SVG", data.length, "bytes");

// Ship the reader alongside the gallery, without depending on the QA tree.
await fs.mkdir("library-previews/plates", { recursive: true });
await fs.writeFile("library-previews/plates/index.html", html);
await fs.writeFile("library-previews/plates/graphics.zip", data);
