import { t5, cacheBytes, llamaShapes } from "../academic/evidence.js";
import {
  next,
  publishReader,
  references,
  running,
  switches,
} from "./scientific-reader.js";
const css = `
main{--ink:#0d2e3b;--brand:#006558;--body:#17333e;--accent:#ac4029;--pale:#e4f1ee;--line:#b8cbc7;--muted:#435f68;color:var(--body)}
#opening{background:#f9f9f4}
#opening .spread{grid-template-columns:minmax(0,.86fr) minmax(0,1.14fr);margin:3.1% 0;gap:4.4%;align-items:center}
#opening h1{font-size:clamp(30px,4.05vw,56px)}
#opening h1 i{color:var(--brand)}
#opening .lede{margin:16px 0 22px;font-size:clamp(16px,1.36vw,21px);max-width:33em}
#opening .foot{margin:0}
#heads{width:100%;height:auto;display:block}
#opening figure{background:#e9f1ed;border-block:1px solid #93afa9}
#opening figcaption{margin:0 20px 15px;font-size:13px;line-height:1.75}
#opening .selector{margin-bottom:10px}
#opening .selector button{padding-inline:14px}
.archmarks{display:grid;grid-template-columns:1fr 1fr 1.18fr;gap:16px;padding-top:13px;border-top:2px solid var(--ink)}
.archmarks dt{font-size:13px;color:var(--muted)}
.archmarks dd{font:500 clamp(32px,3.9vw,60px)/1.18 var(--serif);color:var(--brand)}
.archmarks div:last-child dd{color:var(--accent)}
.archmarks div+div{border-left:1px solid var(--line);padding-left:17px}
#performance .spread{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:3.1%}
#performance .lineup{align-items:center;margin-bottom:14px;border-top:1px solid var(--line);padding-top:8px}
#performance .lineup .note{padding-right:2px}
#time th,#time td,#bench th,#bench td{padding:9px 6px}
#time .bar{width:39%}
#time i,.budget i{height:14px;display:block}
#time i span,.budget i span{display:block;height:100%;background:#779896;transition:width .22s}
#time .bar i{background:repeating-linear-gradient(90deg,#c7d8d6 0 1px,transparent 1px 25%)}
#time tr[data-chosen] i span{background:var(--accent)}
#time tr[data-chosen]{color:var(--accent);font-weight:600;background:#f8ebe3}
#time tr[data-chosen] th{color:var(--accent)}
#time tr[data-main] i span{background:var(--brand)}
#time tr[data-main]{color:var(--brand);background:var(--pale)}
#bench .length{font-size:13px;white-space:nowrap;color:var(--muted)}
#scale-out{font-variant-numeric:tabular-nums;margin-top:19px}
#scale-out th,#scale-out td{padding:5px;font-size:14px}
#scale-out tr[aria-current=true]{background:var(--pale);color:var(--brand);font-weight:700}
#bench .negative{color:var(--accent)}
#bench .positive{color:var(--brand)}
#bench td:last-child{font-weight:bold}
#bench th:nth-child(2),#bench td:nth-child(2){text-align:left;color:var(--muted);font-size:13px}
#time-detail{margin-top:17px;display:flex;gap:18px;align-items:center}
#time-detail p{font-size:15px}
#time-ratio{color:var(--accent);white-space:nowrap}
#explore .spread{grid-template-columns:minmax(0,0.88fr) minmax(0,1.12fr);gap:4%}
#explore .controls{border-top:2px solid var(--ink)}
#explore .controls .selector{border-bottom:1px solid var(--line);padding-block:10px}
#explore .controls .selector>span{min-width:64px}
#explore .controls .selector button{padding:6px 13px}
.slider-row{padding:15px 0 12px}
.slider-row label{display:flex;align-items:baseline;justify-content:space-between;font-size:14px;color:var(--muted)}
#context{font-weight:bold;color:var(--brand);font-size:17px}
.slider-row input{display:block;width:100%;margin:12px 0 4px}
.slider-row .limits{display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--muted)}
.budget{border-top:2px solid var(--ink);padding:15px 0 0}
.budget dt,.budget dd{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.budget dt{font-size:14px;color:var(--brand);font-weight:700}
.budget dt b{color:var(--accent)}
.budget dd{font:400 clamp(34px,4.1vw,60px)/1.4 var(--serif);letter-spacing:-.04em;color:var(--brand)}
.budget dd b{font-weight:400;color:var(--accent)}
.budget dd small{font-size:.47em;letter-spacing:0}
.budget .strips{margin-top:8px}
.budget .strips>div{display:grid;gap:5px;grid-template-columns:102px 1fr minmax(94px,auto);align-items:center;margin-top:10px;font-size:14px;line-height:1.65}
.budget i{height:18px;background:#ebefef}
.budget [data-g] span{background:var(--brand)}
.budget [data-m] span{background:#c25c3a}
.budget .strips strong{text-align:right;color:var(--ink)}
#calculation{margin-top:20px;border-top:1px solid var(--line);padding-top:13px;color:var(--ink)}
#calculation b{color:var(--brand)}
#explore details{margin-top:22px;border-block:1px solid var(--line);padding:13px 0}
#explore summary{font-weight:600;color:var(--brand)}
#explore .vn-study{margin-top:14px}
#explore .foot{border:none;padding:0;margin-top:16px}
.math{font:italic 24px/1.5 var(--serif);color:var(--brand);margin-bottom:10px}
.diagram{grid-template-columns:minmax(0,1.42fr) minmax(0,.78fr);align-items:start;gap:3.8%}
.diagram .sidenote p{margin-top:9px}
.diagram .sidenote h3:not(:first-child){margin-top:15px;border-top:1px solid var(--line);padding-top:13px}
.diagram figure{--bg:#edf3f2;--panel:white;--muted:#485e64;--rule:#c2d3ce;--accent:#086558}
.diagram .vn-motion-study{margin-top:0;border-top:2px solid var(--ink);padding-top:14px}
.diagram .vn-motion{font-size:14px}
.diagram .vn-motion svg{display:block;max-width:100%;height:auto}
.diagram .vn-motion button{font:inherit;font-weight:600}
.diagram .vn-motion label{max-width:100%}
@media screen and (max-width:985px){
#performance .spread,.diagram{grid-template-columns:minmax(0,1fr)}
#opening .selector button,#explore .controls .selector button{padding-inline:8px}
#explore .controls .selector>span{min-width:unset;margin-right:7px}
#opening .archmarks{gap:10px}
#opening .archmarks div+div{padding-left:10px}
}
@media screen and (max-width:760px){
#opening .spread{margin:24px 0 16px;gap:20px}
#opening h1{font-size:clamp(33px,8.45vw,44px)}
#opening .brand{font-size:22px}#opening .brand span{font-size:12px}
#opening .archmarks dt{font-size:12px}#opening figcaption{margin-inline:12px}
#explore .controls .selector button{padding-inline:10px}
#time th,#time td,#bench th,#bench td{padding:9px 3px;font-size:13px}
#time-detail{gap:12px}#time-detail p{font-size:14px}
#time-ratio{font-size:37px}
#time .bar{width:29%}
#bench th:nth-child(2),#bench td:nth-child(2){font-size:11px}
#scale-out :is(th,td){padding:5px 3px;font-size:12px}
.budget .strips>div{grid-template-columns:90px 1fr 88px;font-size:13px}
#calculation{overflow-wrap:anywhere}
}
@media screen and (max-width:510px){
#bench th,#bench td,#bench .length{padding-inline:2px;font-size:clamp(10.5px,2.65vw,13px)}
#bench .length{white-space:normal}
}
@media print{
#scale-out{margin-top:8px}#scale-out caption{padding-bottom:3px;font-size:14px}#scale-out :is(th,td){padding:3px 4px;font-size:13px}
#opening{padding:20px 25px}
#opening h1{font-size:39px}
#opening .archmarks dt{font-size:12px}
#performance .spread{grid-template-columns:1fr 1fr}
.diagram{grid-template-columns:1.38fr .83fr}
.diagram .vn-motion svg{max-height:290px}
.diagram .vn-motion-controls{margin:3px 0;font-size:12px}
.diagram .vn-motion-study figcaption{margin:4px 0 0;font-size:12px}
#methods .diagram{grid-template-columns:1.13fr .87fr}
#methods .foot{margin-top:10px;padding-top:6px}
#methods .bibliography{margin-top:9px;padding-top:7px}
#explore .controls .selector{padding-block:7px}
#explore details,.vn-motion button,.vn-motion input{display:none}
}
`;

