import {mast,end} from "./frame.js";
export const product={
  id:"tpl-interactive",style:"kinetic",name:"更新说明 · 版本核对",english:"Release notes",order:55,
  audience:"产品作者、编辑与交付团队",features:["目录切换","占比复核","版本对照"],
  description:"切换本次扩充前后的内置模板目录，查看新增的八张海报如何改变 PDF 数量、总数与占比。",
  title:"八张新海报",draft:"对照两次目录",chapter:"目录变动",detail:"两版校样",
  guide:"准备两份可追溯的目录，校对总数与子集。切换目录时同时更新总数、份额与摘要。保持键盘和触屏均可操作。",
  evidence:"以本次更新前后的内置模板目录为依据。更新前 PDF、PPTX、HTML 分别为 25、14、10 套，海报 8 套。更新后分别为 33、14、10 套，海报 16 套。海报已计入 PDF，排除归档和个人模板。工作台截自隔离的本地服务。\n\n- shared/library-taxonomy.js\n- scripts/check.js\n- scripts/foundation/product-screen.js",
  data:[{total:49,pdf:25,posters:8},{total:57,pdf:33,posters:16}],
  html:title=>`
<header class="stage proofs" data-edition-cover data-vn-page="task" id="opening" data-vn-title="目录变动">
${mast("PRODUCT DOCUMENTATION  /  01")}
<div class="columns">
 <div class="copy"><h1>${title}</h1>
  <p>海报从 8 张增加到 16 张。<br>切换目录，看看分母也发生了什么变化。</p>
  <div class="proofPhoto"><img src="assets/edition-proofdesk.webp" alt="蓝色桌面上的校样和笔，装饰图"><i>Proof.</i></div>
 </div>
 <div class="marks">
  <div class="proofLine"><b id="percentage">16.3%</b><span id="ratio">8 / 49</span></div>
  <div class="dotProof">
    <canvas id="proofGrid" aria-label="每个点代表一份内置模板，实心为海报，空心为其余模板。"></canvas>
    <button aria-label="切换本次更新前后的模板目录" aria-pressed="false" type="button" id="toggleDot"></button>
  </div>
  <div class="micro proofKey"><span>● 海报　○ 其余模板</span><span id="rowStatus" aria-live="polite">更新前</span></div>
  <div class="switches"><button id="change" type="button">加入八张海报</button><a href="#detail">查看校样 ↓</a></div>
 </div>
</div>
${end("在架内置模板　/　操作只在本页生效","#detail","核对两版 ↓")}
</header>
<section class="spread compare" id="detail" data-edition-body data-vn-page="check" data-vn-title="两版校样">
 <div class="folio-top"><b>VibeNotes</b><span>RELEASE NOTES　/　02</span></div>
 <div class="columns">
  <figure><div class="proofNumber"><span id="number">49</span></div>
   <img src="assets/studio-release-screen.png" alt="VibeNotes 桌面工作台中的模板库更新说明">
   <figcaption>工作台实景　/　图中为更新后的 57 套模板说明，切换只改变校对表。</figcaption>
  </figure>
  <div class="copy">
   <h2>海报计入哪一栏？</h2>
   <div class="switches"><button value="old" data-rev type="button">更新前</button><button value="new" data-rev type="button">更新后</button></div>
   <dl aria-live="polite"><div><dt>PDF</dt><dd id="cell"></dd></div><div><dt>摘要</dt><dd id="sentence"></dd></div><div><dt>图注</dt><dd id="caption"></dd></div></dl>
   <p id="difference"></p>
  </div>
 </div>
 ${end("PPTX 保持 14 套。HTML 保持 10 套。","#opening","回到图表 ↑")}
</section>`,
  css: `
body .stage.proofs{--ground:#102fb2;--ink-on:#fffcf2}
body .proofs .columns{grid-template-columns:44% 1fr;gap:6vw}
body .proofs h1{font-size:6vw;letter-spacing:-.075em}
.proofPhoto{position:relative;height:19.3vw;overflow:hidden;margin-right:-1.4vw}
.proofPhoto img{width:100%;height:100%;object-fit:cover;object-position:50% 58%}
.proofPhoto i{position:absolute;bottom:-.09em;left:.1em;color:white;font:italic 9vw/.98 "Liberation Serif",serif;letter-spacing:-.07em;text-shadow:0 .02em .2em #070e425e}
.marks{display:grid;gap:1vw}
.proofLine,.proofKey{display:flex;align-items:baseline;justify-content:space-between}
.proofLine b{font:700 6.1vw/.98 'Liberation Sans',sans-serif;letter-spacing:-.075em}
.proofLine span{font:600 1.65vw/1 'Liberation Mono',monospace}
.dotProof{position:relative;aspect-ratio:2/1}
body .proofs #toggleDot{position:absolute;top:85%;left:32.5%;width:5.4%;height:auto;min-height:0;padding:0;aspect-ratio:1;transform:translate(-50%,-50%);border:2px solid #ff9476;border-radius:50%;background:transparent}
body .proofs #toggleDot:hover{box-shadow:0 0 0 2px white}
body .proofs #change{background:#fff9eb;color:#102fb2;border-color:transparent}
body .proofs #change:hover{background:#ffc4ab}
body .spread.compare{--ground:#f2f1ea;--ink-on:#122ca3}
body .compare .columns{grid-template-columns:55% 1fr}
.proofNumber{font:700 8vw/.82 "Liberation Sans",sans-serif;letter-spacing:-.09em;position:relative;margin-bottom:-.03em}
body .compare img{width:100%;box-shadow:0 1vw 2vw #41415c22}
body .compare dl{margin:0}
.compare dl div{display:grid;grid-template-columns:4em 1fr;padding:.58em 0;border-top:1px solid var(--hair)}
.compare dl div:last-child{border-bottom:1px solid var(--hair)}
.compare dd{margin:0;font-weight:700}
body .compare #difference{font-size:.95em;color:#262b43}
@media(max-width:880px){
 body .proofs h1{font-size:11vw}.proofPhoto{margin:0;height:40vw}.proofPhoto i{font-size:19vw}
 .proofLine b{font-size:13vw}.proofLine span{font-size:4vw}.marks{gap:14px}
 .proofNumber{font-size:15vw}.compare dl div{grid-template-columns:3em 1fr}
}
`,

  run({$, $$, set, draw, canvas, group},model){
    const dot=$("#toggleDot");
    const cols=Math.ceil(Math.sqrt(Math.max(...model.map(x=>x.total))*2)),rows=Math.ceil(model[1].total/cols);
    let index=0;
    function update(next) {
      index=next;
      const {pdf,posters,total}=model[index],pct=(100*posters/total).toFixed(1)+"%";
      const label=index?"更新后":"更新前";
      set("percentage",pct);set("ratio",posters+" / "+total);set("rowStatus",label);
      set("change",index?"切回原目录":"加入八张海报");
      set("cell",pdf+" 套，含 "+posters+" 款海报");
      set("sentence","内置模板共 "+total+" 套。");
      set("caption",label+"　海报占比 "+pct);
      set("difference",index?"海报计入 PDF。33 ＋ 14 ＋ 10 ＝ 57，不再单独相加。":"原目录有 8 款海报。25 ＋ 14 ＋ 10 ＝ 49。");
      set("number",total);group("[data-rev]",index?"new":"old");
      dot.setAttribute("aria-pressed",String(!!index));
      dot.style.left=(model[0].posters%cols+.5)*100/cols+"%";
      dot.style.top=(Math.floor(model[0].posters/cols)+.5)*100/rows+"%";
      dot.style.width=109/cols+"%";draw()
    }
    dot.onclick=$("#change").onclick=()=>update(1-index);
    $$("[data-rev]").forEach(b=>b.onclick=()=>update(+(b.value==="new")));
    canvas("#proofGrid",880,440,(ctx,t,w,h)=>{
      const {total,posters}=model[index];
      const cw=w/cols,rh=h/rows,r=Math.min(cw,rh)*.28;
      for(let i=0;i<total;i++){
        const x=(i%cols+.5)*cw,y=(Math.floor(i/cols)+.5)*rh;
        const selected=i===model[0].posters;
        ctx.strokeStyle=ctx.fillStyle=(index&&i>=model[0].posters&&i<posters)?"#ff9476":"#f8f6ec";
        ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
        i<posters?ctx.fill():ctx.stroke();
        if(selected){ctx.strokeStyle="#ff9476";ctx.beginPath();ctx.arc(x,y,r*(1.5+.18*Math.cos(t*4)),0,Math.PI*2);ctx.stroke()}
      }
    });
    update(0);
  },
};
