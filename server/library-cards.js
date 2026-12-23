import { createHash } from "node:crypto";
import { readerPolicy } from "./render/vnote.js";
import { escape } from "./core/utils.js";

const demos = {
  "html-controls": { control: "#zeta", mode: "range" },
  "html-simulation": { control: "#zeta", mode: "range" },
  "html-model": { control: "#az", mode: "range" },
  "html-animation": { control: "#replay", mode: "range" },
  "html-replay": { control: "#replay", mode: "range" },
  "html-filter": { control: "#loadSelect", mode: "select" },
  "html-table": { control: "#loadSelect", mode: "select" },
  "html-publication": { control: "details", mode: "open" },
  "html-page": { control: "#next", reverse: "#prev", mode: "page" },
  "html-responsive": { mode: "responsive" },
};

function playCard(demo) {
  Promise.resolve(window.__VIBENOTES_READY__).then(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const control = demo.control && document.querySelector(demo.control);
    if (!control && demo.mode !== "responsive") return;
    let step = 0;
    const advance = () => {
      if (document.hidden) return;
      step++;
      if (demo.mode === "range") {
        const min = Number(control.min || 0),
          max = Number(control.max || 100);
        control.value = min + (max - min) * [0.34, 0.64, 0.92, 0.15][step % 4];
        control.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (demo.mode === "select") {
        control.selectedIndex = step % control.options.length;
        control.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (demo.mode === "open") control.open = step % 2 === 1;
      else if (demo.mode === "page")
        (step % 2 ? control : document.querySelector(demo.reverse))?.click();
      else root.classList.toggle("vn-card-narrow");
      root.dataset.vnCardStep = String(step);
    };
    root.dataset.vnCardStep = "0";
    parent.postMessage({ type: "vibenotes:component-cover-ready" }, "*");
    const interval = setInterval(advance, demo.mode === "range" ? 520 : 1050);
    window.addEventListener("pagehide", () => clearInterval(interval), {
      once: true,
    });
  });
}

function playProgram(){
  const host=document.querySelector("[data-vn-program]");
  if(!host||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  requestAnimationFrame(()=>{
    if(!host.sceneController)return;
    host.sceneController.play();
    parent.postMessage({type:"vibenotes:component-cover-ready"},"*");
  });
}

// Only the sandboxed gallery gains this bridge. Keep the exported document
// immutable. The page keeps its actual artboard, canvas and signed reader.
export function componentCardHTML(component, source) {
  if(component.collection&&source.includes("data-vn-program=")){
    const policy=readerPolicy(source);
    if(!policy)return null;
    const code="("+playProgram.toString()+")();";
    const digest=createHash("sha256").update(code).digest("base64");
    const style="<style>html,body{overflow:hidden!important;margin:0!important}body *{visibility:hidden}body [data-vn-program] [data-frame]{position:fixed!important;left:0;top:0;width:100vw!important;height:auto!important;z-index:10;visibility:visible}body [data-vn-program] [data-frame] *{visibility:visible}</style>";
    return source.replace(policy,policy.replace("script-src ","script-src 'sha256-"+digest+"' ")).replace(/<\/body>/i,()=>style+"<script>"+code+"</script></body>");
  }
  const demo = component.coverDemo || demos[component.id];
  if (!demo) return null;
  const code = `(${playCard.toString()})(${JSON.stringify(demo)});`;
  const chrome = `<style>html,body{margin:0!important;padding:0!important;overflow:hidden!important}body main{margin:0 auto!important;padding:26px 40px!important;max-width:none!important;box-sizing:border-box!important;border:0!important;box-shadow:none!important}body main>header,body main>p.note:first-child,[id^=vn-document-]{display:none!important}.vn-card-narrow body main{max-width:515px!important}button:focus{outline:none}</style><script>${code}</script>`;
  return source.replace(/<\/body>/i, () => chrome + "</body>");
}

export function motionCoverHeaders(res, component) {
  return res.type("svg").set({
    "Content-Security-Policy":
      "sandbox; default-src 'none'; style-src 'unsafe-inline'",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": `inline; filename="${escape(component.id)}.svg"`,
  });
}