const motion = (
  kind,
  caption,
) => `<figure class="vn-motion-study" data-motion-component="motion-${kind}">
  <div id="study-${kind}"></div>
  <figcaption>${caption}</figcaption>
</figure>`;
function body(draft) {
  return `<header class="leaf" id="opening" data-edition-cover data-vn-page="opening" data-vn-title="查询头与键值分组">
  <div class="headline"><div class="brand">Attention<span>推理技术成果展</span></div>
  <nav aria-label="章节"><a href="#performance">T5 实测</a><a href="#explore">KV 缓存</a><a href="#model">查询权重</a><a href="#methods">因果掩码</a></nav></div>
  <div class="spread">
    <article>
      <div class="kicker">EMNLP 2023　 /　 AINSLIE ET AL.</div>
      <h1>${draft ? "结构改动如何<br>影响推理成本？" : "<i>32</i> 个查询头，<br>共用几组键值？"}</h1>
      <p class="lede">分组查询注意力（GQA）保留每个头的查询向量，让同组查询读取同一套键和值。固定 32 个查询头，切换结构，观察需要保存的键值对数量。</p>
      ${switches(
        "scheme",
        "结构",
        [
          [32, "MHA"],
          [8, "GQA-8"],
          [1, "MQA"],
        ],
        1,
      )}
      <dl class="archmarks" aria-live="polite">
        <div><dt>键值组数</dt><dd id="groups">8</dd></div><div><dt>每组查询头</dt><dd id="per">4</dd></div><div><dt>相对缓存量</dt><dd id="fraction">1/4</dd></div>
      </dl>
    </article>
    <figure>
      <svg id="heads" viewBox="0 0 800 510" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="32 个查询头分为 8 组，每组对应一对键值头"></svg>
      <figcaption><b>图 1　</b><span id="group-caption"></span>以相同头宽的 MHA 为参照，比例只计算键值张量。</figcaption>
    </figure>
  </div>
  ${next("分组原理据 Ainslie 等图 2 重绘。32 个查询头取自 Llama 3.1 8B，与下节 T5 实验分开。", "performance", "查看实测与速度比")}
</header>
<section class="leaf" id="performance" data-vn-page="performance" data-vn-title="T5 解码用时与七项得分" data-edition-body>
  ${running("02", "DECODING BENCHMARK", "Ainslie et al.　·　Table 1")}
  <h2>在 T5-XXL 上，GQA-8 的均分与 MHA 相差 0.1</h2>
  <p class="subtitle">作者在 8 枚 TPUv4 芯片上分别调优并行方案。每芯片使用能容纳的最大批量，上限 32。下表将每样本每芯片的用时与各项开发集得分并排。</p>
  <div class="lineup">
    ${switches("compare", "与 MHA 比较", [
      [3, "GQA-8"],
      [2, "MQA"],
    ])}
    <p class="note">MHA-L 使用 T5-Large，其余三行使用 T5-XXL。</p>
  </div>
  <div class="spread">
    <figure><table id="time"><caption>表 1a　解码用时与均分</caption>
      <thead><tr><th scope="col">模型</th><th scope="col" class="bar">0–1.6 秒</th><th scope="col">用时 (s)</th><th scope="col">均分</th></tr></thead><tbody></tbody></table>
      <div id="time-detail" aria-live="polite"><strong class="metric" id="time-ratio"></strong><p id="benchmark-ratio"></p></div>
      <figcaption>xprof 测量贪心解码。微调批量 128，学习率 0.001，随机失活率 0.1。按开发集选检查点，表中用时比仅适用于该设备与批处理设置。</figcaption>
    </figure>
    <figure><table id="bench"><caption>表 1b　逐项复核汇总分数</caption><thead>
      <tr><th scope="col">任务</th><th scope="col">单位</th><th scope="col" class="length">输入 / 输出</th><th scope="col">MHA</th><th scope="col" id="other"></th><th scope="col">差值</th></tr></thead><tbody></tbody></table>
      <figcaption>差值为所选结构减去 MHA。CNN 代表 CNN/Daily Mail。长度列给出输入和输出的词元上限，三类指标按原表分别计分。</figcaption>
    </figure>
  </div>
  ${next("改动解码器的自注意力和交叉注意力。转换后追加相当于原预训练步数 5% 的训练。", "explore", "计算 KV 缓存")}
</section>
<section id="explore" class="leaf" data-vn-page="explore" data-vn-title="Llama 3.1 缓存计算">
  ${running("03", "KV CACHE BUDGET", "Dubey et al.　·　Table 3")}
  <h2>保存同样一段前文，需要多少缓存？</h2>
  <p class="subtitle">以下采用 Llama 3.1 的层数和头宽。固定序列长度与数据类型，分别计算公开架构的 8 组键值、每头一组及所有头共用一组所需的空间。</p>
  <div class="spread">
    <div class="controls">
      ${switches(
        "model",
        "模型规格",
        llamaShapes.map((m) => m.id),
      )}
      ${switches("batch", "序列条数", [
        [1, "1"],
        [4, "4"],
        [8, "8"],
        [16, "16"],
      ])}
      ${switches("bytes", "每元素", [
        [2, "2 字节"],
        [1, "1 字节"],
        [4, "4 字节"],
      ])}
      <div class="slider-row"><label for="tokens">每条序列的词元数 <output for="tokens" id="context">8,192</output></label>
        <input type="range" min="10" max="17" value="13" id="tokens" step="1" aria-label="每条序列的词元数，按二的幂次调整">
        <div class="limits"><span>1,024</span><span>131,072</span></div>
      </div>
      <p class="note" id="dimensions"></p>
    </div>
    <div class="budget" aria-live="polite">
      <dl><dt>公开配置的 KV 缓存<b>相对 MHA 减少</b></dt><dd><span><span id="total"></span> <small>GiB</small></span><b id="saving"></b></dd></dl>
      <div class="strips">${["MHA 假设", "GQA-8", "MQA 假设"].map((text, i) => `<div><span>${text}</span><i data-${["m", "g", "q"][i]} aria-hidden="true"><span id="bar-${i}"></span></i><strong id="vol-${i}"></strong></div>`).join("")}</div>
      <p class="note">条长均从零起，最长一条为 MHA 假设下的用量。单位为 GiB。</p>
      <table id="scale-out"><caption>表 2　同一批次下的 GQA-8 缓存量</caption>
      <thead><tr><th scope="col">每条长度</th><th scope="col">总词元数</th><th scope="col">每条 GiB</th><th scope="col">合计 GiB</th></tr></thead><tbody></tbody></table>
    </div>
  </div>
  <div id="calculation"><b>字节数</b>　2 × 层数 × 序列条数 × 词元数 × KV 头数 × 头宽 × 每元素字节数<br><span id="substitution"></span></div>
  <p class="note">首项 2 代表 K 和 V。1K = 1,024 词元，1 GiB = 2³⁰ 字节。表内最多显示四位小数。计算只含有效词元的 KV 张量，假定各序列等长且互不共享，未计权重、暂存、量化元数据、对齐与分配器开销。</p>
  ${draft ? "" : '<details class="noprint"><summary>补充实验　·　批次中有请求提前结束会怎样？（模拟调度）</summary>\n<!-- study-sheet:start --><!-- study-sheet:end -->\n</details>'}
  ${next("推理时延与缓存容量分开核算。以上为按架构推导的容量，不代表设备实测。", "model", "查看注意力权重")}
</section>
<section id="model" class="leaf" data-vn-page="model" data-vn-title="查询向量与注意力权重">
  ${running("04", "ATTENTION WEIGHTS", "原理演示　 /　 合成矩阵")}
  <h2>共享键和值，为什么仍会给出不同的权重？</h2>
  <p class="subtitle">设两个查询向量分别指向不同的特征。即使它们与同一组键做内积，得到的分数仍可能相差很大。下图固定六个键，逐行展示查询位置变化时的归一化结果。</p>
  <div class="spread diagram">
    ${motion("attention", "<b>图 2　全序列注意力。</b> 六个词元是演示标签。调节温度，对照同一行分配给各键的权重。图中数值为教学构造，未读取模型激活。")}
    <aside class="sidenote">
      <h3>查询决定打分方式</h3>
      <p class="math">Aᵢ = softmax(Qᵢ Kᵀ / √d)</p>
      <p>同一组中的第 i 个查询头有自己的 Qᵢ。键矩阵 K 在组内共享。各头先单独对键打分，再把权重乘到值矩阵 V 上，得到各自的输出 AᵢV。</p>
      <h3>温度与分组分别改变什么？</h3>
      <p>升高温度会把分布拉平。改变键值组数则改变可以独立学习和缓存的 K、V 投影数量。图中只调节前一项。</p>
    </aside>
  </div>
  ${next("切换高亮查询位置，观察各键的相对次序。未四舍五入的每行权重之和为 1。", "methods", "对照因果掩码")}
</section>
<section id="methods" class="leaf" data-vn-page="methods" data-vn-title="因果掩码与文献">
  ${running("05", "CAUSAL MASKING", "原理演示　 /　 合成矩阵")}
  <h2>解码到第几个位置，就只能看到多长的前缀</h2>
  <p class="subtitle">在自回归解码中，位置 i 只能看到不晚于它的键。屏蔽右侧位置后，需要在可见的键之间重新归一化。缓存让模型在下一步复用这些历史键和值。</p>
  <div class="spread diagram">
    ${motion("mask", "<b>图 3　因果注意力。</b> 与图 2 共用同一套演示分数。定位到同一查询、设成相同温度，再比较可见范围和权重。")}
    <aside class="sidenote">
      <h3>两个方向的约束</h3>
      <p>因果掩码规定一个查询可读取哪些位置。分组方式规定不同查询头复用哪套键值。两种约束作用于不同维度，可以同时使用。</p>
      <h3>读实验时的限制</h3>
      <p>T5 的结果还受到再训练、并行策略与批量的影响。仅凭这两张原理图，无法预测某个模型在新硬件上的时延或分数。</p>
    </aside>
  </div>
  ${references(["gqa", "llama"])}
  ${next("图 1 与缓存计算按结构推导，表 1a、1b 据论文制表，图 2、3 为教学模拟。", "opening", "回到开头")}
</section>`;
}

