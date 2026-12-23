import sharp from "sharp";
import { folioLayouts, folioMasters } from "../../shared/folio-layouts.js";
import { fail } from "../core/utils.js";
import { cue } from "./slide-motion.js";
import { drawFolioCover } from "./folio-covers.js";
import { drawFolioPhoto } from "./folio-photos.js";
import { drawFolioChart, drawFolioTable } from "./folio-data.js";

export const mix = (a, b, f) =>
  [0, 2, 4]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - f) +
          parseInt(b.slice(i, i + 2), 16) * f,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// Advances in em for the display letters used on posters. Do not guess
// using a CJK character count: in Impact, I and W differ by a factor of 3.
const capitals = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/! ";
const measures = {
  Impact: [
    51, 56, 56, 56, 42, 40, 56, 56, 29, 34, 54, 39, 72, 55, 55, 51, 55, 54, 52,
    47, 55, 53, 82, 49, 48, 40, 54, 39, 51, 54, 50, 54, 55, 40, 54, 55, 40, 28,
    18,
  ],
  "Times New Roman": [
    73, 67, 67, 73, 62, 56, 73, 73, 34, 39, 73, 62, 89, 73, 73, 56, 73, 67, 56,
    62, 73, 73, 95, 73, 73, 62, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 28, 34,
    25,
  ],
};
const noLine = { color: "FFFFFF", transparency: 100 };
const sans = "Noto Sans CJK SC",
  song = "Noto Serif CJK SC",
  roman = "Times New Roman",
  grotesk = "Arial",
  heavy = "Impact",
  mono = "Liberation Mono";
const serial = (n) => String(n).padStart(2, "0");

