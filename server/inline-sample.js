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
  const runtime = `<style>html,body{height:auto!important;min-height:0!important}body{overflow:visible!important}</style><script>(${measureSample.toString()})();</script>`;
  const end = source.toLowerCase().lastIndexOf("</body>");
  return end < 0 ? source + runtime : source.slice(0, end) + runtime + source.slice(end);
}

// This variant is used only inside the sandboxed component preview.
export async function sendInlineSample(res, source) {
  const html = await source;
  return res.set("Cache-Control", "private, no-store").type("html").send(inlineSampleHTML(html));
}
