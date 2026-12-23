// The experimental tables are inputs; every point and every reported
// denominator here is computed at render time. No synthetic trial order.
import { axisFor } from "./review-panels.js";
import { contrast } from "./review-color.js";

export function drawExperiments(c) {
  if (c.kind === "counts") return counts(c);
  if (c.kind === "cycle") return cycle(c);
  if (c.kind === "curve") return curve(c);
  return sensitivity(c);
}
const pct = (k, n) => Number(((100 * k) / n).toFixed(1));
const ratio = (k, n) => Number(((100 * k) / n).toFixed(2));

function curve(c) {
  const {
    L,
    R,
    D,
    head,
    data,
    rows,
    ink,
    detail,
    brand,
    mid,
    mark,
    night,
    hair,
    table,
    chart,
    rule,
    box,
    label,
    line,
    pointsBelow,
  } = c;
  const split = 7.326,
    x = split + 0.181;
  const width = split - L - 0.164;
  const colors = [brand, night ? mid : "5474A8", mark];
  const series = head.map((name, i) => ({
    name,
    values: data.map((r) => +r[i]),
  }));
  const { valAxisMinVal, valAxisMaxVal, valAxisMajorUnit } = axisFor(
    series[0].values,
  );
  label("a   " + head[0], L, 1.809, 3.26, 0.35, 13.6, ink, 0);
  for (let i = 1; i < head.length; i++) {
    const swatchX = L + width - 1.227 * (head.length - i);
    box(swatchX, 1.913, 0.14, 0.136, colors[i - 1], 0);
    label(head[i], swatchX + 0.218, 1.831, 0.97, 0.311, 12.3, ink, 0);
  }
  rule(L, 2.202, width, hair, 0.73);
  chart("scatter", series, L, 2.313, width, 3.197, 0, {
    chartColors: colors,
    showValue: false,
    lineSize: 2.12,
    lineDataSymbolSize: 5.35,
    showMarker: true,
    catAxisMinVal: valAxisMinVal,
    catAxisMaxVal: valAxisMaxVal,
    catAxisMajorUnit: valAxisMajorUnit,
    ...axisFor(series.slice(1).flatMap((s) => s.values)),
    catAxisLabelFontSize: 11.5,
    valAxisLabelFontSize: 11,
    catAxisLabelPos: "low",
    catGridLine: { style: "solid", size: 0.48, color: hair },
    layout: { x: 0.094, y: 0.077, w: 0.865, h: 0.786 },
  });
  line(split, 1.844, split, 5.505, hair, 0.77);
  label("b   横轴取值与各系列读数", x, 1.809, R - x, 0.35, 13.6, ink, 0);
  rule(x, 2.202, R - x, hair, 0.73);
  table(rows, x, 2.306, R - x, 3.205, 1, {
    pt: 12.5,
    cell: (i, j) =>
      !i && j
        ? { fill: colors[j - 1], color: contrast(colors[j - 1]) }
        : i === data.length
          ? { fill: c.soft, bold: true }
          : null,
  });
  pointsBelow(2, 5.66);
}

function counts(c) {
  const {
    L,
    D,
    head,
    data,
    brand,
    mark,
    mid,
    soft,
    light,
    paper,
    ink,
    detail,
    hair,
    rule,
    label,
    t,
    num,
    dot,
    line,
    box,
    pointsBelow,
  } = c;
  const width = 1.561,
    step = (D - width) / 3,
    top = 2.571,
    dy = (5.472 - top) / data.length;
  const colors = [brand, mid, mark];
  const n = +data[0][1];
  label(head[0], L, 1.82, width, 0.351, 13.8, ink, 0);
  label(head[1] + "  " + n, L, 2.201, width, 0.283, 11.8, detail, 0);
  rule(L, 2.523, D, hair, 0.74);
  for (let j = 0; j < 3; j++) {
    const x = L + width + j * step;
    line(x, 1.812, x, 2.441, hair, 0.75);
    label(
      String.fromCharCode(97 + j) + "   " + head[2 + j],
      x + 0.132,
      1.8,
      step - 0.252,
      0.358,
      13.25,
      colors[j],
      0,
    );
    label("成功次数", x + 0.134, 2.196, 1.436, 0.279, 11.55, detail, 0);
    label(
      "成功 / n",
      x + step - 1.694,
      2.196,
      0.715,
      0.279,
      11,
      detail,
      0,
      "center",
    );
    label(
      "成功率",
      x + step - 0.902,
      2.196,
      0.81,
      0.279,
      11.55,
      detail,
      0,
      "right",
    );
  }
  data.forEach(([name, , ...successes], i) => {
    const y = top + i * dy,
      cy = y + dy / 2,
      fill = i === data.length - 1 ? soft : i % 2 ? paper : light;
    box(L, y, D, dy, fill);
    rule(L, y + dy, D, hair, 0.53);
    label(name, L + 0.05, y, width - 0.083, dy, 13.8, ink, i);
    successes.forEach((value, j) => {
      const x = L + width + j * step,
        k = +value,
        col = colors[j];
      line(x, y + 0.06, x, y + dy - 0.06, hair, 0.64);
      const gap = (step - 1.89) / n,
        r = Math.min(gap * 0.377, 0.084);
      for (let u = 0; u < n; u++) {
        const pos = x + 0.105 + (u + 0.5) * gap;
        dot(pos, cy, r, u < k ? col : detail, i);
        if (u >= k) dot(pos, cy, r * 0.736, fill, i);
      }
      num(
        k + " / " + n,
        x + step - 1.697,
        y,
        0.716,
        dy,
        12.1,
        detail,
        i,
        "center",
      );
      num(
        pct(k, n) + "%",
        x + step - 0.896,
        y,
        0.823,
        dy,
        14.2,
        col,
        i,
        "right",
      );
    });
  });
  pointsBelow(data.length, 5.664);
}