// Object sizes are in inches on the existing wide studio canvas. Every
// headline uses a single, editable paragraph. No slide is stored as a bitmap.
export async function drawFolio(ppt, slide, parts, layout, o, helpers) {
  const { W, H, series, page, pageCount } = o;
  const { units } = helpers;
  const { images, lead, motif, points, evidence } = parts.studio;
  const kind = layout.slice(6);
  const settings = Object.hasOwn(folioMasters, series)
    ? folioMasters[series]
    : {};
  const { title, section, citation } = parts;
  const { font = roman, wash = "DCDDDC", other = "74635B" } = settings;
  const script = settings.hand || "Z003";
  const ink = o.ink,
    paper = o.bg,
    red = o.accent;
  const body = font === "Impact" || font === "Arial" ? sans : song;
  const col = mix(ink, paper, 0.24),
    hair = mix(ink, paper, 0.69);
  const num = serial(page),
    total = serial(pageCount);
  const face = (s, f = font) => (/[\u3000-\u9fff]/u.test(s) ? body : f);
  const mark = (label, g, fx) =>
    g !== undefined && parts.motion?.build
      ? cue(g, fx, label).objectName
      : String(label).slice(0, 65);
  const background = (color = paper) => {
    slide.background = { color };
  };
  background();
  function text(value, x, y, w, h, pt, color = ink, opts = {}) {
    if (value === undefined || value === "") return;
    const s = String(value);
    const {
      f = sans,
      b = false,
      i = false,
      a = "left",
      g,
      fx = "lift",
      gap = 0,
      rows = 1,
      vertical = "middle",
      ...extra
    } = opts;
    if (f === settings.hand) o.lettering.add(f);
    const width = [...s].reduce((n, ch) => {
      const index = capitals.indexOf(ch);
      if (index >= 0 && measures[f]) return n + measures[f][index] / 100;
      if (f === script)
        return (
          n + (/[A-Z]/.test(ch) ? 0.72 : /[iljft ]/.test(ch) ? 0.26 : 0.447)
        );
      if (f === roman && /[a-z]/.test(ch))
        return n + (/[iljft]/.test(ch) ? 0.29 : /[mw]/.test(ch) ? 0.8 : 0.48);
      return n + units(ch);
    }, 0);
    const [along, across] = extra.vert ? [h, w] : [w, h];
    const size = Math.min(
      pt,
      (along * 70.65 * rows - gap * (s.length - 1)) /
        Math.max(0.25, width * (b ? 1.034 : 1)),
      (across * 72) / (rows * (f === heavy ? 1.115 : 1.2)),
    );
    if (size < 8.5)
      fail(
        "PPTX_LAYOUT_OVERFLOW",
        "请缩短这一栏文字或拆分页面。" + s.slice(0, 26),
        422,
        { page },
      );
    o.text(slide, s, x, y, w, h, +size.toFixed(2), {
      color,
      fontFace: f,
      bold: b,
      italic: i,
      fit: "shrink",
      wrap: rows > 1,
      align: a,
      valign: vertical,
      charSpacing: gap,
      lang: "zh-CN",
      objectName: mark(s, g, fx),
      ...extra,
    });
  }
  const display = (s, x, y, w, h, pt, color = ink, opts = {}) => {
    const f = opts.f || face(s);
    text(s, x, y, w, h, pt, color, {
      f,
      b: f === grotesk || f === sans,
      g: 0,
      ...opts,
    });
  };
  const label = (s, x, y, w, color = ink, opts = {}) =>
    text(s, x, y, w, 0.31, 11.4, color, {
      f: /[一-鿿]/u.test(s) ? sans : grotesk,
      b: true,
      gap: 0.7,
      ...opts,
    });
  const hand = (s, x, y, w, h, pt, color = red, opts = {}) =>
    text(s, x, y, w, h, pt, color, {
      f: /[一-鿿]/u.test(s) ? song : script,
      i: /[一-鿿]/u.test(s),
      g: 0,
      ...opts,
    });
  function copy(s, x, y, w, h, pt = 15, color = col, opts = {}) {
    const rows = Math.min(
      Math.ceil((units(s) * pt) / (w * 63)),
      Math.max(1, Math.floor((h * 72) / (pt * 1.25))),
    );
    text(s, x, y, w, h, pt, color, {
      rows: Math.max(1, rows),
      vertical: "top",
      g: 0,
      fx: "detail",
      ...opts,
    });
  }
  const box = (x, y, w, h, fill, options = {}) => {
    const {
      trans = 0,
      edge,
      pt = 1,
      g,
      kind = "rect",
      side,
      colors,
      name = "色块",
    } = options;
    const nm = mark(name, g, "reveal");
    slide.addShape(ppt.ShapeType[kind], {
      x,
      y,
      w,
      h,
      fill: fill ? { color: fill, transparency: trans } : noLine,
      line: edge ? { color: edge, width: pt } : noLine,
      objectName: side || colors ? o.frame({ w, h, side, colors }, nm) : nm,
    });
  };
  const line = (x, y, u, v, color = ink, pt = 0.95, arrow = false, g) => {
    slide.addShape(ppt.ShapeType.line, {
      x: Math.min(x, u),
      y: Math.min(y, v),
      w: Math.abs(u - x),
      h: Math.abs(v - y),
      flipH: u < x,
      flipV: v < y,
      line: {
        color,
        width: pt,
        ...(arrow ? { endArrowType: "triangle" } : {}),
      },
      objectName: mark(arrow ? "指向" : "分隔线", g, "reveal"),
    });
  };
  const rule = (x, y, w, color = ink, pt = 0.95, g) =>
    line(x, y, x + w, y, color, pt, false, g);
  const circle = (cx, cy, r, fill, options = {}) =>
    box(cx - r, cy - r, r * 2, r * 2, fill, {
      kind: "ellipse",
      name: "圆",
      ...options,
    });
  const globe = (x, y, r) =>
    circle(x, y, r, ink, { colors: ["999693", "5C595A", "141315"] });
  async function photo(i, x, y, w, h, opts = {}) {
    const {
      focus = 0.5,
      up = 0.5,
      alpha = 1,
      side,
      circle = false,
      g = 0,
    } = opts;
    const block = images[i],
      name = mark(block.alt || "图版 " + (i + 1), g, "photo");
    if (block.src.toLowerCase().endsWith(".svg")) {
      // Preserve the entire technical diagram, including animation metadata.
      return helpers.art(i, x, y, w, h, false, 0.5, name);
    }
    const source = o.input.assets.find(
      (a) => a.reference === block.src || "assets/" + a.name === block.src,
    );
    // Keep the full JPEG for future crop changes. imageBytes records asset
    // use in the render manifest and supplies PNG for non-Office formats.
    const png = await o.imageBytes(block);
    const jpg = source?.mime === "image/jpeg",
      bytes = jpg ? source.data : png;
    const { width, height } = await sharp(bytes).metadata(),
      scale = Math.max(w / width, h / height);
    const fullW = scale * width,
      fullH = scale * height;
    slide.addImage({
      data:
        "data:image/" +
        (jpg ? "jpeg" : "png") +
        ";base64," +
        bytes.toString("base64"),
      x,
      y,
      w: fullW,
      h: fullH,
      rounding: circle,
      transparency: Math.round(100 * (1 - alpha)),
      sizing: {
        type: "crop",
        x: Math.max(0, fullW - w) * focus,
        y: Math.max(0, fullH - h) * up,
        w,
        h,
      },
      altText: block.alt,
      objectName: side ? o.frame({ w, h, side }, name) : name,
    });
    o.track("image", { x, y, w, h });
  }
  function running(color = ink, x = 0.57, end = W - 0.57, y = 0.305) {
    label(section, x, y, Math.min(end - x - 1.54, 6.32), color);
    label(num + "   /   " + total, end - 1.46, y, 1.46, color, {
      a: "right",
      f: mono,
    });
  }
  function foot(color = col, x = 0.57, end = W - 0.57) {
    if (citation)
      text(citation, x, 6.941, end - x, 0.31, 10.4, color, { a: "left" });
  }
  function point(j, x, y, w, h, fg = ink, accent = red, opts = {}) {
    const { title, copy: desc } = points[j],
      g = opts.g ?? j + 1;
    const align = opts.a || "left";
    display(title, x, y, w, 0.45, opts.pt || 18, accent, {
      f: body,
      a: align,
      g,
      b: true,
    });
    copy(desc, x, y + 0.53, w, h - 0.53, opts.size || 14.45, fg, {
      g,
      a: align,
    });
  }
  const ctx = {
    o,
    ppt,
    slide,
    layout,
    kind,
    definition: folioLayouts[layout],
    W,
    H,
    series,
    section,
    citation,
    title,
    num,
    total,
    images,
    lead,
    motif,
    points,
    evidence,
    ink,
    paper,
    red,
    wash,
    col,
    hair,
    font,
    other,
    body,
    sans,
    roman,
    mono,
    grotesk,
    song,
    heavy,
    script,
    face,
    serial,
    background,
    text,
    display,
    label,
    hand,
    copy,
    point,
    photo,
    running,
    foot,
    box,
    circle,
    globe,
    line,
    rule,
    mark,
    mix,
    units,
  };
  if (evidence?.type === "chart") return drawFolioChart(ctx);
  if (evidence?.type === "table") return drawFolioTable(ctx);
  if (await drawFolioCover(ctx)) return;
  return drawFolioPhoto(ctx);
}
