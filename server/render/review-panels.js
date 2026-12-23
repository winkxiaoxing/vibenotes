// The two panels share categories, not a y-axis. Office stores a real
// workbook behind each plot. Both workbooks and both editable tables come
// from this one series array, including on re-export of an edited draft.
import { contrast } from "./review-color.js";
import { comparisonFormat } from "./review-comparisons.js";

export const subtract = (b, a) => Number((b - a).toFixed(10));

export function panelDifferences(kind, series) {
  const last = series.length - 1;
  const pairs =
    kind === "profile"
      ? last === 3
        ? [
            [1, 0],
            [3, 2],
          ]
        : last === 2
          ? [
              [1, 0],
              [2, 1],
            ]
          : [[1, 0]]
      : series.slice(0, -1).map((_, i) => [last, i]);
  return pairs.map(([end, start]) => ({
    name: series[end].name + " − " + series[start].name,
    code:
      String.fromCharCode(65 + end) + " − " + String.fromCharCode(65 + start),
    values: series[end].values.map((v, j) =>
      subtract(v, series[start].values[j]),
    ),
  }));
}

// Preserve the natural zero of columns. Give signed data an explicit zero
// too; if every difference is zero keep a finite, non-degenerate axis.
export function axisFor(samples, percent = false) {
  const hi = Math.max(...samples, 0),
    lo = Math.min(...samples, 0);
  if (percent && hi <= 100 && lo >= 0)
    return { valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 25 };
  if (!hi && !lo)
    return { valAxisMinVal: -1, valAxisMaxVal: 1, valAxisMajorUnit: 0.5 };
  const unit = (hi - lo) / 4.5;
  const factor = 10 ** Math.floor(Math.log10(unit));
  const tick = Number(
    (
      ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(
        (n) => n * factor >= unit,
      ) ?? 10) * factor
    ).toPrecision(10),
  );
  return {
    valAxisMinVal: Number(
      (Math.floor(lo / tick + 1e-8) * tick).toPrecision(10),
    ),
    valAxisMaxVal: Number((Math.ceil(hi / tick - 1e-8) * tick).toPrecision(10)),
    valAxisMajorUnit: tick,
  };
}

