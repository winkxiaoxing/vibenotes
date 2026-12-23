import {
  reasoning,
  arithmetic,
  symbolic,
  inference,
} from "../academic/evidence.js";
import {
  next,
  publishReader,
  references,
  running,
  switches,
} from "./scientific-reader.js";
import { plates } from "../academic/figures.js";
import { saveArt } from "../academic/art.js";

const css = `
main{--accent:#74418f}
.opening{--paper:#0b1736;--ink:#fff;--body:#edf3ff;--muted:#c1cfe4;--line:#52668b;--brand:#ffe0ad;--accent:#ffbd62;background:var(--paper);color:var(--body)}
.opening .headline{border-color:#b3c6dc}
.opening .rubric{color:var(--bright)}
.opening .brand{font-size:clamp(26px,2.7vw,42px)}
.opening nav a{color:#ecf4ff}
.opening nav a:hover{color:#ffbe66}
.opening .spread{align-items:center;grid-template-columns:minmax(0,1.18fr) minmax(0,.92fr);gap:3.75%;margin-top:2%}
.opening .kicker{font-size:13px;letter-spacing:.095em}
.opening h1{font-size:clamp(32px,4.15vw,60px);letter-spacing:-.043em}
.opening h1 em{color:var(--bright);font-size:1.11em;margin-inline:.08em}
.opening .lede{max-width:32em;font-size:clamp(16px,1.48vw,21px);margin:17px 0 24px;color:#dbe5f7}
.opening img{margin:auto;width:100%}
.opening figcaption{text-align:center}
.opening .foot{margin-top:2%}
.clincher{border-top:1px solid var(--line);padding-top:12px}
.clincher h3{font-weight:400;font-size:15px;color:var(--muted)}
.headresults{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:10px}
.headresults div+div{border-left:1px solid var(--line);padding-left:20px}
.headresults dt{font-size:14px}
.headresults dd{font:500 clamp(30px,3.65vw,54px)/1.2 var(--serif);color:white}
.headresults dd small{font-size:.53em;padding-left:.12em}
.headresults div:last-child dd{color:var(--bright)}
#evidence .spread{grid-template-columns:minmax(0,2.13fr) minmax(0,1fr);gap:3.3%}
#evidence .selector{margin-bottom:16px}
#evidence .lineup{align-items:baseline}
#evidence .selector button{padding-inline:10px}
#matrix{table-layout:fixed;border-spacing:4px;border-collapse:separate;border-bottom:0}
#matrix th{padding:10px 0;text-align:center;font-size:clamp(11px,1.03vw,14px)}
#matrix th:first-child{text-align:left;width:21%;white-space:nowrap}
#matrix tbody th{border:0;font-size:clamp(12px,1.16vw,16px)}
#matrix td{border:0;padding:0;text-align:center}
#matrix button{display:block;width:100%;font-weight:bold;padding:14px 1px;font-size:clamp(15px,1.43vw,20px);position:relative}
#matrix button:is(:hover,[aria-pressed=true]){outline:2px solid var(--ink);outline-offset:1px;z-index:1}
#matrix button[aria-pressed=true]:after{content:"";position:absolute;right:2px;top:2px;width:0;height:0;border-top:12px solid #ffb347;border-left:12px solid transparent}
#matrix tfoot th,#matrix tfoot td{font-size:clamp(10px,1.06vw,15px);font-weight:650;color:var(--brand);border:0;padding:3px 0}
#matrix tfoot tr:first-child>*{border-top:1px solid var(--ink);padding-top:7px}
#matrix tfoot tr+tr>*{font-weight:450;color:var(--muted)}
#bounds{border-top:1px solid var(--line);margin-top:14px;padding-top:10px;font-size:14px;line-height:1.55}
#bounds b{font-weight:650;color:var(--brand)}
#matrix [data-picked]{color:var(--accent)}
.legend{display:flex;align-items:center;gap:14px;margin:13px 0 12px;font-size:13px;line-height:1.4;color:var(--muted)}
.legend i{display:block;flex:1;height:11px;background:linear-gradient(90deg,#f1f4fe,#9ec1e6,#577fc1,#74519a,#392259)}
#lookup .metric{margin:10px 0 4px;color:var(--accent)}
#lookup .note{margin-top:15px}
#lookup h3{font-size:clamp(17px,1.6vw,24px);overflow-wrap:anywhere}
.meter{margin-top:16px}
.meter div{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;gap:10px}
.meter strong{font-size:20px;color:var(--ink)}
.meter i{display:block;background:var(--pale);height:10px;margin-top:4px}
.meter span,.gain span{display:block;background:var(--brand);height:100%;transition:width .22s}
.meter+.meter span{background:var(--accent)}
#statline{display:flex;margin-top:20px;padding-top:16px;gap:18px;border-top:1px solid var(--line);font-size:15px;align-items:baseline}
#statline b{flex-shrink:0;color:var(--brand)}
#comparison .spread{grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:4%}
#comparison .selector{margin-bottom:12px}
#nli th,#nli td{padding:9px 7px}
#nli tbody tr:nth-child(5){background:#eaf0fa}
#nli .gain{width:28%;white-space:nowrap;text-align:left}
.gain i{display:inline-block;height:11px;width:calc(100% - 4em);vertical-align:middle}
.gain b{display:inline-block;width:3.9em;text-align:right;color:var(--brand);font-size:15px}
#nli .selected{color:var(--accent);font-weight:bold}
#comparison h3+p{font-size:15.5px;margin-top:10px}
#comparison .sidenote{margin-top:21px}
.track{margin:20px 0 13px;display:flex;align-items:stretch}
.track span{background:var(--pale);text-align:center;padding:4px 0;font-weight:600;color:var(--brand)}
.track span:nth-child(2){background:var(--accent);color:white}
#comparison p.note{font-size:13px}
@media screen and (max-width:1040px){
#matrix th{white-space:normal;overflow-wrap:anywhere}
#evidence .spread,#comparison .spread{grid-template-columns:minmax(0,1fr);gap:24px}
#lookup{display:grid;grid-template-columns:1.15fr 1fr 1fr;gap:12px;align-items:center}
#lookup .note,#bounds{margin:0;grid-column:1/-1}.meter{margin-top:0}
.headresults{gap:10px}.headresults div+div{padding-left:10px}
}
@media screen and (max-width:760px){
.opening .spread{margin-top:28px;gap:18px}.opening img{max-width:370px}.opening .foot{margin-top:22px}.opening h1{font-size:clamp(26px,7.7vw,46px)}
.opening .brand{font-size:24px}
.headresults dt{font-size:13px}.headresults dd{font-size:clamp(25px,7vw,37px)}
#matrix{border-spacing:3px}#matrix th:first-child{width:20%;white-space:normal;overflow-wrap:anywhere}
#matrix thead th{font-size:10.5px}
#matrix button{font-size:clamp(11.5px,3.1vw,16px);padding-block:12px}
#matrix tbody th{font-size:11px}
#matrix button[aria-pressed=true]:after{border-top-width:8px;border-left-width:8px}
#evidence .lineup{gap:0}#evidence .selector{margin-bottom:11px}
#evidence .selector button{padding-inline:7px}
#lookup{grid-template-columns:1fr 1fr}
#lookup>div:first-child,#lookup .note{grid-column:1/-1}
#lookup .metric{font-size:39px}
#statline{display:block}#statline b{display:block;margin-bottom:6px}
#nli th,#nli td{padding-inline:3px;font-size:12px}
#nli .gain{width:25%}.gain i{width:calc(100% - 3.4em)}.gain b{font-size:12px;width:3.35em}
}
@media print{
.opening{padding:28px 35px 25px}
.opening .spread{grid-template-columns:1.15fr .85fr}
.opening h1{font-size:41px}
#matrix button{padding-block:7px}
#matrix tfoot :is(th,td){font-size:13px}
#matrix th{padding-block:7px}
#evidence #statline{margin-top:10px;padding-top:9px}
#bounds{margin-top:9px;padding-top:8px;font-size:13px}
#evidence .spread{grid-template-columns:2.1fr 1fr}
#lookup{display:block}
#comparison .spread{grid-template-columns:1.8fr 1fr}
.meter{margin-top:15px}
}
`;
function body(draft) {
  return `<header class="leaf opening" data-edition-cover data-vn-page="opening" data-vn-title="自一致性解码" id="opening">
  <div class="headline"><div class="brand">Reasoning<span>推理研究成果展</span></div>
  <nav aria-label="章节"><a href="#evidence">跨任务比较</a><a href="#comparison">基线与反例</a><a href="#sources">文献</a></nav></div>
  <div class="spread"><article>
    <div class="kicker">ICLR 2023　 /　 WANG ET AL.　 ·　 TABLE 2</div>
    <h1>${draft ? "比较两种解码方法，<br>如何选择基线？" : "同一题采样<em>40</em>次，<br>准确率提高多少？"}</h1>
    <p class="lede">自一致性解码让模型给出多条推理路径，再选择出现次数最多的答案。在小学数学题集 GSM8K 上，PaLM-540B 的准确率提高了近 18 个百分点。</p>
    <div class="clincher"><h3>PaLM-540B　/　GSM8K　·　测试准确率</h3>
    <dl class="headresults"><div><dt>贪心思维链</dt><dd>56.5<small>%</small></dd></div><div><dt>自一致性</dt><dd>74.4<small>%</small></dd></div><div><dt>增幅</dt><dd>+17.9<small>pp</small></dd></div></dl></div>
  </article>
  <figure><img src="assets/vn-paths.svg" alt="从一个问题出发，四十条采样路径汇入一次答案表决"><figcaption><b>图 1　</b>每条线代表一次采样。线形为方法示意，未编码得票数。</figcaption></figure></div>
  ${next("每轮每题采样 40 次，表决列取 10 轮均值。pp 表示百分点。", "evidence", "核对 60 组结果")}
</header>
<section class="leaf" id="evidence" data-vn-page="matrix" data-vn-title="模型与任务的交叉比较" data-edition-body>
  ${running("02", "CROSS-TASK RESULTS", "Wang et al.　·　Tables 2 &amp; 3")}
  <h2>增幅最大的模型随任务而变</h2>
  <p class="subtitle">点选矩阵中的数字，核对同一模型在同一任务上的两次读数。两组任务共用一套增幅色标，切换到原始准确率时，刻度改为 0 至 100%。</p>
  <div class="lineup">
    ${switches("domain", "任务组", [
      ["math", "算术"],
      ["other", "常识与符号"],
    ])}
    ${switches("measure", "显示", [
      ["diff", "增幅"],
      ["first", "贪心"],
      ["second", "自一致性"],
    ])}
  </div>
  <div class="spread">
  <figure>
    <table id="matrix" aria-label="模型与任务得分矩阵"><thead></thead><tbody></tbody><tfoot></tfoot></table>
    <div class="legend"><span id="scale">增幅（百分点）</span><span>0</span><i aria-hidden="true"></i><span id="upper">24</span></div>
    <figcaption id="domain-note"></figcaption>
  </figure>
  <aside class="sidenote" id="lookup" aria-live="polite">
    <div><h3 id="picked"></h3><div class="metric"><span id="lift"></span> <small>pp</small></div></div>
    <div class="meter"><div>贪心思维链<strong id="first"></strong></div><i aria-hidden="true"><span id="first-bar"></span></i></div>
    <div class="meter"><div>自一致性<strong id="second"></strong></div><i aria-hidden="true"><span id="second-bar"></span></i></div>
    <p class="note" id="chosen"></p>
    <p id="bounds"><b>哪些题由错转对？</b><br><span id="possible"></span></p>
  </aside></div>
  <div id="statline"><b id="count"></b><p id="insight"></p></div>
  ${next("错转对下界取净增幅与零中的较大值，上界取原错误率与新准确率中的较小值。", "comparison", "换一条基线")}
</section>
<section class="leaf" id="comparison" data-vn-page="baseline" data-vn-title="基线如何改变结论">
  ${running("03", "BASELINE SENSITIVITY", "Wang et al.　·　Tables 4 &amp; 5")}
  <h2>同一个 RTE 结果，可以对应两种增幅</h2>
  <p class="subtitle">PaLM-540B 在文本蕴含任务 RTE 上的自一致性准确率为 86.3%。直接作答和贪心思维链的起点相差 5.7 个百分点。“提示差”表示贪心减直接。切换基线可重算最后一列。</p>
  <div class="spread">
    <figure>${switches(
      "base",
      "对照",
      [
        ["1", "直接作答"],
        ["2", "贪心思维链"],
      ],
      1,
    )}
    <table id="nli" aria-label="六项语言理解评测"><thead><tr><th scope="col">任务</th><th scope="col">直接</th><th scope="col">贪心</th><th scope="col">投票</th><th scope="col">提示差</th><th scope="col">增幅 (pp)</th></tr></thead><tbody></tbody></table>
    <figcaption><b>表 1　</b>前三个数值列为准确率（%），后两列为百分点。条长按 0–12 统一缩放。ANLI 的三个评测轮次分行列出。</figcaption></figure>
    <article><h3 id="baseline" aria-live="polite"></h3>
      <p id="explanation"></p>
      <div class="sidenote"><h3>漏掉的 15 英里</h3>
      <p>全程 60 英里。第一次停车在第 20 英里，第二次停车距终点 15 英里。两次停车之间骑了多远？</p>
      <div class="track" aria-label="20、25 与 15 英里三段按实际里程比例表示"><span style="flex:20">20</span><span style="flex:25">25 英里</span><span style="flex:15">15</span></div>
      <p>贪心解码算出 60 − 20 = 40，把末段也算了进去。两条采样路径都扣除了这 15 英里，得到 25。</p>
      <p class="note">原表 4 只节选两条采样。贪心结果单列作比较，不参与表决。</p></div>
    </article>
  </div>
  <div id="sources">${references(["sc"])}</div>
  ${next("对公开论文的重新制表与计算。原文链接需要网络。", "opening", "回到开头")}
</section>`;
}

