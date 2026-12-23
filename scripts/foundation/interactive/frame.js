// Inline one small, offline controller per publication. The same source runs
// in reader, preview and the exported standalone document.
export const mast = (label, brand = "VibeNotes") =>
  `<div class="folio-top"><b>${brand}</b><span>${label}</span><button type="button" data-play aria-pressed="true">暂停动态</button></div>`;
export const end = (note, href = "#detail", action = "继续阅读 ↓") =>
  `<div class="folio-end"><span>${note}</span><a href="${href}">${action}</a></div>`;
export const range = (id, label, value, min, max, step = 1, unit = "") =>
  `<label class="slider" for="${id}"><span>${label}</span><output id="${id}Value" for="${id}">${value}${unit}</output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
export const style = `
html{scroll-behavior:smooth}
body:has(.stage){margin:0}
body main.vn-raw-flow:has(.stage){max-width:none;padding:0;column-count:1}
body .stage,body .spread{position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;isolation:isolate;
  width:100%;aspect-ratio:16 / 9;min-height:520px;margin:0;padding:2.75vw 4.5vw 2.25vw;gap:1.6vw;
  color:var(--ink-on);background:var(--ground);box-sizing:border-box;
  font:450 clamp(14px,1.42vw,24px)/1.67 "Noto Sans CJK SC",sans-serif;
  font-variant-numeric:tabular-nums;--hair:color-mix(in srgb,currentColor 34%,transparent)}
body :is(.stage,.spread) *{box-sizing:border-box}
body :is(.stage,.spread) :is(p,figure,h1,h2,h3,figcaption,blockquote){margin:0;max-width:none;color:inherit;border:0;padding:0}
body :is(.stage,.spread) :is(h1,h2,h3){letter-spacing:-.048em;line-height:1.13;text-wrap:balance}
body :is(.stage,.spread) :is(h1,h2){font-family:inherit;font-size:4.1vw;font-weight:800}
body :is(.stage,.spread) h3{font-size:1.65vw;font-weight:700;line-height:1.32}
body :is(.stage,.spread) p{text-wrap:pretty}
body :is(.stage,.spread) canvas{width:100%;height:100%;display:block;min-width:0;object-fit:contain}
body :is(.stage,.spread) :is(img,svg){display:block;max-width:100%}
body :is(.stage,.spread) :is(button,a,input){cursor:pointer;touch-action:manipulation}
body :is(.stage,.spread) :is(button,a){display:inline-flex;align-items:center;justify-content:center;
  font:600 clamp(12px,1.16vw,23px)/1.5 "Noto Sans CJK SC",sans-serif;letter-spacing:0;white-space:nowrap;border:1px solid currentColor;
  background:transparent;color:inherit;border-radius:0;padding:.53em 1.1em;text-decoration:none;min-height:34px;transition:background-color .2s,color .2s}
body :is(.stage,.spread) :is(button:hover,button[aria-pressed=true]:not([data-play]),a:hover){color:var(--ground);background:var(--ink-on);border-color:var(--ink-on)}
body :is(.stage,.spread) :focus-visible{outline:.2rem solid currentColor;outline-offset:4px}
body :is(.stage,.spread) .folio-top,body :is(.stage,.spread) .folio-end{display:flex;align-items:center;gap:2.18vw;min-width:0;
  font:600 clamp(11px,1.03vw,23px)/1.45 "Liberation Mono","Noto Sans CJK SC",monospace;letter-spacing:.065em;position:relative;z-index:3}
