import sharp from "sharp";
import { drawReview } from "./review-canvas.js";
import { drawFolio } from "./folio-slides.js";
import { cue } from "./slide-motion.js";
import { drawAcademic } from "./academic-slides.js";

// The master label travels with exported templates and editable copies.
const serif = "Noto Serif CJK SC",
  roman = "Liberation Serif",
  sans = "Noto Sans CJK SC",
  grotesk = "DejaVu Sans",
  condensed = "Liberation Sans Narrow",
  mono = "Liberation Mono";
const masters = {
  PILOT: ["F8F8EF", "003D31", "CAFD76", "00563F", roman],
  CAMPAIGN: ["F9F7F0", "10276B", "FFF0A5", "D33915", condensed],
  IDENTITY: ["F6F0FF", "302050", "69EED4", "4D28AB", grotesk],
  PAVILION: ["F8F5ED", "302C26", "F0C996", "984420", roman],
  PAPER: ["FCF6EA", "422316", "F4C18B", "A43A19", roman],
  VibeNotes: ["F4F7FF", "102655", "A2FFF2", "123FCC", grotesk],
  VOICE: ["F1F7FA", "061C34", "91F4F9", "006384", mono],
};
function units(str) {
  return [...str].reduce(
    (sum, c) =>
      sum +
      (/[一-鿿㐀-䶿　-〿！-～]/u.test(c)
        ? 1.02
        : /[WM@%]/.test(c)
          ? 0.99
          : /[il \-:./]/.test(c)
            ? 0.34
            : /[a-z0-9]/.test(c)
              ? 0.61
              : 0.76),
    0,
  );
}
export async function drawStudio(ppt, slide, parts, layout, o) {
  const { W, H, page, series } = o;
  const { images, lead, motif, points } = parts.studio;
  const [paper, dark, tint, accent, display] = Object.hasOwn(masters, series)
    ? masters[series]
    : [o.bg, o.ink, "FFE7AC", o.accent, grotesk];
  const literary = ["PAVILION", "PAPER"].includes(series);
  const tt = literary ? serif : sans,
    italic = series === "PAPER";
  const num = String(page).padStart(2, "0"),
    section = parts.section || series || "",
    title = parts.title;
  const source = parts.citation || o.input.project.name,
    m = 0.54;
  const bg = (color) => {
    slide.background = { color };
  };
  const rect = (x, y, w, h, color) =>
    slide.addShape(ppt.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color },
      line: { transparency: 100 },
      objectName: "版面底色",
    });
  const line = (x, y, w, color, h = 0.011) => rect(x, y, w, h, color);
  const put = (str, x, y, w, h, size, color = dark, opts = {}) => {
    const { rows = 1, ...style } = opts;
    // Use actual text boxes and a conservative first fit. PowerPoint can
    // still shrink edited copy; the slide is never a flattened screenshot.
    const pt = Math.min(
      size,
      (w * 70 * rows) / Math.max(1, units(str)),
      (h * 72) / (rows * 1.23),
    );
    o.text(slide, str, x, y, w, h, Math.max(9, +pt.toFixed(1)), {
      color,
      valign: "middle",
      fontFace: sans,
      fit: "shrink",
      wrap: rows > 1,
      ...style,
    });
  };
  const mark = (str, x, y, w, h, sz, col, extra) =>
    put(str, x, y, w, h, sz, col, {
      bold: !italic,
      fontFace: display,
      italic,
      ...extra,
    });
  const head = (x, y, w, h, sz, col, rows = 1) =>
    put(title, x, y, w, h, sz, col, { fontFace: tt, bold: true, rows });
  const para = (str, x, y, w, h, sz, col = dark, extra) => {
    const pref = Math.max(1, Math.ceil((units(str) * sz) / (w * 68)));
    const rows = Math.min(
      Math.max(1, Math.floor((h * 72) / (sz * 1.28))),
      pref,
    );
    put(str, x, y, w, h, sz, col, {
      fontFace: literary ? serif : sans,
      rows,
      ...extra,
    });
  };
  const label = (str, x, y, w, c = dark, extra) =>
    put(str, x, y, w, 0.28, 11, c, {
      fontFace: mono,
      bold: true,
      charSpacing: 1.18,
      ...extra,
    });
  const top = (col = dark, start = m, width = W - 2 * m, y = 0.31) => {
    label(section, start, y, width - 1.02, col);
    label(num, start + width - 0.88, y, 0.88, col, { align: "right" });
    line(start, y + 0.41, width, col);
  };
  const foot = (col = dark, start = m, width = W - 2 * m) => {
    line(start, 6.85, width, col);
    const compact = units(source) * 10.7 > width * 68;
    put(
      source,
      start,
      compact ? 6.89 : 6.95,
      width,
      compact ? 0.48 : 0.27,
      10.7,
      col,
      { rows: compact ? 2 : 1 },
    );
  };
  async function art(
    i,
    x,
    y,
    w,
    h,
    crop = false,
    focus = 0.5,
    name = parts.motion?.objects
      ? cue(0, "photo", images[i].alt || "图版").objectName
      : undefined,
  ) {
    const block = images[i],
      frame = { x, y, w, h };
    if (!crop || block.src.toLowerCase().endsWith(".svg")) {
      o.track("image", await o.plateImage(block, frame, name));
      return;
    }
    const bytes = await o.imageBytes(block);
    const meta = await sharp(bytes).metadata();
    const ratio = meta.width / meta.height;
    const sourceW = Math.max(w, h * ratio),
      sourceH = sourceW / ratio;
    // Preserve the complete source in the package for recropping in PowerPoint.
    slide.addImage({
      data: "data:image/png;base64," + bytes.toString("base64"),
      x,
      y,
      w: sourceW,
      h: sourceH,
      sizing: {
        type: "crop",
        x: (sourceW - w) * focus,
        y: Math.max(0, (sourceH - h) / 2),
        w,
        h,
      },
      altText: block.alt,
      objectName: name || block.alt || "摄影图版",
    });
    o.track("image", frame);
  }
  if (layout.startsWith("folio-"))
    return drawFolio(ppt,slide,parts,layout,o,{art,put,units});
  if (layout.startsWith("review-"))
    return drawReview(ppt, slide, parts, layout, o, { art, put, units });
  if (layout.startsWith("study-"))
    return drawAcademic(ppt, slide, parts, layout, o, { art, put, units });
  const stack = (x, y, w, h, fg = dark, hi = accent) => {
    const step = h / points.length;
    points.forEach(({ title, copy }, i) => {
      const b = y + i * step;
      line(x, b, w, hi);
      label(String(i + 1).padStart(2, "0"), x, b + 0.2, 0.46, hi);
      put(title, x + 0.56, b + 0.105, w - 0.56, 0.45, 17.3, fg, {
        bold: true,
        fontFace: tt,
      });
      para(copy, x + 0.56, b + 0.58, w - 0.56, step - 0.66, 14.9, fg, {
        valign: "top",
      });
    });
  };
  const columns = (x, y, w, h, fg = dark, hi = accent) => {
    const gap = 0.35,
      cw = (w - (points.length - 1) * gap) / points.length;
    points.forEach(({ title, copy }, i) => {
      const a = x + i * (gap + cw);
      line(a, y, cw, hi, i === 0 ? 0.041 : 0.011);
      put(title, a, y + 0.1, cw, 0.47, 18, hi, { bold: true, fontFace: tt });
      para(copy, a, y + 0.63, cw, h - 0.66, 15.4, fg, { valign: "top" });
    });
  };
  bg(paper);
  switch (layout) {
    case "studio-jacket": {
      if (series === "PAVILION") {
        await art(0, 0, 0, W, 4.87, true);
        // Title strip abuts the ground line. The site remains unobscured.
        rect(0, 4.85, W, 2.65, paper);
        mark(motif, m, 5.06, 6.06, 1.14, 62, dark);
        head(6.96, 5.08, 5.86, 0.49, 21, accent);
        para(lead, 6.96, 5.68, 5.76, 0.96, 15);
        label(num + "   /   " + section, m, 6.39, 6.1, accent);
        foot();
        break;
      }
      if (series === "PAPER") {
        await art(0, 4.68, 0, W - 4.68, H, true);
        rect(0, 0, 4.68, H, paper);
        label(section, m, 0.49, 3.77, accent);
        line(m, 0.98, 3.57, accent);
        mark(motif, 0.46, 1.31, 3.85, 2.57, 136, accent);
        head(m, 4.06, 3.92, 0.68, 28, dark);
        para(lead, m, 5, 3.84, 1.39, 15, dark);
        foot(accent, m, 3.62);
        break;
      }
      bg(dark);
      const end = 6.71;
      await art(0, end, 0, W - end, H, true);
      top(tint, m, end - 2 * m);
      mark(motif, m, 1.12, end - 2 * m, 1.68, 94, tint);
      head(m, 3.04, end - 0.93, 1.36, 36, paper, units(title) > 10 ? 2 : 1);
      para(lead, m, 4.66, end - 1.14, 1.31, 18, paper);
      foot(paper, m, end - 2 * m);
      break;
    }
    case "studio-poster": {
      bg(page === 1 ? paper : tint);
      top(dark);
      // Intentionally overprinted: a transparent silhouette passes in front
      // of one display word. All explanatory text is outside the silhouette.
      mark(motif, m, 0.83, 8.46, 2.85, 143, dark, {
        bold: true,
        fontFace: condensed,
      });
      await art(0, 0.45, 1.68, 8.18, 4.93);
      head(8.93, 1.18, 3.86, 1.28, 28, accent, units(title) > 8 ? 2 : 1);
      para(lead, 8.93, 2.51, 3.78, 1.62, 16.7, dark, { valign: "top" });
      if (points.length) stack(8.93, 4.12, 3.87, 2.55);
      else mark(num, 8.93, 4.68, 3.86, 1.66, 87, accent, { align: "right" });
      foot();
      break;
    }
    case "studio-report": {
      bg(dark);
      await art(0, 0, 0, 5.33, H, true, series === "PILOT" ? 0.84 : 0.5);
      const x = 5.9;
      top(tint, x, W - x - m);
      mark(motif, x, 1, W - x - m, 1.19, 65, tint);
      head(x, 2.32, W - x - m, 0.68, 28, paper);
      para(lead, x, 3.05, W - x - m, 0.92, 16.7, paper);
      columns(x, 4.45, W - x - m, 2.12, paper, tint);
      foot(paper, x, W - x - m);
      break;
    }
    case "studio-plate": {
      top(accent);
      head(m, 0.97, 9.1, 0.7, 31, dark);
      mark(motif, 9.75, 0.93, 3.04, 0.78, 40, accent, { align: "right" });
      para(lead, m, 1.78, W - 2 * m, 0.62, 16);
      await art(0, m, 2.64, 7.27, 3.9);
      stack(8.27, 2.63, 4.52, 4.06);
      foot();
      break;
    }
    case "studio-band": {
      bg(dark);
      top(paper);
      mark(motif, m, 0.87, 4.19, 0.93, 48, tint);
      head(4.98, 0.95, 7.8, 0.64, 28, paper);
      para(lead, 4.98, 1.62, 7.78, 0.74, 15, paper);
      await art(0, m, 2.49, W - 2 * m, 2.4);
      columns(m, 5.1, W - 2 * m, 1.59, paper, tint);
      foot(tint);
      break;
    }
    case "studio-steps": {
      rect(0, 0, 4.69, H, dark);
      top(tint, m, 3.6);
      mark(motif, m, 1, 3.65, 1.1, 55, tint);
      head(m, 2.21, 3.66, 1.18, 26, paper, 2);
      para(lead, m, 3.48, 3.63, 1.7, 16.4, paper);
      await art(0, 0.54, 5.17, 3.6, 1.79, true);
      const x = 5.31;
      points.forEach(({ title, copy }, i) => {
        const y = 0.48 + 2.06 * i;
        line(x, y, 7.48, accent);
        mark("0" + (i + 1), x, y + 0.21, 1.47, 1.06, 47, accent);
        put(title, x + 1.78, y + 0.2, 5.61, 0.48, 20, dark, {
          bold: true,
          fontFace: tt,
        });
        para(copy, x + 1.78, y + 0.79, 5.67, 1.03, 16, dark, { valign: "top" });
      });
      foot(dark, x, 7.48);
      break;
    }

    case "studio-comparison": {
      if (series === "PAVILION") {
        // A reading-distance detail set into the larger field of view.
        // The inset sits on its own mat, clear of the section description.
        await art(1, 7.61, 0, W - 7.61, H, true, 0.68);
        label(num + "    /    " + section, m, 0.36, 6.44, accent);
        line(m, 0.86, 6.49, accent);
        head(m, 1.04, 6.5, 0.68, 26, dark);
        para(lead, m, 1.9, 6.56, 0.98, 16);
        mark(motif, 0.5, 3.16, 2.67, 1.57, 84, accent);
        rect(3.52, 2.97, 5.1, 2.32, paper);
        await art(0, 3.68, 3.1, 4.8, 2.06, true, 0.46);
        columns(m, 5.4, 6.6, 1.38, dark, accent);
        foot(dark, m, 6.52);
        break;
      }
      top(accent);
      mark(motif, m, 0.93, 3.2, 0.66, 32, accent);
      head(3.98, 0.88, 8.81, 0.74, 29, dark);
      para(lead, m, 1.73, 12.22, 0.52, 16);
      for (let i = 0; i < 2; i++)
        await art(i, m + 6.31 * i, 2.37, 5.94, 2.67, true);
      columns(m, 5.26, W - 2 * m, 1.47);
      foot();
      break;
    }
    case "studio-triptych": {
      if (series === "PAPER") {
        // A hanging plan. Three optical centres descend from left to right.
        // These are separate, recroppable photographs and native captions.
        const origins = [0.54, 4.85, 9.26],
          ys = [1.61, 2.09, 2.57],
          ws = [4.04, 4.14, 3.54];
        label(section, m, 0.26, 6.7, accent);
        head(m, 0.58, 7.52, 0.73, 30, dark);
        mark(motif, 8.12, 0.28, 4.68, 1.2, 61, accent, { align: "right" });
        para(lead, 4.85, 1.31, 7.93, 0.63, 15.2);
        for (let i = 0; i < 3; i++) {
          const x = origins[i],
            y = ys[i],
            w = ws[i],
            h = [3.93, 3.67, 3.4][i];
          await art(i, x, y, w, h, true);
          put(points[i].title, x, y + h + 0.1, w, 0.36, 15.2, accent, {
            fontFace: serif,
            bold: true,
          });
          para(points[i].copy, x, y + h + 0.53, w, 0.5, 13.6);
        }
        line(m, 7.03, 7.56, accent);
        put(source, m, 7.085, 7.47, 0.24, 10, dark);
        label(num, 12.16, 7.037, 0.65, dark, { align: "right" });
        break;
      }
      top();
      head(m, 0.94, 8.2, 0.65, 27, dark);
      mark(motif, 9, 0.88, 3.78, 0.81, 40, accent, { align: "right" });
      para(lead, m, 1.67, W - 2 * m, 0.53, 16);
      for (let i = 0; i < 3; i++)
        await art(i, m + 4.2 * i, 2.36, 3.85, 2.48, true);
      columns(m, 5.06, W - 2 * m, 1.66);
      foot();
      break;
    }
    case "studio-window": {
      if (series === "PAPER") {
        bg("092C30");
        await art(0, 0, 0, 8.28, H, true, 0.53);
        const x = 8.73,
          span = W - x - 0.48;
        label(num + "  /  " + section, x, 0.4, span, tint);
        mark(motif, x - 0.07, 1.05, span, 1.26, 68, "F7DEB0");
        head(x, 2.53, span, 0.58, 21.5, paper);
        para(lead, x, 3.1, span, 0.99, 14.7, paper);
        stack(x, 4.26, span, 2.58, paper, tint);
        foot(tint, x, span);
        break;
      }
      // The image spans the upper edge, the inset block is a separate,
      // opaque foreground for the label on the left.
      await art(0, 0, 0, W, 4.68, true);
      rect(0, 0, 4.35, 4.68, dark);
      top(tint, m, 3.29);
      mark(motif, m, 1.23, 3.46, 1.06, 50, tint);
      head(m, 2.59, 3.44, 1.39, 26, paper, 2);
      para(lead, m, 4.93, 4.65, 1.57, 16.7, dark);
      columns(5.65, 5, 7.14, 1.75);
      foot();
      break;
    }
    case "studio-exhibit": {
      // A large plate and a smaller detail cross the stock colour boundary.
      rect(0, 0, 4.08, H, dark);
      await art(0, 0.55, 0.5, 4.76, 5.95, true);
      await art(1, 5.52, 3.82, 2.29, 2.62, true);
      label(num + "   /   " + section, 0.55, 6.84, 3.33, tint);
      mark(motif, 5.55, 0.45, 7.19, 1.16, 63, accent);
      head(5.58, 1.98, 7.18, 0.65, 30, dark);
      para(lead, 5.61, 2.74, 7.08, 0.84, 16);
      stack(8.04, 3.81, 4.73, 2.83);
      foot(accent, 4.63, 8.12);
      break;
    }
    case "studio-type": {
      bg(series === "IDENTITY" ? "AD9BFF" : tint);
      rect(8.07, 0, W - 8.07, H, dark);
      top(dark, m, 6.98);
      mark(motif, 0.49, 1.03, 7.02, 1.9, 106, dark);
      head(m, 3.11, 7.12, 0.71, 28, dark);
      para(lead, m, 4.05, 6.96, 0.94, 17);
      if (points.length) columns(m, 5.28, 7.04, 1.43, dark, dark);
      foot(dark, m, 6.98);
      await art(0, 8.46, 0.81, 4.48, 5.91);
      break;
    }
    case "studio-release": {
      if (series === "PAPER") {
        // Last plate: the red pencil returns as a strip across the centre.
        label(section, m, 0.38, 6.08, accent);
        mark(motif, 0.48, 0.83, 6.5, 1.41, 77, accent);
        head(7.36, 0.35, 5.34, 0.72, 24, dark);
        para(lead, 7.38, 1.14, 5.33, 0.87, 16.3);
        await art(0, 0, 2.45, W, 2.42, true);
        columns(m, 5.17, W - 2 * m, 1.57, dark, accent);
        foot();
        label(num, 12.12, 6.95, 0.66, accent, { align: "right" });
        break;
      }
      bg(dark);
      const end = 7.32;
      top(tint, m, end - 1.12);
      head(m, 1.14, 6.13, 1.25, 34, paper, units(title) > 12 ? 2 : 1);
      para(lead, m, 2.63, 6.14, 1.1, 18, paper);
      mark(motif, m, 3.93, 6.14, 1.78, 89, tint);
      foot(paper, m, end - 1.12);
      await art(0, end, 0, W - end, 4.07, true);
      rect(end, 4.07, W - end, H - 4.07, tint);
      stack(end + 0.4, 4.49, W - end - 0.8, 2.82, dark, dark);
      break;
    }
    case "studio-program": {
      top(accent);
      mark(motif, m, 1.03, 4.4, 1.32, 63, accent);
      head(m, 2.61, 4.72, 1.25, 28, dark, 2);
      para(lead, m, 4.22, 4.64, 1.66, 17);
      await art(0, 5.78, 1.06, 7.02, 3.52);
      columns(5.78, 4.85, 7.02, 1.91);
      foot();
      break;
    }
  }
}
