export const mix = (a, b, weight = 0.14) =>
  "#" +
  [0, 2, 4]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i + 1, i + 3), 16) * weight +
          parseInt(b.slice(i + 1, i + 3), 16) * (1 - weight),
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export function appearanceCSS(c, colors) {
  if (c.appearance !== "custom") return "";
  const bg = c.background || "#ffffff",
    ink = c.text || "#24354a",
    accent = c.accent || "#246d75";
  return `:root{--bg:${bg}!important;--background:${bg}!important;--paper:${bg}!important;--panel:${mix(ink, bg, 0.025)}!important;--ink:${ink}!important;--text:${ink}!important;--accent:${accent}!important;--muted:${colors?.muted ?? mix(ink, bg, 0.72)}!important;--rule:${colors?.rule ?? mix(ink, bg, 0.18)}!important;--soft:${colors?.wash ?? mix(accent, bg, 0.09)}!important}body{background:${bg}!important;color:${ink}!important}body :where(h1,h2,h3,h4,p,li,td,th,button,input,select,label){font-family:inherit!important}`;
}
export function appearanceRuntime(theme) {
  window.VibeNotesTheme = theme;
  const apply = () => {
    if (window.echarts)
      for (const el of document.querySelectorAll("[_echarts_instance_]")) {
        const chart = window.echarts.getInstanceByDom(el);
        if (!chart) continue;
        const opt = chart.getOption(),
          c = {
            backgroundColor: "transparent",
            textStyle: { color: theme.text, fontFamily: theme.font },
            legend: { textStyle: { color: theme.text } },
            title: { textStyle: { color: theme.text } },
          };
        for (const axis of ["xAxis", "yAxis"])
          if (opt[axis]?.length)
            c[axis] = opt[axis].map(() => ({
              axisLabel: { color: theme.text },
              axisLine: { lineStyle: { color: theme.muted } },
              splitLine: { lineStyle: { color: theme.rule } },
            }));
        chart.setOption(c);
      }
    window.dispatchEvent(new CustomEvent("vibenotes:theme", { detail: theme }));
  };
  const ready = Promise.resolve(window.__VIBENOTES_READY__).then(apply);
  window.__VIBENOTES_READY__ = ready;
}