body :is(.stage,.spread) .folio-top{border-bottom:1px solid var(--hair);padding-bottom:.83vw}
body :is(.stage,.spread) .folio-top b{font:800 1.7em/1.1 "DejaVu Sans","Noto Sans CJK SC",sans-serif;letter-spacing:-.065em}
body :is(.stage,.spread) .folio-end{border-top:1px solid var(--hair);padding-top:.91vw;justify-content:space-between}
body :is(.stage,.spread) .folio-top button,body :is(.stage,.spread) .folio-end a{font-size:inherit;letter-spacing:.02em;border:0;padding:3px 0;min-height:28px;margin-left:auto}
body :is(.stage,.spread) .folio-top button:hover,body :is(.stage,.spread) .folio-end a:hover{color:inherit;background:none;text-decoration:underline;text-underline-offset:.35em}
body .stage button[data-play]:before{content:"▶";font-size:.8em;margin-right:.7em}
body .stage button[data-play][aria-pressed=true]:before{content:"Ⅱ"}
body :is(.stage,.spread) .micro{font:600 1.02vw/1.4 "Liberation Mono","Noto Sans CJK SC",monospace;letter-spacing:.08em}
body :is(.stage,.spread) .slider{display:grid;grid-template-columns:1fr auto;gap:.36em 1em;align-items:center;font-weight:600;font-size:clamp(13px,1.2vw,22px)}
body :is(.stage,.spread) .slider output{font:700 1.15em/1 "Liberation Mono","Noto Sans CJK SC",monospace;font-variant-numeric:tabular-nums}
body :is(.stage,.spread) input[type=range]{accent-color:var(--hot,currentColor);width:100%;min-width:0;margin:0;grid-column:1/-1;height:1.4em;padding:0}
body :is(.stage,.spread) .columns{display:grid;min-height:0;grid-template-columns: minmax(0,1fr) minmax(0,1fr);gap:4vw;align-items:center}
body :is(.stage,.spread) .columns>*{min-width:0;min-height:0}
body :is(.stage,.spread) .copy{display:grid;align-content:center;gap:1.6vw}
body :is(.stage,.spread) .switches{display:flex;gap:.64em;align-items:center;flex-wrap:wrap}
body :is(.stage,.spread) .key{display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--hair);padding-top:1.4vw;gap:1em}
body :is(.stage,.spread) .key strong{font-size:2.2em;line-height:1.14}
body .spread{--ground:#f8f6f1;--ink-on:#1a252d}
body .spread figcaption{font-size:.8em;line-height:1.55;margin-top:.7em}
@media(max-width:880px){
 body .stage,body .spread{aspect-ratio:auto;display:flex;flex-direction:column;gap:24px;padding:24px clamp(20px,5vw,42px);min-height:0;font-size:16px}
 body :is(.stage,.spread) .columns{display:flex;flex-direction:column;align-items:stretch;gap:26px}
 body :is(.stage,.spread) .copy{gap:18px}
 body :is(.stage,.spread) :is(h1,h2){font-size:clamp(32px,7vw,55px)}
 body :is(.stage,.spread) h3{font-size:20px}
 body :is(.stage,.spread) .micro{font-size:12px}
 body :is(.stage,.spread) .folio-top,body :is(.stage,.spread) .folio-end{gap:12px;letter-spacing:0;font-size:11px}
 body :is(.stage,.spread) .folio-top{padding-bottom:12px}body :is(.stage,.spread) .folio-end{padding-top:12px}
 body :is(.stage,.spread) .folio-top b{font-size:16px}
 body :is(.stage,.spread) .key{padding-top:15px}
 body :is(.stage,.spread) .switches button{min-height:42px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}body :is(.stage,.spread) *{transition:none!important;animation:none!important}}
@media print{body .stage,body .spread{break-inside:avoid}body :is(.stage,.spread) .folio-top button{display:none}}
`;

export function reader(study, data) {
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== String(v)) el.textContent = v;
  };
  const group = (selector, value) =>
    $$(selector).forEach((el) =>
      el.setAttribute("aria-pressed", String(el.value === String(value))),
    );
  const animations = [],
    button = $(".stage [data-play]"),
    preference = matchMedia("(prefers-reduced-motion: reduce)");
  let playing = !preference.matches,
    visible = true,
    clock = 0,
    last = 0,
    frame = 0;
  const draw = () => animations.forEach((fn) => fn(clock));
  function step(now) {
    frame = 0;
    if (!playing || document.hidden || !visible) return;
    if (!last || now - last >= 32) {
      clock += last ? Math.min((now - last) / 1000, 0.066) : 0;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(step);
  }
  function sync() {
    button.setAttribute("aria-pressed", String(playing));
    button.textContent = playing ? "暂停动态" : "播放动态";
    if (frame) cancelAnimationFrame(frame);
    last = frame = 0;
    if (playing && visible && !document.hidden)
      frame = requestAnimationFrame(step);
  }
  function play(state) {
    playing = state;
    sync();
    draw();
  }
  function animate(fn) {
    animations.push(fn);
    fn(clock);
  }
  function canvas(selector, w, h, fn, live = true) {
    const el = $(selector),
      ctx = el.getContext("2d");
    function paint(t = clock) {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const scale = Math.min(
        2,
        Math.max(0.4, Math.ceil(el.clientWidth * ratio) / w),
      );
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }
      ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      fn(ctx, t, w, h);
      ctx.restore();
    }
    new ResizeObserver(() => paint()).observe(el);
    if (live) animate(paint);
    else paint();
    return () => paint();
  }
  button.addEventListener("click", () => play(!playing));
  preference.addEventListener("change", () => play(!preference.matches));
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }).observe($(".stage"));
  study(
    {
      $,
      $$,
      group,
      set,
      canvas,
      draw,
      animate,
      play,
      playing: () => playing,
      now: () => clock,
    },
    data,
  );
  document.fonts.ready.then(draw);
  sync();
}
