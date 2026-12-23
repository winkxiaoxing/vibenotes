import { contrast } from "./review-color.js";

// A source row must remain traceable all the way to its mark. Tables and
// labels use the author's precision. Geometry uses numbers, not display text.
export function comparisonFormat(values) {
  const places = Math.max(
    0,
    ...values.map((v) => (String(v).split(".")[1] || "").length),
  );
  const format = (value, signed = false) => {
    const number = Number(value);
    const absolute = Math.abs(number).toFixed(places);
    if (!Number(absolute)) return absolute;
    return (number < 0 ? "−" : signed ? "+" : "") + absolute;
  };
  return format;
}

export function drawComparisons(c) {
  if (c.kind === "heat" || c.kind === "effects") return heat(c);
  if (c.kind === "wings") return wings(c);
  return paired(c);
}

// Tables use one decimal for a relative change, but keep the source
// precision on absolute changes. A zero baseline has no finite rate.
export function changeRows(data) {
  const fmt = comparisonFormat(data.flatMap((r) => r.slice(1)));
  return data.map(([label, a, b]) => {
    const gap = +(+b - +a).toFixed(5);
    const percent = +a === 0 ? null : (100 * gap) / +a;
    const rate =
      percent === null
        ? "—"
        : (percent > 0 ? "+" : percent < 0 ? "−" : "") +
          (Math.abs(percent) >= 1e5
            ? Math.abs(percent).toExponential(1)
            : percent !== 0 && Math.abs(percent) < 0.05
              ? "<0.05"
              : Math.abs(percent).toFixed(1)) +
          "%";
    return { label, a, b, gap, percent, text: fmt(gap, true), rate };
  });
}

function niceCeiling(max) {
  const base = 10 ** Math.floor(Math.log10(max || 1));
  return +(
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * base >= max) || 10) *
    base
  ).toPrecision(8);
}