// Enumerate only k for which *both* omissions are possible. The two lines
// bracket a change of denominator, not a confidence interval.
export function omissions(k, n) {
  return [pct(k - 1, n - 1), pct(k, n), pct(k, n - 1)];
}
function sensitivity(c) {
  const {
    L,
    R,
    D,
    head,
    data,
    brand,
    mark,
    mid,
    detail,
    hair,
    ink,
    table,
    label,
    t,
    chart,
    box,
    rule,
    num,
    line,
    pointsBelow,
  } = c;
  const n = +data[0][2],
    k = Array.from({ length: n - 1 }, (_, i) => i + 1);
  const computed = k.map((v) => omissions(v, n));
  const width = 6.302,
    x = L + width + 0.312,
    colors = [brand, mid, mark];
  const names = ["去一次成功", "原值", "去一次失败"];
  label("a   回到观测值   /   %", L, 1.804, width, 0.36, 13.9, ink, 0);
  rule(L, 2.203, width, hair, 0.72);
  table(
    [
      [head[0], "成功 / n", ...names],
      ...data.map(([name, count]) => [
        name,
        count + " / " + n,
        ...computed[count - 1].map((v) => v.toFixed(1)),
      ]),
    ],
    L,
    2.335,
    width,
    2.564,
    0,
    {
      weights: [1.2, 0.88, 1.29, 0.774, 1.29],
      pt: 13.6,
      align: ["left"],
      cell: (i, j) =>
        !i
          ? {
              pt: 11.5,
              ...(j >= 2
                ? { fill: colors[j - 2], color: contrast(colors[j - 2]) }
                : {}),
            }
          : j === 3
            ? { bold: true, color: ink, fill: c.soft }
            : null,
    },
  );
  const expression = "(" + n + " − 1)";
  t(
    "两端相距  100 ÷ " + expression + " = " + pct(1, n - 1) + "  个百分点",
    L + 0.017,
    5.018,
    width - 0.052,
    0.392,
    13.3,
    detail,
    1,
    { bold: true },
    "detail",
  );
  const span = R - x;
  label(
    "b   成功次数从 1 到 " + (n - 1) + " 时的三种读数   /   %",
    x,
    1.804,
    span,
    0.36,
    13.9,
    ink,
    0,
  );
  rule(x, 2.203, span, hair, 0.72);
  line(x - 0.156, 1.859, x - 0.156, 5.49, hair, 0.68);
  chart(
    "line",
    names.map((name, j) => ({
      name,
      labels: k.map(String),
      values: computed.map((r) => r[j]),
    })),
    x,
    2.343,
    span,
    2.61,
    1,
    {
      chartColors: colors,
      ...axisFor(computed.flat(), true),
      catAxisLabelFontSize: 11.45,
      showMarker: true,
      lineSize: 1.93,
      lineDataSymbolSize: n > 12 ? 4 : 6,
      layout: { x: 0.117, y: 0.073, w: 0.85, h: 0.771 },
    },
  );
  names.forEach((name, i) => {
    const left = x + 0.283 + (i * (span - 0.156)) / 3;
    box(left, 5.157, 0.175, 0.095, colors[i], 1);
    label(name, left + 0.253, 5.023, 1.351, 0.362, 11.6, ink, 1);
  });
  pointsBelow(2, 5.67);
}

export function phaseTotals(data) {
  const net = data.find((r) => r[1] === "网络");
  const compute = data.filter((r) => r[1] === "计算");
  const local = compute.reduce((s, r) => s + Number(r[2]), 0);
  const remote = local + Number(net[2]);
  return {
    phases: [...compute, net],
    local: +local.toFixed(5),
    remote: +remote.toFixed(5),
    controls: data
      .filter((r) => r[1] === "控制")
      .map(([id, , hz, n]) => {
        const ms = (1000 * n) / hz;
        return {
          id,
          hz,
          n,
          ms,
          localShare: ratio(local, ms),
          remoteShare: ratio(remote, ms),
        };
      }),
  };
}

