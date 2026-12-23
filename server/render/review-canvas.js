// Physical 16:9 report pages. The Office shapes remain editable and the
// source table, not a separate hand-drawn graphic, supplies the readings.
import { academicMasters, reviewForms } from "../../shared/academic-masters.js";
import { reviewTableStyle } from "./review-tables.js";
import { drawReportForm } from "./review-forms.js";
import { cue } from "./slide-motion.js";
import { drawAnalysis } from "./review-analysis.js";
import { drawExperiments } from "./review-experiments.js";
import { drawRegisters } from "./review-registers.js";
import { drawNarrative } from "./review-story.js";
import { drawComparisons } from "./review-comparisons.js";
import { fail } from "../core/utils.js";

const sans = "Noto Sans CJK SC",
  serif = "Noto Serif CJK SC";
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
const numeric = (v, precision = 2) => String(+Number(v).toFixed(precision));
const sign = (v, p = 2) => (v > 0 ? "+" : "") + numeric(v, p);

// PptxGenJS 4.0.1 writes numeric 0 as an empty <v> in category-chart
// workbooks, even though the chart cache has 0. Only at the XML boundary
// pass the literal "0". Both Excel and the chart still receive numeric
// cells. Leave a deliberately missing value missing.
export function officeChartSeries(series) {
  return series.map((s) => ({
    ...s,
    values: s.values.map((v) => (v === 0 ? "0" : v)),
  }));
}

