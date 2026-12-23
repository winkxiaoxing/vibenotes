// Comparative registers: heterogeneous measurements remain on separate
// axes; cross-model gains are always computed within a single task.
import { comparisonFormat } from "./review-comparisons.js";
import { axisFor, subtract } from "./review-panels.js";

export function drawRegisters(c) {
  if (c.kind === "benchmark") return benchmark(c);
  if (c.kind === "fraction") return fraction(c);
  return measures(c);
}

function benchmark(c) {
  const {
    L,
    D,
    R,
    head,
    data,
    ink,
    brand,
    mark,
    detail,
    soft,
    light,
    hair,
    table,
    label,
    rule,
    line,
    box,
    num,
    chart,
    pointsBelow,
    blend,
    paper,
    numeric,
  } = c;
  const fmt = comparisonFormat(data.flatMap((r) => r.slice(1)));
  const gaps = data.map(([, a, b, v]) => [subtract(+v, +a), subtract(+v, +b)]);
  const palette = [brand, mark],
    leftW = 7.43,
    x = L + leftW + 0.337,
    w = R - x;
  const top = 2.325,
    h = 3.16,
    dy = h / (data.length + 1),
    step = dy / 2;
  const firstPeak = Math.max(...gaps.flat().map(Math.abs)) || 1;
  label("a   各项得分与分差", L, 1.813, 3.15, 0.36, 13.85, ink, 0);
  label(
    "每行最高分加粗",
    L + 3.24,
    1.835,
    leftW - 3.24,
    0.31,
    10.85,
    detail,
    0,
    "right",
  );
  rule(L, 2.205, leftW, hair, 0.82);
  table(
    [
      [
        head[0],
        ...head.slice(1).map((s, i) => "ABC"[i] + "  " + s),
        "C − A",
        "C − B",
      ],
      ...data.map((r, i) => [...r, ...gaps[i].map((v) => fmt(v, true))]),
    ],
    L,
    top,
    leftW,
    h,
    0,
    {
      weights: [1.85, 1.19, 1.19, 1.19, 0.918, 0.92],
      pt: 12.9,
      align: ["left", "center", "center", "center", "right", "right"],
      cell: (i, j) => {
        if (!i)
          return {
            pt: 11.35,
            ...(j >= 4 ? { fill: palette[j - 4], color: c.front } : {}),
          };
        if (!j) return { color: ink, bold: true, pt: 12.05 };
        const r = data[i - 1];
        if (j >= 4) {
          const v = gaps[i - 1][j - 4],
            color = palette[j - 4];
          return {
            color: ink,
            fill: blend(paper, color, 0.06 + (0.23 * Math.abs(v)) / firstPeak),
            bold: true,
          };
        }
        const isPeak = +r[j] === Math.max(...r.slice(1).map(Number));
        return {
          bold: isPeak,
          color: isPeak ? ink : detail,
          fill: isPeak ? soft : i % 2 ? light : paper,
        };
      },
    },
  );
  line(x - 0.164, 1.862, x - 0.164, top + h, hair, 0.75);
  label("b   两条基线", x, 1.812, 2.113, 0.355, 13.85, ink, 0);
  for (let j = 0; j < 2; j++) {
    const px = R - 2.239 + j * 1.193;
    box(px, 1.924, 0.148, 0.129, palette[j], 0);
    label(
      j ? "C − B" : "C − A",
      px + 0.213,
      1.824,
      0.791,
      0.32,
      12.1,
      palette[j],
      0,
    );
  }
  rule(x, 2.205, w, hair, 0.82);
  const bounds = axisFor(gaps.flat());
  const {
    valAxisMinVal: lo,
    valAxisMaxVal: hi,
    valAxisMajorUnit: unit,
  } = bounds;
  const margin = 0.172;
  for (let i = 0; i <= Math.round((hi - lo) / unit); i++) {
    const v = lo + unit * i,
      px = x + margin + ((w - 2 * margin) * (v - lo)) / (hi - lo);
    num(numeric(v, 5), px - 0.259, top, 0.518, dy, 10.55, detail, 0, "center");
  }
  // First category at the top: Excel's horizontal bars default to a
  // bottom-up category axis. Reverse the source arrays together.
  const labels = data.map((r) => r[0]).reverse();
  chart(
    "bar",
    [0, 1]
      .map((j) => ({
        name: head[3] + " − " + head[1 + j],
        labels,
        values: gaps.map((pair) => pair[j]).reverse(),
      }))
      .reverse(),
    x,
    top + dy,
    w,
    h - dy,
    1,
    {
      ...bounds,
      barDir: "bar",
      gapSizePct: 83,
      chartColors: palette.toReversed(),
      showValue: false,
      catAxisHidden: true,
      catAxisLineShow: false,
      catAxisLabelPos: "none",
      valAxisLabelPos: "none",
      valAxisLineShow: false,
      layout: { x: margin / w, y: 0, w: 1 - (2 * margin) / w, h: 1 },
    },
  );
  pointsBelow(2, 5.667);
}