function cycle(c) {
  const {
    data,
    L,
    R,
    chart,
    label,
    table,
    box,
    rule,
    line,
    ink,
    brand,
    mark,
    mid,
    soft,
    detail,
    hair,
    pointsBelow,
    numeric,
  } = c;
  const { local, remote, phases, controls } = phaseTotals(data);
  const w = 6.272,
    x = L + w + 0.316,
    bw = R - x;
  const colors = [brand, "4D75A2", mid, "8074AD"]
    .slice(0, phases.length - 1)
    .concat(mark);
  label("a   单轮时延分解   /   ms", L, 1.803, w, 0.341, 13.86, ink, 0);
  label(
    "b   时延占重算间隔的比例（%）　横轴为时延（ms）",
    x,
    1.803,
    bw,
    0.341,
    12.85,
    ink,
    0,
  );
  rule(L, 2.197, w, hair, 0.74);
  rule(x, 2.197, bw, hair, 0.74);
  line(x - 0.158, 1.813, x - 0.158, 5.49, hair, 0.73);
  chart(
    "bar",
    phases.map(([name, kind, value]) => ({
      name,
      labels: ["异机", "本机"],
      values: [+value, kind === "计算" ? +value : 0],
    })),
    L,
    2.289,
    w,
    1.354,
    0,
    {
      barDir: "bar",
      barGrouping: "stacked",
      gapSizePct: 49,
      showValue: false,
      chartColors: colors,
      ...axisFor([remote]),
      catAxisLabelFontSize: 11.05,
      layout: { x: 0.118, y: 0.018, w: 0.852, h: 0.699 },
    },
  );
  table(
    [
      [c.head[0], c.head[1], "本机 / ms", "异机 / ms", "占异机用时"],
      ...phases.map(([s, type, v]) => [
        s,
        type,
        type === "计算" ? v : "—",
        v,
        ratio(+v, remote).toFixed(2) + "%",
      ]),
      ["全程", "合计", numeric(local, 5), numeric(remote, 5), "100%"],
    ],
    L,
    3.705,
    w,
    1.815,
    0,
    {
      pt: 11.95,
      weights: [1.515, 0.648, 0.97, 0.97, 1.103],
      align: ["left"],
      cell: (i, j) =>
        i === phases.length + 1
          ? { fill: soft, color: ink, bold: true }
          : i > 0 && !j
            ? { fill: colors[i - 1], color: contrast(colors[i - 1]) }
            : null,
    },
  );
  // Connect the two deployments for each fixed controller. The horizontal
  // scale is actual elapsed time, the vertical one is the share of its window.
  // A zero-hop network still needs a non-degenerate numerical domain.
  const tick = Math.max(1, Math.ceil((remote - local) / 3));
  const lower = Math.max(0, (Math.ceil(local / tick) - 1) * tick);
  const upper = (Math.floor(remote / tick) + 1) * tick;
  const hues = [brand, mark, mid];
  chart(
    "scatter",
    [
      { name: "时延 / ms", values: [local, remote] },
      ...controls.map((q) => ({
        name: q.hz + " Hz",
        values: [q.localShare, q.remoteShare],
      })),
    ],
    x,
    2.252,
    bw,
    1.635,
    1,
    {
      chartColors: hues,
      showValue: false,
      lineSize: 2.3,
      lineDataSymbol: "square",
      lineDataSymbolSize: 6.5,
      catAxisMinVal: lower,
      catAxisMaxVal: upper,
      catAxisMajorUnit: tick,
      catAxisLabelPos: "low",
      catAxisLabelFontSize: 11,
      catAxisLabelFormatCode: '0.##" ms"',
      valAxisLabelFontSize: 10,
      ...axisFor(controls.map((q) => q.remoteShare)),
      showLegend: true,
      legendPos: "r",
      legendFontSize: 10.9,
      legendColor: ink,
      layout: { x: 0.103, y: 0.055, w: 0.624, h: 0.705 },
    },
  );
  table(
    [
      ["控制设备", "频率", c.head[3], "间隔 / ms", "本机占比", "异机占比"],
      ...controls.map((q) => [
        q.id,
        q.hz + " Hz",
        q.n,
        numeric(q.ms, 3),
        q.localShare.toFixed(2) + "%",
        q.remoteShare.toFixed(2) + "%",
      ]),
    ],
    x,
    3.993,
    bw,
    1.524,
    1,
    {
      weights: [1.621, 0.851, 0.72, 1.004, 1.012, 1.012],
      pt: 11.47,
      cell: (i, j) =>
        j < 4
          ? null
          : i
            ? { color: j === 4 ? brand : mark, bold: true }
            : { fill: j === 4 ? brand : mark, color: c.front },
    },
  );
  pointsBelow(2, 5.671);
}
