import { mast, end, range } from "./frame.js";
export const paper = {
  id: "style-folio",
  evidence: "三幅数字静物来自本项目现存的生成式图像文件，均为 1122 × 1402 像素的 WebP。折数和光向是《纸的折光》绘图程序的可复现参数。未引用实体展出、委托或销售记录。\n\n- scripts/foundation/interactive/paper.js\n- templates/_assets/edition-vellum.webp、edition-loom.webp、edition-tide.webp",
  style: "folio",
  name: "纸的折光",
  english: "The folded light",
  order: 57,
  audience: "艺术家、独立出版者与展览策划",
  features: ["实时折面", "入射角控制", "数字图录"],
  title: "纸的折光",
  draft: "一张纸的光谱",
  chapter: "折面习作",
  detail: "三幅静物",
  description:
    "用程序折叠纸面。拖动折面改变光的方向，在数字图录里选一幅静物，把它的色温带回纸上。",
  guide:
    "每一件静物对应一组折数、光源方向及纸面两端色值。按作品替换图版、纸面颜色和无障碍题注。可暂停光源，直接拖动或用方向键微调。",
  data: [
    {
      name: "书口",
      folds: 38,
      light: -32,
      low: [96, 44, 20],
      high: [255, 248, 218],
      seam: "#ac3918",
      paper: "#efdfc5",
      caption: "暖光擦过书口。把纸页扇开，每一道暗线都来自它前面的那一页。",
    },
    {
      name: "余线",
      folds: 24,
      light: 31,
      low: [68, 23, 26],
      high: [255, 241, 216],
      seam: "#b71120",
      paper: "#ead7cb",
      caption:
        "红线从书脊延伸到桌面。把光移到右手，纸缝也跟着换了边。",
    },
    {
      name: "远读",
      folds: 55,
      light: 12,
      low: [12, 45, 63],
      high: [239, 251, 242],
      seam: "#b94e2c",
      paper: "#cfdddb",
      caption:
        "船身保留硬朗的折痕，水面把它读成曲线。收窄纸褶，侧光在纸面上变成细碎的波纹。",
    },
  ],
  html: (
    title,
  ) => `<header class="stage atelier" id="opening" data-edition-cover data-vn-page="pleats" data-vn-title="折面习作">
  ${mast("PAPER STUDIES　/　07")}
  <div class="columns">
    <div class="copy">
      <div class="paperWord" lang="fr">Pli<i>.</i></div>
      <h1>${title}</h1>
      <p>纸面没有变色。变的是每道折痕<br>向着光的那一边。</p>
      ${range("folds", "折数", 38, 12, 64)}
      ${range("sun", "侧光方向", -32, -80, 80, 1, "°")}
    </div>
    <figure class="sculpture">
      <canvas id="pleats" aria-label="由三角折面构成的扇形纸雕。左右拖动照亮不同折面，也可使用侧光滑块。"></canvas>
      <figcaption><span id="paperPalette">01　/　书口</span><span>←　左右拖动移光　→</span></figcaption>
    </figure>
  </div>
  ${end("纸、棉线与光　　/　实时生成", "#detail", "在静物里选一束光 ↓")}
  </header>
  <section class="spread leaves" id="detail" data-edition-body data-vn-page="plates" data-vn-title="三幅静物">
   <div class="folio-top"><b>Papier</b><span>三幅数字静物　/　I — III</span></div>
   <div class="leafAlbum">
     <figure class="volume"><img src="assets/edition-vellum.webp" alt="金色侧光下，打开的内页叠成弧形"><button type="button" value="0" data-preset>01　书口</button></figure>
     <div class="artistNote"><h2>纸上<br>取光。</h2><p id="observation" aria-live="polite"></p><a href="#opening">用这束光看折面 ↑</a></div>
     <figure class="thread"><img src="assets/edition-loom.webp" alt="桌面上，书脊外露出的红色棉线"><button type="button" value="1" data-preset>02　余线</button></figure>
     <figure class="tide"><img src="assets/edition-tide.webp" alt="水面上的纸船与倒影"><button type="button" value="2" data-preset>03　远读</button></figure>
   </div>
   ${end("选择图版，改变上一页纸雕的色调、折数和光向。", "#opening", "回到纸雕 ↑")}
  </section>`,
  css: `
body .stage.atelier{--ground:#efdfc5;--ink-on:#37261c;--hot:#ac3918;background:radial-gradient(ellipse at 68% 39%,#fffcf2 0,#fff8e874 33%,transparent 68%),var(--ground)}
body .atelier .columns{grid-template-columns:28% 1fr;gap:2vw}
body .atelier .copy{position:relative;z-index:1;gap:1.55vw}
.paperWord{font:italic 13vw/.72 "Liberation Serif",serif;letter-spacing:-.08em;margin-left:-.04em}
.paperWord i{color:var(--hot)}
body .atelier h1{font:600 3.4vw/1.17 "Noto Serif CJK SC",serif;letter-spacing:.12em}
.atelier .sculpture{position:relative;height:100%;width:100%;align-self:stretch;display:grid;grid-template-rows:minmax(0,1fr) auto}
.atelier .sculpture canvas{cursor:ew-resize;touch-action:pan-y;min-height:0}
.atelier .sculpture figcaption{display:flex;justify-content:space-between;font-size:.86em}
body .spread.leaves{--ground:#28211d;--ink-on:#f6eddb}
.leafAlbum{display:grid;grid-template-columns:32% 27% 1fr;grid-template-rows:1fr 1fr;gap:1.9vw 3.3vw;min-height:0}
.leafAlbum figure{position:relative;min-width:0;min-height:0}
body .leaves .volume{grid-row:1/3;margin:0 0 3vw}
.leafAlbum .artistNote{grid-row:1/3;display:grid;gap:2vw;align-content:center;justify-items:start}
body .leaves h2{font:500 5.4vw/1.12 "Noto Serif CJK SC",serif;letter-spacing:.025em}
body .leaves .thread{margin-right:5.5vw}
body .leaves .tide{margin-left:3.5vw}
body .leaves figure img{width:100%;height:100%;object-fit:cover}
body .leaves button{position:absolute;left:0;bottom:0;border:0;background:#28211d;color:#f6eddb}
body .leaves button:hover,body .leaves button[aria-pressed=true]{background:#f6eddb;color:#28211d}
body .leaves .artistNote a{border-width:0 0 1px 0;padding-left:0;padding-right:0}
@media(max-width:880px){
 body .atelier .copy{display:grid;grid-template-columns:1fr 1fr;gap:14px 24px}
 .paperWord{font-size:22vw;grid-row:1/3;align-self:center}
 body .atelier h1{font-size:6vw}body .atelier p{font-size:14px}body .atelier br{display:none}
 .atelier .sculpture{height:66vw}.atelier .sculpture figcaption{font-size:13px}
 .leafAlbum{grid-template-columns:1fr 1fr;grid-template-rows:auto 40vw;gap:16px}
 body .leaves .volume,.leafAlbum .artistNote{grid-row:1}body .leaves :is(.thread,.tide,.volume){margin:0}
 .leafAlbum .volume img{position:absolute}
 .leafAlbum .artistNote{gap:14px}.artistNote p{font-size:14px}
 body .leaves h2{font-size:9vw}body .leaves a{font-size:12px;white-space:normal}
}
`,
  run({ $, $$, group, set, canvas, draw }, works) {
    const sheet = $("#pleats"),
      folds = $("#folds"),
      sun = $("#sun");
    let pigment = works[0],
      drag,
      mesh = [];
    // Creases radiate from the stitched spine. Project and sort the
    // folded sheet only when the fold count changes, then relight it.
    function model() {
      const count = +folds.value * 2,
        points = [];
      const point = (i, v) => {
        const u = i / count,
          theta = (u - 0.54) * 5.13 + 0.33 * v;
        const radius =
          58 + v * (229 + 21 * Math.cos(2 * theta) + 14 * Math.sin(theta * 3));
        const height =
          (i % 2 ? 1 : -1) * (4 + v * 21) * Math.sqrt(38 / +folds.value) +
          65 * Math.sin(1.16 * theta) * (1 - v) +
          52 * v * Math.cos(2.4 * theta);
        const x = radius * Math.sin(theta),
          y = -radius * Math.cos(theta);
        return [
          475 + x + height * 0.28,
          305 + y * 0.77 - height * 0.51,
          y * 0.51 + height * 0.77,
        ];
      };
      for (let i = 0; i <= count; i++)
        points.push([0, 0.35, 0.71, 1].map((v) => point(i, v)));
      mesh = [];
      function triangle(a, b, c, side) {
        const [x, y, z] = b.map((v, i) => v - a[i]),
          [s, t, u] = c.map((v, i) => v - a[i]);
        const nx = y * u - z * t,
          ny = z * s - x * u,
          nz = x * t - y * s;
        const length = Math.hypot(nx, ny, nz) * (nz > 0 ? 1 : -1);
        const face = new Path2D();
        face.moveTo(a[0], a[1]);
        face.lineTo(b[0], b[1]);
        face.lineTo(c[0], c[1]);
        face.closePath();
        mesh.push({
          face,
          side,
          nx: nx / length,
          ny: ny / length,
          nz: nz / length,
          z: (a[2] + b[2] + c[2]) / 3,
        });
      }
      for (let i = 0; i < count; i++)
        for (let j = 0; j < 3; j++) {
          const [a, b, c, d] = [
            points[i][j],
            points[i + 1][j],
            points[i + 1][j + 1],
            points[i][j + 1],
          ];
          triangle(a, b, c, j);
          triangle(c, d, a, j);
        }
      mesh.sort((a, b) => a.z - b.z);
    }
    function select(i) {
      pigment = works[i];
      folds.value = pigment.folds;
      sun.value = pigment.light;
      group("[data-preset]", i);
      set("paperPalette", "0" + (i + 1) + "　/　" + pigment.name);
      set("observation", pigment.caption);
      $(".atelier").style.setProperty("--ground", pigment.paper);
      $(".atelier").style.setProperty("--hot", pigment.seam);
      update(true);
    }
    function update(rebuild = false) {
      set("foldsValue", folds.value);
      set("sunValue", sun.value + "°");
      if (rebuild) model();
      draw();
    }
    $$("[data-preset]").forEach((el) => (el.onclick = () => select(+el.value)));
    folds.oninput = () => update(true);
    sun.oninput = () => update();
    sheet.onpointerdown = (e) => {
      drag = { x: e.clientX, value: +sun.value };
      sheet.setPointerCapture(e.pointerId);
    };
    sheet.onpointermove = (e) => {
      if (drag) {
        sun.value =
          drag.value +
          Math.round(((e.clientX - drag.x) * 200) / sheet.clientWidth);
        update();
      }
    };
    sheet.onlostpointercapture = () => (drag = null);
    select(0);
    canvas("#pleats", 920, 570, (c, t) => {
      const a = ((+sun.value + Math.sin(t * 0.55) * 6) * Math.PI) / 180;
      const lx = Math.sin(a),
        ly = -0.49,
        lz = 0.89 * Math.cos(a);
      const { low, high, seam } = pigment;
      c.save();
      c.translate(448 - lx * 39, 446);
      c.scale(1, 0.27);
      const shadow = c.createRadialGradient(0, 0, 20, 0, 0, 374);
      shadow.addColorStop(0, "#431b0d4e");
      shadow.addColorStop(0.48, "#50260d27");
      shadow.addColorStop(1, "#44200b00");
      c.fillStyle = shadow;
      c.fillRect(-380, -380, 760, 760);
      c.restore();
      c.strokeStyle = seam;
      c.lineWidth = 2.8;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      c.moveTo(470, 310);
      c.bezierCurveTo(300, 436, 104, 391, 85, 497);
      c.bezierCurveTo(67, 570, 248, 543, 196, 477);
      c.bezierCurveTo(156, 427, 83, 520, 20, 475);
      c.stroke();
      for (const f of mesh) {
        const incidence = f.nx * lx + f.ny * ly + f.nz * lz;
        const value = Math.max(
          0.03,
          Math.min(1, 0.29 + incidence * 0.68 + f.side * 0.047),
        );
        const color =
          "rgb(" +
          low.map((v, i) => Math.round(v + (high[i] - v) * value)).join(",") +
          ")";
        c.fillStyle = c.strokeStyle = color;
        c.lineWidth = 1.15;
        c.fill(f.face);
        c.stroke(f.face);
      }
      c.lineWidth = 3.4;
      c.strokeStyle = seam;
      c.beginPath();
      c.moveTo(470, 310);
      c.bezierCurveTo(450, 314, 453, 320, 459, 320);
      c.bezierCurveTo(481, 332, 501, 281, 510, 275);
      c.stroke();
    });
  },
};