// Every source row shares the same vertical centre across the table,
// the paired absolute readings and the independently scaled difference.
function paired(c) {
  const {
    kind,
    L,
    R,
    D,
    head,
    data,
    ink,
    brand,
    mark,
    detail,
    hair,
    light,
    soft,
    paper,
    box,
    rule,
    line,
    num,
    label,
    table,
    dot,
    t,
    pointsBelow,
    numeric,
  } = c;
  const pct = kind === "pairs",
    rows = changeRows(data);
  const absmax = pct
    ? 100
    : niceCeiling(Math.max(...data.flatMap((r) => r.slice(1).map(Number))));
  const gs = rows.map((r) => r.gap),
    peak = Math.max(...gs.map(Math.abs)),
    high = niceCeiling(peak);
  const span = [
    Math.min(...gs) < 0 ? -high : 0,
    Math.max(...gs) > 0 || peak === 0 ? high : 0,
  ];
  const w = pct ? D * 0.485 : D * 0.513,
    split = L + w,
    a = split + 0.277,
    z = R - 0.115;
  const b = a + (z - a) * 0.51,
    end = b - 0.17,
    x0 = b + 0.224;
  const chartX = (v) => a + ((end - a) * v) / absmax;
  const deltaX = (v) => x0 + ((z - x0) * (v - span[0])) / (span[1] - span[0]);
  const top = 1.813,
    tableTop = 2.31,
    tableEnd = 5.486,
    cell = (tableEnd - tableTop) / (rows.length + 1),
    y1 = tableTop + cell;
  label(
    "a   " + (pct ? "原始百分数与变化量" : "原始数值与变化量"),
    L,
    top,
    w * 0.58,
    0.36,
    13.65,
    ink,
    0,
  );
  t(
    "变化率 = 差值 ÷ " + head[1],
    L + w * 0.52,
    top + 0.03,
    w * 0.48,
    0.296,
    10.8,
    detail,
    0,
    { align: "right" },
    "detail",
  );
  const fmt = (v) => (pct ? v + " (%)" : v);
  const unit = pct ? " (pp)" : "";
  table(
    [
      [head[0], fmt(head[1]), fmt(head[2]), "差值" + unit, "变化率"],
      ...rows.map((r) => [r.label, r.a, r.b, r.text, r.rate]),
    ],
    L,
    tableTop,
    w,
    tableEnd - tableTop,
    0,
    {
      weights: pct
        ? [1.51, 1.21, 1.17, 1.14, 1.1]
        : [1.96, 1.19, 1.08, 1.11, 1.12],
      align: ["left", "right", "right", "right", "right"],
      pt: 13,
      cell(i, j) {
        if (!i) return { pt: 11.75 };
        const r = rows[i - 1],
          extreme = peak && Math.abs(r.gap) === peak;
        return {
          color: [ink, brand, mark, ink, detail][j],
          fill: extreme ? soft : j === 3 || i % 2 === 1 ? light : paper,
          bold: j === 0 || j === 3 || !!extreme,
        };
      },
    },
  );
  const midCol = (a + end) / 2;
  label("b", a - 0.062, top, 0.24, 0.36, 15.3, ink, 0);
  dot(a + 0.36, top + 0.18, 0.065, brand, 0);
  label(head[1], a + 0.507, top, midCol - a - 0.53, 0.36, 12.25, brand, 0);
  box(midCol + 0.044, top + 0.121, 0.118, 0.118, mark, 0);
  label(
    head[2],
    midCol + 0.248,
    top,
    end - midCol - 0.17,
    0.36,
    12.25,
    mark,
    0,
  );
  label(
    "c   " + head[2] + " − " + head[1] + (pct ? "   /   pp" : ""),
    x0 - 0.072,
    top,
    z - x0 + 0.139,
    0.36,
    13.2,
    ink,
    0,
  );
  rule(L, top + 0.398, w, hair, 0.68);
  rule(a - 0.062, top + 0.398, end - a + 0.123, hair, 0.7);
  rule(x0 - 0.06, top + 0.398, z - x0 + 0.125, hair, 0.7);
  for (const x of [split + 0.113, b + 0.026])
    line(x, tableTop, x, tableEnd, hair, 0.56);
  const zero = deltaX(0);
  for (let j = 0; j <= 4; j++) {
    const value = (j / 4) * absmax,
      delta = span[0] + ((span[1] - span[0]) * j) / 4;
    for (const [x, v, base] of [
      [chartX(value), value, false],
      [deltaX(delta), delta, delta === 0],
    ]) {
      const anchor = x === z ? "right" : "center";
      num(
        (v < 0 ? "−" : "") + numeric(Math.abs(v), 7),
        x === z ? x - 0.524 : x - 0.314,
        tableTop,
        0.628,
        cell,
        10.8,
        base ? ink : detail,
        0,
        anchor,
      );
      line(x, y1, x, tableEnd, base ? ink : hair, base ? 0.94 : 0.48);
    }
  }
  rows.forEach((r, i) => {
    const cy = y1 + cell * (i + 0.5),
      p = chartX(+r.a),
      q = chartX(+r.b),
      off = Math.abs(q - p) < 0.19 ? 0.075 : 0;
    const x = deltaX(r.gap),
      dx = x - zero;
    const tone = r.gap < 0 ? mark : r.gap === 0 ? detail : brand;
    rule(a, cy, end - a, hair, 0.49);
    rule(x0, cy, z - x0, hair, 0.49);
    line(p, cy - off, q, cy + off, detail, 1.62, 0);
    dot(p, cy - off, 0.072, brand, 0);
    box(q - 0.058, cy + off - 0.058, 0.116, 0.116, mark, 0, "reveal");
    if (r.gap)
      box(Math.min(zero, x), cy - 0.034, Math.abs(dx), 0.068, tone, 1, "track");
    dot(x, cy, 0.081, tone, 1, Math.max(0, dx));
    if (peak && Math.abs(r.gap) === peak)
      dot(x, cy, 0.034, paper, 1, Math.max(0, dx));
  });
  pointsBelow(2, 5.67);
}

