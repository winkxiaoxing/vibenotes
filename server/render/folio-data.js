import { chartSpec } from "./charts.js";
import { fail } from "../core/utils.js";
import { officeChartSeries } from "./review-canvas.js";
export { drawFolioTable } from "./folio-tables.js";

// The worksheet and its plot use the same values, including zero and
// precision. No sorting: categories on a time or light scale carry order.
function graph(c) {
  const {
    o,
    evidence,
    ppt,
    slide,
    sans,
    definition,
    ink,
    paper,
    other,
    red,
    mark,
    mix,
  } = c;
  const spec = chartSpec(JSON.parse(evidence.text), o.input.assets);
  const { type, labels, title, unit } = spec;
  const src = spec.series || [{ name: title || "数值", values: spec.values }];
  if (
    type !== definition.data ||
    labels.length < (type === "radar" ? 3 : 2) ||
    labels.length > 6 ||
    labels.some((s) => String(s).length > 10) ||
    !title ||
    title.length > 26 ||
    (unit || "").length > 10 ||
    src.length > 4 ||
    src.some((s) => s.name?.length > 12) ||
    (type === "stacked" &&
      (src.length < 2 || src.some((s) => s.values.some((v) => v < 0))))
  ) {
    fail(
      "SLIDE_CHART",
      definition.role +
        "需要 " +
        definition.data +
        " 图、短标题和 2–6 个短标签。雷达图至少三轴，堆积图须有 2–4 组非负数。",
      422,
      { page: o.page },
    );
  }
  const series = src.map((s, j) => ({
    name: s.name || "系列 " + (j + 1),
    labels,
    values: s.values,
  }));
  const values = series.flatMap((s) => s.values);
  const ring = type === "pie",
    stack = type === "stacked",
    radar = type === "radar",
    curve = type === "line";
  const chartType = ring ? "doughnut" : stack ? "bar" : type;
  const palette = [
    red,
    ink,
    other,
    mix(red, paper, 0.46),
    mix(ink, paper, 0.5),
    mix(other, paper, 0.6),
  ];
  function plot(x, y, w, h, options = {}) {
    const {
      dark = false,
      colors,
      vertical = false,
      horizontal = false,
      showValues = false,
      g = 1,
      ...more
    } = options;
    const bg = dark ? ink : paper,
      fg = dark ? paper : ink;
    const hair = mix(fg, bg, 0.8);
    const thin = mix(fg, bg, 0.26);
    const count = ring ? labels.length : series.length;
    const defaultColors = dark
      ? [c.wash, mix(red, paper, 0.22), mix(other, paper, 0.4), paper]
      : palette;
    const area = { x, y: y + 0.418, w, h: h - 0.418 };
    c.text(
      [title, unit].filter(Boolean).join("   /   "),
      x + 0.05,
      y,
      w - 0.1,
      0.322,
      12.25,
      fg,
      { b: true, g },
    );
    o.track("chart", area);
    const axis = {
      ...(Math.min(...values) >= 0 ? { valAxisMinVal: 0 } : {}),
      ...(unit === "0–255" &&
      Math.min(...values) >= 0 &&
      Math.max(...values) <= 255
        ? { valAxisMaxVal: 255, valAxisMajorUnit: 51 }
        : {}),
      ...(unit === "%" &&
      stack &&
      labels.every(
        (_, i) => series.reduce((n, s) => n + s.values[i], 0) <= 100.00001,
      )
        ? { valAxisMaxVal: 100, valAxisMajorUnit: 20 }
        : {}),
    };
    slide.addChart(ppt.ChartType[chartType], officeChartSeries(series), {
      ...area,
      chartColors: (colors || defaultColors).slice(0, count),
      chartArea: { fill: { color: bg } },
      plotArea: { fill: { color: bg } },
      showTitle: false,
      showLegend: count > 1,
      legendPos: "b",
      legendColor: fg,
      legendFontSize: 11.7,
      legendFontFace: sans,
      showCatName: false,
      showPercent: false,
      showLine: true,
      showBorder: false,
      firstSliceAng: 270,
      holeSize: 65,
      radarStyle: "marker",
      barDir: horizontal || (stack && !vertical) ? "bar" : "col",
      barGrouping: stack ? "stacked" : "clustered",
      gapSizePct: stack ? 67 : 82,
      lineSize: radar ? 2.15 : 2.67,
      lineDataSymbol: radar ? "diamond" : "circle",
      lineDataSymbolSize: radar ? 5 : 7,
      lineSmooth: false,
      showMarker: curve || radar,
      showValue: showValues || type === "bar",
      dataLabelPosition: ring ? "bestFit" : curve ? "t" : "outEnd",
      dataLabelColor: fg,
      dataLabelFormatBold: true,
      dataLabelFormatCode: o.labelNumberFormat(values),
      dataLabelFormatFontFace: sans,
      dataLabelFormatFontSize: 11,
      catAxisLabelFontSize: 11,
      catAxisLabelFontFace: sans,
      catAxisLabelColor: fg,
      catAxisLineColor: hair,
      catAxisLabelRotate: 0,
      catAxisLabelFrequency: 1,
      catGridLine: radar
        ? { color: hair, size: 0.46, style: "solid" }
        : { style: "none" },
      valAxisLabelFontSize: 10,
      valAxisLabelFontFace: c.grotesk,
      valAxisLabelColor: thin,
      valAxisLineShow: false,
      valGridLine: { color: hair, size: 0.63, style: "solid" },
      ...axis,
      ...more,
      objectName: mark(title, g, curve ? "track" : ring ? "photo" : "grow"),
    });
  }
  return { plot, spec, series };
}

