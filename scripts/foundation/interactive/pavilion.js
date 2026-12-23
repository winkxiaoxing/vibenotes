import { rotunda } from "../../../shared/publication-data.js";
import { mast, end, range } from "./frame.js";
export const pavilion = {
  id: "studio-space",style:"folio",name:"万神殿 · 旋转剖切模型",english:"Pantheon section",
  order:54, audience:"建筑史与空间设计团队",features:["轴测旋转","穹顶分解","仰视与剖面"],
  title:"罗马万神殿",draft:"圆厅的高径比",chapter:"圆厅分解",detail:"仰视与剖面",
  description:"旋转剖开的圆厅，升起穹顶，观察内切球。切换仰视和剖面读懂五圈凹格与圆形天眼。",
  guide:"模型以米为单位。按公开资料填写内径、天眼、环带及分格。剖面和仰视图须同步改绘。模型表达几何关系，不可用于施工。",
  evidence:"按罗马市旅游局的导览取圆厅内径和室内总高 43.44 米、天眼直径约 9 米。五圈凹格，每圈 28 格。轴测模型移去四分之一外壳以观察内切球，分格、起拱与墙体仅为几何分析。\n\n- [Turismo Roma · Mysterious Rome，Pantheon 段](https://www.turismoroma.it/en/itineraries/mysterious-rome)\n- [意大利文化部 · 罗马万神殿](https://direzionemuseiroma.cultura.gov.it/pantheon/)",
  data:rotunda,
  html:title=>`<header class="stage pavilion" data-edition-cover data-vn-page="model" data-vn-title="圆厅分解" id="opening">
  ${mast("PANTHEON  /  AXONOMETRIC")}
  <div class="columns">
    <div class="copy">
      <div class="micro">A01　　/　　ROMA</div><h1>${title}</h1>
      <p>旋转剖开的圆厅。合上穹顶，观察内切球如何贴住地坪。</p>
      <div class="area">43.44<span>m</span></div>
      ${range("azimuth","旋转视角",32,-180,180,1,"°")}
      ${range("roof","穹顶分解",73,0,100,1,"%")}
      <div class="switches"><button type="button" id="route" aria-pressed="true">内切球</button><button id="homeModel" type="button">回到初始</button></div>
    </div>
    <div class="drawing">
       <canvas id="model3d" aria-label="可拖动的万神殿圆厅几何剖面。键盘可通过旋转滑块调整角度。"></canvas>
       <div class="micro">←　拖动旋转　→　　　　内径与总高之比　1 ∶ 1</div>
    </div>
  </div>
  ${end("01　/　内轮廓示意　　省略四分之一圆壳以露出内部","#detail","看仰视图与剖面 ↓")}
  </header>
  <section class="spread plans" id="detail" data-vn-page="drawing" data-vn-title="仰视与剖面" data-edition-body>
  <div class="folio-top"><b>Pantheon</b><span>02　/　PLAN &amp; SECTION</span></div>
  <div class="columns">
   <div class="copy">
    <div class="switches"><button class="cut" type="button" value="0" aria-pressed="true">A01　仰视</button><button class="cut" type="button" value="1" aria-pressed="false">A02　剖面</button></div>
    <figure id="floor"><img src="assets/studio-rotunda.svg" alt="穹顶五圈凹格与圆形天眼"><figcaption>图 01　五圈各 28 格。红色圆面标出天眼。</figcaption></figure>
    <figure id="sectionAA" hidden><img src="assets/studio-rotunda-cut.svg" alt="经过天眼的内径剖面"><figcaption>图 02　虚线补出内切球的下半部。</figcaption></figure>
   </div>
   <div class="copy"><img src="assets/studio-rotunda.webp" alt="从圆厅仰望穹顶的艺术插画">
    <h2 id="viewTitle">一百四十格</h2><p id="viewCopy">五圈凹格，每圈 28 格，等分以后每格占约 12.86°。环带宽度为示意。</p></div>
  </div>
  ${end("02　/　Turismo Roma　·　Mysterious Rome　　尺寸取导览口径","#opening","回到轴测 ↑")}
  </section>`,
  css: `
body .pavilion{--ground:#f1ece2;--ink-on:#30291e;--hot:#a23b15;background:radial-gradient(ellipse at 70% 39%,#fffdf6,#e8e2d5)}
body .pavilion .columns{grid-template-columns:1fr 2.28fr;gap:.8vw}
body .pavilion .copy{gap:1vw}
body .pavilion h1,body .plans h2{font:650 3.9vw/1.32 "Noto Serif CJK SC",serif;letter-spacing:-.06em}
.pavilion .area{font:italic 6.4vw/1 "Nimbus Roman","Liberation Serif",serif;color:#a33b17;letter-spacing:-.045em}
.pavilion .area span{font-size:.51em;margin-left:.13em}
.pavilion .drawing{display:grid;grid-template-rows:minmax(0,1fr) auto;align-self:stretch;gap:.35vw}
.pavilion .drawing .micro{text-align:right;color:#903713}
body .pavilion #model3d{cursor:grab;touch-action:pan-y;min-height:0}
body .pavilion #model3d:active{cursor:grabbing}
body .pavilion .switches button,body .plans .switches button{font-size:1.13vw}
body .plans{--ground:#28241f;--ink-on:#fff6df}
body .plans .columns{grid-template-columns:1.33fr 1fr}
body .plans h2{font-size:3vw}body .plans img{width:100%}body .plans .copy>img{max-height:21vw;object-fit:cover}body .plans [hidden]{display:none!important}body .plans figure{margin:0}
body .plans figcaption{color:#f0d29e}
@media(max-width:880px){
 body .plans .copy>img{max-height:none} body .pavilion .drawing{order:-1}body .pavilion #model3d{aspect-ratio:1.45;height:auto}
 body .pavilion .copy{gap:14px}body .pavilion .area{font-size:58px}
 body .pavilion h1,body .plans h2{font-size:34px}
 body .pavilion .switches button,body .plans .switches button{font-size:14px}
}
`,

  run({ $, $$, set, group, canvas, draw }, site) {
    let drag,
      show = true,
      locked = false;
    const angle = $("#azimuth"),
      roof = $("#roof"),
      el = $("#model3d");
    function sync() {
      set("azimuthValue", angle.value + "°");
      set("roofValue", roof.value + "%");
      $("#route").setAttribute("aria-pressed", String(show));
      draw();
    }
    $("#route").onclick = () => {
      show = !show;
      sync();
    };
    $("#homeModel").onclick = () => {
      locked = false;
      angle.value = 32;
      roof.value = 73;
      show = true;
      sync();
    };
    angle.oninput = () => {
      locked = true;
      sync();
    };
    roof.oninput = sync;
    el.onpointerdown = (e) => {
      locked = true;
      drag = [e.clientX, +angle.value];
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!drag) return;
      const degrees = drag[1] + ((e.clientX - drag[0]) * 265) / el.clientWidth;
      angle.value = Math.round((degrees + 900) % 360) - 180;
      sync();
    };
    el.onlostpointercapture =
      el.onpointercancel =
      el.onpointerup =
        () => (drag = null);
    $$(".cut").forEach(
      (b) =>
        (b.onclick = () => {
          const section = b.value === "1";
          group(".cut", b.value);
          $("#sectionAA").hidden = !section;
          $("#floor").hidden = section;
          set("viewTitle", section ? "一比一的高径比" : "一百四十格");
          set("viewCopy", section ? "室内总高与内径相等。按 43.44 米取值，内切球半径为 21.72 米。":"五圈凹格，每圈 28 格，等分以后每格占约 12.86°。环带宽度为示意。");
        }),
    );
    canvas("#model3d",920,620,(c,t)=>{
      const {cos,sin,PI}=Math, r=site.diameter/2;
      const spin=(+angle.value+(locked?0:5*sin(t*.5)))*PI/180;
      const lift=+roof.value*.108;
      const eye=Math.asin(site.oculus/site.diameter);
      const gap=PI/2, arc=PI*2/site.segments;
      const project=(a,rad,z)=>[456+cos(a+spin)*rad*9.8,497+sin(a+spin)*rad*4.1-z*8.9,cos(.43)*sin(a+spin)*rad+sin(.43)*z];
      function path(points,fill,stroke,width=1.35,closed=true){
        c.beginPath();
        for(let i=0;i<points.length;i++){const [x,y]=points[i];i?c.lineTo(x,y):c.moveTo(x,y)}
        if(closed)c.closePath();
        if(fill){c.fillStyle=fill;c.fill()}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
      }
      const around=(rad,z)=>Array.from({length:113},(_,i)=>project(i*PI/56,rad,z));
      const ink="#382f25", rust="#af401d";
      path(around(r,0),"#f7eddb",ink,2);
      for(let i=1;i<6;i++)path(around(i*r/6,0),null,"#c6b9a3",.8);
      for(let j=0;j<site.segments;j++) path([project(0,0,0),project(j*arc,r,0)],null,"#bba88e",.76,false);
      const faces=[];
      function face(p,fill,stroke,w=1.25) {
        faces.push({p,fill,stroke,w,d:p.reduce((a,b)=>a+b[2],0)/p.length});
      }
      // Analytic cylinder and sphere. Separate the shell vertically in metres.
      const sphere=(a,b)=>project(a,r*sin(b),r+r*cos(b)+lift);
      const theta=i=>.42+(PI/2-.48)*i/site.tiers;
      for(let j=0;j<site.segments*.75;j++){
        const a=j*arc+gap, b=a+arc;
        const light=cos(a+spin+1);
        const color=(v,k=.92)=>"hsla(34,39%,"+(v+light*6)+"%,"+k+")";
        face([project(a,r,0),project(b,r,0),project(b,r,r),project(a,r,r)],color(78,.87),ink);
        for(const z of [.08,.74,.94])face([project(a,r,z*r),project(b,r,z*r),project(b,r,(z+.035)*r),project(a,r,(z+.035)*r)],color(57),ink,.9);
        const tile=(u,v,p,q)=>[sphere(p,u),sphere(q,u),sphere(q,v),sphere(p,v)];
        face(tile(eye,theta(0),a,b),color(85),ink);
        for(let i=0;i<site.tiers;i++){
          const u=theta(i),v=theta(i+1);
          const inset=(v-u)*.13;
          face(tile(u,v,a,b),color(84),ink);
          face(tile(u+inset,v-inset,a+.026,b-.026),color(66),"#8f7455",1);
        }
        face(tile(theta(site.tiers),PI/2,a,b),color(61),ink);
      }
      for(const f of faces.sort((a,b)=>a.d-b.d))path(f.p,f.fill,f.stroke,f.w);
      path(around(site.oculus/2,r+r*cos(eye)+lift),null,ink,2);
      c.setLineDash([8,6]);
      for(const a of [gap,2*PI])path([project(a,r,r),project(a,r,r+lift)],null,rust,1.6,false);
      if(show) {
        c.setLineDash([6,5]);
        for(let i=0;i<4;i++){
          const meridian=Array.from({length:97},(_,j)=>{
            const b=j*PI/48;return project(i*PI/4,r*sin(b),r+r*cos(b))
          });
          path(meridian,null,rust,1.55);
        }
        path(around(r,r),null,rust,1.6);
      }
      c.setLineDash([]);
      path([[222,591],[690,591]],null,ink,1.6,false);
      c.font="600 19px monospace";c.fillStyle=rust;c.fillText("Ø "+site.diameter+" m",400,615);
      c.fillStyle=ink;c.fillText("OCULUS",709,85); c.fillText("Ø ≈ "+site.oculus+" m",709,110);
      path([[693,95],[636,95],project(-spin,site.oculus/2,r+r*cos(eye)+lift)],null,ink,1.2,false);
    });
    sync();
  },
};
