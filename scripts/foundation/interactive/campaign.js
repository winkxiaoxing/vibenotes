import { mast, end } from "./frame.js";
export const campaign = {
  id: "style-kinetic",
  evidence: "推广对象为当前本地 VibeNotes 工作台。PDF 广告、PPTX 分镜与 HTML 互动稿对应同一组实际文件。HTML 以 12 秒为一轮，每幕 4 秒，布局和转场是本项目创作。插画为生成式数字图像，未使用外部客户背书或投放数据。\n\n- scripts/foundation/interactive/campaign.js\n- scripts/verify-workflow.js",
  style: "kinetic",
  name: "让想法起飞 · 互动广告",
  english: "First line",
  order: 52,
  audience: "广告创意、品牌策划与动态图形设计师",
  features: ["动态字排", "分镜跳转", "现场改稿"],
  title: "让想法，起飞。",
  draft: "从一句话开始。",
  chapter: "三幕连播",
  detail: "改写广告",
  description:
    "纸飞机、笔尖与书页船组成十二秒的三幕广告。选择镜头、改写文案并在画面上回看。",
  guide:
    "每一幕保留一个动作。首句邀请写下，第二句引向校样，第三句带到交付。画面文字可在第二屏临时试排，永久更改需编辑源稿。保留可辨的标题与图像轮廓。",
  data: [
    [
      "FLIGHT",
      "让想法，起飞。",
      "打开 VibeNotes，建一个项目，选一份模板。把纸边的一句话放进源稿。",
      "起稿",
    ],
    [
      "INK",
      "落笔，就能看见。",
      "在左边写一句，生成 PDF，在右边看它落在纸上的位置。",
      "校样",
    ],
    [
      "Sail",
      "这一页，去得更远。",
      "导出一份可以离线阅读的作品。让下一位读者接住你的想法。",
      "交付",
    ],
  ],
  html: (
    title,
  ) => `<header class="stage spot" data-edition-cover data-vn-page="film" data-vn-title="三幕连播" id="opening" data-act="0">
 ${mast("THE FIRST LINE    /    12 SEC.")}
 <div class="spot-scene">
 <div class="stage-still">
 <canvas id="trails" aria-hidden="true"></canvas>
 <div id="lettering" aria-hidden="true">FLIGHT</div>
 <img class="act-plane" src="assets/edition-flight.webp" alt="红纸飞机带着书页起飞">
 <img class="act-ink" src="assets/edition-nib.webp" alt="钢笔尖画出宝蓝色的墨线">
 <img class="act-sail" src="assets/edition-tide.webp" alt="折成小船的书页漂向水面">
 </div>
 <div class="copy">
 <div id="actTag" class="micro">ACT 01   /   起稿</div>
 <h1 id="actHeadline">${title}</h1>
 <p id="actCopy"></p>
 <div class="switches" aria-label="按镜头观看">${["起飞", "落笔", "送达"].map((s, i) => `<button class="scene-button" value="${i}" type="button">0${i + 1}　${s}</button>`).join("")}</div>
 <div class="reel" aria-hidden="true"><div id="meter"></div></div>
 </div>
 </div>
 ${end("VIBENOTES     /     从第一行到读者手里", "#detail", "写你的第一句 ↓")}
</header>
<section class="spread spot-copy" id="detail" data-vn-page="draft" data-vn-title="改写广告" data-edition-body>
<div class="folio-top"><b>Copy desk</b><span>02　 /　镜头与文案</span></div>
<div class="copy">
<div class="key"><h2>这一幕，你会怎么写？</h2><button id="restore-copy" type="button">还原三句</button></div>
<div class="frames">${[
    ["flight", "起飞", "让想法，起飞。", "红色纸飞机"],
    ["nib", "落笔", "落笔，就能看见。", "蓝墨钢笔"],
    ["tide", "送达", "这一页，去得更远。", "水面上的纸船"],
  ]
    .map(
      ([asset, title, copy, alt], i) => `<label>
 <span class="micro">0${i + 1}　/　${title}　　 ${i * 4} — ${i * 4 + 4} s</span>
 <img src="assets/edition-${asset}.webp" alt="${alt}">
 <input id="line${i}" aria-label="${title}文案" maxlength="16" type="text" value="${copy}">
 </label>`,
    )
    .join("")}</div>
<p>点一句直接改写。回到上方，作品会停在你刚编辑的一幕。按播放键看完整的十二秒。</p></div>
${end("本次试排只保留在当前页面。", "#opening", "回到画面 ↑")}
</section>`,
  css: `
body .spot{--ground:#f9f7f1;--ink-on:#0b267b;--fire:#c22b12;transition:background .6s,color .4s}
body .spot[data-act="1"]{--ground:#ffefaa;--ink-on:#0a2c88}
body .spot[data-act="2"]{--ground:#0b3341;--ink-on:#fff6de;--fire:#ffcd83}
.spot-scene{display:grid;grid-template-columns:1.72fr 1fr;gap:3.3vw;min-height:0}
.stage-still{position:relative;min-width:0;isolation:isolate}
.spot #trails{position:absolute;inset:0;z-index:1;width:100%;height:100%}
.spot #lettering{position:absolute;z-index:2;top:1.1vw;left:-.04em;display:flex;align-items:flex-start;line-height:.94;font-size:17.3vw;
 font-weight:700;font-family:Impact,"Nimbus Sans Narrow","Liberation Sans Narrow","Arial Narrow",sans-serif;letter-spacing:.005em;transform:scaleX(.94);transform-origin:left top}
.spot #lettering i{display:inline-block;font-style:inherit}
body .spot .stage-still img{position:absolute;inset:18% 0 auto;width:98%;height:81%;object-fit:contain;z-index:3;opacity:0;visibility:hidden}
body .spot[data-act="0"] .act-plane,body .spot[data-act="1"] .act-ink,body .spot[data-act="2"] .act-sail{opacity:1;visibility:visible}
body .spot .stage-still .act-sail{object-fit:cover;object-position:50% 57%;height:100%;width:100%;inset:0;z-index:0}
body .spot[data-act="1"] #lettering{font-size:21.8vw;transform:scaleX(1.36)}
body .spot[data-act="2"] #lettering{font:italic 11.5vw/.9 "Nimbus Roman","Liberation Serif",serif;transform:none;left:4%;text-shadow:0 .15em .33em #011a2db8}
body .spot h1{font-size:4.25vw;font-weight:900;line-height:1.25;max-width:100%;overflow-wrap:anywhere}
body .spot .copy{align-self:center;gap:1.68vw}
body .spot .micro{color:var(--fire)}
body .spot .scene-button{font-size:1.04vw;padding:.55em .78em}
.spot .reel{height:3px;background:var(--hair)}
.spot #meter{width:100%;height:100%;background:var(--fire);transform-origin:left}
body .spot-copy{--ground:#f3e7db;--ink-on:#471e13}
.spot-copy .frames{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1.5vw}
body .spot-copy .frames label{display:grid;gap:1vw}
body .spot-copy .frames img{width:100%;aspect-ratio:1.66;object-fit:contain;background:#faf7ee}
body .spot-copy .frames label:nth-child(2) img{background:#fff1ae}
body .spot-copy .frames label:last-child img{object-fit:cover;object-position:50% 57%}
.spot-copy .frames input{max-width:100%;min-width:0;width:100%;border:0;border-bottom:1px solid;background:none;color:inherit;font:700 1.6vw/1.7 "Noto Sans CJK SC";padding:.45em 0}
@media(max-width:880px){
 .spot-scene,.spot-copy .frames{display:flex;flex-direction:column;gap:22px}
 .spot .stage-still{aspect-ratio:1.37;width:100%}
 body .spot #lettering{font-size:29vw}body .spot[data-act="1"] #lettering{font-size:35vw}body .spot[data-act="2"] #lettering{font-size:20vw}
 body .spot .copy{gap:16px;align-self:stretch}body .spot .scene-button{font-size:13px}
 body .spot h1{font-size:33px}.spot-copy .frames input{font-size:21px}
 body .spot-copy .frames label{gap:10px}
}
`,
  run({ $, $$, set, canvas, group, animate, play, now, draw }, scenes) {
    const fields = $$(".frames input"),
      headline = $("#actHeadline");
    scenes[0][1] = headline.textContent;
    fields.forEach((f, i) => (f.value = scenes[i][1]));
    let act = -1,
      start = 0;
    const offset = (t) => (((t - start) % 12) + 12) % 12;
    function show(i) {
      act = i;
      $(".spot").dataset.act = i;
      group(".scene-button", i);
      set("actTag", "ACT 0" + (i + 1) + "   /   " + scenes[i][3]);
      set("actHeadline", fields[i].value.trim() || scenes[i][1]);
      set("actCopy", scenes[i][2]);
      $("#lettering").replaceChildren(
        ...[...scenes[i][0]].map((char) => {
          const el = document.createElement("i");
          el.textContent = char;
          return el;
        }),
      );
    }
    function jump(i) {
      start = now() - i * 4 - 1;
      play(false);
      show(i);
      draw();
    }
    $$(".scene-button").forEach((b) => (b.onclick = () => jump(+b.value)));
    fields.forEach((f, i) => (f.oninput = () => jump(i)));
    $("#restore-copy").onclick = () => {
      fields.forEach((f, i) => (f.value = scenes[i][1]));
      jump(0);
    };
    animate((t) => {
      const r = offset(t),
        i = Math.floor(r / 4);
      if (i !== act) show(i);
      const phase = r - i * 4;
      $("#meter").style.transform = "scaleX(" + r / 12 + ")";
      $$("#lettering i").forEach((el, j) => {
        const f = Math.min(1, Math.max(0, (phase - j * 0.055) / 0.4));
        el.style.transform =
          "translateY(" + Math.sin(f * Math.PI) * (0.12 + j * 0.017) + "em)";
      });
    });
    canvas("#trails", 740, 552, (c, t) => {
      const u = offset(t) % 4;
      c.strokeStyle = ["#dc391b", "#173cbf", "#fce3b1"][act];
      c.lineWidth = 1.75;
      for (let i = 0; i < 6; i++) {
        c.globalAlpha = 0.45 - i * 0.064;
        c.lineDashOffset = 300 - u * 270;
        c.setLineDash([200, 40, 4, 40]);
        c.beginPath();
        if (act === 0) {
          c.moveTo(7, 505 - i * 12);
          c.bezierCurveTo(
            310,
            425 - i * 48,
            450,
            598 - i * 23,
            712,
            154 + i * 28,
          );
        } else if (act === 1) {
          c.moveTo(45, 417 - i * 19);
          c.bezierCurveTo(
            375,
            712 - i * 28,
            620,
            280 - i * 20,
            688,
            287 - i * 21,
          );
        } else {
          c.moveTo(14, 461 + i * 11);
          c.bezierCurveTo(
            176,
            452 + i * 14,
            458,
            493 - i * 7,
            723,
            443 + i * 14,
          );
        }
        c.stroke();
      }
    });
  },
};
