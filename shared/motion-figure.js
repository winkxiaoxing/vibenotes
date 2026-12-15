// Static publication plates share the numeric models with the interactive studies.
import { attentionMatrix, raySamples, attentionWords } from "./motion-lab.js";
import { causalRow, quantileSamples } from "./motion-research.js";
import { sceneSVG, scenes } from "./motion.js";
import { styleIds } from "./motion-styles.js";

const label = (x, y, value, color, size = 17, anchor = "start") =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}">${value}</text>`;
const rect = (x, y, width, height, fill) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const path = (points, stroke, width = 2) =>
  `<polyline points="${points.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join(" ")}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;

function publicationArtwork(kind, time, options = {}) {
  const scene = scenes.find((s) => s.id === kind);
  const param = scene.parameter;
  const value = Math.max(
    param.min,
    Math.min(param.max, options[param.key] ?? param.value),
  );
  const theme = {
    background: "#fffefa",
    text: "#263b40",
    accent: "#20685e",
    ...(styleIds.has(kind) ? scene.colors : null),
    ...options.theme,
  };
  for (const key of ["text", "background", "accent"])
    if (!/^#[a-f0-9]{6}$/i.test(theme[key]))
      throw new Error("Invalid figure color");
  if (!["attention", "mask", "rayfield", "sampling"].includes(kind))
    return sceneSVG(kind, time, { ...options, theme, publication: true });
  const { background: bg, text: ink, accent } = theme;
  let body = rect(0, 0, 690, 230, bg);
  const rule = (x, y, w) => `<g opacity=".26">${rect(x, y, w, 1, ink)}</g>`;
  if (kind === "attention" || kind === "mask") {
    const masked = kind === "mask";
    const row =
      (masked ? Math.floor(time * 0.9) : Math.floor(time / 1.1)) %
      attentionWords.length;
    const weights = masked
      ? causalRow(1, row, Math.round(value))
      : attentionMatrix(value)[row].weights;
    body +=
      label(18, 29, "查询词元　" + attentionWords[row], ink, 22) +
      label(
        672,
        29,
        masked ? "可见前缀内归一化" : "全序列归一化",
        accent,
        17,
        "end",
      ) +
      rule(18, 44, 654);
    weights.forEach((w, i) => {
      const x = 32 + 108 * i,
        h = 75 * w;
      body +=
        label(x + 38, 75, attentionWords[i], ink, 18, "middle") +
        rect(x, 158 - h, 76, h, accent) +
        rule(x, 158, 76) +
        label(x + 38, 181, w === 0 ? "屏蔽" : w.toFixed(3), ink, 18, "middle");
    });
    body +=
      rule(18, 194, 654) +
      label(18, 219, "教学算例　·　T = " + (masked ? 1 : value), ink, 16) +
      label(
        672,
        219,
        "权重和　" + weights.reduce((a, b) => a + b, 0).toFixed(3),
        ink,
        17,
        "end",
      );
  } else if (kind === "rayfield") {
    const { samples } = raySamples(value),
      index = Math.floor(time * 5) % samples.length;
    const current = samples[index],
      x = (i) => 30 + i * 24;
    body +=
      label(18, 30, "各段对像素的贡献", ink, 22) +
      label(458, 30, "采样权重 wᵢ", accent, 16, "end") +
      rule(18, 47, 440);
    const maxWeight = Math.max(...samples.map((s) => s.weight), 0.001);
    samples.forEach((s, i) => {
      const y = 153 - (s.weight / maxWeight) * 83;
      body += `<g opacity="${i === index ? 1 : 0.55}">${rect(x(i), y, 15, 153 - y, accent)}</g>`;
    });
    body +=
      rule(18, 154, 440) +
      label(21, 182, "近端", ink) +
      label(455, 182, "远端", ink, 17, "end") +
      label(490, 29, "第 " + (index + 1) + " 段末端", ink, 20) +
      rule(490, 47, 182) +
      label(490, 83, "剩余透射率", ink, 16) +
      label(490, 122, current.remaining.toFixed(3), accent, 34) +
      label(
        490,
        163,
        "累计权重　" + (1 - current.remaining).toFixed(3),
        ink,
        17,
      ) +
      rule(18, 194, 654) +
      label(18, 219, "18 个等距采样点　·　解析密度", ink, 16) +
      label(672, 219, "wᵢ = Tᵢ αᵢ", ink, 18, "end");
  } else {
    const { weights, cdf, samples } = quantileSamples(Math.round(value));
    const x = (t) => 22 + t * 425;
    body +=
      label(18, 29, "从粗段权重到细样点", ink, 22) +
      rule(18, 46, 434) +
      label(18, 72, "粗段权重", ink, 16) +
      `<g opacity=".12">${rect(x(0.2), 81, x(0.5) - x(0.2), 93, accent)}</g>`;
    weights.forEach((w, i) => {
      const h = w * 30;
      body += rect(x(i / weights.length), 137 - h, 19, h, accent);
    });
    body += rule(18, 138, 434);
    samples.forEach((v) => {
      body += rect(x(v), 153, 2, 18, ink);
    });
    body +=
      label(x(0.35), 188, "0.20–0.50", ink, 15, "middle") +
      label(490, 29, "累计概率", ink, 20) +
      rule(490, 46, 182) +
      path(
        cdf.map((v, i) => [497 + (i * 166) / (cdf.length - 1), 169 - v * 108]),
        accent,
        3,
      ) +
      rule(490, 169, 182) +
      label(493, 187, "0", ink, 14) +
      label(668, 69, "1", ink, 14, "end") +
      rule(18, 194, 654) +
      label(
        18,
        219,
        weights.length + " 个粗区间　·　" + samples.length + " 个分位样点",
        ink,
        16,
      ) +
      label(672, 219, "逆 CDF 采样", ink, 17, "end");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="690" height="230" viewBox="0 0 690 230" role="img" aria-label="${scene.name}" font-family="Noto Sans CJK SC,sans-serif">${body}</svg>`;
}

export function publicationFigure(kind, time, options = {}) {
  const scene=scenes.find((s)=>s.id===kind), parameters={[scene.parameter.key]:Math.max(scene.parameter.min,Math.min(scene.parameter.max,options[scene.parameter.key]??scene.parameter.value))};
  for(const key of ["labels","durations"])if(options[key])parameters[key]=options[key];
  const theme=Object.fromEntries(["background","text","accent"].filter((key)=>options.theme?.[key]).map((key)=>[key,options.theme[key]]));
  const payload=JSON.stringify({schema:1,spec:{style:kind,parameters,...(options.content?{content:options.content}:{}),...(Object.keys(theme).length?{theme}:{})},time}).replace(/[&<>]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[c]);
  return publicationArtwork(kind,time,options).replace(/<svg\b[^>]*>/,(root)=>`${root}<metadata id="vibenotes-motion">${payload}</metadata>`);
}