export async function drawFolioChart(c) {
  const {
    kind,
    W,
    H,
    series,
    title,
    lead,
    motif,
    ink,
    paper,
    red,
    wash,
    col,
    hair,
    other,
    heavy,
    roman,
    song,
    running,
    box,
    circle,
    photo,
    display,
    label,
    text,
    copy,
    point,
    rule,
    line,
    hand,
    mix,
    background,
  } = c;
  const { plot, spec, series: data } = graph(c);
  switch (kind) {
    case "lighting":
      background(ink);
      display(motif, 0.447, 0.255, 4.013, 1.719, 87, wash, { f: heavy });
      display(title, 0.51, 2.218, 3.981, 0.659, 23.1, paper, { b: true });
      copy(lead, 0.533, 3.159, 3.596, 1.247, 14.32, paper);
      line(4.751, 0.524, 4.751, 6.909, mix(paper, ink, 0.66), 0.87);
      plot(5.164, 0.502, 7.721, 4.789, {
        dark: true,
        colors: [wash, "D87658", paper, "94BACA"],
      });
      point(0, 0.521, 5.23, 3.661, 1.872, paper, wash, { g: 2, size: 13.82 });
      rule(5.35, 5.648, 7.298, red, 1.8, 3);
      display(c.points[1].title, 5.368, 5.931, 1.976, 0.57, 18.44, wash, {
        g: 3,
        b: true,
      });
      copy(c.points[1].copy, 7.499, 6.059, 5.148, 1.108, 14, paper, { g: 3 });
      break;
    case "wave": {
      label(motif, 0.589, 0.554, 2.17, red);
      display(title, 2.955, 0.294, 9.658, 0.807, 31, ink, { a: "right" });
      copy(lead, 2.401, 1.242, 10.229, 0.592, 14.47, ink, { a: "right" });
      plot(0.662, 1.982, 12.017, 3.628, { colors: [red, other, ink, hair] });
      c.points.forEach(({ title, copy }, i) => {
        const x = 0.74 + i * 6.165,
          g = i + 2;
        rule(x, 5.829, 5.602, red, 1.64, g);
        display(title, x, 6.011, 1.267, 0.57, 18.34, red, { g, b: true });
        c.copy(
          copy,
          x + 1.418,
          6.061,
          4.192,
          1.139,
          13.8,
          mix(ink, paper, 0.12),
          { g },
        );
      });
      break;
    }
    case "tones":
    case "stacks": {
      const quiet = kind === "tones";
      running();
      if (quiet)
        hand(motif, 8.873, 0.824, 3.614, 1.132, 51, red, { a: "right" });
      else {
        display(motif, 0.558, 1.209, 4.213, 1.047, 39, ink, {
          f: heavy,
          gap: 1.37,
        });
        box(0.597, 2.335, 2.864, 0.122, red);
      }
      const x = quiet ? 8.396 : 0.614;
      display(title, x, 2.849, 4.263, 0.695, 24.19, ink);
      copy(lead, x + 0.012, 3.731, 4.19, 1.381, 14.6, ink, { f: song });
      point(0, x + 0.015, 5.377, 4.16, 1.813, ink, red, {
        pt: 17,
        size: 13.83,
        g: 2,
      });
      plot(quiet ? 0.572 : 5.268, 1.243, 7.495, 5.635, {
        vertical: !quiet,
        colors: [ink, red, mix(other, paper, 0.58), other],
      });
      break;
    }
    case "iris": {
      await photo(0, 0, 0, 2.79, H, { focus: 0.5 });
      box(2.549, 0, 0.664, 2.099, "665F60", { side: "bottom" });
      c.globe(2.802, 5.863, 0.459);
      const pct =
        (100 * data[0].values[0]) / data[0].values.reduce((n, v) => n + v, 0);
      label(motif, 3.531, 0.711, 3.788, red);
      display(title, 3.507, 1.357, 4.01, 0.747, 27, ink);
      copy(lead, 3.549, 2.308, 3.885, 1.204, 14.52);
      display(pct.toFixed(1) + "%", 3.509, 3.638, 3.672, 0.958, 45, red, {
        f: roman,
        b: true,
        g: 1,
      });
      label(spec.labels[0], 3.544, 4.679, 3.241, col, { g: 1 });
      point(0, 3.554, 5.358, 3.995, 1.956, ink, red, {
        pt: 17.4,
        size: 13.75,
        g: 2,
      });
      plot(7.915, 1.04, 4.718, 5.67, {
        colors: [red, mix(other, paper, 0.58), ink, other, c.hair, c.wash],
      });
      break;
    }
    case "radial":
      running();
      display(title, 0.567, 0.873, 7.716, 0.778, 29);
      copy(lead, 0.604, 1.824, 8.116, 0.728, 14.87);
      plot(0.589, 2.697, 6.381, 4.524, { colors: [other, red, ink, c.hair] });
      display(motif, 8.81, 0.842, 3.856, 0.91, 32, red, {
        a: "right",
        f: roman,
        i: true,
      });
      await photo(0, 10.937, 2.402, 1.879, 5.098, {
        side: "top",
        focus: 0.447,
      });
      point(0, 7.026, 2.916, 3.54, 1.871, ink, red, { g: 2 });
      point(1, 7.026, 5.031, 3.54, 1.961, ink, red, { g: 3 });
      break;
    case "elevation":
      running();
      rule(0, 0.887, W, ink, 1.34);
      display(title, 0.523, 1.099, 8.032, 0.862, 31);
      copy(lead, 0.572, 2.119, 8.359, 0.894, 15.24);
      plot(0.536, 3.083, 8.392, 3.982, { colors: [ink, red, other, c.hair] });
      box(9.465, 0.901, W - 9.465, H - 0.901, red);
      display(motif, 9.92, 1.293, 3.019, 0.891, 33, paper, { b: true });
      for (let i = 0; i < 2; i++) {
        const y = 2.784 + i * 2.189;
        rule(9.939, y, 2.919, paper, 0.96, i + 2);
        point(i, 9.935, y + 0.179, 2.914, 1.764, paper, paper, {
          pt: 19.64,
          size: 14,
          g: i + 2,
        });
      }
      break;
    case "ratio":
      box(0, 0, W, 2.139, ink);
      label(motif, 0.451, 0.293, 3.42, paper);
      display(title, 0.429, 0.827, 7.124, 0.873, 32, paper);
      copy(lead, 8.021, 0.714, 4.8, 1.116, 15.2, paper, { b: true });
      plot(0.55, 2.687, 8.035, 4.319, {
        colors: [red, ink, mix(other, paper, 0.42), other],
      });
      line(9.056, 2.146, 9.056, H, ink, 1.27);
      display(
        String(
          Math.max(
            ...spec.labels.map((_, j) =>
              data.reduce((n, s) => n + s.values[j], 0),
            ),
          ),
        ),
        9.506,
        2.572,
        3.339,
        1.406,
        73,
        red,
        { f: c.grotesk, b: true, g: 1 },
      );
      label(
        "最大合计" + (spec.unit ? "  /  " + spec.unit : ""),
        9.537,
        4.151,
        3.247,
        ink,
        { g: 1 },
      );
      rule(9.554, 4.827, 3.272, ink, 1);
      point(0, 9.556, 5.078, 3.281, 1.993, ink, ink, { g: 2 });
      break;
    case "wash":
      background(ink);
      display(motif, 0.514, 0.276, 6.829, 1.978, 110, wash, { f: heavy });
      display(title, 7.473, 0.615, 5.378, 0.647, 25.95, paper);
      copy(lead, 7.497, 1.415, 5.153, 1.086, 14.24, paper);
      plot(0.666, 2.897, 8.728, 4.116, {
        dark: true,
        colors: ["C86048", wash, paper, other],
      });
      point(0, 9.8, 4.213, 2.94, 2.447, paper, wash, { g: 2, pt: 21.21 });
      rule(9.797, 3.758, 2.989, red, 3.19);
      break;
    case "flowers":
    case "ring": {
      const rose = kind === "flowers";
      const sum = data[0].values.reduce((n, v) => n + v, 0);
      if (rose) {
        box(0, 0, 5.918, H, wash);
        hand(motif, 0.711, 0.574, 4.754, 1.287, 60, red);
        display(title, 0.839, 2.225, 4.311, 0.697, 27.7, ink);
        copy(lead, 0.866, 3.092, 4.274, 0.819, 14.4, ink, { f: song });
        point(0, 0.852, 4.165, 4.387, 1.449, ink, red, { g: 2, size: 13.96 });
        point(1, 0.852, 5.779, 4.443, 1.544, ink, red, { g: 3, size: 13.96 });
      } else {
        display(motif, 7.116, 0.261, 5.766, 2.015, 114, ink, { f: heavy });
        display(title, 7.198, 2.499, 5.376, 0.664, 25);
        copy(lead, 7.219, 3.373, 5.392, 0.9, 14.54);
        point(0, 7.217, 4.519, 5.332, 1.27, ink, red, { g: 2, size: 13.91 });
        point(1, 7.217, 5.914, 5.332, 1.35, ink, red, { g: 3, size: 13.91 });
      }
      const x = rose ? 6.608 : 0.587,
        w = rose ? 6.067 : 5.867;
      plot(x, 0.601, w, 5.668, {
        colors: rose ? ["C7899F", "D8C6A8", red, ink, other, hair] : undefined,
      });
      text(
        spec.labels.map((s, j) => s + " " + data[0].values[j]).join("   ·   ") +
          "    /    合计 " +
          +sum.toFixed(6),
        x,
        6.526,
        w,
        0.478,
        13.57,
        ink,
        { a: "center", g: 1, b: true },
      );
      break;
    }
    case "chronicle":
      background(ink);
      box(0.317, 0.297, W - 0.634, H - 0.594, paper);
      display(motif, 0.827, 0.595, 5.093, 0.868, 32.25, red, {
        f: roman,
        b: true,
        i: true,
      });
      display(title, 6.238, 0.599, 5.927, 0.767, 27, ink, {
        a: "right",
        b: true,
      });
      copy(lead, 0.929, 1.829, 11.082, 0.668, 15.14, ink);
      plot(0.888, 2.591, 11.448, 3.039, {
        colors: [ink, red, other, mix(ink, paper, 0.71)],
      });
      box(0.847, 5.883, 2.578, 0.835, red, { g: 2 });
      display(c.points[0].title, 0.997, 6.019, 2.257, 0.555, 17.28, paper, {
        a: "center",
        g: 2,
        b: true,
      });
      text(c.points[0].copy, 3.809, 5.948, 8.348, 0.791, 14.29, ink, {
        g: 2,
        rows: 2,
      });
      break;
    case "signal":
      await photo(0, 0, 0, 4.627, 4.628);
      box(0, 4.628, 4.627, H - 4.628, ink);
      point(0, 0.53, 5.123, 3.714, 2.028, paper, wash, { pt: 19.74, g: 2 });
      label(motif, 5.257, 0.446, 6.135, red);
      display(title, 5.231, 1.052, 7.437, 0.846, 30.28, ink, { b: true });
      copy(lead, 5.264, 2.087, 7.205, 0.673, 15.52, ink);
      plot(5.168, 3.17, 7.44, 3.86, { showValues: data.length === 1 });
      break;
    case "pulse":
      running();
      hand(motif, 1.091, 0.887, 5.227, 1.211, 54.5, red);
      display(title, 7.509, 0.981, 4.973, 0.745, 28.33, ink, { a: "right" });
      copy(lead, 5.336, 1.998, 7.144, 0.839, 14.4, ink, {
        a: "right",
        f: song,
      });
      point(0, 0.945, 3.847, 2.704, 2.281, ink, red, { g: 2, size: 13.89 });
      plot(4.023, 2.916, 5.499, 3.83, { colors: [red, other, ink, hair] });
      point(1, 9.885, 4.893, 2.754, 2.156, ink, red, {
        a: "right",
        g: 3,
        size: 13.89,
      });
      break;
    case "bars":
      running(ink, 0.934, W - 0.934, 0.511);
      box(0.426, 0.382, W - 0.852, H - 0.764, null, { edge: hair, pt: 0.652 });
      display(title, 0.947, 1.534, 4.026, 0.867, 29.47, ink);
      hand(motif, 0.995, 2.581, 4.196, 0.948, 43.91, red);
      copy(lead, 1.021, 3.911, 3.978, 1.372, 14.39, ink, { f: song });
      point(0, 1.012, 5.237, 4.357, 1.677, ink, red, { size: 13.72, g: 2 });
      plot(5.705, 1.495, 6.582, 4.947, { horizontal: true });
      break;
    case "ribbon":
      background(ink);
      display(motif, 0.422, 0.407, 6.653, 1.687, 98.6, wash, { f: heavy });
      display(title, 7.691, 0.619, 5.047, 0.644, 26.33, paper, { a: "right" });
      copy(lead, 7.061, 1.496, 5.647, 0.927, 14.17, paper, { a: "right" });
      plot(0.564, 2.769, 8.989, 4.271, {
        dark: true,
        colors: ["C05040", wash, "8D8A87", paper],
      });
      rule(9.887, 3.425, 2.829, red, 2.87);
      point(0, 9.911, 3.966, 2.831, 2.916, paper, wash, { g: 2, size: 14.68 });
      break;
    default:
      fail("SLIDE_CHART", "未知的图表版式 " + c.layout, 422);
  }
}
