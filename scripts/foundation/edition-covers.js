// Cover typesetting is live HTML. The illustration never contains the masthead,
// chapter links or article title. Both the working draft and the reading
// edition are issued from the same art direction and use local project files.
const covers = {
  folio: {
    image: "loom",
    alt: "一叠手工穿线的书页，铜针停在最后一针上",
    word: "Folio",
    no: "02",
    short: "折页",
    line: "Reading notes",
    title: "纸页之间，<br>证据留在哪里",
    lead: "沿一次任务的回执往回读。在 VibeNotes 的研读笔记里，把原话、推断和还没解开的疑问一一分开。",
    draft: "从一段原文开始",
    prompt:
      "给一段值得重读的文字做批注。写下材料的位置，再留下你想回到原文求证的那个问题。",
    description: "研读笔记 · 用纸页折痕、系统时序与原始记录追溯一次任务。",
    aside: "合成记录　 /　技术研读",
    guide:
      "先选一个能追查的动作，抄录原文，附上材料名、版本与页码。将自己的解释另起一段。若两处记录互相矛盾，把它们放在一起，指出下一次核对会用到哪条证据。",
    lab: "沿着一道折痕读下去",
    action:
      "在纸面上拖动鼠标或手指，把最亮的一条脊线移到另一侧。光影随之改变，底下的网格仍与相邻的纸面连续。",
    css: `
    :root{--bg:#fbf4e8;--ink:#382014;--accent:#932f14;--panel:#fffaf1;--muted:#71513f;--soft:#f3e6d2;--rule:#d8bea0}
    .imprint{background:#2b170f;color:#ffe4ac}
    .imprint img{inset:0 0 0 auto;width:62%;height:100%;object-position:50% 56%;mask-image:linear-gradient(90deg,transparent,#000 32%)}
    .imprint::before{background:linear-gradient(180deg,#1f1109a6,transparent 18%,transparent 75%,#190b0366)}
    .imprint .ticker{border-bottom:.08cqw solid #ffe4ac99;padding-bottom:1.2cqw}
    .imprint .flag{font:italic 18.3cqw/.95 var(--roman);letter-spacing:-.084em;top:9.4cqw;left:3.7cqw}
    .imprint .issue{font:italic 3.7cqw/1 var(--roman);right:14cqw;top:10.4cqw;text-shadow:0 .14em .3em #281509}
    .imprint .stamp{top:9.6cqw;left:43%;writing-mode:vertical-rl;font:600 1.85cqw/1.3 var(--song);letter-spacing:.22em;padding-top:1.1cqw;border-top:.22cqw solid}
    .imprint .heading{top:29cqw;width:43%;color:#fff6e6}
    .imprint h1{font:700 4.35cqw/1.26 var(--song);letter-spacing:.02em}
    .imprint .deck{color:#f5dec4;font:400 1.43cqw/1.88 var(--song);margin:1.85cqw 0 0;max-width:36cqw}
    .imprint .folio{color:#ffe4ac;border-top:.08cqw solid #ffe4ac80;padding-top:1.05cqw}
    body main>section h2,body .press-title h2{font-family:var(--song)}
    @media (max-width:660px){
      .imprint img{width:100%;height:79%;top:5%;mask-image:linear-gradient(transparent,#000 34%,#000 54%,transparent 96%)}
      .imprint .flag{top:11%;font-size:26cqw}
      .imprint .issue{font-size:6.6cqw;top:15%;right:9%}
      .imprint .stamp{left:auto;right:6%;top:24%;font-size:4cqw;color:#fff8de;text-shadow:0 2px 5px #290b02,0 0 8px #290b02}
      .imprint .heading{top:auto;bottom:12%;width:88%;text-shadow:0 2px 12px #241207}
      .imprint .deck{max-width:92%;font-size:3.6cqw}
      .imprint h1{font-size:7.8cqw}
    }`,
  },
  kinetic: {
    image: "nib",
    alt: "蓝漆钢笔的银色笔尖挑起一道墨迹",
    word: "MOTION",
    no: "04",
    short: "知行",
    line: "Motion Lab",
    title: "让讲义动起来",
    lead: "用 VibeNotes 做一堂运动课。调阻尼，转动连杆，亲眼看见曲线和机构怎样回应手指。",
    draft: "发布你的第一个实验",
    prompt:
      "挑一个值得上手试的新功能。用一个动作展示变化，让读者先看到结果，再去理解背后的原理。",
    description: "产品发布 · 以 VibeNotes 的交互讲义演示阻尼、连杆与三维运动。",
    aside: "交互讲义　 /　原理演示",
    guide:
      "从最短的体验路径开始。哪里能操作，哪个读数会响应，又怎样回到起点？写出读者可以亲自重复的步骤。标注功能可用的条件，让演示模型与实际测量保持清楚的界线。",
    lab: "一圈线，三个波峰",
    action:
      "拖动半径起伏，观察同一条闭合曲线如何出现三个波峰。再把起伏逐步调小，试着找到最接近圆的状态。",
    css: `
    :root{--bg:#faf9f6;--ink:#111d47;--accent:#0a378d;--panel:#fff;--muted:#475573;--soft:#edf2fb;--rule:#cbd3e2}
    .imprint{background:radial-gradient(#0e317219 .069cqw,transparent .087cqw) 0 0/.44cqw .44cqw,#f3f2ed;color:#102c88}
    .imprint .ticker{border-top:.48cqw solid;padding-top:1.15cqw}
    .imprint .ticker:after{content:"";background:linear-gradient(to right,#123793 33%,#fff 33% 66%,#fa4b1a 66%);position:absolute;top:1.4cqw;left:46%;width:8%;height:.8cqw}
    .imprint .flag{top:9.3%;left:4.2%;font:400 27.9cqw/1.14 var(--condensed);letter-spacing:-.007em;transform:scaleX(.98);transform-origin:0 0}
    .imprint img{width:56%;height:68%;left:26%;top:8.3%;object-fit:contain;filter:drop-shadow(0 1cqw .63cqw #162f6122);z-index:2}
    .imprint .stamp{top:62%;right:5%;font:900 2.28cqw/1 var(--cn);color:#ce3c14;letter-spacing:.07em}
    .imprint .issue{transform:rotate(-7deg);left:5%;top:60.5%;font:400 7.55cqw/1 var(--condensed);color:#d33d12}
     .imprint .heading{top:77.1%;right:5%;display:flex;align-items:end;justify-content:space-between;gap:3cqw}
    .imprint h1{font:900 4.58cqw/1.04 var(--cn);letter-spacing:-.06em}
    .imprint .deck{max-width:44%;font:550 1.41cqw/1.6 var(--cn);margin:0}
    .imprint .folio{border-top:.15cqw solid;padding-top:.85cqw}
    body main>section>.chapter{color:#b23214}
    @media(max-width:660px){
      .imprint .flag{top:10%;font-size:28cqw;transform:scaleY(1.27);transform-origin:left top}
      .imprint img{top:12%;left:6%;width:93%;height:46%}
      .imprint .stamp{font-size:4.4cqw;top:58%}
      .imprint .issue{font-size:10cqw;top:60%;left:6%}
      .imprint .heading{top:auto;bottom:12%;display:block}
      .imprint h1{font-size:7.9cqw}
      .imprint .deck{font-size:3.6cqw;max-width:none;margin-top:3.2cqw}
      .imprint .ticker:after{display:none}
    }`,
  },
  observatory: {
    image: "ridge",
    alt: "薄雾里的沿江城市，一列车途经桥下",
    word: "LATENCY",
    no: "03",
    short: "观测",
    line: "Field Report",
    title: "等待，发生在何处",
    lead: "从按下播放到听见第一声，时间经过了哪些环节？在 VibeNotes 里重放一次请求，看峰值怎样随着队列移动。",
    draft: "现场观察与回放",
    prompt:
      "从一次亲身经历的等待写起。找到可以计时的两个瞬间，记录它们之间有哪些步骤，又有哪些环节还无法看清。",
    description: "影像专题 · 从一段等待切入，回放队列、首声和负载的关系。",
    aside: "声音研究　 /　模拟数据",
    guide:
      "开篇写一处可以听到或看见的变化。标明观察时间、记录方法和授权来源，沿着一条线索逐步展开。用一段可回看的材料说明证据能回答什么，在结尾留下尚未查清的部分。",
    lab: "读一段声纹",
    action:
      "拖动改变相位与振幅，同一个峰会在纸面上换一个位置。图中是声音的视觉意象，首声延迟应从测量表里读取。",
    css: `
    :root{--bg:#101e22;--ink:#fff3df;--accent:#f9ae76;--panel:#172b31;--muted:#c3d2cb;--soft:#203136;--rule:#345057}
    .imprint{background:#e2cbb3;color:#752c1c}
    .imprint img{object-position:50% 53%;width:100%;height:100%}
    .imprint:before{background:linear-gradient(180deg,#f0dcc7eb 0%,#f0dcc7b8 17%,transparent 46%,#09141955 60%,#041319ed)}
    .imprint .ticker{color:#5b2b1c}
    .imprint .flag{left:4.7%;top:13%;font:400 15.2cqw/.9 var(--condensed);transform:scale(1.37,1.35);transform-origin:top left;letter-spacing:.04em;color:#912a19}
    .imprint .stamp{font:600 3.6cqw/1 var(--song);writing-mode:vertical-rl;top:14%;right:5.2%;letter-spacing:.19em}
    .imprint .stamp:after{content:"江上";position:absolute;top:117%;right:12%;font:700 1.2cqw/1.55 var(--song);letter-spacing:.09em;writing-mode:horizontal-tb;white-space:nowrap;background:#912a19;color:#ffe4c7;border:.12cqw solid #f6d2b1;outline:.1cqw solid #912a19;padding:0 .23cqw}
    .imprint .issue{font:italic 5cqw/1 var(--roman);color:#fff1da;bottom:17%;right:5%}
    .imprint .heading{bottom:16%;color:#fff4de;max-width:70%}
    .imprint h1{font:600 4.5cqw/1.15 var(--song);letter-spacing:.04em}
    .imprint .deck{font:400 1.44cqw/1.64 var(--song);margin:1.55cqw 0 0;max-width:47cqw}
    .imprint .folio{color:#fdf0da;border-top:.075cqw solid #fdf0da7a;padding-top:1.25cqw}
    body main .chapter{color:#ffd0a6;font-family:var(--serif)}
    body main>section>h2{font-family:var(--song)}
    @media(max-width:660px){
      .imprint .flag{top:13%;font-size:16.8cqw;transform:scale(1.51,1.75)}
      .imprint img{object-position:43% 50%}
      .imprint .stamp{top:36%;font-size:6cqw}
      .imprint .heading{bottom:13%;max-width:90%}
      .imprint h1{font-size:7.45cqw}
      .imprint .deck{font-size:3.65cqw;max-width:97%}
      .imprint .issue{font-size:9cqw;bottom:33%}
    }`,
  },

  signal: {
    image: "machine",
    alt: "暗色背景下放大的黄铜齿轮，边缘被一束斜光照亮",
    word: "Signal",
    no: "01",
    short: "见微",
    line: "Data Journal",
    title: "一条曲线的证据",
    lead: "先看两条响应曲线怎样分开，再回到原始样本。在 VibeNotes 里换一个阈值，读数会改变多少？",
    draft: "观测与复核",
    prompt:
      "写清观测范围和采样单位。选择一个可重复的比较，把原始观测、计算口径和结果放到一起。",
    description: "数据研究 · 对照分布、原始记录和分类阈值，逐项核对读数。",
    aside: "研究札记　 /　合成样本",
    guide:
      "设定一个能通过观测回答的问题。逐一注明样本来源、抽样范围和缺失处理。图上的每个记号都应能回到一条记录或明确的汇总步骤。说明哪一种新证据会改变当前结论。",
    lab: "同一组点，另一条波",
    action:
      "拖动周期滑块，盯住固定的采样点。当一扇窗口里超过六个周期时，较慢的波形也可以穿过同一组样点。",
    css: `
    :root{--bg:#f3f3ef;--ink:#10273d;--muted:#526477;--accent:#154184;--soft:#e6eee9;--panel:#fff;--rule:#becdd4}
    .imprint{color:#103459;background:#f5f5ed}
    .imprint img{right:0;left:auto;width:48%;height:100%;object-position:50% 67%}
    .imprint .ticker{width:42%;border-top:.45cqw solid;border-bottom:.075cqw solid;padding:1cqw 0}
    .imprint .flag{left:4.25%;top:19%;font:400 16.25cqw/.98 var(--roman);letter-spacing:-.052em}
    .imprint .heading{top:54%;width:42%;border-top:.11cqw solid;padding-top:1.9cqw}
    .imprint h1{font:700 3.99cqw/1.2 var(--song);letter-spacing:.015em}
    .imprint .deck{margin:1.55cqw 0 0;font:450 1.53cqw/1.75 var(--song)}
    .imprint .stamp{color:#f9da9f;right:5%;top:8.5%;font:700 2.65cqw/1 var(--song);letter-spacing:.23em}
    .imprint .issue{left:56%;top:7%;font:italic 4.4cqw/1 var(--roman);color:#ffdfa7}
    .imprint .folio{width:42%;border-top:.115cqw solid;padding-top:1.4cqw}
    body main>section>h2{border-top:1px solid var(--accent);padding-top:13px}
    @media(max-width:660px){
      .imprint img{inset:31% 0 auto;width:100%;height:30.5%;object-position:50% 54%}
      .imprint .ticker,.imprint .folio{width:90%}
      .imprint .flag{top:12%;font-size:26cqw}
      .imprint .stamp{color:#103459;top:17%;font-size:6cqw}
      .imprint .heading{top:65%;border-top:0;width:90%;padding:0}
      .imprint h1{font-size:7cqw}
      .imprint .deck{font-size:3.6cqw;margin-top:2.7cqw}
      .imprint .issue{left:5%;top:35%;font-size:8cqw}
    }`,
  },
  interactive: {
    image: "silicon",
    alt: "拆开的芯片层、玻璃电路与方格纸，底色为孔雀蓝和橙色",
    word: "INSIDE",
    no: "05",
    short: "解构",
    line: "Open Lab",
    title: "拆开看，<br>一个系统的六面",
    lead: "从关节到指令，再到系统响应。翻开 VibeNotes 实验册，旋转部件、跟踪调用、核对测试记录。",
    draft: "拆开一个实验",
    prompt:
      "选一组可以控制的参数。标出实验的起点、可观察的结果，以及再次回到起点的办法。",
    description: "交互实验 · 从关节姿态到模块关系，六个视图串联研发与复核。",
    aside: "研发实验　 /　合成数据",
    guide:
      "给出实验对象、初始值和控制条件。记录改变一个参数后能观察到的变化，以及另一种解释。附上材料编号，明确哪些结论只在当前模型中成立。",
    lab: "旋转一枚环面",
    action:
      "拖动改变观察位置，留意边缘高光怎样滑过表面。选一处转折，再回到正视图，比较它的明暗和位置。",
    css: `
    :root{--bg:#0e222c;--ink:#f0f5ef;--muted:#b7cfce;--accent:#9de6db;--panel:#102f3b;--soft:#153842;--rule:#40636d}
    .imprint{background:#f3f1e8;color:#0a222a}
    .imprint .ticker{border-bottom:.12cqw solid;padding-bottom:1cqw;width:41%}
    .imprint .flag{top:16%;left:4.1%;font:900 13.9cqw/1 var(--heavy);letter-spacing:-.084em;transform:scaleX(.78);transform-origin:0 0}
    .imprint .heading{width:40%;top:45%}
    .imprint h1{font:900 4.15cqw/1.17 var(--cn);letter-spacing:-.018em}
    .imprint .deck{margin:2.8cqw 0 0;padding-top:1.3cqw;font:500 1.48cqw/1.68 var(--cn);border-top:.46cqw solid #ed5f1c;max-width:35cqw}
    .imprint .issue{color:#006a72;top:6%;left:48.5%;font:800 3.1cqw/1 var(--heavy);letter-spacing:-.04em}
    .imprint img{height:98%;width:52%;top:1%;left:45%;object-fit:contain;z-index:1}
    .imprint .stamp{color:#bd4513;right:2%;top:6%;font:800 1.6cqw/1 var(--cn);writing-mode:vertical-rl;letter-spacing:.1em}
    .imprint .folio{border-top:.11cqw solid;width:40.5%;padding-top:1.14cqw}
    .imprint .folio:after{content:"";width:1.05cqw;height:1.05cqw;background:#f75f13;box-shadow:-1.05cqw -1.05cqw #33808c,-2.1cqw 0 #003952}
    body .banner{padding-top:10px}
    @media(max-width:660px){
      .imprint .ticker{width:90%}
      .imprint .flag{top:11%;font-size:16cqw;transform:none}
      .imprint img{left:12%;top:21%;width:84%;height:47%}
      .imprint .heading{top:68%;width:90%}
      .imprint h1{font-size:6.6cqw}
      .imprint h1 br{display:none}
      .imprint .stamp{font-size:4.4cqw;top:13%;right:6%}
      .imprint .deck{font-size:3.5cqw;max-width:none}
      .imprint .folio{width:90%}
      .imprint .issue{left:5%;top:56%;font-size:6cqw}
      .imprint .folio:after{display:none}
    }`,
  },
};

