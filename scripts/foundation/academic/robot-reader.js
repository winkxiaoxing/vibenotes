// Preserve the supplied reader and its figure sources. The teaching signal is
// deliberately separate from the camera frames and the ablation counts.
const fieldStyle = `
:root{--bg:#fff;--ink:#0c3039;--water:#00675f;--accent:#ae4325;--hair:#bbc9c9}
h1,h2{font-family:var(--serif);font-weight:800;letter-spacing:-.04em}
.brand{letter-spacing:-.035em;color:var(--ink)}
.hero{grid-template-columns:minmax(0, .73fr) minmax(0,1.27fr);gap:4.5%;margin:3.3% 0 3.5%}
.hero h1{font-size:clamp(2rem,4.22vw,3.43rem)}
.hero h1 em{font-size:.68em;margin-top:12px;letter-spacing:-.035em}
.hero p{font-size:1rem;line-height:1.83}
.hero .small,.run{font-weight:600;letter-spacing:.055em}
.filmstrip .switch{margin-bottom:12px}
.filmstrip .switch>span{font:italic bold 18px var(--serif);margin-right:auto;color:var(--water)}
.film{position:relative}
.film img{width:100%}
.film:after{position:absolute;display:block;content:"";inset:0 0 auto 0;top:var(--row,0%);height:33.333%;box-sizing:border-box;border:3px solid #ffba50;box-shadow:inset 0 0 0 1px #38210644;pointer-events:none}
.filmstrip figcaption{font-size:.85rem;min-height:3.25em}
.filmstrip figcaption b{color:var(--ink)}
@media screen{#system{width:100%;padding:0}#system>header{width:100%;padding:30px max(4.5vw,50vw - 595px);max-width:none;margin:0}#system+section{border-top:2px solid var(--ink)}}
.feature article+article{padding-left:22px;border-left:1px solid var(--hair)}
.feature h3{font-size:1.1rem}
.feature h3 b{font-style:normal;color:var(--water);font-size:1.28em}
.feature{border-top:2px solid var(--ink);gap:22px}
.choices{display:flex;gap:18px;align-items:baseline;justify-content:space-between;flex-wrap:wrap;margin-bottom:18px}
.choices .switch{margin-bottom:0;flex:auto}
#ablation [data-reading]{box-shadow:inset 0 -2.5px currentColor;font-weight:700}
.score[data-current]{background:#ebf4f2}
#contrast{font-size:1rem;color:var(--ink)}
#difference>*{border-top:1px solid var(--ink);font-weight:700;color:var(--water);background:#f1f6f5}
#sensitivity{margin-top:11px;color:var(--soft);font-size:.86rem;line-height:1.63}
#phase-share td{color:var(--water);font-variant-numeric:tabular-nums;font-weight:650}
#timing .lab td{padding-block:7px}
@media print{#results .score,#results :is(td,th){padding-block:8px}#results .statement{margin-top:12px;padding-block:8px}#results #sensitivity{font-size:12px}}
#ratio{white-space:nowrap;font:italic bold 1.4em var(--serif);color:var(--accent)}
#teaching{margin-top:25px;border-top:1px solid var(--hair);padding:12px 0 0}
#teaching summary{cursor:pointer;font-weight:600;color:var(--water)}
#phase{margin:16px auto 0;width:min(100%,780px)}
#phase figcaption{font-size:.89rem;color:var(--soft)}
@media screen and (max-width:970px){.choices{gap:10px}.choices .switch button{padding-inline:9px}}
@media screen and (max-width:820px){
.hero{grid-template-columns:minmax(0,1fr);margin:28px 0;gap:24px}
.hero h1{font-size:clamp(2rem,6.3vw,3.3rem)}
.feature article+article{padding:10px 0 0;border-top:1px solid var(--hair);border-left:0}
.filmstrip .switch>span{font-size:14px}
.filmstrip .switch button{padding-inline:6px}
}
@media screen and (max-width:400px){.brand span{display:block;margin:9px 0 0;padding:0;border:0}nav{gap:7px;font-size:13px}.choices .switch button{padding-inline:5px}}
@media print{#system>header{display:contents}#system .hero{grid-template-columns:.73fr 1.27fr;gap:30px}#teaching{display:none}.filmstrip .switch{display:none}.hero{margin-block:10px}.hero h1{font-size:46px}.hero p{line-height:1.6}.feature h3{font-size:15px}.filmstrip figcaption{font-size:12px}}
`;
const filmstrip = `<figure class="filmstrip">
<div class="switch" role="group" aria-label="选取 π₀ 任务序列"><span>π₀　/　Fig. 8</span><button data-task="0" aria-pressed="true">清桌</button><button data-task="1" aria-pressed="false">摆桌</button><button data-task="2" aria-pressed="false">装袋</button></div>
<div class="film" id="film"><img src="assets/pi0-original-language-guided-filmstrip-compressed.jpg" alt="π₀ 语言指令实验的三个任务，每行从左向右展示一次操作过程"></div>
<figcaption><b>图 01　语言指令下的双臂操作。</b><span id="frame-note" aria-live="polite">第一行先将餐具放进收纳箱，再将垃圾分类。横向是同一任务的连续画面。</span></figcaption>
</figure>`;
const tasks = `toggle("task",key=>{
    get("film").style.setProperty("--row",(Number(key)*100/3)+"%");
    get("frame-note").textContent=[
      "第一行，机械臂把餐具和垃圾分送到不同的容器。横向展示同一任务的连续画面。",
      "第二行，机械臂从箱中取出餐具，在桌面摆放。各帧记录摆桌过程，不能当成独立试次。",
      "第三行，机械臂将物品放入购物袋。图中仅展示操作过程，按指令完成任务的评分见原文图 9。"
    ][Number(key)];
  });
  `;
