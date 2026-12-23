import { apple } from "../../../shared/publication-data.js";
import { mast, end, range } from "./frame.js";
export const forecast = {
  id:"studio-forecast", style:"observatory", order:51,
  name:"毛利测算 · 收入结构", english:"Mix and margin", audience:"经营分析师、财务与业务团队",
  features:["三年披露值","敏感性分析","分项调节"],
  description:"查阅 Apple 三个财年分项披露值。改变服务收入权重，复算综合毛利率与毛利额。",
  title:"收入结构如何影响毛利？", draft:"测算收入结构的影响",
  chapter:"收入结构测算", detail:"财报核对",
  guide:"把报告期和金额单位写在同一屏。用同一口径计算产品与服务的收入权重，模拟时只改变一个变量。保留返回原始披露值的操作。",
  evidence:"Apple 2024 Form 10-K，Item 7 和 8。图中产品与服务毛利率按原始金额相除。改变收入份额后，保持两项毛利率及净销售额不变，结果仅供敏感性分析。\n\n- [Apple Inc. · 2024 Form 10-K，Item 7、Item 8](https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm)",
  data: apple,
  html:title=>`
<header class="stage forecast" id="opening" data-edition-cover data-vn-page="week" data-vn-title="收入结构测算">
<img class="glass" alt="" src="assets/edition-capital.webp">
${mast("APPLE INC.    /    GROSS MARGIN")}
<div class="columns">
 <div class="copy">
  <h1>${title}</h1><div><div class="micro" id="status">综合毛利率　／　财报复算</div><div class="money" id="net" aria-live="polite">46.2%</div></div>
  <p id="comment">选择财年，或拖动服务占比，观察综合毛利率。</p>
  ${range("weekly","财年",2024,2022,2024,1)}
  ${range("mins","服务占净销售额",24.6,0,100,.1,"%")}
 </div>
 <div class="bill"><div class="micro">01　/　金额单位　百万美元</div>
  <div class="key"><span>毛利合计</span><strong id="cross">180,683</strong></div>
  <canvas id="returns" aria-label="横轴为服务收入占比，纵轴为综合毛利率。实心点为所选占比，空心点为财报口径。"></canvas>
  <div class="dual"><span>产品毛利 <b id="gross"></b></span><span>服务毛利 <b id="cost"></b></span></div>
  <button id="baseline">恢复本财年披露值</button>
 </div>
</div>
${end("01　/　分项毛利率和总收入固定。调节份额后为敏感性测算。","#detail","对照财报 ↓")}
</header>
<section class="spread ledger" id="detail" data-edition-body data-vn-page="compare" data-vn-title="财报核对">
<div class="folio-top"><b>VibeNotes</b><span>02　/　RECONCILIATION</span></div>
<div class="columns"><div class="copy"><img src="assets/edition-council.webp" alt="复核资料的场景插画">
<h2>先把分母对齐</h2><p>分项毛利率按各自净销售额加权。右侧按原报表复算，选择一个财年即可恢复当年收入结构。</p></div>
<div class="copy"><div class="micro">产品毛利 ＋ 服务毛利　/　百万美元</div>
<div class="arithmetic" id="arithmetic"></div>
<div class="scenarios">${apple.map(d=>`<button type="button" class="scenario" value="${d.year}"><span>FY ${d.year}</span><strong id="scenario${d.year}"></strong></button>`).join("")}</div>
<p id="assumptions"></p><p class="micro">原始金额取自合并利润表和毛利表。结果分别取整时可能相差一个单位。</p></div></div>
${end("02　/　Apple Inc. 2024 Form 10-K　·　Item 7 &amp; 8","#opening","调整权重 ↑")}
</section>`,
  css: `
body .forecast{--ground:#002b22;--ink-on:#f6f7e8;--hot:#d3ff82}
.forecast .glass{position:absolute;top:0;left:0;width:65%;height:100%;z-index:-2;object-fit:cover;object-position:center 60%}
.forecast:before{position:absolute;inset:0;z-index:-1;content:"";background:linear-gradient(90deg,#002419ef 0%,#00261ca0 38%,#002c22ee 64%),linear-gradient(0deg,#001f19ce,transparent 55%)}
body .forecast .columns{grid-template-columns:4fr 5fr;gap:6vw}
body .forecast h1{font:650 3.38vw/1.22 "Noto Serif CJK SC",serif}
.forecast .money{font:400 8.8vw/.96 "Nimbus Roman","Liberation Serif",serif;color:#d7ff83;letter-spacing:-.055em;margin-top:.4vw}
body .forecast .copy{gap:1.24vw}
.forecast .bill{background:#f9f8ee;color:#003e31;padding:2.1vw 2.7vw;display:grid;gap:.83vw;border-top:.56vw solid #dbff83}
body .forecast .bill .key{border-color:#87a392;padding-top:1vw}
body .forecast .bill .key strong{font:600 2.55vw/1.1 "Noto Serif CJK SC",serif}
body .forecast #returns{aspect-ratio:640/288;height:auto}
.forecast .dual{font:500 1.14vw "Noto Sans CJK SC";display:flex;gap:1.9vw;padding-bottom:1vw;border-bottom:1px solid #99b4a5}
.forecast .dual span:before{content:"";display:inline-block;background:#075c47;width:.67em;height:.67em;margin-right:.5em}
.forecast .dual span+span:before{background:#cb541d}
body .forecast button#baseline{border:0;border-bottom:1px solid;font-size:1.13vw;justify-self:end;padding:0;min-height:1.7em}
body .forecast button#baseline:hover{background:#003e31;color:#fff}
body .ledger{--ground:#faf9f1;--ink-on:#003e31}
body .ledger .columns{grid-template-columns: 1.05fr 1fr}
.ledger img{width:100%;aspect-ratio:2.25;object-fit:cover;object-position:center 34%}
.ledger .arithmetic{font:600 2.2vw/1.2 "Liberation Mono",monospace;letter-spacing:-.05em}
body .ledger .scenario{width:100%;border:0;border-top:1px solid currentColor;justify-content:space-between;padding:.84vw 1.2vw;font-size:1.4vw}
.ledger .scenario strong{font:500 2.64vw "Nimbus Roman",serif}
@media(max-width:880px){body .forecast h1{font-size:32px}body .forecast .copy{gap:14px}.forecast .money{font-size:clamp(58px,16vw,82px)}
.forecast .glass{width:100%}.forecast .bill{padding:19px;gap:10px}body .forecast .bill .key strong,.ledger .scenario strong{font-size:24px}
body .forecast .dual,body .forecast button#baseline{font-size:13px}
.ledger .arithmetic{font-size:22px}body .ledger .scenario{font-size:16px;padding:12px}}
`,

  run({ $, $$, group, set, canvas, draw }, rows) {
    const fmt = v=>Math.round(v).toLocaleString("en-US");
    const pct = v=>(v*100).toFixed(1)+"%";
    const year=$("#weekly"), share=$("#mins");
    year.min=rows[0].year; year.max=rows.at(-1).year; year.value=year.max;
    let basis=0, mix=0, productRate=0, serviceRate=0;
    const rate = v=>(1-v)*productRate+v*serviceRate;
    canvas("#returns",640,288,(c,time)=>{
      const x=v=>70+526*v, y=v=>229-v*205;
      c.font="20px sans-serif";c.fillStyle="#164737";
      for(let i=0;i<=4;i++){
        const v=i/4;
        c.strokeStyle="#c4d4ca";c.beginPath();c.moveTo(x(0),y(v));c.lineTo(x(1),y(v));c.stroke();
        c.textAlign="right";c.fillText(i*25+"%",55,y(v)+6);
        c.textAlign="center";c.fillText(i*25+"%",x(v),264);
      }
      c.lineWidth=5; c.strokeStyle="#08614b"; c.beginPath();c.moveTo(x(0),y(rate(0)));c.lineTo(x(1),y(rate(1)));c.stroke();
      c.fillStyle="#bc5623";c.beginPath();c.arc(x(mix),y(rate(mix)),8,0,Math.PI*2);c.fill();
      c.lineWidth=2;c.beginPath();c.arc(x(basis),y(rate(basis)),14+2*Math.sin(time*3),0,Math.PI*2);c.stroke();
      c.textAlign="left";c.fillStyle="#0b4a36";c.fillText("综合毛利率",x(0)+12,50);
      c.textAlign="right";c.fillText("服务占比",x(1),212);
    });
    function update(reset){
      const d=rows.find(r=>r.year===+year.value);
      const sales=d.product+d.service;
      basis=d.service/sales; productRate=d.productGross/d.product; serviceRate=d.serviceGross/d.service;
      if(reset) share.value=(basis*100).toFixed(1);
      mix=reset?basis:+share.value/100;
      set("weeklyValue","FY "+d.year);set("minsValue",pct(mix));
      set("gross",fmt(sales*(1-mix)*productRate));set("cost",fmt(sales*mix*serviceRate));
      set("net",pct(rate(mix)));set("cross",fmt(sales*rate(mix)));
      set("status","综合毛利率　／　"+(reset?"财报复算":"敏感性测算"));
      set("comment",reset?"净销售额 "+fmt(sales)+" 百万美元。拖动服务占比，查看结构变化。":"与年报相比，毛利率变化 "+((rate(mix)-rate(basis))*100).toFixed(2)+" 个百分点。");
      set("arithmetic",fmt(d.productGross)+" + "+fmt(d.serviceGross)+" = "+fmt(d.productGross+d.serviceGross));
      set("assumptions","FY "+d.year+" 披露净销售额中，产品 "+fmt(d.product)+"，服务 "+fmt(d.service)+"。");
      group(".scenario",d.year);draw();
    }
    for(const r of rows)set("scenario"+r.year,pct((r.productGross+r.serviceGross)/(r.product+r.service)));
    year.oninput=()=>update(true);share.oninput=()=>update(false);
    $("#baseline").onclick=()=>update(true);
    $$(".scenario").forEach(b=>b.onclick=()=>{year.value=b.value;update(true)});
    update(true);
  }
};
