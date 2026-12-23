import { audioModel } from "../../../shared/publication-data.js";
import { mast, end, range } from "./frame.js";
export const audio = {
  id:"style-observatory",style:"observatory",name:"Web Audio · 帧时钟",english:"Audio clock",
  order:56,audience:"音频工程师、开发者和测试团队",features:["采样率扫描","量子对照","帧时间换算"],
  description:"切换采样率，对照 128 帧和 256 帧的音频时长。逐帧移动游标，查看双声道采样值和时间。",
  title:"一帧有多长？", draft:"采样帧与时间", chapter:"渲染量子",detail:"逐帧复核",
  guide:"注明规范版本，保留帧编号与 Hz。更换采样率列表后更新横轴和量纲。外设延迟需要单独实测。",
  evidence:"固定参照 W3C 2021 年 6 月 17 日发布的 Web Audio API 1.0。每个渲染量子为 128 个采样帧。图表值按帧数和输入采样率推导，未测量读者的设备或浏览器。\n\n- [W3C · Web Audio API 1.0，§1.2.2、§2.4 与 §3](https://www.w3.org/TR/2021/REC-webaudio-20210617/)",
  data:audioModel,
  html:title=>`
<header class="stage sound" id="opening" data-edition-cover data-vn-page="sound" data-vn-title="渲染量子">
 ${mast("WEB AUDIO　/　01")}
 <div class="columns">
  <div class="copy">
    <h1>${title}</h1>
    <p>调节采样率。一个渲染量子始终是 128 帧，它覆盖的音频有多长？</p>
    <div><div class="micro">单个量子的时长</div><strong id="gain" aria-live="polite">2.667</strong><i> ms</i></div>
    ${range("load","采样率",3,0,4,1)}
  </div>
  <figure class="scope">
    <div class="micro">A　/　128 帧 <b id="batchTime"></b></div>
    <canvas id="batchWave" aria-label="一个渲染量子的时长"></canvas>
    <div class="micro">B　/　256 帧 <b id="streamTime"></b></div>
    <canvas id="streamWave" aria-label="两个渲染量子的时长"></canvas>
    <figcaption>相同横轴　/　0 – 12 ms　　竖线标出量子边界</figcaption>
  </figure>
 </div>
 ${end("W3C Web Audio API 1.0　/　按帧推算，未测量设备延迟。","#detail","逐帧复核 ↓")}
</header>
<section class="spread handoff" id="detail" data-edition-body data-vn-page="handoff" data-vn-title="逐帧复核">
 <div class="folio-top"><b>VibeNotes</b><span>FRAME INDEX　/　02</span></div>
 <div class="columns">
  <figure>
    <div class="speaker"><img src="assets/edition-acoustic.webp" alt="声音设备概念图"><strong id="tasks">48 kHz</strong></div>
    <h2>声道数翻倍呢？</h2>
    <figcaption>切换单声道和双声道。每帧里的采样值个数变了，同样帧数的音频时长保持不变。</figcaption>
  </figure>
  <div class="copy">
   <div class="switches"><button type="button" value="1" data-isolate>单声道</button><button type="button" value="2" data-isolate>双声道</button></div>
   <canvas id="route" aria-label="两个量子的帧位置与声道对照"></canvas>
   ${range("moment","累计帧数",128,0,256)}
   <p id="decision" aria-live="polite"></p>
   <div class="switches"><button id="late" type="button">128 帧</button><button id="fresh" type="button">256 帧</button></div>
  </div>
 </div>
 ${end("时长（毫秒）＝ 1,000 × 帧数 ÷ 每秒采样帧数","#opening","切换采样率 ↑")}
</section>`,
  css: `
body .stage.sound{--ground:#071a24;--ink-on:#e4fbff;--hot:#77e7ee;background:radial-gradient(ellipse at 76% 56%,#113f48,transparent 69%),var(--ground)}
body .sound .columns{grid-template-columns:32% 1fr;gap:6.7vw}
body .sound h1{font-weight:600;font-size:4.8vw}
.sound #gain,.sound i{color:var(--hot);font:500 7.7vw/.98 "Liberation Sans",sans-serif;letter-spacing:-.08em}
.sound i{font-size:3.6vw;letter-spacing:-.03em}
.sound .scope{display:grid;grid-template-rows:auto 12vw auto 12vw auto;gap:1.1vw}
.sound .scope .micro{font-size:1.28vw;display:flex;align-items:center;justify-content:space-between;border-top:1px solid #89abb244;padding-top:.62em}
.sound .scope b{font:600 1.45em/1 monospace;color:#ff9965}
.sound .scope .micro:nth-child(3) b{color:#87e9ed}
.sound .scope figcaption{font-size:.8em;color:#b6d6db}
body .spread.handoff{--ground:#e1eaeb;--ink-on:#0c2b34;--hot:#006874}
body .handoff .columns{grid-template-columns:46% 1fr;gap:6vw}
body .handoff h2{font-size:3.7vw;margin-top:1.4vw}
.speaker{position:relative;overflow:hidden;height:24.5vw;background:#0f2a34}
.speaker img{height:100%;width:100%;object-fit:cover}
.speaker strong{position:absolute;bottom:-.055em;left:.075em;color:#e1eaeb;font:700 7vw/1 "Liberation Sans",sans-serif;letter-spacing:-.09em;text-shadow:0 0 1.7vw #02141c}
body .handoff #route{height:13vw}
body .handoff #decision{min-height:3.34em}
@media(max-width:880px){
 body .sound h1{font-size:11vw}.sound #gain{font-size:19vw}.sound i{font-size:7vw}
 .sound .scope{grid-template-rows:auto 22vw auto 22vw auto;gap:14px}
 .sound .scope .micro{font-size:14px}.speaker{height:50vw}.speaker strong{font-size:19vw}
 body .handoff h2{font-size:8vw;margin-top:15px}
 body .handoff #route{height:29vw}
}
`,

  run({$, $$, set, canvas, group, draw}, m) {
    const picker=$("#load"),cursor=$("#moment");
    picker.max=m.rates.length-1;
    let channels=1;
    const rate=()=>m.rates[+picker.value];
    const duration=frames=>1000*frames/rate();
    const pretty=frames=>duration(frames).toFixed(3)+" ms";
    for(const [k,id] of ["batch","stream"].entries()){
      canvas("#"+id+"Wave",690,150,(c,t)=>{
        const n=(k+1)*m.frames,width=duration(n)*54;
        c.font="18px monospace";c.textAlign="center";c.fillStyle="#b2ccc9";
        for(let i=0;i<=12;i+=2){
          c.fillText(i+"",20+54*i,139);
          c.fillRect(20+54*i,104,1,9);
        }
        c.fillStyle="#56767b";c.fillRect(20,105,648,1);
        c.fillStyle=k?"#86eaea":"#ff9c64";
        c.fillRect(20,25,width,62);
        c.fillStyle="#0c2e38";
        if(k)c.fillRect(20+width/2,18,3,78);
        for(let j=0;j<=n;j+=8)c.fillRect(20+width*j/n,65,1,22);
        c.fillStyle="white";c.fillRect(20+width,13,2,84);
        c.globalAlpha=.4;c.fillRect(20+width*((t*.35)%1),24,3,65);
      });
    }
    const redraw=canvas("#route",660,188,(c)=>{
      const x=+cursor.value/256*628+16;
      c.font="21px sans-serif";c.textAlign="center";c.fillStyle="#173c46";
      for(let k=0;k<channels;k++){
        c.fillStyle="#aec8c6";c.fillRect(16,15+k*56,628,45);
        c.fillStyle=k?"#a84416":"#075b67";c.fillRect(16,15+k*56,x-16,45);
        c.fillStyle="#e1eaeb";for(let i=1;i<64;i++) c.fillRect(16+628*i/64,15+k*56,1,45);
      }
      c.fillStyle="#143e42";c.fillRect(x-1,4,3,132);c.fillText("128",330,174);
      c.fillText("0",16,174);c.fillText("256",627,174);
    },false);
    function update(){
      set("tasks",rate()/1000+" kHz");set("loadValue",rate()/1000+" kHz");
      picker.setAttribute("aria-valuetext",rate()+" Hz");
      set("batchTime",pretty(m.frames));set("streamTime",pretty(2*m.frames));
      set("gain",duration(m.frames).toFixed(3));
      set("momentValue",cursor.value+" 帧");
      set("decision",cursor.value+" 帧 × "+channels+" 声道，共 "+(+cursor.value*channels)+" 个采样值。音频时长为 "+pretty(+cursor.value)+"。");
      group("[data-isolate]",channels);redraw();draw();
    }
    $$("[data-isolate]").forEach(b=>b.onclick=()=>{channels=+b.value;update()});
    $("#late").onclick=()=>{cursor.value=m.frames;update()};
    $("#fresh").onclick=()=>{cursor.value=m.frames*2;update()};
    cursor.oninput=picker.oninput=update;update();
  }
};