const compare = `const conditions=["未见杯 2","房间 3","左手定量"],full=scores("full");
  const criteria=["洗杯任务，按整项完成评分","倒水任务，按整项完成评分","左手倒至三分之一，只评估水量"];
  let reference="scratch",selected=1;
  function compare(){
    const id=reference, baseline=scores(id),name=get(id).cells[0].textContent;
    get("baseline").textContent=name;
    for(const row of get("ablation").rows){
      row.toggleAttribute("data-highlight",row.id===id);
      for(const cell of row.cells)cell.toggleAttribute("data-reading",cell.cellIndex===selected+1&&(!row.id||row.id===id||row.id==="full"));
    }`;
const finding = `const delta=full[selected]-baseline[selected],abs=Math.abs(delta);
    get("contrast").textContent=criteria[selected]+"。完整模型成功 "+full[selected]+" 次，"+name+"成功 "+baseline[selected]+" 次。"+
      (delta?"相差 "+abs+" 次，折合 "+(abs*12.5)+" 个百分点。":"这组结果持平。单看这一列，无法判断模型规模对成功率的影响。");
    full.forEach((n,j)=>{
      const change=(n-baseline[j])*12.5;
      get("difference").cells[j+1].textContent=(change>0?"+":"")+change.toFixed(1);
    });
    function leaveOne(k){
      const x=Math.max(0,k-1),y=Math.min(k,7);
      return x===y?x+" / 7":x+" / 7 或 "+y+" / 7";
    }
    get("sensitivity").textContent=conditions[selected]+" 若少计一次，完整模型为 "+leaveOne(full[selected])+"，"+name+"为 "+leaveOne(baseline[selected])+"。仅作敏感性分析。";
  }
  toggle("model",id=>{reference=id;compare()});
  toggle("condition",key=>{selected=Number(key);compare()});
  function updateRatio(){
    const total=parseInt(get("latency").textContent,10);
    const period=parseInt(get("interval").textContent,10);
    get("ratio").textContent=(Math.round(total*10000/period)/100).toFixed(2)+"%";
    get("ratio-detail").textContent=total+" ms ÷ "+period+" ms。";
    const row=get("phase-share");
    Array.from(row.previousElementSibling.cells).forEach((cell,i)=>{
      const ms=parseInt(cell.textContent,10);
      row.cells[i].textContent=Number.isFinite(ms)?(100*ms/total).toFixed(1)+"%":"—";
    });
  }
  `;

