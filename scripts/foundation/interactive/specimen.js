import { palette } from "../../../shared/studio-models.js";
import { mast, end, range } from "./frame.js";
export const specimen = {
  id: "studio-type",
  evidence: "屏幕色取自 web/vibenotes-mark.svg，色表见 shared/studio-models.js。目录卡为独立试样，数量取当前 57 套内置模板。字形由本机浏览器绘制。",
  style: "folio",
  name: "字间 · 动态字样",
  english: "Type specimen",
  order: 53,
  audience: "平面设计师、视觉设计专业学生和独立出版人",
  features: ["字距排印", "轮廓叠印", "版面试样"],
  title: "字间实验室",
  draft: "输入你的刊名",
  chapter: "字形试排",
  detail: "字样与目录卡",
  description:
    "键入一段短标题，调节字距与叠印层数。看同一组字在大号字样、目录卡和小尺寸视图上的变化。",
  guide:
    "先试一个短词或中文刊名，保持识别特征，再看字距与层数。字面取实际浏览器可用字体，送印前仍需检查字库授权、轮廓与印色。",
  data: palette,
  html: (
    title,
  ) => `<header id="opening" class="stage types" data-edition-cover data-vn-page="type" data-vn-title="字形试排">
  ${mast("TYPE IN MOTION   /   01")}
  <div class="typeset">
    <div class="typeline"><h1>${title}</h1><span class="micro">A–Z　　 0123　　 折角与负形</span></div>
    <canvas id="letterpress" aria-label="文字的叠印与轮廓试样"></canvas>
    <div class="printing">
     <label class="title-entry" for="word"><span>试排文字</span><input type="text" id="word" maxlength="14" value="VibeNotes" autocomplete="off" spellcheck="false"></label>
     ${range("track", "字距", -4, -9, 24, 1, "%")}
     ${range("depth", "叠印层数", 12, 1, 22)}
     <div class="switches"><button type="button" class="tone" value="0" aria-pressed="true">雾紫</button><button type="button" class="tone" value="1">反白</button></div>
    </div>
  </div>
  ${end("01　/　字距以字身宽度的百分比计", "#detail", "看缩印与应用 ↓")}
  </header>
  <section class="spread imprint-test" id="detail" data-vn-page="stock" data-edition-body data-vn-title="字样与目录卡">
    <div class="folio-top"><b>VibeNotes</b><span>02 / PRINT PROOF</span></div>
    <div class="columns">
     <div class="type-sheet"><div class="micro">VIBENOTES　/　文档模板</div>
     <div><div class="type-specimen"></div><div class="type-specimen outlined"></div></div>
     <div class="palette">${palette.map(([name, colour]) => `<span style="background:${colour}" title="${name} ${colour}"></span>`).join("")}</div></div>
     <div class="copy"><h2>缩到目录卡，<br>还读得出吗？</h2>
     <p>把字样缩到侧栏宽度。先看产品名能否一眼读全，再看目录总数是否和名称挤在一起。</p>
     <div class="ticket"><div><span class="micro">VIBENOTES　 /　 CATALOG</span><div class="type-specimen"></div></div><div><strong>57</strong><span class="micro">内置模板</span></div></div>
     <div class="switches"><button class="optical" value="-4" aria-pressed="true">紧排 −4%</button><button class="optical" value="0">原始 0%</button><button class="optical" value="8">疏排 +8%</button></div>
     </div>
    </div>
    ${end("02　/　屏幕试样 · 随浏览器可用字体变化", "#opening", "修改字样 ↑")}
  </section>`,
  css: `
body .types{--ground:#ac9aff;--ink-on:#241542;--hot:#28194e}
body .types[data-tone="1"]{--ground:#192741;--ink-on:#f4eeff;--hot:#69eed4}
body .types .typeset{display:grid;grid-template-rows:auto 1fr auto;align-items:center;gap:.4vw;min-height:0}
.typeline,.printing,.title-entry{display:flex;justify-content:space-between;align-items:center;gap:2vw}
body .types h1{font-size:2.5vw;font-weight:880}
body .types #letterpress{width:100%;height:100%;min-height:0;aspect-ratio:1250/408}
body .types .printing{display:grid;grid-template-columns:1.08fr 1fr 1fr auto;gap:2.8vw;border-top:1px solid var(--hair);padding-top:1.1vw}
body .types .title-entry{min-width:0;flex-direction:column;gap:0;align-items:flex-start;font-size:1.2vw;font-weight:600}
.types .title-entry input{font:700 2.2vw/1.2 "DejaVu Sans","Noto Sans CJK SC";width:100%;color:inherit;background:none;border:0;outline-offset:3px;border-bottom:2px solid;padding:0 0 .15em}
body .imprint-test{--ground:#f4eeff;--ink-on:#241542}
.type-sheet{height:100%;max-height:37.4vw;background:#192741;color:#f4eeff;padding:2.4vw;display:flex;flex-direction:column;justify-content:space-between;min-width:0}
.type-sheet .type-specimen{color:#69eed4}
.type-sheet .outlined{color:transparent;-webkit-text-stroke:.09vw #ac9aff}
.type-specimen{font:800 10vw/1.08 "DejaVu Sans","Noto Sans CJK SC";white-space:nowrap;letter-spacing:var(--track);min-width:0}
.type-sheet .palette{height:2vw;display:flex;border:1px solid #ac9aff}.type-sheet .palette span{flex:1}
.ticket{display:grid;grid-template-columns:minmax(0,1fr) 24%;background:#ac9aff}
.ticket>div,.type-sheet>div{min-width:0;grid-template-columns:minmax(0,1fr)}
.ticket>div{display:grid;gap:1.2vw;align-items:center;padding:1.45vw}
.ticket .type-specimen{font-size:4.5vw}
.ticket>div+div{border-left:1.5px dashed;justify-items:center;color:#192741;background:#69eed4}
.ticket strong{font:800 3.5vw "DejaVu Sans"}
@media(max-width:880px){
 body .types h1{font-size:23px}body .types .typeset{gap:16px}
 body .types .printing{grid-template-columns:1fr 1fr;gap:16px;align-items:end;padding-top:14px}
 body .types .title-entry{font-size:14px;grid-column:1/-1}.types .title-entry input{font-size:28px}
 .types .printing .switches{grid-column:1/-1}body .types #letterpress{aspect-ratio:1.75;object-fit:contain}
 .type-sheet{padding:6vw;max-height:none;height:72vw}.type-sheet .palette{height:6vw}
 .ticket>div{padding:3vw}.ticket strong{font-size:7vw}
}
`,
  run({ $, $$, set, group, canvas, draw }, colours) {
    const field = $("#word"),
      distance = $("#track"),
      depth = $("#depth");
    let word = "",
      gap = 0,
      layers = 0,
      tone = 0;
    const measure = document.createElement("canvas").getContext("2d");
    function proof() {
      $$(".type-specimen").forEach((el) => {
        el.style.fontSize =
          (el.parentElement.closest(".ticket") ? 5.3 : 12.8) *
            (innerWidth <= 880 ? 1.92 : 1) +
          "vw";
        el.textContent = word;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (el.scrollWidth > el.clientWidth)
          el.style.fontSize =
            (size * (el.clientWidth - 3)) / el.scrollWidth + "px";
      });
    }
    function update() {
      word = field.value.trim() || "VibeNotes";
      gap = +distance.value / 100;
      layers = +depth.value;
      set("trackValue", distance.value + "%");
      set("depthValue", layers);
      group(".optical", distance.value);
      document.documentElement.style.setProperty("--track", gap + "em");
      proof();
      draw();
    }
    for (const el of [field, distance, depth]) el.oninput = update;
    $$(".tone").forEach(
      (b) =>
        (b.onclick = () => {
          tone = +b.value;
          $(".types").dataset.tone = tone;
          group(".tone", tone);
          draw();
        }),
    );
    $$(".optical").forEach(
      (b) =>
        (b.onclick = () => {
          distance.value = b.value;
          update();
        }),
    );
    addEventListener("resize", proof);
    document.fonts.ready.then(proof);
    update();
    canvas("#letterpress", 1250, 408, (c, t, w, h) => {
      const family = '"DejaVu Sans","Noto Sans CJK SC",sans-serif';
      measure.font = "900 100px " + family;
      const chars = [...word],
        widths = chars.map((ch) => measure.measureText(ch).width / 100);
      const extent =
        widths.reduce((a, b) => a + b, 0) + (chars.length - 1) * gap;
      const size = Math.min(353, 1060 / Math.max(1, extent));
      c.font = "900 " + size + "px " + family;
      const m = c.measureText(word),
        base =
          (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 - 21;
      const ink = tone ? colours[4][1] : "#241542",
        emphasis = colours[3][1];
      for (let i = layers; i >= 0; i--) {
        const offset = i * (4.2 + Math.sin(t * 0.97) * 1.65);
        let x = (w - extent * size) / 2 - 27 + offset;
        c.strokeStyle = i % 4 === 0 ? emphasis : ink;
        c.fillStyle = ink;
        c.lineWidth = i === layers ? 2.2 : 1.05;
        chars.forEach((ch, j) => {
          const y = base + i * (2.7 + Math.sin(0.8 * t + j * 0.48) * 1.45);
          if (i) c.strokeText(ch, x, y);
          else c.fillText(ch, x, y);
          x += (widths[j] + gap) * size;
        });
      }
      c.lineWidth = 1.6;
      c.strokeStyle = ink;
      for (const x of [14, w - 14])
        for (const y of [21, h - 21]) {
          c.beginPath();
          c.moveTo(x - 10, y);
          c.lineTo(x + 10, y);
          c.moveTo(x, y - 10);
          c.lineTo(x, y + 10);
          c.stroke();
        }
    });
  },
};