export async function drawReview(
  ppt,
  slide,
  parts,
  layout,
  o,
  { art, put, units },
) {
  const { W, series, page, pageCount, chapter, chapterNames, track } = o;
  const { lead, motif, points, evidence } = parts.studio;
  const kind = layout.slice(7),
    night = series === "NIGHT" || series === "SCALE",
    textile = series === "WEFT" || series === "CORPUS",
    school = series === "RESONANCE" || series === "KINEMATIC";
  const custom = !Object.hasOwn(academicMasters, series);
  const m = custom ? academicMasters.RESONANCE : academicMasters[series];
  const journal = !custom && !!m.cover;
  const mark = custom ? o.accent : m.mark,
    bright = m.bright,
    brand = custom ? o.ink : o.accent,
    paper = o.bg,
    ink = o.ink;
  const soft = paper === m.paper ? m.soft : blend(paper, brand, 0.115);
  const light = blend(paper, brand, 0.055),
    hair = blend(paper, ink, 0.235),
    detail = blend(paper, ink, 0.806);
  const front = night ? paper : "FFFFFF",
    band = night ? soft : ink,
    bandType = night ? ink : "FFFFFF";
  const mid = night
    ? "64DBCC"
    : ["RETRIEVAL", "ROBOTICS", "GROUPED"].includes(series)
      ? "626FAC"
      : textile
        ? "456A67"
        : school
          ? "397390"
          : "247F84";
  const palette = [
    brand,
    mark,
    mid,
    night ? "B5AAFF" : "7288A3",
    night ? "FFE5AC" : "BA8143",
  ];
  const face = textile ? serif : sans,
    digits = textile ? "Liberation Serif" : "Liberation Sans";
  const L = 0.43,
    R = W - L,
    D = R - L;
  const target = (step, effect, label, dx) =>
    step === undefined || !parts.motion?.build
      ? {}
      : cue(step, effect, label, dx);
  const t = (
    s,
    x,
    y,
    w,
    h,
    pt,
    color = ink,
    step,
    extra = {},
    effect = "lift",
  ) => {
    const value = String(s);
    put(value, x, y, w, h, pt, color, {
      ...target(step, effect, value),
      ...extra,
    });
  };
  function copy(s, x, y, w, h, pt = 13.2, color = detail, step, extra = {}) {
    const len = units(String(s));
    let size = pt;
    let rows;
    do {
      rows = Math.max(1, Math.ceil((len * size) / (w * 67.6)));
      if (rows * size * 1.31 <= 72 * h + 0.25 || size <= 10.35) break;
      size -= 0.28;
    } while (size > 9);
    if (rows * size * 1.18 > h * 72 + 3)
      fail(
        "PPTX_LAYOUT_OVERFLOW",
        "请缩短这一段或分两页讲述。" + String(s).slice(0, 25),
        422,
        { page },
      );
    // Keep the last line legible. If one short phrase spills, either fit
    // it on the first line or give it a more balanced second line.
    const capacity = (w * 67.6) / size;
    if (rows === 2 && len - capacity < 5 && extra.valign === "top") {
      const flat = (w * 67.6) / len;
      if (flat >= pt * 0.91) {
        size = flat;
        rows = 1;
      } else w *= Math.max(0.75, (len / capacity) * 0.57);
    }
    t(
      s,
      x,
      y,
      w,
      h,
      size,
      color,
      step,
      { rows, fontFace: sans, wrap: rows > 1, ...extra },
      "detail",
    );
  }
  const label = (
    s,
    x,
    y,
    w,
    h = 0.32,
    pt = 12,
    c = ink,
    g,
    align = "left",
    effect = "lift",
  ) =>
    t(s, x, y, w, h, pt, c, g, { bold: true, align, fontFace: face }, effect);
  const num = (s, x, y, w, h, pt, c = brand, g, align = "left") =>
    t(
      s,
      x,
      y,
      w,
      h,
      pt,
      c,
      g,
      {
        bold: true,
        align,
        fontFace: /[\u4e00-\u9fa5]/.test(String(s)) ? sans : digits,
      },
      "number",
    );
  function box(
    x,
    y,
    w,
    h,
    c,
    step,
    effect = "fade",
    shape = "rect",
    name = "分区",
    flipV = false,
  ) {
    slide.addShape(ppt.ShapeType[shape], {
      x,
      y,
      w,
      h,
      line: { transparency: 100 },
      fill: { color: c },
      flipV,
      objectName: name,
      ...target(step, effect, name),
    });
  }
  function line(
    x,
    y,
    x2,
    y2,
    c = hair,
    pt = 0.73,
    g,
    arrow = false,
    effect = "reveal",
  ) {
    slide.addShape(ppt.ShapeType.line, {
      x: Math.min(x, x2),
      y: Math.min(y, y2),
      w: Math.abs(x2 - x),
      h: Math.abs(y2 - y),
      flipV: y2 < y,
      flipH: x2 < x,
      line: {
        color: c,
        width: pt,
        ...(arrow ? { endArrowType: "triangle" } : {}),
      },
      objectName: "连线",
      ...target(g, effect, "关系线"),
    });
  }
  const rule = (x, y, w, c, pt, g) => line(x, y, x + w, y, c, pt, g);
  const dot = (cx, cy, r, c, g, dx = 0) =>
    slide.addShape(ppt.ShapeType.ellipse, {
      x: cx - r,
      y: cy - r,
      w: 2 * r,
      h: 2 * r,
      line: { transparency: 100 },
      fill: { color: c },
      objectName: "数据标记",
      ...target(g, dx ? "marker" : "number", "数据标记", dx / W),
    });
  const tab = (s, x, y, w, g, c = band, fg = bandType, h = 0.4) => {
    box(x, y, w, h, c, g, "reveal");
    label(s, x + 0.13, y, w - 0.25, h, 13, fg, g);
  };
  let tableSequence = 0;
  function table(matrix, x, y, w, h, g, options = {}) {
    const {
      weights = matrix[0].map(() => 1),
      pt = 12,
      align = [],
      header = band,
      cell,
      emphasis,
    } = options;
    const widths = weights.map(
      (v) => (v * w) / weights.reduce((a, b) => a + b, 0),
    );
    const headerH = options.headerH ?? h / matrix.length;
    const rowH = (h - headerH) / (matrix.length - 1);
    const ordinal = tableSequence++;
    const register = options.register || kind;
    const styleCell = reviewTableStyle(register, ordinal, matrix, {
      paper,
      ink,
      detail,
      brand,
      mark,
      hair,
      light,
      soft,
      band: header,
      bandType,
    });
    const rows = matrix.map((r, i) =>
      r.map((value, j) => {
        const style = cell?.(i, j, value) ?? {};
        const bold = style.bold ?? (!i || j === 0 || i === emphasis);
        const sz = Math.min(
          (style.pt || pt) + (!i && !journal ? 0.05 : 0),
          ((widths[j] - 0.116) * 68) /
            Math.max(0.2, ...String(value).split("\n").map(units)),
          ((i ? rowH : headerH) * 50) / String(value).split("\n").length,
        );
        if (sz < 8.8)
          fail(
            "PPTX_LAYOUT_OVERFLOW",
            "请缩短表格单元或调整页型。" + String(value).slice(0, 22),
            422,
            { page },
          );
        return {
          text: String(value),
          options: {
            fontSize: +sz.toFixed(2),
            bold,
            align: align[j] || "center",
            ...styleCell(i, j, style, emphasis),
          },
        };
      }),
    );
    const area = { x, y, w, h };
    track("table", {
      ...area,
      register,
      ordinal,
      rows: matrix.length,
      columns: matrix[0].length,
    });
    slide.addTable(rows, {
      ...area,
      colW: widths,
      rowH: options.headerH ? matrix.map((_, i) => (i ? rowH : headerH)) : rowH,
      fontSize: pt,
      fontFace: sans,
      autoPage: false,
      margin: [0, 3 / 72, 0, 3 / 72],
      valign: "middle",
      paraSpaceAfterPt: 0,
      objectName: "依据表",
      ...target(g, "reveal", "台账 " + matrix[0].join(" ")),
    });
  }
  function chart(type, series, x, y, w, h, g, opts = {}) {
    const area = { x, y, w, h },
      curve = type === "line",
      ring = type === "doughnut";
    const values = series.flatMap((s) => s.values);
    track("chart", {
      ...area,
      plot: type,
      series: series.length,
      points: values.length,
    });
    slide.addChart(ppt.ChartType[type], officeChartSeries(series), {
      ...area,
      chartColors: palette,
      chartArea: { fill: { color: paper } },
      plotArea: { fill: { color: paper } },
      showTitle: false,
      showLegend: false,
      showCatName: false,
      showPercent: false,
      showLine: true,
      holeSize: 72,
      firstSliceAng: 270,
      showBorder: false,
      showValue: !curve && !ring,
      barDir: "col",
      barGrouping: "clustered",
      gapSizePct: 72,
      lineSize: 2.6,
      lineDataSymbol: "circle",
      lineDataSymbolSize: 6,
      lineSmooth: false,
      showMarker: curve,
      dataLabelPosition: "outEnd",
      dataLabelColor: ink,
      dataLabelFormatBold: true,
      dataLabelFormatCode: o.labelNumberFormat(values),
      dataLabelFormatFontFace: sans,
      dataLabelFormatFontSize: 11.3,
      catAxisLabelFontSize: 10.6,
      catAxisLabelFontFace: sans,
      catAxisLabelColor: ink,
      catAxisLineColor: hair,
      catAxisLabelRotate: 0,
      catGridLine: { style: "none" },
      valAxisLabelFontSize: 10,
      valAxisLabelFontFace: digits,
      valAxisLabelColor: detail,
      valAxisLineShow: false,
      ...(Math.min(...values) >= 0 ? { valAxisMinVal: 0 } : {}),
      valGridLine: { color: hair, size: 0.54, style: "solid" },
      ...opts,
      ...target(
        g,
        curve ? "track" : ring ? "photo" : "grow",
        "图表 " + series.map((s) => s.name).join(" "),
      ),
    });
  }
  function pointsBelow(start = 2, y = 5.66) {
    if (["mirror", "calculation", "window"].includes(kind)) {
      // Two annotations on independent baselines allow long notes to use
      // the full measure without narrowing the evidence above.
      const row = (6.967 - y) / 2;
      points.forEach(({ title, copy: text }, i) => {
        const top = y + row * i,
          col = i ? mark : brand;
        rule(L, top, D, hair, 0.77);
        label(title, L, top + 0.036, 3.1, row - 0.06, 14.25, col, start + i);
        copy(
          text,
          L + 3.31,
          top + 0.03,
          D - 3.31,
          row - 0.052,
          13.6,
          detail,
          start + i,
        );
      });
      return;
    }
    const span = (D - 0.28) / 2;
    const ribbon = ["grid", "paths"].includes(m.cover) && y <= 5.71;
    if (ribbon) {
      box(0, y - 0.043, W, 6.991 - y, light);
      line(W / 2, y + 0.083, W / 2, 6.861, hair, 0.85);
    }
    points.forEach(({ title, copy: body }, i) => {
      const x = L + i * (span + 0.28),
        g = start + i,
        c = i ? mark : brand;
      if (!ribbon) {
        rule(x, y, span, hair, 0.74);
        rule(x, y, 0.72, c, 2.4, g);
      }
      label(title, x, y + 0.082, span, 0.37, 15.4, c, g);
      copy(body, x, y + 0.516, span, 6.97 - y - 0.5, 13.3, detail, g, {
        valign: "top",
      });
    });
  }
  function sidePoints(x, y, w, h, start = 2) {
    points.forEach(({ title, copy: body }, i) => {
      const step = h / points.length,
        b = y + i * step,
        g = start + i,
        c = i ? mark : brand;
      rule(x, b, w, hair, 0.74);
      box(x, b + 0.16, 0.074, 0.28, c, g, "grow");
      label(title, x + 0.17, b + 0.09, w - 0.17, 0.415, 15.3, c, g);
      copy(body, x, b + 0.57, w, step - 0.605, 13.8, detail, g, {
        valign: "top",
      });
    });
  }
  // Keep a recognizable chapter location even when the author inserts a
  // second page in the same section. No hard-coded page-to-topic mapping.
  const nav = chapter && chapterNames.length > 1 && chapterNames.length <= 7;
  slide.background = { color: paper };
  const masthead = journal && m.cover === "index";
  const flag = journal && m.cover === "grid";
  const activeBand = journal && m.cover === "blueprint";
  if (masthead) {
    box(0, 0, W, 0.496, ink);
  } else if (flag) {
    box(0, 0, 4.79, 0.487, brand);
    rule(4.79, 0.487, R - 4.79, hair, 0.88);
  } else if (activeBand) {
    box(0, 0, W, 0.515, soft);
    box(0, 0, 0.14, 0.515, brand);
  } else if (journal && textile) {
    rule(L, 0.499, D, brand, 0.8);
    rule(L, 0.541, D, brand, 0.5);
  } else if (journal) {
    // A running head and a single active underline keep the navigation
    // visible without turning the top of the slide into a toolbar.
    rule(L, 0.525, D, hair, 0.85);
    rule(L, 0.525, 0.61, brand, 2.5);
  } else if (school) {
    box(0, 0, W, 0.475, ink);
    box(0, 0.463, W, 0.039, brand);
  } else if (custom) {
    box(0, 0, W, 0.494, blend(paper, ink, 0.075));
    box(0, 0, 0.16, 0.494, mark);
  } else if (textile) {
    rule(L, 0.485, D, brand, 0.8);
    rule(L, 0.523, D, brand, 0.42);
  } else if (night) {
    box(0, 0, W, 0.478, soft);
    dot(L + 0.056, 0.239, 0.055, mark);
    rule(L + 0.16, 0.239, 0.53, mark, 1.42);
  } else {
    box(0, 0, W, 0.464, soft);
    box(0, 0, 0.16, 0.464, brand);
  }
  const section = parts.section || series;
  const headColor = school ? "FFFFFF" : ink;
  label(
    section,
    L + (night && !journal ? 0.86 : 0),
    journal ? 0.055 : 0.02,
    (nav ? 4.35 : D) - (night && !journal ? 0.86 : 0),
    0.426,
    12.1,
    masthead || flag ? paper : journal ? brand : headColor,
  );
  if (nav) {
    const sx = 5.0,
      span = (R - sx) / chapterNames.length;
    chapterNames.forEach((name, i) => {
      const active = name === chapter,
        x = sx + span * i;
      if (active) {
        if (masthead || activeBand)
          box(
            x,
            0,
            span,
            activeBand ? 0.515 : 0.496,
            activeBand ? brand : paper,
          );
        else if (journal)
          rule(x + 0.08, flag ? 0.487 : 0.525, span - 0.16, mark, 2.6);
        else if (school) box(x, 0.01, span, 0.454, paper);
        else if (!textile)
          box(
            x,
            0,
            span,
            custom ? 0.494 : 0.464,
            night || custom ? mark : brand,
          );
        else rule(x + 0.08, 0.476, span - 0.16, mark, 2.8);
      }
      const c = masthead
        ? active
          ? brand
          : paper
        : activeBand
          ? active
            ? paper
            : detail
          : journal
            ? active
              ? mark
              : detail
            : active
              ? school
                ? brand
                : textile
                  ? mark
                  : front
              : school
                ? "C8D7EE"
                : detail;
      t(
        name,
        x + 0.048,
        journal ? 0.055 : 0.01,
        span - 0.096,
        0.424,
        active ? 12 : 11.4,
        c,
        undefined,
        { align: "center", bold: active, fontFace: face },
      );
    });
  }
  if (["brief", "steps", "bands", "workflow"].includes(kind)) {
    const w = units(motif) > 6.8 ? 2.67 : 1.96;
    const x = L + w + 0.24;
    if (kind === "steps" || kind === "workflow") {
      box(L, 0.704, w, 0.921, brand, 0);
      num(motif, L + 0.065, 0.757, w - 0.13, 0.76, 25.5, front, 0, "center");
    } else {
      num(motif, L, 0.687, w - 0.12, 0.917, 34, mark, 0, "center");
      line(L + w, 0.722, L + w, 1.576, hair, 1.15);
    }
    label(parts.title, x, 0.624, R - x, 0.545, 27.4, ink, 0);
    copy(lead, x, 1.157, R - x, 0.546, 14.45, detail, 0);
  } else if (!["verdict", "spread", "directory"].includes(kind)) {
    const wide = units(motif) > 7.5;
    const side = wide ? 2.55 : 1.98;
    label(
      parts.title,
      L,
      journal ? 0.625 : 0.587,
      D - side - 0.14,
      0.574,
      journal ? 29 : 26.8,
      ink,
      0,
    );
    num(
      motif,
      R - side,
      journal ? 0.6 : 0.567,
      side,
      0.618,
      textile || journal ? 28 : 24,
      mark,
      0,
      "right",
    );
    const indent = !textile && !journal;
    if (indent) box(L, 1.236, 0.065, 0.342, night ? mark : brand);
    copy(
      lead,
      L + (indent ? 0.19 : 0),
      journal ? 1.21 : 1.177,
      D - (indent ? 0.19 : 0),
      0.51,
      journal ? 15.5 : 14.35,
      detail,
      0,
    );
  }
  rule(L, 7.034, D, hair, 0.72);
  t(
    parts.citation || o.input.project.name,
    L,
    7.102,
    D - 1.4,
    0.264,
    10,
    detail,
  );
  label(
    serial(page) + "  /  " + serial(pageCount),
    R - 1.1,
    7.084,
    1.1,
    0.3,
    11,
    brand,
    undefined,
    "right",
  );

  const rows = evidence?.rows?.map((r) => r.map(o.plain));
  const ctx = {
    o,
    title: parts.title,
    lead,
    journal,
    L,
    R,
    W,
    D,
    paper,
    ink,
    brand,
    mark,
    mid,
    bright,
    detail,
    hair,
    light,
    soft,
    band,
    bandType,
    front,
    palette,
    night,
    school,
    textile,
    images: parts.studio.images,
    target,
    kind,
    points,
    evidence,
    rows,
    head: rows?.[0],
    data: rows?.slice(1),
    motif,
    t,
    label,
    copy,
    num,
    box,
    line,
    rule,
    dot,
    tab,
    table,
    chart,
    pointsBelow,
    sidePoints,
    art,
    serial,
    numeric,
    sign,
    blend,
    units,
  };
  if (Object.hasOwn(reviewForms, kind) && rows) return drawReportForm(ctx);
  if (["counts", "cycle", "curve", "sensitivity"].includes(kind))
    return drawExperiments(ctx);
  if (["measures", "fraction", "benchmark"].includes(kind))
    return drawRegisters(ctx);
  if (["pairs", "range", "wings", "heat", "effects"].includes(kind))
    return drawComparisons(ctx);
  if (
    ["photo", "plate", "plan", "route", "cross", "hub", "check"].includes(kind)
  )
    return drawNarrative(ctx);
  return drawAnalysis(ctx);
}