const common = `
:root{--cn:"Noto Sans CJK SC","PingFang SC",sans-serif;--song:"Noto Serif CJK SC","Songti SC",serif;--roman:"Nimbus Roman","Times New Roman",serif;--condensed:Impact,"Nimbus Sans Narrow","Arial Narrow",sans-serif;--heavy:"DejaVu Sans",Arial,sans-serif}
html body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--cn)}
body>main{padding-top:0}
body>.imprint{box-sizing:border-box;position:relative;container-type:inline-size;isolation:isolate;width:100%;max-width:1440px;aspect-ratio:16/9;margin:0 auto;padding:0;border:0;overflow:hidden;text-align:left}
.imprint>*,.imprint:before{position:absolute;z-index:1;box-sizing:border-box}
.imprint:before{content:"";inset:0;z-index:0;pointer-events:none}
.imprint>img{display:block;left:0;top:0;z-index:-1;max-height:none;max-width:none;margin:0;padding:0;border:0;border-radius:0;object-fit:cover}
.imprint .ticker,.imprint .folio{display:flex;align-items:baseline;justify-content:space-between;width:90%;left:5%;letter-spacing:.12em;font:650 1.08cqw/1.4 var(--cn)}
.imprint .ticker{top:5%;text-transform:uppercase}
.imprint .folio{bottom:5%;font-size:1.02cqw;letter-spacing:.075em}
.imprint .heading{left:5%}
.imprint h1,.imprint p{margin:0;color:inherit;padding:0;border:0;text-wrap:pretty}
.imprint .flag{white-space:nowrap}
body main .press-head .press-title h2{margin:.35em 0 .6em;font-size:clamp(24px,3.2vw,39px);line-height:1.32;letter-spacing:-.035em}
body main [data-edition-body]{scroll-margin-top:55px}
body main .press-head .press-title p{font-size:clamp(15px,1.45vw,17px)}
body main nav.toc,body>nav#nav{padding-block:16px}
body main .press-head .press-visual figcaption{line-height:1.65}
body main .press-head .press-title small{padding-top:12px}
html body main header.press-head{width:100%;margin:24px 0 0;padding:24px 0 0;border-bottom:0;background:none}
body main h2{color:var(--ink)}
@media screen and (max-width:660px){
  body>.imprint{aspect-ratio:3/4}
  .imprint .ticker,.imprint .folio{font-size:2.52cqw;letter-spacing:.06em}
  .imprint .ticker{top:4%}
  .imprint .folio{bottom:4%;padding-top:2cqw}
  .imprint .deck{line-height:1.66}
  body main .press-head .press-title h2{font-size:24px}
}
@media print{
  body>.imprint{break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}
}`;

export function coverFor(id, draft = false) {
  const c = covers[id.split("-")[1]];
  const title = draft ? c.draft : c.title;
  const html = `<header class="imprint" data-edition-cover>
  <img src="assets/edition-${c.image}.webp" alt="${c.alt}">
  <div class="ticker"><span>VibeNotes</span><span>${c.line}</span></div>
  <div class="flag" lang="en">${c.word}</div><span class="stamp">${c.short}</span>
  <div class="heading"><h1>${title}</h1><p class="deck">${draft ? c.prompt : c.lead}</p></div>
  <div class="issue">№ ${c.no}</div>
  <div class="folio"><span>${draft ? "编写者　 /　 日期" : c.aside}</span><span>${draft ? "初　稿" : (id === "tpl-interactive" ? "06" : "05") + "　章"}</span></div>
</header>`;
  return { ...c, html, css: common + c.css };
}
