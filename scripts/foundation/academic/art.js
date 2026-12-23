// Scientific figures are authored in physical view boxes. Keep all paths,
// labels and scales self contained so the original travels with the template.
import fs from "node:fs/promises";
export const C = {
  ink: "#0B1835",
  blue: "#244B89",
  sky: "#4C7BBF",
  ice: "#9EC1E6",
  violet: "#784497",
  lilac: "#C9A6E3",
  amber: "#FFB347",
  red: "#AE452D",
  pine: "#24695F",
  sea: "#006778",
  stone: "#51647D",
  line: "#C7D4E5",
  bg: "#F2F6FB",
  white: "#FFFFFF",
  slate: "#1F3254",
};
const clean = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
export const svg = (w, h, body, alt) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img"><title>${clean(alt)}</title>${body}</svg>`;
export const many = (n, build) =>
  Array.from({ length: n }, (_, i) => build(i)).join("");
export const box = (x, y, w, h, c, alpha = 1, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" opacity="${alpha}" fill="${c}"/>`;
export const path = (d, c, width = 1, fill = "none", alpha = 1, dash = "") =>
  `<path d="${d}" stroke="${c}" stroke-width="${width}" fill="${fill}" opacity="${alpha}"${dash ? ' stroke-dasharray="' + dash + '"' : ""}/>`;
export const ln = (x, y, u, v, c = C.line, w = 1, alpha = 1, dash = "") =>
  path(`M${x} ${y} L${u} ${v}`, c, w, "none", alpha, dash);
export const pt = (x, y, r, c, stroke = "none", w = 1, alpha = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${stroke}" stroke-width="${w}" opacity="${alpha}"/>`;
export const text = (
  x,
  y,
  s,
  size,
  color = C.ink,
  weight = 400,
  align = "start",
  font = "Noto Sans CJK SC",
  extras = "",
) =>
  `<text x="${x}" y="${y}" font-family="${font}" text-anchor="${align}" font-weight="${weight}" font-size="${size}" fill="${color}" ${extras}>${clean(s)}</text>`;
export const serif = (
  x,
  y,
  s,
  size,
  c,
  weight = 400,
  align = "start",
  italic = false,
) =>
  text(
    x,
    y,
    s,
    size,
    c,
    weight,
    align,
    "Liberation Serif",
    italic ? 'font-style="italic"' : "",
  );
export const label = (
  x,
  y,
  s,
  sz = 20,
  col = C.ink,
  align = "start",
  weight = 700,
) => text(x, y, s, sz, col, weight, align, "Liberation Sans");
export const grid = (x, y, w, h, n, m, c = C.line, alpha = 0.5) =>
  many(n + 1, (i) =>
    ln(x + (w * i) / n, y, x + (w * i) / n, y + h, c, 1, alpha),
  ) +
  many(m + 1, (i) =>
    ln(x, y + (h * i) / m, x + w, y + (h * i) / m, c, 1, alpha),
  );
export const gradient = (id, colors, vertical = false) =>
  `<defs><linearGradient id="${id}" x1="0%" y1="0%" x2="${vertical ? 0 : 100}%" y2="${vertical ? 100 : 0}%">${many(colors.length, (i) => `<stop offset="${(100 * i) / (colors.length - 1)}%" stop-color="${colors[i]}"/>`)}</linearGradient></defs>`;
export const group = (x, y, body, rotate = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${rotate})">${body}</g>`;
export const saveArt = async (graphics) => {
  for (const [key, [alt, w, h, render]] of Object.entries(graphics)) {
    const source = svg(w, h, render(), alt);
    if (/NaN|undefined|Infinity/.test(source))
      throw Error("Invalid SVG " + key);
    await fs.writeFile("templates/_assets/vn-" + key + ".svg", source + "\n");
  }
};