function inspect({ get, put, toggle }, { rows, models }) {
  // The diagram has a discrete group boundary for every query. Neither
  // line position nor color is a model-derived weight.
  function drawHeads(count) {
    const root = get("heads"),
      perGroup = 32 / count;
    const svg = (name, props, text) => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", name);
      for (const [key, value] of Object.entries(props))
        node.setAttribute(key, value);
      if (text != null) node.textContent = text;
      root.append(node);
    };
    const label = (x, y, text, size, anchor = "start", color = "#13394a") =>
      svg(
        "text",
        {
          x,
          y,
          "font-size": size,
          "text-anchor": anchor,
          fill: color,
          "font-weight": 600,
          "font-family": "Liberation Sans, Arial, sans-serif",
        },
        text,
      );
    const box = (x, y, w, h, fill) =>
      svg("rect", { x, y, width: w, height: h, fill });
    root.replaceChildren();
    const accent = "#b95130",
      ink = "#14374b",
      green = "#006558",
      blue = "#357b8a";
    for (let i = 0; i <= 32; i++) box(48 + i * 22, 82, 1, 323, "#ccdeda");
    for (let i = 0; i <= 8; i++) box(48, 82 + 40 * i, 704, 1, "#ccdeda");
    label(45, 53, "Q   /   QUERY HEADS", 22);
    label(755, 55, "32", 38, "end", green);
    for (let g = 0; g < count; g++) {
      const center = 48 + ((g + 0.5) * 704) / count;
      const gap = count === 32 ? 5 : count === 1 ? 67 : 16;
      const w = count === 32 ? 8 : count === 1 ? 95 : 22;
      for (let i = 0; i < perGroup; i++) {
        const x = 59 + 22 * (g * perGroup + i);
        const inkQ = [green, blue, "#59a29d", ink][
          count === 1 ? Math.floor(i / 8) : g % 4
        ];
        svg("path", {
          d:
            "M" +
            x +
            " 159 C" +
            x +
            " 220 " +
            center +
            " 222 " +
            center +
            " 278",
          stroke: inkQ,
          fill: "none",
          "stroke-width": count === 1 ? 2.8 : 3,
          "stroke-opacity": 0.85,
        });
        box(x - 7, 98, 14, 61, inkQ);
        svg("path", {
          d: "M" + (x - 7) + " 98 l4 -5 h14 l-4 5Z",
          fill: "#8dbbb8",
        });
      }
      for (const [offset, fill, key] of [
        [-gap, ink, "K"],
        [gap, accent, "V"],
      ]) {
        const x = center + offset;
        svg("path", {
          d: "M" + center + " 278 Q" + x + " 298 " + x + " 330",
          stroke: ink,
          fill: "none",
          "stroke-width": 2.5,
        });
        box(x - w / 2, 329, w, 57, fill);
        if (count < 32) label(x, 364, key, 17, "middle", "#fff");
      }
      svg("circle", {
        cx: center,
        cy: 278,
        r: count === 32 ? 4.5 : 7,
        fill: "#fff",
        stroke: ink,
        "stroke-width": 2.8,
      });
      if (count === 8)
        label(center, 430, "0" + (g + 1), 16, "middle", "#527375");
    }
    box(48, 464, 15, 15, ink);
    label(72, 479, "KEY", 19);
    box(153, 464, 15, 15, accent);
    label(177, 479, "VALUE", 19);
    label(
      753,
      479,
      count + " KV " + (count === 1 ? "GROUP" : "GROUPS"),
      23,
      "end",
      green,
    );
    root.setAttribute(
      "aria-label",
      "32 个查询头分成 " +
        count +
        " 组，每组含 " +
        perGroup +
        " 个查询头，复用一对键值头",
    );
    put("groups", count);
    put("per", perGroup);
    put("fraction", perGroup === 1 ? "1" : "1/" + perGroup);
    put(
      "group-caption",
      count === 32
        ? "多头注意力中，各个查询头各有一对键值头。"
        : count === 1
          ? "多查询注意力中，全部查询共享一对键值头。"
          : "八个组各含四个查询头，每组共享一对键值头。",
    );
  }
  toggle("scheme", (v) => drawHeads(Number(v)));
  function line(label) {
    const tr = document.createElement("tr"),
      head = document.createElement("th");
    head.scope = "row";
    head.textContent = label;
    tr.append(head);
    return tr;
  }
  const fill = (element, width) => {
    const bar = document.createElement("i"),
      inner = document.createElement("span");
    inner.style.width = width + "%";
    bar.setAttribute("aria-hidden", "true");
    bar.append(inner);
    element.append(bar);
  };
  const signed = (x) =>
    (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(1);
  toggle("compare", (index) => {
    const baseline = rows[2],
      selected = rows[Number(index) + 1];
    get("time").tBodies[0].replaceChildren(
      ...rows.slice(1).map((row) => {
        const tr = line(row[0]);
        tr.toggleAttribute("data-chosen", row === selected);
        tr.toggleAttribute("data-main", row === baseline);
        const axis = tr.insertCell();
        axis.className = "bar";
        fill(axis, (row[1] * 100) / 1.6);
        tr.insertCell().textContent = row[1].toFixed(2);
        tr.insertCell().textContent = row[2].toFixed(1);
        return tr;
      }),
    );
    get("bench").tBodies[0].replaceChildren(
      ...rows[0].slice(3).map((name, i) => {
        const tr = line(name),
          delta = Number((selected[i + 3] - baseline[i + 3]).toFixed(1));
        tr.insertCell().textContent =
          i < 5 ? "ROUGE-1" : i === 5 ? "BLEU" : "F1";
        const length = tr.insertCell();
        length.className = "length";
        length.textContent =
          i === 0 || i === 5
            ? "512 / 256"
            : i === 6
              ? "2048 / 32"
              : "2048 / 512";
        tr.insertCell().textContent = baseline[i + 3].toFixed(1);
        tr.insertCell().textContent = selected[i + 3].toFixed(1);
        const diff = tr.insertCell();
        diff.textContent = signed(delta);
        diff.className = delta > 0 ? "positive" : delta < 0 ? "negative" : "";
        return tr;
      }),
    );
    put("other", selected[0]);
    put("time-ratio", (baseline[1] / selected[1]).toFixed(2) + "×");
    put(
      "benchmark-ratio",
      "MHA 与 " +
        selected[0] +
        " 的用时比为 " +
        baseline[1].toFixed(2) +
        " ÷ " +
        selected[1].toFixed(2) +
        "。所选模型的均分变化为 " +
        signed(selected[2] - baseline[2]) +
        " 分。",
    );
  });
  let model = models[0],
    batch = 1,
    bytes = 2;
  const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 4 });
  function update() {
    const tokens = 2 ** Number(get("tokens").value),
      { layers, queries, kv, width, unit } = model;
    const per = (unit * batch * tokens * bytes) / 2 ** 30;
    const volumes = [queries * per, kv * per, per];
    const cutoffs = Array.from(new Set([8192, 32768, 131072, tokens])).sort(
      (a, b) => a - b,
    );
    get("scale-out").tBodies[0].replaceChildren(
      ...cutoffs.map((n) => {
        const tr = line(n / 1024 + "K"),
          each = (unit * n * kv * bytes) / 2 ** 30;
        tr.setAttribute("aria-current", String(n === tokens));
        for (const value of [n * batch, each, each * batch])
          tr.insertCell().textContent = fmt(value);
        return tr;
      }),
    );
    put("total", fmt(volumes[1]));
    put("context", fmt(tokens));
    get("tokens").setAttribute("aria-valuetext", fmt(tokens) + " 个词元");
    put("saving", fmt((1 - kv / queries) * 100) + "%");
    for (let j = 0; j < 3; j++) {
      put("vol-" + j, fmt(volumes[j]) + " GiB");
      get("bar-" + j).style.width = (volumes[j] / volumes[0]) * 100 + "%";
    }
    put(
      "dimensions",
      "Llama 3.1 " +
        model.id +
        " 共有 " +
        layers +
        " 层，每层 " +
        queries +
        " 个查询头、" +
        kv +
        " 个键值头。头宽为 " +
        fmt(width) +
        " ÷ " +
        queries +
        " = " +
        width / queries +
        "。",
    );
    put(
      "substitution",
      [2, layers, batch, tokens, kv, width / queries, bytes]
        .map(fmt)
        .join(" × ") +
        " = " +
        fmt(volumes[1] * 2 ** 30) +
        " 字节。",
    );
  }
  toggle("model", (value) => {
    model = models[Number(value)];
    update();
  });
  toggle("batch", (value) => {
    batch = Number(value);
    update();
  });
  toggle("bytes", (value) => {
    bytes = Number(value);
    update();
  });
  get("tokens").addEventListener("input", update);
}