function inspect({ get, put, toggle }, { models, tasks, nli }) {
  let domain = "math",
    measure = "diff",
    row = 2,
    col = 5;
  const fixed = (n) => n.toFixed(1);
  const signed = (n) => (n > 0 ? "+" : "") + fixed(n);
  const delta = (b, a) => Number((b - a).toFixed(1));
  const refs = ["贪心思维链", "自一致性"];
  const colors = [
    [241, 244, 254],
    [158, 193, 230],
    [87, 127, 193],
    [116, 81, 154],
    [57, 34, 89],
  ];
  function tint(button, v) {
    const level = 4 * Math.max(0, Math.min(1, v));
    const lower = Math.min(3, Math.floor(level));
    const rgb = colors[lower].map((a, i) =>
      Math.round(a + (colors[lower + 1][i] - a) * (level - lower)),
    );
    const luma = rgb
      .map((c) => c / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    button.style.backgroundColor = "rgb(" + rgb.join(",") + ")";
    button.style.color =
      luma[0] * 0.2126 + luma[1] * 0.7152 + luma[2] * 0.0722 > 0.179
        ? "#040917"
        : "#fff";
  }
  const table = get("matrix");
  function pick() {
    const model = models[row],
      name = tasks[domain][col],
      pair = model[domain],
      a = pair[0][col],
      b = pair[1][col];
    for (const button of table.querySelectorAll("button")) {
      button.setAttribute(
        "aria-pressed",
        String(+button.dataset.row === row && +button.dataset.col === col),
      );
    }
    for (const tr of table.rows) {
      for (const th of tr.querySelectorAll("th")) {
        th.toggleAttribute(
          "data-picked",
          tr.rowIndex === row + 1 || th.cellIndex === col + 1,
        );
      }
    }
    put("picked", model.model + "　/　" + name);
    put("lift", signed(delta(b, a)));
    for (const [key, value] of [
      ["first", a],
      ["second", b],
    ]) {
      put(key, fixed(value) + "%");
      get(key + "-bar").style.width = value + "%";
    }
    put(
      "chosen",
      model.sampling +
        "。" +
        fixed(b) +
        " − " +
        fixed(a) +
        " = " +
        fixed(delta(b, a)) +
        " 个百分点。",
    );
    const low = Math.max(0, delta(b, a)),
      high = Math.min(b, 100 - a);
    put(
      "possible",
      "按两列准确率推算，至少占全部题目的 " +
        fixed(low) +
        "%，最多占 " +
        fixed(high) +
        "%。实际比例需逐题核对。",
    );
  }
  function build() {
    const columns = tasks[domain],
      isDiff = measure === "diff",
      max = isDiff ? 24 : 100;
    const heading = document.createElement("tr");
    for (const text of ["模型", ...columns]) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = text === "MultiArith" ? "Multi\u200BArith" : text;
      heading.append(cell);
    }
    table.tHead.replaceChildren(heading);
    const entries = [];
    table.tBodies[0].replaceChildren(
      ...models.map((model, i) => {
        const tr = document.createElement("tr"),
          head = document.createElement("th");
        head.textContent = model.model;
        head.scope = "row";
        tr.append(head);
        columns.forEach((task, j) => {
          const a = model[domain][0][j],
            b = model[domain][1][j],
            gain = delta(b, a);
          const value = isDiff ? gain : measure === "first" ? a : b;
          const cell = tr.insertCell(),
            button = document.createElement("button");
          button.type = "button";
          button.dataset.row = i;
          button.dataset.col = j;
          button.textContent = isDiff ? signed(value) : fixed(value);
          button.setAttribute(
            "aria-label",
            model.model +
              " " +
              task +
              "，贪心 " +
              fixed(a) +
              "%，自一致性 " +
              fixed(b) +
              "%，增加 " +
              fixed(gain) +
              " 个百分点",
          );
          tint(button, value / max);
          button.addEventListener("click", () => {
            row = i;
            col = j;
            pick();
          });
          cell.append(button);
          entries.push({ task, model: model.model, a, b, gain });
        });
        return tr;
      }),
    );
    // Calculate across configurations for the selected metric, in printed tenths.
    const key = isDiff ? "gain" : measure === "first" ? "a" : "b";
    const summary = (label, useMedian) => {
      const tr = document.createElement("tr"),
        th = document.createElement("th");
      th.scope = "row";
      th.textContent = label;
      tr.append(th);
      for (const task of columns) {
        const xs = entries
          .filter((r) => r.task === task)
          .map((r) => Math.round(r[key] * 10))
          .sort((a, b) => a - b);
        const n = xs.length,
          middle = (xs[Math.floor((n - 1) / 2)] + xs[Math.floor(n / 2)]) / 20;
        const value = useMedian
          ? middle
          : xs.reduce((t, x) => t + x, 0) / (n * 10);
        tr.insertCell().textContent = value.toFixed(useMedian && n % 2 ? 1 : 2);
      }
      return tr;
    };
    table.tFoot.replaceChildren(
      summary("等权均值", false),
      summary("中位数", true),
    );
    const peak = entries.reduce((a, b) => (a.gain >= b.gain ? a : b));
    put(
      "scale",
      isDiff ? "增幅（百分点）" : refs[measure === "first" ? 0 : 1] + "（%）",
    );
    put("upper", String(max));
    put(
      "domain-note",
      domain === "math"
        ? "图 2a　末两行按列汇总五种配置。MultiArith 的两组增幅超过 23 个百分点，另外三组均不到 5 个百分点。"
        : "图 2b　常识与符号推理。ARC-e 和 ARC-c 对应简单集与挑战集。Letter 与 Coinflip 是长度为 4 的外推测试。",
    );
    put(
      "count",
      entries.filter((d) => d.gain > 0).length +
        " / " +
        entries.length +
        " 组提高",
    );
    put(
      "insight",
      "最大增幅出现在 " +
        peak.model +
        " 的 " +
        peak.task +
        " 上，准确率从 " +
        fixed(peak.a) +
        "% 升至 " +
        fixed(peak.b) +
        "%。" +
        (domain === "math"
          ? "30 格等权均值为 9.56，中位数为 8.95 个百分点。"
          : "UL2 和 LaMDA 在 Letter (4) 上均持平。"),
    );
    pick();
  }
  table.addEventListener("keydown", (event) => {
    if (!event.target.matches("button")) return;
    const d = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowDown: [1, 0],
      ArrowUp: [-1, 0],
    }[event.key];
    if (!d) return;
    event.preventDefault();
    const i = +event.target.dataset.row + d[0],
      j = +event.target.dataset.col + d[1];
    const next =
      table.tBodies[0].rows[i]?.cells[j + 1]?.querySelector("button");
    if (next) {
      next.focus();
      next.click();
    }
  });
  toggle("domain", (value) => {
    domain = value;
    if (value === "other") {
      row = 1;
      col = 4;
    } else {
      row = 2;
      col = 5;
    }
    build();
  });
  toggle("measure", (value) => {
    measure = value;
    build();
  });
  toggle("base", (key) => {
    const i = Number(key),
      target = get("nli");
    for (const cell of target.tHead.rows[0].cells)
      cell.classList.toggle("selected", cell.cellIndex === i);
    target.tBodies[0].replaceChildren(
      ...nli.map((values) => {
        const tr = document.createElement("tr"),
          th = document.createElement("th");
        th.scope = "row";
        th.textContent = values[0];
        tr.append(th);
        values.slice(1).forEach((n, j) => {
          const cell = tr.insertCell();
          cell.textContent = fixed(n);
          cell.classList.toggle("selected", j + 1 === i);
        });
        tr.insertCell().textContent = signed(delta(values[2], values[1]));
        const gain = delta(values[3], values[i]),
          out = tr.insertCell();
        out.className = "gain";
        const bar = document.createElement("i"),
          fill = document.createElement("span"),
          number = document.createElement("b");
        fill.style.width = (gain * 100) / 12 + "%";
        bar.append(fill);
        number.textContent = signed(gain);
        out.append(bar, number);
        return tr;
      }),
    );
    const rte = nli.find((values) => values[0] === "RTE");
    put("baseline", "RTE　/　" + signed(delta(rte[3], rte[i])) + " 个百分点");
    put(
      "explanation",
      i === 1
        ? "从 84.8% 到 86.3%。直接作答没有要求写出推理过程。这一比较同时改变提示与解码方式。"
        : "从 79.1% 到 86.3%。保留思维链提示，比较一条贪心路径与多次采样后按答案表决。",
    );
  });
}

