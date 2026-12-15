// Runs in a sealed document. The local motion bundle validates again at mount.
function mountArticleMotion() {
  const runtime = window.VibeNotesMotion;
  const hosts = document.querySelectorAll("[data-vn-timeline]");
  if (!runtime || hosts.length > 12) return;
  for (const host of hosts) {
    try {
      const spec = runtime.motionSpec(JSON.parse(host.dataset.vnTimeline));
      runtime.mount(host, spec.style, {
        ...runtime.motionOptions(spec),
        duration: spec.duration,
      });
    } catch {
      host.insertAdjacentText("afterend", "时间轴不可用，显示关键状态。");
    }
  }
}
export const motionRuntime = "(" + mountArticleMotion.toString() + ")();";