// Two conditions on each wing, or a single mirrored pair with both
// percentage-point difference and the ratio of shares (not a growth rate).
function wings(c) {
  const {
    L,
    R,
    W,
    head,
    data,
    brand,
    mark,
    detail,
    ink,
    hair,
    soft,
    paper,
    light,
    rule,
    label,
    t,
    num,
    box,
    line,
    pointsBelow,
  } = c;
  const dual = head.length === 5;
  const tenths = dual && c.o.series === "REASONING";
  const mid = W / 2,
    inner = dual ? 0.93 : 1.51,
    edge = dual ? 2.37 : 0.854;
  const width = mid - inner - L - edge;
  const top = 2.554,
    end = 5.498,
    step = (end - top) / data.length;
  const fmt = comparisonFormat(data.flatMap((r) => r.slice(1)));
  const diff = (first, second) => fmt(+second - +first, true);
  const bodyFont = step < 0.5 ? 12.3 : 13.3;
  label(head[0], mid - inner, 1.813, 2 * inner, 0.329, 14, ink, 0, "center");
  label(
    dual ? "两列数值  /  %" : "差值 (pp)   ·   右 / 左",
    mid - inner,
    2.2,
    2 * inner,
    0.292,
    11,
    detail,
    0,
    "center",
  );
  data.forEach((r, j) => {
    const y = top + j * step;
    box(
      mid - inner + 0.03,
      y + 0.012,
      2 * inner - 0.06,
      step - 0.024,
      j % 2 ? light : soft,
    );
    if (dual)
      label(
        r[0],
        mid - inner + 0.052,
        y,
        inner * 2 - 0.104,
        step,
        bodyFont,
        ink,
        0,
        "center",
      );
    else {
      const cut = mid - 0.147;
      label(
        r[0],
        mid - inner + 0.065,
        y,
        inner - 0.235,
        step,
        bodyFont,
        ink,
        0,
        "left",
      );
      const rate = +r[1] === 0 ? "—" : (+r[2] / +r[1]).toFixed(2) + "×";
      num(diff(r[1], r[2]), cut, y, 0.674, step, 12.7, ink, 1, "right");
      num(rate, cut + 0.746, y, 0.81, step, 12.5, mark, 1, "right");
    }
  });
  for (const side of [0, 1]) {
    const dir = side ? 1 : -1,
      zero = mid + inner * dir;
    const start = side ? zero : L;
    const offset = side ? 3 : 1,
      paint = side ? mark : brand;
    const numberX = side ? R - edge : L,
      graphX = side ? zero : zero - width;
    if (dual) {
      const names = head.slice(offset, offset + 2);
      const part = (edge + width) / 2;
      names.forEach((s, i) => {
        const x = start + part * i;
        box(x + 0.025, 1.914, 0.153, 0.143, i ? mark : brand, 0);
        label(s, x + 0.267, 1.798, part - 0.315, 0.359, 13.2, ink, 0);
      });
      const headers = side ? ["甲", "乙", "Δ pp"] : ["Δ pp", "甲", "乙"];
      headers.forEach((s, i) => {
        const change = s === "Δ pp",
          color = change ? detail : s === "甲" ? brand : mark;
        const text = change
          ? s
          : names[s === "甲" ? 0 : 1].split("·").at(-1).trim();
        label(
          text,
          numberX + 0.711 * i + (side ? 0.216 : 0),
          2.203,
          0.711,
          0.274,
          11.15,
          color,
          0,
          "center",
        );
      });
    } else
      label(
        head[side + 1] + "   /   %",
        start,
        1.797,
        width + edge,
        0.361,
        14.6,
        paint,
        0,
        side ? "right" : "left",
      );
    rule(start, 2.174, width + edge, hair, 0.69);
    for (const v of tenths ? [0, 20, 40, 60, 80, 100] : [0, 25, 50, 75, 100]) {
      const x = zero + (dir * width * v) / 100;
      num(v, x - 0.22, 2.202, 0.44, 0.266, 10.8, detail, 0, "center");
      if (!tenths) line(x, top, x, end, v ? hair : detail, v ? 0.44 : 0.71);
    }
    data.forEach((r, i) => {
      const y = top + i * step,
        cy = y + step * 0.5;
      const a = dual ? r[offset] : r[side + 1],
        b = dual ? r[offset + 1] : null;
      const draw = (v, color, yy, h, g) => {
        const len = (width * +v) / 100;
        if (tenths) box(graphX, yy - h / 2, width, h, soft);
        if (len > 0)
          box(side ? zero : zero - len, yy - h / 2, len, h, color, g, "reveal");
      };
      if (dual) {
        const h = Math.min(tenths ? 0.176 : 0.135, step * 0.297);
        draw(a, brand, cy - h * 0.61, h, side);
        draw(b, mark, cy + h * 0.61, h, side);
        const delta = diff(a, b);
        const vals = side ? [a, b, delta] : [delta, a, b];
        vals.forEach((s, j) => {
          const col = side ? j : (j + 2) % 3;
          num(
            s,
            numberX + j * 0.711 + (side ? 0.216 : 0),
            y,
            0.711,
            step,
            bodyFont,
            [brand, mark, ink][col],
            side,
            "center",
          );
        });
      } else {
        draw(a, paint, cy, step * 0.503, side);
        num(
          a,
          numberX,
          y,
          edge - 0.024,
          step,
          14.5,
          paint,
          side,
          side ? "right" : "left",
        );
      }
      rule(start, y + step, width + edge, hair, 0.44);
    });
    // Ten equal intervals. Clip the last interval at the exact score so
    // 99.0 and 99.5 retain their fractional lengths as well as their text.
    if (tenths)
      for (let j = 1; j < 10; j++) {
        const x = graphX + (width * j) / 10;
        line(x, top, x, end, paper, 1.32);
      }
  }
  pointsBelow(2, 5.67);
}