export const arrival = {
  id: "study-sound",
  name: "自一致性 · 推理成果展",
  english: "Reasoning",
  pages: 3,
  order: 24,
  title: "同一题采样 40 次，准确率提高多少？",
  draft: "比较两种解码方法，如何选择基线？",
  description:
    "核对 ICLR 2023 论文中 5 个模型、12 个任务的成对读数。热图可切换原始值与增量，联动均值、中位数与改对比例的上下界。",
  features: ["双表热图", "成对读数", "可更换基线", "离线交互", "ICLR"],
  audience: "推理评测研究者、论文报告人与读书会",
  instructions:
    "按模型与任务的交叉格配对。数据末尾的 models 按贪心和投票的次序各列六个百分数，与 tasks 同序。nli 各行依次为任务、直接作答、贪心思维链、自一致性。替换数据时更新图例范围、反例、初始选择及文献。每组独立标注采样预算、温度与截断策略。矩阵下方两行随选择重算，错转对上下界以两列百分数为给定边际。",
  format:
    "三节依次为结果摘要、热图与基线分析。图 1 的四十条曲线表示采样次数，不含逐次答案。热图增量色标为 0–24 个百分点，表 1 增量条上限为 12 个百分点。改用含负增量的数据需相应修改色标和零点。保留表头、单位、键盘方向键与按下状态。",
  data: {
    models: reasoning,
    tasks: { math: arithmetic, other: symbolic },
    nli: inference.slice(1),
  },
  css,
  body,
  run: inspect,
  async publish() {
    await saveArt({ paths: plates.paths });
    await publishReader(this);
  },
};
