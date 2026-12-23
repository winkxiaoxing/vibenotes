import {createHash} from "node:crypto";
import {readerPolicy} from "./render/vnote.js";
function measureSample() {
  const { body, documentElement: root } = document;
  let frame = 0;
  function report() {
    frame = 0;
    const height = Math.ceil(Math.max(body.scrollHeight, body.getBoundingClientRect().bottom));
    window.parent.postMessage({ type: "vibenotes-sample-size", height }, "*");
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(report); };
  new ResizeObserver(schedule).observe(body);
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  document.fonts.ready.then(schedule);
  root.style.setProperty("overflow", "hidden", "important");
  schedule();
}

export function inlineSampleHTML(source) {
  const bridge = `(${measureSample.toString()})();`;
  const vnoteCSP=readerPolicy(source);
  if(vnoteCSP){
    const digest=createHash("sha256").update(bridge).digest("base64");
    source=source.replace(vnoteCSP,vnoteCSP.replace("script-src ","script-src 'sha256-"+digest+"' "));
  }
  const runtime = `<style>html,body{height:auto!important;min-height:0!important}body{overflow:visible!important}</style><script>${bridge}</script>`;
  const end = source.toLowerCase().lastIndexOf("</body>");
  return end < 0 ? source + runtime : source.slice(0, end) + runtime + source.slice(end);
}

// Content plus the sizing bridge identifies an immutable packed response.
// Check freshness before reading or expanding the often multi-MB HTML.
const bridgeVersion = createHash("sha256")
  .update(measureSample.toString()).update(inlineSampleHTML.toString()).digest("hex");
export async function sendInlineSample(res, read, packedHash) {
  res.type("html");
  if (packedHash) {
    res.set("Cache-Control", "private, no-cache")
      .set("ETag", `"${packedHash}-inline-${bridgeVersion}"`);
    if (res.req.get("If-None-Match") === res.get("ETag") || res.req.fresh)
      return res.status(304).end();
  } else res.set("Cache-Control", "private, no-store");
  return res.send(inlineSampleHTML(await read()));
}