// Keep the complete category name in the Excel workbook. Break compound
// labels at a word boundary only in the printed axis shared with the table.
export function wrapCategory(label, units, capacity) {
  if (units(label) <= capacity) return label;
  const cuts = Array.from({ length: label.length - 1 }, (_, i) => i + 1)
    .filter(
      (i) =>
        /[- /]/.test(label[i - 1]) ||
        /[a-z0-9][A-Z]|[\u4e00-\u9fff]/u.test(label.slice(i - 1, i + 1)),
    )
    .map((i) => [label.slice(0, i).trim(), label.slice(i).trim()])
    .filter((parts) => parts.every(Boolean))
    .sort((a, b) => Math.max(...a.map(units)) - Math.max(...b.map(units)));
  return cuts[0]?.join("\n") || label;
}
export function drawPanels(c, spec) {
  const {
    L,
    R,
    D,
    kind,
    table,
    chart,
    label,
    rule,
    line,
    brand,
    mark,
    mid,
    ink,
    detail,
    light,
    soft,
    paper,
    hair,
    blend,
    pointsBelow,
  } = c;
  const { labels, series, unit } = spec;
  const changes = panelDifferences(kind, series);
  const rawValues = series.flatMap((s) => s.values);
  const format = comparisonFormat(rawValues);
  const flexible = rawValues.some(
    (v) => (String(v).split(".")[1] || "").length > 2,
  );
  const n = series.length;
  const palette =
    n === 4
      ? [blend(paper, brand, 0.6), brand, blend(paper, mark, 0.59), mark]
      : n === 3
        ? [brand, mid, mark]
        : [brand, mark];
  const dcolors =
    changes.length === 3
      ? [brand, mid, mark]
      : changes.length === 2
        ? [brand, mark]
        : [mark];
  const diffUnit = unit === "%" ? "百分点" : unit;
  const sourceName = spec.title || "各组读数";
  const split = L + D * 0.525,
    gutter = 0.16;
  const top = 1.787,
    base = 5.5;
  const minCol =
    Math.min(split - gutter - L - 1.4, R - split - gutter - 1.02) /
    labels.length;
  const headers = labels.map((name) =>
    wrapCategory(name, c.units, ((minCol - 0.112) * 68) / 9.6),
  );
  const wrapped = headers.some((h) => h.includes("\n"));
  const tableH = [0, 0, 1.32, 1.47, 1.63][n] + (wrapped ? 0.115 : 0);
  const headerH = wrapped ? 0.455 : 0.344;
  const tableTop = base - tableH;
  const gapCount = changes.length;
  const caption =
    kind === "profile" && n === 4
      ? "组内差值"
      : kind === "profile" && n === 3
        ? "相邻两组之差"
        : gapCount > 1
          ? "末组相对各基线的差值"
          : "两组差值";
  line(split, top + 0.06, split, base, hair, 0.7);
  for (const g of [0, 1]) {
    const x = g ? split + gutter : L,
      w = g ? R - x : split - gutter - x;
    const rows = g ? changes : series;
    const colors = g ? dcolors : palette;
    const values = rows.flatMap((r) => r.values);
    const span = Math.max(...values.map(Math.abs)) || 1;
    const title = [g ? caption : sourceName, g ? diffUnit : unit]
      .filter(Boolean)
      .join("   /   ");
    const key = g ? mark : brand;
    label(g ? "b" : "a", x, top - 0.016, 0.27, 0.356, 17.5, key, g);
    label(title, x + 0.304, top, w - 0.304, 0.348, 13.3, ink, g);
    if (c.units(title) < 16)
      c.t(
        g ? "加粗各行最大绝对差" : "加粗各列最大值",
        x + w - 1.93,
        top + 0.036,
        1.93,
        0.29,
        10.0,
        detail,
        g,
        { align: "right" },
        "detail",
      );
    rule(x, top + 0.389, w, hair, 0.62, g);
    // A series is named immediately to the left of its row, so the cells
    // below the bars act as the x-axis. Explicit columns keep ticks aligned.
    const stub = g ? 1.02 : 1.4;
    const colW = (w - stub) / labels.length;
    const scaledHead = wrapped ? 10.35 : labels.length > 6 ? 10.5 : 11.4;
    const kindHere = g ? "line" : spec.type;
    const topPlot = top + 0.451;
    const geom = axisFor(values, !g && unit === "%");
    chart(
      kindHere,
      rows.map(({ name, values }) => ({ name, values, labels })),
      x,
      topPlot,
      w,
      tableTop - topPlot - 0.016,
      g,
      {
        chartColors: colors,
        showValue: false,
        gapSizePct: 54,
        // Contrasts are isolated dots. Joined segments would imply an
        // interpolation between unrelated evaluation sets.
        ...(g
          ? {
              lineSize: 0,
              lineDataSymbol: kind === "compare" ? "square" : "diamond",
              lineDataSymbolSize: 8.5,
              lineDataSymbolLineColor: paper,
              lineDataSymbolLineSize: 0.5,
            }
          : {}),
        ...geom,
        catAxisHidden: true,
        catAxisLineShow: false,
        catAxisLabelPos: "none",
        valAxisLabelFontSize: 10.0,
        valAxisLabelColor: detail,
        valAxisLabelFormatCode: "General",
        layout: { x: stub / w, y: 0.068, w: 1 - stub / w, h: 0.855 },
      },
    );
    const textRows = [
      [g ? "差值" : "组别", ...headers],
      ...rows.map((s, i) => [
        g ? s.code : String.fromCharCode(65 + i) + "   " + s.name,
        ...s.values.map((v) => {
          const s = format(v, g === 1);
          return flexible
            ? s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")
            : s;
        }),
      ]),
    ];
    table(textRows, x, tableTop, w, tableH, g, {
      headerH,
      weights: [stub, ...labels.map(() => colW)],
      pt: labels.length > 6 ? 11.4 : 12.6,
      align: [g ? "center" : "left"],
      cell(i, j, v) {
        if (!i) return { pt: j ? scaledHead : 11.3 };
        const hue = colors[i - 1];
        if (!j)
          return {
            fill: hue,
            bold: true,
            color: contrast(hue),
            pt: g ? 12.7 : 11.1,
          };
        const val = rows[i - 1].values[j - 1];
        const strongest =
          val !== 0 &&
          Math.abs(val) === Math.max(...rows[i - 1].values.map(Math.abs));
        if (g)
          return {
            color: ink,
            fill: blend(paper, hue, 0.045 + (0.275 * Math.abs(val)) / span),
            bold: strongest,
          };
        const leader = val === Math.max(...rows.map((s) => s.values[j - 1]));
        return {
          color: ink,
          fill: leader ? soft : i % 2 ? light : paper,
          bold: leader,
        };
      },
    });
    // The magnitude legend is verbal; shape, order and signed values carry
    // the same information in grayscale.
    rule(x, base, w, g ? mark : brand, 0.77, g);
  }
  pointsBelow(2, 5.66);
}