// One global zero-centred fill scale. The distribution panel always shows
// observed extrema; the connecting rule is not an uncertainty interval.
function heat(c) {
  const {
    L,
    R,
    D,
    head,
    data,
    kind,
    table,
    label,
    t,
    box,
    rule,
    num,
    dot,
    line,
    paper,
    detail,
    soft,
    hair,
    ink,
    brand,
    mark,
    blend,
    numeric,
    pointsBelow,
  } = c;
  const paired = kind === "effects";
  const rows = data.map((r) => r.slice(1).map(Number));
  const values = rows.flat(),
    max = Math.max(...values.map(Math.abs)),
    negative = Math.min(...values) < 0;
  const paint = (v) =>
    blend(paper, v < 0 ? mark : brand, Math.abs(v) / (max || 1));
  const fmt = comparisonFormat(data.flatMap((r) => r.slice(1)));
  const ab = /^A[ +]/.test(head[1]) && /^B[ +]/.test(head[3]);
  const w = paired ? 6.21 : head.length >= 6 ? 7.39 : 6.59,
    x = L + w + 0.33;
  const y = 2.352,
    h = 3.124,
    dy = h / (rows.length + 1);
  label(
    paired ? "a   同组对照" : "a   逐项读数",
    L,
    1.813,
    2.48,
    0.35,
    13.8,
    ink,
    0,
  );
  const lx = L + w - 3.37,
    span = 2.38,
    slices = 22;
  for (let i = 0; i < slices; i++) {
    const v =
      max * ((i / (slices - 1)) * (negative ? 2 : 1) - (negative ? 1 : 0));
    box(
      lx + (i * span) / slices,
      1.918,
      span / slices + 0.003,
      0.118,
      paint(v),
      0,
    );
  }
  num(
    negative ? numeric(-max, 5) : "0",
    lx - 1.024,
    1.83,
    0.926,
    0.295,
    11.4,
    detail,
    0,
    "right",
  );
  num(numeric(max, 5), lx + span + 0.094, 1.83, 0.891, 0.295, 11.4, detail, 0);
  if (negative) {
    line(lx + span / 2, 1.887, lx + span / 2, 2.077, ink, 0.64, 0);
  }
  table([head, ...data], L, y, w, h, 0, {
    weights: [head.length > 5 ? 1.515 : 1.395, ...head.slice(1).map(() => 1)],
    pt: head.length > 5 ? 12.0 : 12.95,
    align: ["left"],
    cell: (i, j, v) => {
      if (!i) return { pt: 11.15 };
      if (!j) return { fill: soft, color: ink, bold: true, pt: 12 };
      const fill = paint(+v);
      return { fill, color: contrast(fill), bold: max && Math.abs(+v) === max };
    },
  });
  line(x - 0.166, 1.841, x - 0.166, y + h, hair, 0.77);
  rule(L, 2.196, w, hair, 0.74);
  rule(x, 2.196, R - x, hair, 0.74);
  const profile = paired
    ? rows.map(([a, b, u, v]) => [+(b - a).toFixed(5), +(v - u).toFixed(5)])
    : rows;
  const raw = profile.flat(),
    lo = Math.min(...raw),
    hi = Math.max(...raw);
  const signed = lo < 0 && hi > 0;
  const xmax = niceCeiling(Math.max(...raw.map(Math.abs)));
  const min = lo < 0 ? -xmax : 0,
    mx = lo < 0 && hi <= 0 ? 0 : xmax;
  const across = R - x;
  const right = R - (paired ? 1.788 : 1.103),
    left = x + 0.181,
    start = y + dy;
  const sx = (v) => left + ((right - left) * (v - min)) / (mx - min);
  label(
    paired ? "b   处理减基线" : "b   同一行的最小值与最大值",
    x,
    1.809,
    across - 1.01,
    0.353,
    13.55,
    ink,
    0,
  );
  if (paired) {
    [brand, mark].forEach((color, i) => {
      const px = right + 0.251 + 0.792 * i;
      if (i) box(px + 0.031, 1.919, 0.117, 0.117, mark, 0);
      else dot(px + 0.083, 1.982, 0.067, brand, 0);
      label(
        ab ? (i ? "B 组" : "A 组") : i ? "后组" : "前组",
        px + 0.224,
        1.82,
        0.545,
        0.32,
        11.6,
        color,
        0,
      );
      label(
        ab ? (i ? "Δ B" : "Δ A") : i ? "Δ 后组" : "Δ 前组",
        px - 0.069,
        y,
        0.79,
        dy,
        11.25,
        color,
        0,
        "center",
      );
    });
  } else {
    dot(R - 1.037, 1.98, 0.064, mark, 0);
    label("中位数", R - 0.921, 1.828, 0.916, 0.307, 11.5, mark, 0);
    label("极差", right + 0.16, y, 0.84, dy, 11.75, detail, 0, "right");
  }
  for (let j = 0; j <= 4; j++) {
    const v = min + (j * (mx - min)) / 4,
      u = sx(v);
    num(numeric(v, 6), u - 0.346, y, 0.692, dy, 10.7, detail, 0, "center");
    line(
      u,
      start,
      u,
      y + h,
      signed && j === 2 ? ink : hair,
      j === 0 ? 0.7 : 0.46,
    );
  }
  profile.forEach((r, i) => {
    const cy = start + (i + 0.5) * dy;
    rule(x, cy + dy / 2, across, hair, 0.56);
    if (paired) {
      r.forEach((v, j) => {
        const col = j ? mark : brand,
          yy = cy + (j ? 1 : -1) * dy * 0.178;
        if (v !== 0)
          rule(
            Math.min(sx(0), sx(v)),
            yy,
            Math.abs(sx(v) - sx(0)),
            col,
            2.08,
            1,
          );
        if (j) box(sx(v) - 0.043, yy - 0.043, 0.086, 0.086, col, 1);
        else dot(sx(v), yy, 0.049, col, 1);
        num(
          fmt(v, true),
          right + 0.187 + 0.79 * j,
          cy - dy / 2,
          0.783,
          dy,
          12.9,
          col,
          1,
          "center",
        );
      });
    } else {
      const sorted = r.toSorted((a, b) => a - b);
      const first = sorted[0],
        last = sorted.at(-1);
      const median =
        (sorted[Math.floor(r.length / 2)] +
          sorted[Math.floor((r.length - 1) / 2)]) /
        2;
      if (first !== last)
        rule(sx(first), cy, sx(last) - sx(first), brand, 2.19, 1);
      for (const v of [first, last]) {
        line(sx(v), cy - 0.073, sx(v), cy + 0.073, brand, 1.4, 1);
      }
      dot(sx(median), cy, 0.085, paper, 1);
      dot(sx(median), cy, 0.064, mark, 1);
      num(
        comparisonFormat(data[i].slice(1))(last - first),
        right + 0.116,
        cy - dy / 2,
        0.898,
        dy,
        13.2,
        ink,
        1,
        "right",
      );
    }
  });
  pointsBelow(2, 5.664);
}
