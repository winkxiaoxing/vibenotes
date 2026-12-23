import { academicMasters } from "../../shared/academic-masters.js";
import { cue } from "./slide-motion.js";
import { chartSpec } from "./charts.js";
import { fail } from "../core/utils.js";

const mono = "Liberation Mono",
  roman = "Liberation Serif",
  sans = "Noto Sans CJK SC",
  serif = "Noto Serif CJK SC",
  digits = "DejaVu Sans";
const serial = (i) => String(i).padStart(2, "0");
const blend = (a, b, t) =>
  [0, 2, 4]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - t) +
          parseInt(b.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const divide = (s) => {
  const split = s.indexOf("｜");
  return split === -1 ? [s, ""] : [s.slice(0, split), s.slice(split + 1)];
};

// An image establishes place. A labelled measurement is always editable.
// All geometry here is physical inches on a 13 1/3 by 7 1/2 inch canvas.
export async function drawAcademic(
  ppt,
  slide,
  parts,
  layout,
  o,
  { art, put, units },
) {
  const { W, H, series, page } = o;
  const { motif, lead, points, evidence } = parts.studio;
  const master = Object.hasOwn(academicMasters, series)
    ? academicMasters[series]
    : academicMasters.RESONANCE;
  const { mark, bright } = master,
    ink = o.ink,
    brand = o.accent,
    paper = o.bg;
  const night = series === "NIGHT" || master.cover === "panorama",
    textile = series === "WEFT" || master.cover === "folio",
    lab = series === "RESONANCE" || master.cover === "paths",
    grid = series === "OFFSHORE" || master.cover === "grid";
  const soft = paper === master.paper ? master.soft : blend(paper, brand, 0.13);
  const hair = blend(paper, ink, 0.33),
    detail = blend(paper, ink, 0.78);
  const section = parts.section || series || "";
  const caption = parts.citation || o.input.project.name;
  const face = textile ? serif : sans;
  const numFace = textile ? roman : digits;
  const pad = 0.54,
    width = W - 2 * pad,
    end = W - pad;
  const build = (i, key) =>
    i && parts.motion?.build ? { objectName: "VN:build:" + i + ":" + key } : {};
  const text = (s, x, y, w, h, sz, color = ink, extra = {}, group) => {
    if (!s) return;
    put(s, x, y, w, h, sz, color, {
      ...extra,
      ...(parts.motion?.objects && !group && sz >= 15
        ? cue(0, sz > 30 ? "lift" : "detail", s)
        : build(group, "文字 " + s.slice(0, 22))),
    });
  };
  function body(s, x, y, w, h, sz = 16, color = ink, group, opts = {}) {
    const rows = Math.max(1, Math.ceil((units(s) * sz) / (w * 66)));
    text(s, x, y, w, h, sz, color, { rows, fontFace: face, ...opts }, group);
  }
  const small = (s, x, y, w, color = detail, extra = {}, i) =>
    text(s, x, y, w, 0.31, 11.7, color, { bold: true, ...extra }, i);
  const number = (s, x, y, w, h, pt, color = brand, extra = {}, i) =>
    text(
      s,
      x,
      y,
      w,
      h,
      pt,
      color,
      { fontFace: numFace, bold: !textile, ...extra },
      i,
    );
  function panel(x, y, w, h, color, group = 0, shape = "rect") {
    slide.addShape(ppt.ShapeType[shape], {
      x,
      y,
      w,
      h,
      fill: { color },
      line: { transparency: 100 },
      objectName: "底色",
      ...build(group, "底色"),
    });
  }
  function line(
    x,
    y,
    x2,
    y2,
    color = hair,
    pt = 0.8,
    group = 0,
    arrow = false,
  ) {
    slide.addShape(ppt.ShapeType.line, {
      x: Math.min(x, x2),
      y: Math.min(y, y2),
      w: Math.abs(x2 - x),
      h: Math.abs(y2 - y),
      flipV: y2 < y,
      flipH: x2 < x,
      line: {
        color,
        width: pt,
        ...(arrow ? { endArrowType: "triangle" } : {}),
      },
      objectName: "关系线",
      ...build(group, "关系线"),
    });
  }
  const rule = (x, y, w, col = hair, pt = 0.7, group) =>
    line(x, y, x + w, y, col, pt, group);
  const dot = (x, y, r, color, group) =>
    panel(x - r, y - r, 2 * r, 2 * r, color, group, "ellipse");
  const fill = (c) => {
    slide.background = { color: c };
  };
  function footer(col = detail, x = pad, w = width) {
    rule(x, 6.88, w, blend(paper, col, 0.45));
    small(caption, x, 6.99, w - 1, col, { bold: false });
    number(serial(page), x + w - 0.72, 6.98, 0.7, 0.31, 12.5, col, {
      align: "right",
    });
  }
  function stamp(str, x, y, w, col, align = "left") {
    text(str, x, y, w, 0.35, 12.2, col, {
      fontFace: sans,
      bold: true,
      align,
      charSpacing: 1.15,
    });
  }
  function top() {
    fill(paper);
    if (lab) {
      panel(0, 0, W, 0.52, brand);
      small(section, pad, 0.095, 8.5, "FFFFFF", { charSpacing: 0.75 });
      small(motif, end - 3.4, 0.095, 3.4, "FFFFFF", { align: "right" });
      text(parts.title, pad, 0.755, width, 0.64, 29, ink, {
        bold: true,
        fontFace: serif,
      });
      rule(pad, 1.53, width, brand, 1.1);
    } else if (textile) {
      text(parts.title, pad, 0.58, 9.45, 0.8, 29, ink, {
        fontFace: serif,
        bold: true,
      });
      stamp(section, pad, 0.18, 8, mark);
      number(motif, 10.1, 0.54, 2.68, 0.82, 33, mark, {
        align: "right",
        italic: true,
      });
      rule(pad, 1.54, width, ink, 0.7);
      rule(pad, 1.59, width, ink, 0.35);
    } else {
      if (!night && !grid) panel(0, 0, 0.14, H, brand);
      if (night) {
        dot(pad + 0.08, 0.425, 0.076, mark);
        rule(pad + 0.17, 0.425, 0.72, mark, 1.2);
      }
      stamp(section, pad + (night ? 1.02 : 0), 0.24, 8, brand);
      text(parts.title, pad, 0.68, 9.85, 0.77, 29, ink, { bold: true });
      number(motif, 10.57, 0.445, 2.22, 0.9, 28, mark, { align: "right" });
      rule(pad, 1.56, width, grid ? brand : hair, grid ? 1.45 : 0.9);
    }
    body(lead, pad, 1.74, width, 0.66, 16.5, detail);
    footer();
  }
  function entry(point, i, x, y, w, h, { labels = true } = {}) {
    const k = i + 1,
      off = labels ? 0.56 : 0;
    rule(x, y, w, hair, 0.68, k);
    if (labels) number(serial(k), x, y + 0.105, 0.49, 0.41, 14.5, mark, {}, k);
    text(
      point.title,
      x + off,
      y + 0.085,
      w - off,
      0.43,
      17.8,
      ink,
      { fontFace: face, bold: true },
      k,
    );
    body(point.copy, x + off, y + 0.535, w - off, h - 0.57, 14, detail, k, {
      valign: "top",
    });
  }
  if (layout === "study-front") {
    const [first, second] = divide(parts.title);
    // Use the author-supplied break, never infer words from a character count.
    const title = (x, y, w, size, c) => {
      text(first, x, y, w, 1.02, size, c, { fontFace: face, bold: true });
      text(second, x, y + 1.01, w, 1.02, size, c, {
        fontFace: face,
        bold: true,
      });
    };
    fill(paper);
    if (series === "KINEMATIC" || master.cover === "blueprint") {
      panel(0, 0, W, 0.77, ink);
      stamp(section, pad, 0.195, width, "FFFFFF");
      rule(pad, 1.37, 1.13, mark, 2.9);
      title(pad, 1.62, master.cover ? 4.86 : 5.1, 39, ink);
      number(motif, pad, 3.86, 4.78, 0.91, 44, mark);
      body(lead, pad, 5.04, 4.66, 1.32, 16.9, detail);
      await art(0, 5.49, 1.12, 7.36, 5.43);
      footer();
    } else if (grid) {
      await art(0, 5.47, 0.98, 7.64, 5.63);
      stamp(section, pad, 0.36, width, brand);
      rule(pad, 0.92, width, brand, 1.4);
      title(pad, 1.55, 5, 40, ink);
      number(motif, pad, 3.64, 4.64, 1.1, 53, mark);
      body(lead, pad, 5.02, 4.89, 1.26, 17.3, ink);
      footer();
    } else if (night) {
      await art(0, 0, 0, W, 4.05, true);
      panel(0, 4.05, W, 3.45, paper);
      panel(pad, 4.05, 3, 0.085, mark);
      stamp(section, pad, 4.4, 6, mark);
      text(first, pad, 4.94, 7.6, 0.78, 34, ink, { bold: true });
      text(second, pad, 5.83, 7.6, 0.77, 27, brand, { bold: true });
      number(motif, 8.35, 4.22, 4.42, 1.15, 55, mark, { align: "right" });
      body(lead, 8.13, 5.57, 4.62, 1.06, 15.5, ink, 0, { align: "right" });
      footer();
    } else if (textile) {
      await art(0, 0, 0, 6.35, H, true, 0.48);
      stamp(section, 6.9, 0.43, 5.85, mark);
      rule(6.9, 0.96, 5.85, mark);
      number(motif, 6.9, 1.24, 5.88, 0.79, 43, mark, { italic: true });
      title(6.9, 2.26, 5.9, 44, ink);
      body(lead, 6.91, 4.89, 5.77, 1.35, 17.3, ink);
      footer(ink, 6.9, 5.85);
    } else if (lab) {
      fill(ink);
      if (master.cover) await art(0, 6.12, 0.17, 7.04, 6.55);
      else await art(0, 6.36, 0.85, 6.43, 5.75, true, 0.51);
      stamp(section, pad, 0.72, 5.5, bright);
      rule(pad, 1.36, 5.28, bright);
      number(
        motif,
        pad,
        1.65,
        5.4,
        0.68,
        31,
        "C5CDF6",
        master.cover ? { fontFace: roman, italic: true, bold: false } : {},
      );
      title(pad, 2.52, 5.47, 39, "FFFFFF");
      body(lead, pad, 5.17, 5.32, 1.19, 16.5, "DBE3FD");
      footer("CED7F6");
    } else {
      await art(0, 6.45, 0, W - 6.45, H, true, 0.6);
      fill(ink);
      panel(6.31, 0, 0.14, H, mark);
      stamp(section, pad, 0.49, 5.36, "DBEAE1");
      number(motif, pad, 1.23, 5.25, 1.06, 55, bright);
      title(pad, 2.55, 5.46, 42, paper);
      body(lead, pad, 5.16, 5.13, 1.22, 17, "E3F1EC");
      footer("D5E5DD", pad, 5.17);
    }
    return;
  }
  top();
  if (layout === "study-chart" || layout === "study-matrix") {
    const { plain, track } = o;
    const x = pad,
      w = 7.38;
    if (layout === "study-chart") {
      const c = chartSpec(JSON.parse(evidence.text), o.input.assets);
      if (
        !["line", "bar"].includes(c.type) ||
        c.labels.length > 8 ||
        (c.series?.length || 1) > 3
      )
        fail(
          "SLIDE_CHART",
          "对读图支持折线或柱图，最多八个类别和三组数据。",
          422,
          { page },
        );
      const data = (
        c.series || [{ name: c.title || c.unit || "读数", values: c.values }]
      ).map((s) => ({ name: s.name, labels: c.labels, values: s.values }));
      const values = data.flatMap((s) => s.values);
      const area = { x, y: 3.06, w, h: 3.54 };
      track("chart", area);
      const curve = c.type === "line",
        chartInk = night ? "F5F4EC" : ink;
      small([c.title, c.unit].filter(Boolean).join("　/　"), x, 2.6, w, brand);
      slide.addChart(ppt.ChartType[c.type], data, {
        ...area,
        barDir: "col",
        barGrouping: "clustered",
        gapSizePct: 66,
        chartColors: [brand, mark, textile ? "85745D" : "399F95"],
        chartArea: { fill: { color: paper } },
        plotArea: { fill: { color: paper } },
        lineSize: 2.8,
        lineDataSymbol: "circle",
        lineDataSymbolSize: 7,
        lineSmooth: false,
        showValue: !curve,
        dataLabelPosition: "outEnd",
        dataLabelColor: chartInk,
        dataLabelFormatCode: o.labelNumberFormat(values),
        dataLabelFormatBold: true,
        dataLabelFormatFontSize: 12,
        dataLabelFormatFontFace: sans,
        catAxisLabelFontSize: 11.5,
        catAxisLabelFontFace: sans,
        catAxisLabelColor: chartInk,
        catAxisLineColor: hair,
        valAxisLabelFontSize: 11,
        valAxisLabelColor: detail,
        ...(Math.min(...values) >= 0 ? { valAxisMinVal: 0 } : {}),
        valAxisLineShow: false,
        valGridLine: { color: hair, size: 0.45, style: "solid" },
        catGridLine: { style: "none" },
        showLegend: data.length > 1,
        legendPos: "b",
        legendFontSize: 12,
        legendColor: chartInk,
        legendFontFace: sans,
        showCatName: false,
        showMarker: curve,
        showValAxisTitle: false,
      });
    } else {
      const data = evidence.rows.map((r) => r.map(plain));
      const vals = data.slice(1).flatMap((r) => r.slice(1).map(Number));
      const min = Math.min(...vals),
        max = Math.max(...vals);
      const area = { x, y: 2.72, w, h: 3.64 };
      const rows = data.map((r, i) =>
        r.map((s, j) => {
          const t = i && j ? (+s - min) / (max - min || 1) : 0;
          const shade = !i ? ink : !j ? soft : blend("F2F5FC", "233F80", t);
          return {
            text: s,
            options: {
              fill: { color: shade },
              color: !i || (j && t > 0.6) ? "FFFFFF" : ink,
              bold: !i || !j,
              align: "center",
            },
          };
        }),
      );
      track("table", area);
      slide.addTable(rows, {
        ...area,
        fontFace: sans,
        fontSize: 13.5,
        border: { color: paper, pt: 1.5, type: "solid" },
        color: ink,
        rowH: area.h / rows.length,
        colW: Array(rows[0].length).fill(w / rows[0].length),
        valign: "middle",
        margin: 0,
        autoPage: false,
        objectName: "可编辑数值矩阵",
      });
    }
    points.forEach((p, i) =>
      entry(p, i, 8.39, 2.78 + i * 1.95, 4.37, 1.84, { labels: false }),
    );
    return;
  }

  switch (layout) {
    case "study-index": {
      await art(0, pad, 2.62, 5.77, 3.94, true);
      points.forEach((p, i) => {
        const y = 2.62 + i * 1.34;
        rule(6.74, y, 6.02, hair, 0.75, i + 1);
        number(serial(i + 1), 6.74, y + 0.14, 1.2, 0.84, 35, mark, {}, i + 1);
        text(
          p.title,
          8.03,
          y + 0.13,
          4.63,
          0.41,
          18.5,
          ink,
          { bold: true, fontFace: face },
          i + 1,
        );
        body(p.copy, 8.04, y + 0.59, 4.66, 0.68, 13.2, detail, i + 1, {
          valign: "top",
        });
      });
      break;
    }
    case "study-story": {
      const right = textile || grid;
      const x = right ? pad : 7.44;
      await art(0, right ? 6.17 : pad, 2.58, 6.59, 4, true);
      const step = 4.08 / points.length;
      points.forEach((p, i) =>
        entry(p, i, x, 2.62 + i * step, 5.22, step - 0.025),
      );
      break;
    }
    case "study-plate": {
      // The entire illustration is visible for technical work. The side
      // labels belong to the plate, so no arrows depend on fixed pixel data.
      await art(0, pad, 2.54, 7.29, 4.04, false);
      points.forEach((point, i) => {
        const k = i + 1,
          yy = 2.64 + i * 1.32;
        dot(8.13, yy + 0.14, 0.069, mark, k);
        line(8.13, yy + 0.25, 8.13, yy + 1.05, hair, 0.8, k);
        text(
          point.title,
          8.42,
          yy - 0.025,
          4.26,
          0.43,
          16.4,
          brand,
          { bold: true, fontFace: face },
          k,
        );
        body(point.copy, 8.42, yy + 0.45, 4.34, 0.72, 13.7, detail, k, {
          valign: "top",
        });
      });
      break;
    }
    case "study-route": {
      // One chronology, three reading paths. Coordinates express sequence
      // only. A station and its incoming segment share one click.
      if (night) {
        const stops = [4.8, 4.8, 4.36, 4.36],
          span = width / 4;
        const rail = (x, y, x2, y2, i) => {
          line(x, y, x2, y2, soft, 10, i);
          line(x, y, x2, y2, brand, 3.2, i);
        };
        for (const [i, p] of points.entries()) {
          const k = i + 1,
            x = pad + i * span,
            mid = x + span / 2,
            above = i % 2 === 0;
          const from = i ? mid - span : pad,
            prev = i ? stops[i - 1] : stops[0],
            cy = stops[i];
          const [key, label] = divide(p.title);
          if (i === 2) {
            rail(from + 0.16, prev, x - 0.22, prev, k);
            rail(x - 0.22, prev, x + 0.22, cy, k);
            rail(x + 0.22, cy, mid, cy, k);
          } else rail(from + (i ? 0.16 : 0), prev, mid, cy, k);
          if (i === 3) rail(mid, cy, end, cy, k);
          const y = above ? 2.64 : 5.1;
          line(mid, cy, mid, above ? 4.11 : 5.04, mark, 1.2, k);
          dot(mid, cy, 0.174, mark, k);
          dot(mid, cy, 0.118, paper, k);
          dot(mid, cy, 0.055, ink, k);
          number(key, x + 0.09, y, 0.95, 0.53, 24, mark, {}, k);
          text(label, x + 1.16, y, 1.72, 0.53, 18, ink, { bold: true }, k);
          body(p.copy, x + 0.09, y + 0.61, 2.84, 0.89, 14, detail, k, {
            valign: "top",
          });
        }
        break;
      }
      if (lab) {
        const span = width / 4,
          baseline = 3.37;
        for (const [i, p] of points.entries()) {
          const k = i + 1,
            x = pad + i * span,
            cx = x + span / 2;
          const [key, label] = divide(p.title);
          if (i)
            line(
              cx - span + 0.54,
              baseline,
              cx - 0.56,
              baseline,
              brand,
              1.2,
              k,
              true,
            );
          dot(cx, baseline, 0.53, soft, k);
          dot(cx, baseline, 0.44, i === 2 ? mark : brand, k);
          number(
            key,
            cx - 0.34,
            baseline - 0.3,
            0.68,
            0.6,
            21,
            "FFFFFF",
            { align: "center" },
            k,
          );
          text(
            label,
            x + 0.12,
            4.12,
            span - 0.24,
            0.55,
            20,
            ink,
            { align: "center", fontFace: serif, bold: true },
            k,
          );
          rule(x + 0.14, 4.94, span - 0.28, hair, 0.72, k);
          body(p.copy, x + 0.14, 5.19, span - 0.28, 1.24, 15, detail, k, {
            valign: "top",
          });
        }
        break;
      }
      // Archive log. Staggering keeps the original registration dates together.
      const cy = 4.63;
      rule(pad, cy, width, brand, 1.8);
      for (const [i, p] of points.entries()) {
        const k = i + 1,
          x = pad + (i * width) / 4,
          mid = x + width / 8,
          above = i % 2 === 0,
          y = above ? 2.72 : 5.08;
        const [value, label] = divide(p.title);
        line(mid, cy, mid, above ? 4.28 : 4.99, mark, 1.5, k);
        dot(mid, cy, 0.16, paper, k);
        dot(mid, cy, 0.104, mark, k);
        number(value, x + 0.09, y, 1.12, 0.47, 20, mark, {}, k);
        text(
          label,
          x + 1.24,
          y,
          1.7,
          0.47,
          15.5,
          ink,
          { bold: true, fontFace: face },
          k,
        );
        body(p.copy, x + 0.09, y + 0.57, 2.79, 0.92, 14, detail, k, {
          valign: "top",
        });
      }
      break;
    }
    case "study-delta": {
      const gap = 0.16,
        span = (width - gap) / 2;
      points.forEach((p, i) => {
        const [value, descriptor] = divide(p.title);
        const x = pad + i * (span + gap),
          k = i + 1,
          col = i ? paper : ink;
        const background = i ? ink : soft;
        panel(x, 2.67, span, 3.85, background, k);
        text(
          descriptor,
          x + 0.32,
          2.91,
          span - 0.64,
          0.47,
          16.3,
          col,
          { bold: true },
          k,
        );
        number(
          value,
          x + 0.29,
          3.43,
          span - 0.56,
          1.48,
          65,
          i ? (night ? paper : bright) : brand,
          {},
          k,
        );
        rule(x + 0.32, 5.08, span - 0.64, blend(background, col, 0.48), 0.8, k);
        body(p.copy, x + 0.32, 5.29, span - 0.64, 1, 15.5, col, k);
      });
      break;
    }
    case "study-ledger": {
      const span = width / 3;
      points.forEach((p, i) => {
        const k = i + 1,
          x = pad + i * span;
        const [value, label] = divide(p.title);
        const accent = i === 2 ? mark : brand;
        if (i) line(x, 2.83, x, 6.48, hair, 0.85);
        const m = x + 0.19;
        small(
          label,
          m,
          2.94,
          span - 0.39,
          detail,
          { fontFace: face, bold: true },
          k,
        );
        number(value, m, 3.49, span - 0.38, 1.21, 52, accent, {}, k);
        rule(m, 4.99, span - 0.45, accent, 1.3, k);
        body(p.copy, m, 5.29, span - 0.47, 1.07, 15, ink, k, { valign: "top" });
      });
      break;
    }
    case "study-hub": {
      const cx = W / 2,
        cy = 4.61,
        r = 1.19;
      if (grid) {
        // The work order is the junction. Its checks light up as each
        // responsibility is explained. Every stroke is a DrawingML shape.
        panel(cx - 1.03, cy - 1.42, 2.2, 3.02, soft);
        panel(cx - 1.1, cy - 1.51, 2.2, 3.02, ink);
        panel(cx - 1.06, cy - 1.47, 2.12, 2.94, paper);
        panel(cx - 1.1, cy - 1.51, 2.2, 0.77, ink);
        number(motif, cx - 0.93, cy - 1.47, 1.86, 0.69, 23, bright, {
          align: "center",
        });
        for (let i = 0; i < 4; i++) {
          const y = cy - 0.4 + i * 0.48;
          panel(cx - 0.8, y - 0.105, 0.215, 0.215, soft);
          rule(cx - 0.38, y, 1.11, hair, 0.96);
          line(cx - 0.78, y, cx - 0.7, y + 0.067, brand, 1.55, i + 1);
          line(cx - 0.7, y + 0.067, cx - 0.55, y - 0.085, brand, 1.55, i + 1);
        }
      } else {
        dot(cx, cy, r + 0.14, soft);
        dot(cx, cy, r, ink);
        number(
          motif,
          cx - r + 0.19,
          cy - 0.65,
          2 * r - 0.38,
          1.3,
          29,
          night ? paper : bright,
          { align: "center" },
        );
      }
      points.forEach((p, i) => {
        const k = i + 1,
          left = i % 2 === 0,
          up = i < 2;
        const x = left ? pad : 8.92,
          y = up ? 2.83 : 5.02;
        const start = left ? x + 3.74 : x - 0.17;
        const bend = left ? start + 0.38 : start - 0.38;
        const anchor = cx + (left ? -1 : 1) * 1.1;
        const level = up ? cy - 0.47 : cy + 0.47;
        line(start, y + 0.22, bend, y + 0.22, brand, 1.32, k);
        line(bend, y + 0.22, anchor, level, brand, 1.32, k);
        dot(start, y + 0.22, 0.07, mark, k);
        dot(anchor, level, 0.083, mark, k);
        const x1 = left ? x : x + 0.16;
        text(
          p.title,
          x1,
          y,
          3.5,
          0.44,
          17.2,
          brand,
          { bold: true, fontFace: face },
          k,
        );
        body(p.copy, x1, y + 0.51, 3.57, 0.95, 14.7, detail, k, {
          valign: "top",
        });
      });
      break;
    }
    case "study-action": {
      if (grid || textile) {
        const span = width / 3;
        for (const [i, p] of points.entries()) {
          const k = i + 1,
            x = pad + span * i + 0.067;
          const [when, task] = divide(p.title);
          if (i) rule(x - span + 0.1, 3.91, span, hair, 1.1, k);
          if (i === 2) rule(x + 0.1, 3.91, span - 0.26, hair, 1.1, k);
          number(
            when,
            x,
            2.69,
            span - 0.5,
            0.91,
            37,
            mark,
            { italic: textile },
            k,
          );
          dot(x + 0.1, 3.91, 0.112, brand, k);
          dot(x + 0.1, 3.91, 0.047, paper, k);
          text(
            task,
            x,
            4.25,
            span - 0.39,
            0.52,
            20,
            ink,
            { bold: true, fontFace: face },
            k,
          );
          body(p.copy, x, 5.01, span - 0.49, 1.46, 15.7, detail, k, {
            valign: "top",
          });
        }
        break;
      }
      points.forEach((p, i) => {
        const [when, task] = divide(p.title),
          k = i + 1,
          y = 2.65 + i * 1.3;
        rule(pad, y, width, hair, 0.8, k);
        number(when, pad, y + 0.17, 2.32, 0.83, 25, mark, {}, k);
        text(
          task,
          3.01,
          y + 0.21,
          3.48,
          0.76,
          19.6,
          ink,
          { bold: true, fontFace: face },
          k,
        );
        body(p.copy, 6.83, y + 0.15, 5.9, 0.91, 15.3, detail, k);
      });
      break;
    }
    default:
      throw Error("缺少学术构图 " + layout);
  }
}