export function robotReader(source) {
  const phase = source.match(/<figure id="phase">[\s\S]*?<\/figure>/)?.[0];
  if (!phase || !source.includes("const delta=full[1]"))
    throw Error("机器人原版的控制器或图版有变化，请核对");
  return (
    source
      .replace("</style>", fieldStyle + "</style>")
      // The host reserves --soft for a surface, not secondary text.
      .replaceAll("--soft", "--robot-label")
      .replace(
        "机器人策略研究版 · RDT-1B 与 π₀",
        "指令如何变成双臂动作 · RDT-1B 与 π₀",
      )
      .replace("动作与相位", "双臂操作的三组任务")
      .replace(
        "VibeNotes<span>机器人策略研究版",
        "Robot Learning<span>双臂操作成果展",
      )
      .replace("ROBOTICS　·　FIELD STUDY", "BIMANUAL MANIPULATION")
      .replace(
        "一条指令，</span><span>两种动作策略",
        "一句指令，</span><span>双臂如何配合？",
      )
      .replace(
        /给机器人一句.*?<\/p>/,
        "RDT-1B 的倒水任务同时限定用哪只手、倒多少水。π₀ 的清桌任务则要求把餐具和垃圾分开。模型如何把这些约束转成一串连续动作？</p>",
      )
      .replace(phase, filmstrip)
      .replace(
        /(<table id="ablation">[\s\S]*?)(<\/table>)/,
        '$1<tfoot><tr id="difference"><th scope="row">差值 (pp)</th><td></td><td></td><td></td></tr></tfoot>$2',
      )
      .replace(
        /(<p class="finding" id="contrast".*?<\/p>)/,
        '$1<p id="sensitivity"></p>',
      )
      .replace(
        "对照数据均为论文报告值。",
        "末行按完整模型减去所选对照，pp 表示百分点。",
      )
      .replace(
        /(<td id="network">.*?<\/tr>)/,
        '$1<tr id="phase-share" aria-label="各项占单次推理时长的比重"><td></td><td></td><td></td><td></td></tr>',
      )
      .replace(
        "动作前向一栏包含十次更新。使用 RTX 4090 时，本机三项合计为 73 ms。异机多出 13 ms 通信，合计为 86 ms。",
        "末行按当前推理总时长计算占比。RTX 4090 的十次动作前向合计 27 ms，平均每次 2.7 ms。异机的 13 ms 通信占其总时长的 15.1%。",
      )
      .replace(
        '<header class="mast">',
        '<header data-edition-cover><div class="mast">',
      )
      .replace("</header>", "</div>")
      .replace('<footer class="cf">', '<div class="cf">')
      .replace("</footer>", "</div></header>")
      .replace("<b>Q</b>怎样比较？", "<b>C</b>比较的边界")
      .replace(
        "Liu 等，RDT-1B，图 3　／　Black 等，π₀，图 3",
        "Liu 等，RDT-1B，表 1　／　Black 等，π₀，图 8–9",
      )
      .replace(
        /切换模型，.*?。/,
        "选取对照和判据，表中对应的两项读数会同时标出。",
      )
      .replace(
        /(<div class="switch" [^>]*选择 RDT 对照模型.*?<\/div>)/,
        `<div class="choices">$1
<div class="switch" role="group" aria-label="比较哪一列"><span>判据</span><button data-condition="0" aria-pressed="false">未见杯 2</button><button data-condition="1" aria-pressed="true">房间 3</button><button data-condition="2" aria-pressed="false">左手定量</button></div></div>`,
      )
      .replace(
        "73 毫秒做一次推理，半秒才换一段动作",
        "推理耗时与重规划间隔有多大差距？",
      )
      .replace(
        /<strong>重算间隔由什么决定？.*?<\/p>/,
        `<strong>推理耗时占动作窗口的比例　<output id="ratio" aria-live="polite">14.60%</output></strong><p><span id="ratio-detail">73 ms ÷ 500 ms。</span>50 Hz 下执行 25 步，20 Hz 的 UR5e 和 Franka 执行 16 步。这里把论文报告的耗时与动作窗口相除，未测量执行重叠或排队时间，无法据此推断设备利用率。</p>`,
      )
      .replaceAll("表 1。柱长", "表 I。柱长")
      .replace("回到量杯和机器，复核结论的边界", "两种水位，两个独立的判据")
      .replace(
        /看到一个成功率.*?<\/p>/,
        "量杯图里，左手倒到三分之一成功 8 次，右手倒到三分之二成功 6 次。手别和目标水位同时改变，这两次的差距不能单独归因于惯用手。</p>",
      )
      .replace(
        "相位演示、次数换算及文字解读由本研究版整理",
        "次数换算、动作窗口比值和图注由本研究版整理",
      )
      .replace(
        '<footer class="cf"><span>VibeNotes',
        () => `<details id="teaching"><summary>补充演示　·　双臂相位差的数学示意（模拟信号）</summary>${phase.replace("图 01　相位实验。", "附图　合成信号，未采集机器人轨迹。")}</details>
<footer class="cf"><span>VibeNotes`,
      )
      .replace('toggle("arch",', tasks + 'toggle("arch",')
      .replace(
        /const conditions=\[.*?[\s\S]*?(?=\n    const entries=full)/,
        compare,
      )
      .replace(
        'line.className="score";',
        'line.className="score";line.toggleAttribute("data-current",j===selected);',
      )
      .replace(
        'diff?"多成功 "+diff+" 次"',
        'diff?(diff>0?"多成功 ":"少成功 ")+Math.abs(diff)+" 次"',
      )
      .replace(/const delta=full\[1\][\s\S]*?(?=toggle\("deploy")/, finding)
      .replace("hidden=!remote;", "hidden=!remote;updateRatio();")
      .replace(
        'get("period").textContent',
        'updateRatio();get("period").textContent',
      )
  );
}