// Dot scales (not zero-based bars) intentionally show the observed range.
// Expose both end points. For a constant column use a symmetric expansion.
export function measureBounds(values) {
  const lo = Math.min(...values),
    hi = Math.max(...values);
  if (hi === lo) {
    const pad = Math.max(1e-5, hi === 0 ? 1 : Math.abs(hi) * 0.1);
    return [lo - pad, hi + pad];
  }
  return [lo, hi];
}

function measures(c) {
  const {
    L,
    R,
    D,
    data,
    rows,
    head,
    table,
    num,
    dot,
    line,
    brand,
    mark,
    mid,
    ink,
    soft,
    detail,
    hair,
    light,
    paper,
    rule,
    label,
    t,
    pointsBelow,
  } = c;
  const k = head.length - 2;
  const width = k === 2 ? 6.13 : k === 3 ? 6.278 : 6.69;
  const x = L + width + 0.255,
    w = R - x,
    span = w / k;
  const top = 2.383,
    h = 3.12,
    dy = h / (data.length + 1);
  const series = head
    .slice(2)
    .map((name, i) => ({ name, values: data.map((row) => +row[i + 2]) }));
  const scales = series.map((s) => measureBounds(s.values));
  const colors = [brand, mark, mid, c.night ? "C1B2FF" : "735790"];
  label("a   条件与读数", L, 1.813, width * 0.54, 0.347, 13.7, ink, 0);
  t(
    "逐列标出最高值",
    L + width * 0.54,
    1.843,
    width * 0.46,
    0.278,
    10.9,
    detail,
    0,
    { align: "right" },
    "detail",
  );
  rule(L, 2.202, width, hair, 0.71);
  const maxWidth = (i) => Math.max(...rows.map((r) => c.units(r[i])));
  const stub = Math.min(2.04, Math.max(1.24, maxWidth(0) * 0.194 + 0.128));
  const note = Math.min(1.64, Math.max(0.93, maxWidth(1) * 0.171 + 0.12));
  const numericWidth = (width - stub - note) / k;
  table(rows, L, top, width, h, 0, {
    weights: [stub, note, ...series.map(() => numericWidth)],
    pt: 13,
    align: ["left"],
    cell(i, j, v) {
      if (!i)
        return j < 2
          ? { pt: 11.55 }
          : { fill: colors[j - 2], color: c.front, pt: 11.68 };
      if (j < 2) return { pt: 12.25, color: j ? detail : ink };
      const high = +v === Math.max(...series[j - 2].values);
      return {
        color: high ? ink : detail,
        fill: high ? soft : i % 2 ? light : paper,
        bold: high,
      };
    },
  });
  line(x - 0.135, 1.865, x - 0.135, top + h, hair, 0.69);
  label("b   各列独立刻度", x, 1.814, w * 0.52, 0.342, 13.7, ink, 0);
  t(
    "端点为列内极值，横向不跨列比较",
    x + w * 0.45,
    1.842,
    w * 0.55,
    0.294,
    10.58,
    detail,
    0,
    { align: "right" },
    "detail",
  );
  rule(x, 2.202, w, hair, 0.71);
  series.forEach(({ name, values }, j) => {
    const px = x + span * j,
      l = px + 0.205,
      r = px + span - 0.19,
      color = colors[j];
    const [lo, hi] = scales[j],
      vScale = (n) => l + ((r - l) * (n - lo)) / (hi - lo);
    const tag = top + 0.5 * dy,
      y0 = top + dy;
    const fmt = comparisonFormat(data.map((row) => row[j + 2]));
    label(
      name,
      px + 0.036,
      2.244,
      span - 0.072,
      dy * 0.51 + 0.072,
      11.55,
      color,
      0,
      "center",
    );
    for (let m = 0; m <= 2; m++) {
      const u = l + (m * (r - l)) / 2;
      line(u, y0, u, top + h, hair, m === 1 ? 0.47 : 0.63);
    }
    const constant = hi !== Math.max(...values);
    const scaleText = constant ? String(values[0]) : null;
    if (constant)
      num(scaleText, px, tag, span, dy * 0.473, 11, detail, 0, "center");
    else {
      num(fmt(lo), px + 0.11, tag, span * 0.44, dy * 0.473, 10.95, detail, 0);
      num(
        fmt(hi),
        px + span * 0.507,
        tag,
        span * 0.44,
        dy * 0.473,
        10.95,
        detail,
        0,
        "right",
      );
    }
    values.forEach((v, i) => {
      const y = y0 + (i + 0.5) * dy;
      rule(l, y, r - l, hair, 0.59);
      const point = vScale(v);
      dot(point, y, 0.083, color, 1);
      if (v === hi) dot(point, y, 0.033, paper, 1);
    });
    rule(l, top + h, r - l, hair, 0.53);
  });
  pointsBelow(2, 5.673);
}