export const signal = {
  id: "style-signal",
  name: "分组查询 · 交互成果展",
  english: "Attention",
  order: 16,
  pages: 5,
  title: "分组查询注意力的实测与缓存预算",
  draft: "模型结构与推理成本的核算",
  description:
    "切换 GQA、MHA 与 MQA 的键值共享结构。在 T5 实测表中逐项对照，再按 Llama 3.1 的三种规模计算 KV 缓存。",
  audience: "模型研究人员、推理工程师与系统课程读者",
  features: ["分组图", "实测对照", "KV 计算器", "因果掩码", "离线交互"],
  instructions:
    "将实验测量、架构参数、数学推算与合成示意分节署名。末尾脚本的 rows 为一行标题和四个模型，每行先列用时、均分，再列七项任务。models 的 unit 是单序列、单词元、单组、每元素一字节时跨层保存 K 和 V 所需字节。更换层数或头宽时需同时重算。替换后核对图例、硬件和单位。",
  format:
    "五个章节按分组、实测、预算、查询、掩码排列。首图固定 32 个查询头，各个控件以键值组数为参数。表 1a 使用 0–1.6 秒共同比例尺。表 1b 的上限对应论文微调设置。表 2 使用 8K、32K、128K 与所选长度，按 GiB 换算。原型教学动画与推理调度仅演示计算关系，不用于提供实验读数。初稿仅保留两幅注意力教学动画。",
  motion: true,
  css,
  body,
  run: inspect,
  data: {
    rows: t5,
    models: llamaShapes.map((m) => ({ ...m, unit: cacheBytes(m, 1, 1, 1, 1) })),
  },
  supplement: `<script src="vibenotes:motion"></script>
<script>
window.__VIBENOTES_READY__=Promise.resolve(window.__VIBENOTES_READY__).then(()=>{
  for(const scene of ["attention","mask"])VibeNotesMotion.mount("#study-"+scene,scene,{theme:"document",autoplay:false});
});
</script>`,
  async publish() {
    await publishReader(this);
  },
};
