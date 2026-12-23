import { compositionMarkup, compositionRuntime } from "./composition.js";
import { fail } from "../core/utils.js";

// Embed the same bounded data that C12 uses in an ordinary HTML manuscript.
// The JSON travels with the note. No runtime requests to a catalog or CDN.
const styles = `
.vn-composition{font:500 14px/1.5 'Noto Sans CJK SC',sans-serif;font-variant-numeric:tabular-nums;--line:color-mix(in srgb,currentColor 24%,transparent)}
.vn-composition [data-frame]{position:relative;overflow:hidden;max-width:100%;width:100%}
.vn-composition [data-frame]>:is(svg,canvas){position:absolute;inset:0;width:100%;height:100%;display:block}
.vn-composition [data-frame][data-touch=drag]{cursor:grab;touch-action:pan-y}
.vn-composition [data-tools][hidden]{display:none}
.vn-composition [data-tools]{padding-block:10px;border-bottom:1px solid var(--line)}
.vn-composition :is([data-transport],[data-cues],label){display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.vn-composition label{flex:1 1 200px}
.vn-composition input{min-width:80px;flex:1;accent-color:var(--accent,#20565a)}
.vn-composition output{text-align:right;min-width:63px}
.vn-composition [data-tools]>:is(label,details,[data-cues]){margin-top:9px}
.vn-composition button{padding:4px 12px;border:1px solid var(--line);background:transparent;font:inherit;color:inherit;cursor:pointer}
.vn-composition :is([data-play],[aria-current=true]){background:var(--ink,#0b3030);color:var(--bg,white)}
.vn-composition details{overflow-wrap:anywhere;font-size:12px}
.vn-composition summary{cursor:pointer}
.vn-composition code{display:block;user-select:all;white-space:pre-wrap}
@media print{.vn-composition [data-tools],.vn-composition [data-frame]>canvas{display:none!important}.vn-composition [data-frame]>svg{display:block!important}}
`;
export function embedCompositions(document, config) {
  const scripts = [...document.querySelectorAll("script[data-vn-composition]")];
  if (!scripts.length) return "";
  if (scripts.length > 10 || document.querySelector("[data-vn-program]"))
    fail(
      "COMPOSITION_LIMIT",
      "每份 HTML 最多放置 10 个动态画面，不能混入保留的程序节点。",
      422,
    );
  const sheet = document.createElement("style");
  sheet.textContent = styles;
  document.head.prepend(sheet);
  for (const [index, s] of scripts.entries()) {
    if (
      s.type !== "application/json" ||
      s.hasAttribute("src") ||
      !s.closest("body")
    )
      fail(
        "COMPOSITION_SOURCE",
        "动态画面使用正文中的 application/json 声明。",
        422,
        { index },
      );
    let data;
    try {
      data = JSON.parse(s.textContent);
    } catch {
      fail("COMPOSITION_SOURCE", "请检查动态画面中的 JSON。", 422, { index });
    }
    const markup = compositionMarkup(data, {
      interactive: true,
      colors: config,
    });
    s.outerHTML = markup;
  }
  return compositionRuntime;
}