function fraction(c) {
  const {
    L,
    R,
    D,
    table,
    data,
    head,
    label,
    t,
    num,
    box,
    brand,
    mark,
    light,
    soft,
    paper,
    hair,
    ink,
    detail,
    rule,
    line,
    pointsBelow,
  } = c;
  const width = 8.08,
    x = L + width + 0.346,
    w = R - x,
    y = 2.306,
    h = 3.186,
    dy = h / (data.length + 1);
  label("a   各项分母与计量范围", L, 1.816, width, 0.339, 13.6, ink, 0);
  rule(L, 2.18, width, hair, 0.75);
  const pct = data.map(([, n, k]) => (100 * k) / n);
  table(
    [
      [...head.slice(0, 3), "其余", head[3], "占比", head[4]],
      ...data.map(([item, n, k, unit, scope], j) => [
        item,
        n,
        k,
        subtract(+n, +k),
        unit,
        pct[j].toFixed(2) + "%",
        scope,
      ]),
    ],
    L,
    y,
    width,
    h,
    0,
    {
      weights: [1.33, 0.71, 0.81, 0.77, 0.76, 1, 1.87],
      align: ["left"],
      pt: 12.3,
      cell(i, j) {
        if (i && j === 5) return { color: mark, fill: soft, bold: true };
      },
    },
  );
  line(x - 0.18, 1.862, x - 0.18, y + h, hair, 0.72);
  label(
    "b   " + head[2] + "占" + head[1] + "的比例",
    x,
    1.816,
    w,
    0.339,
    13.6,
    ink,
    0,
  );
  rule(x, 2.18, w, hair, 0.75);
  for (let j = 0; j <= 4; j++) {
    const u = x + 0.146 + ((w - 0.292) * j) / 4;
    num(25 * j + "%", u - 0.238, y, 0.476, dy, 11.1, detail, 0, "center");
    line(u, y + dy, u, y + h, hair, 0.64);
  }
  pct.forEach((v, i) => {
    const step = y + (i + 1.5) * dy,
      ww = w - 0.292;
    box(x + 0.146, step - 0.104, ww, 0.208, soft, 0);
    if (v > 0)
      box(x + 0.146, step - 0.104, (ww * v) / 100, 0.208, brand, 1, "track");
    c.dot(x + 0.146 + (ww * v) / 100, step, 0.067, mark, 1);
  });
  pointsBelow(2, 5.68);
}
