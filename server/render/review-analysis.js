import { drawChartForm } from "./review-forms.js";
// Small multiples, comparison registers and source-linked calculations.
// A change in Markdown updates both the chart workbook and its printed table.
import { chartSpec } from "./charts.js";
import { contrast } from "./review-color.js";
import { drawPanels } from "./review-panels.js";
import { fail } from "../core/utils.js";

const sum = (xs) => xs.reduce((a, b) => a + Number(b), 0);
const average = (xs) => sum(xs) / xs.length;
// Re-normalise only the remainder. The first maximum is excluded even in a
// tie. Sum the smaller entries independently to avoid cancellation.
export function splitShares(values) {
  const maxIndex = values.indexOf(Math.max(...values));
  const total = sum(values),
    residual = sum(values.filter((_, i) => i !== maxIndex));
  return {
    maxIndex,
    total,
    residual,
    share: values.map((v) => (100 * v) / total),
    conditional: values.map((v, i) =>
      i === maxIndex || !residual ? null : (100 * v) / residual,
    ),
  };
}
export function drawAnalysis(c) {
  const {
    o,
    L,
    R,
    D,
    brand,
    ink,
    mark,
    mid,
    paper,
    hair,
    band,
    bandType,
    detail,
    soft,
    light,
    front,
    night,
    palette,
    t,
    label,
    num,
    rule,
    box,
    dot,
    line,
    tab,
    table,
    chart,
    pointsBelow,
    sidePoints,
    rows,
    data,
    head,
    kind,
    sign,
    numeric,
    blend,
  } = c;
  const badge = (text, x, y, w, bg, fg, g) => {
    box(x, y, w, 0.36, bg, g, "reveal");
    label(text, x + 0.05, y, w - 0.1, 0.36, 11.4, fg, g, "center");
  };
  function ring(seq, labels, x, y, size, center, unit, g, colors = palette) {
    chart(
      "doughnut",
      [{ name: unit, labels, values: seq }],
      x,
      y,
      size,
      size,
      g,
      {
        layout: { x: 0.005, y: 0.005, w: 0.99, h: 0.99 },
        dataBorder: {
          pt: seq.some((v) => v > 0 && v / sum(seq) < 0.005) ? 0.19 : 1.34,
          color: paper,
        },
        chartColors: colors,
      },
    );
    num(
      center,
      x + size * 0.172,
      y + 0.292 * size,
      size * 0.656,
      size * 0.25,
      size * 13.8,
      ink,
      g,
      "center",
    );
    label(
      unit,
      x + 0.17 * size,
      y + size * 0.55,
      size * 0.66,
      size * 0.154,
      11.6,
      detail,
      g,
      "center",
      "detail",
    );
  }
  if (kind === "targets") {
    const good = data.map(([, , , target, value, dir]) =>
      dir === "≥" ? +value >= +target : +value <= +target,
    );
    const met = good.filter(Boolean).length;
    const step = (D + 0.116) / 4;
    data.forEach(([name, unit, base, target, actual, dir], i) => {
      const color = good[i] ? (i % 2 ? mid : brand) : mark;
      const x = L + i * step,
        w = step - 0.116;
      box(x, 1.818, w, 1.148, light);
      box(x, 1.818, w, 0.055, color, 0, "reveal");
      label(name, x + 0.144, 1.968, w - 1.235, 0.325, 13.4, ink, 0);
      badge(
        good[i] ? "达标" : "未达",
        x + w - 0.881,
        1.952,
        0.744,
        color,
        front,
        0,
      );
      const measureW = Math.min(
        w - 0.99,
        0.095 + (c.units(actual) * 30.4) / 70,
      );
      num(actual, x + 0.13, 2.295, measureW, 0.59, 30.4, color, 0);
      label(
        unit,
        x + 0.156 + measureW,
        2.471,
        w - 0.246 - measureW,
        0.36,
        14.8,
        color,
        0,
        "left",
        "detail",
      );
    });
    const items = data.map(([name, unit, base, target, actual, dir], i) => [
      name,
      unit,
      base,
      dir + " " + target,
      actual,
      sign(actual - base) + (unit === "%" ? " pp" : ""),
      good[i] ? "达标" : "未达",
    ]);
    table(
      [[...head.slice(0, 5), "较基线", "判定"], ...items],
      L,
      3.177,
      8.37,
      2.25,
      1,
      {
        weights: [1.72, 0.72, 1, 1.14, 1, 0.94, 0.88],
        align: ["left"],
        pt: 12.4,
        cell: (i, j) =>
          i && j >= 4
            ? { color: good[i - 1] ? brand : mark, bold: true }
            : null,
      },
    );
    line(9.055, 3.172, 9.055, 5.42, hair);
    ring(
      [met, 4 - met],
      ["达标", "未达"],
      9.25,
      3.171,
      2.258,
      met + "/4",
      "达标项",
      1,
      [brand, soft],
    );
    label("考核方向", 11.66, 3.28, 1.2, 0.36, 12.6, ink, 1);
    if (data.some((r) => r[1] === "%"))
      t("pp 为百分点", 11.65, 5.058, 1.26, 0.296, 10.9, detail, 1);
    for (const [i, dir] of ["≥", "≤"].entries()) {
      const y = 3.87 + 0.661 * i;
      num(dir, 11.648, y, 0.31, 0.397, 18, i ? mark : brand, 1);
      t(i ? "不超过" : "不低于", 12.045, y, 0.84, 0.387, 12.2, detail, 1);
    }
    pointsBelow();
    return;
  }
  if (kind === "budget") {
    const names = data.map((r) => r[0]);
    const budget = data.map((r) => +r[1]),
      actual = data.map((r) => +r[2]);
    const total = sum(budget),
      spent = sum(actual),
      delta = spent - total;
    const step = (D + 0.088) / 3;
    const totals = [
      [head[1], numeric(total)],
      [head[2], numeric(spent)],
      ["预算执行率", numeric((100 * spent) / total, 1) + "%"],
    ];
    totals.forEach(([key, value], i) => {
      const x = L + step * i,
        w = step - 0.088;
      const bg = night ? soft : [band, brand, delta > 0 ? mark : mid][i],
        fg = night ? [ink, brand, delta > 0 ? mark : mid][i] : "FFFFFF";
      box(x, 1.816, w, 0.86, bg);
      label(key, x + 0.178, 2.046, w * 0.428, 0.407, 13.6, fg, 0);
      num(
        value,
        x + 0.45 * w,
        1.928,
        w * 0.55 - 0.152,
        0.609,
        25.1,
        fg,
        0,
        "right",
      );
    });
    const variance = (k, a, b) => [
      k,
      a,
      b,
      sign(b - a),
      numeric((100 * b) / a, 1) + "%",
    ];
    const grid = data.map(([k, a, b]) => variance(k, +a, +b));
    grid.push([
      "合计",
      numeric(total),
      numeric(spent),
      sign(spent - total),
      numeric((100 * spent) / total, 1) + "%",
    ]);
    const w = 6.226,
      x = L + w + 0.33;
    table([[...head, "偏差", "执行率"], ...grid], L, 2.888, w, 2.535, 0, {
      weights: [1.22, 1.05, 1.05, 0.87, 1.1],
      align: ["left"],
      pt: 12,
      emphasis: data.length + 1,
      cell: (i, j, v) =>
        i && j >= 3
          ? {
              color: parseFloat(v) > (j === 3 ? 0 : 100) ? mark : brand,
              bold: true,
            }
          : null,
    });
    label("分项支出", x, 2.825, 2.36, 0.339, 13.25, ink, 1);
    [head[1], head[2]].forEach((s, i) => {
      const a = R - 3.41 + i * 1.755;
      box(a, 2.921, 0.13, 0.13, [brand, mark][i], 1);
      label(s, a + 0.2, 2.805, 1.45, 0.341, 11.45, detail, 1);
    });
    chart(
      "bar",
      [budget, actual].map((values, i) => ({
        name: head[i + 1],
        labels: names,
        values,
      })),
      x,
      3.265,
      R - x,
      2.16,
      1,
      {
        showValue: names.length < 5,
        chartColors: [brand, mark],
        valAxisMaxVal: Math.max(...budget, ...actual) * 1.28,
        dataLabelFormatFontSize: 9.8,
        catAxisLabelFontSize: 10.1,
      },
    );
    pointsBelow();
    return;
  }
  if (kind === "mix") {
    const items = data.map((r) => +r[1]);
    const names = data.map((r) => r[0]);
    const { maxIndex, total, residual, share, conditional } =
      splitShares(items);
    const keep = (_, i) => i !== maxIndex;
    const cols = palette.slice(0, items.length);
    const x = 5.508,
      w = R - x,
      divider = x - 0.167;
    const side = (divider - L - 0.126) / 2;
    const size = 2.115;
    line(divider, 1.817, divider, 5.5, hair, 0.76);
    const fmt = (v) => (v === null ? "—" : v.toFixed(2) + "%");
    for (const j of [0, 1]) {
      const at = L + j * side;
      label(
        j ? "b   其余各项" : "a   全部构成",
        at,
        1.799,
        side - 0.08,
        0.354,
        13.85,
        ink,
        j,
      );
      rule(at, 2.191, side - 0.084, hair, 0.74, j);
      if (!j) {
        ring(
          items,
          names,
          at + (side - size - 0.06) / 2,
          2.346,
          size,
          numeric(total, 5),
          head[1],
          j,
          cols,
        );
      } else if (residual > 0) {
        // The small remainder deserves its own scale. The horizontal
        // strip uses absolute inputs, normalized by Office for display.
        const rest = names.filter(keep),
          values = items.filter(keep),
          colors = cols.filter(keep);
        num(
          numeric(residual, 5),
          at,
          2.368,
          side - 0.084,
          0.523,
          26,
          ink,
          j,
          "center",
        );
        label(
          head[1],
          at,
          2.897,
          side - 0.084,
          0.29,
          11.6,
          detail,
          j,
          "center",
        );
        chart(
          "bar",
          rest.map((name, i) => ({
            name,
            labels: ["其余合计"],
            values: [values[i]],
          })),
          at + 0.028,
          3.248,
          side - 0.14,
          0.492,
          j,
          {
            showValue: false,
            barDir: "bar",
            barGrouping: "percentStacked",
            chartColors: colors,
            gapSizePct: 5,
            catAxisHidden: true,
            valAxisHidden: true,
            catAxisLineShow: false,
            valGridLine: { style: "none" },
            layout: { x: 0.003, y: 0.01, w: 0.994, h: 0.98 },
          },
        );
        const best = values.indexOf(Math.max(...values));
        label(
          rest[best],
          at,
          3.853,
          side - 0.084,
          0.326,
          11.5,
          detail,
          j,
          "center",
        );
        num(
          fmt((100 * values[best]) / residual),
          at,
          4.161,
          side - 0.084,
          0.334,
          15.7,
          colors[best],
          j,
          "center",
        );
      } else {
        label(
          "其余项合计为零",
          at,
          2.928,
          side - 0.08,
          0.882,
          13,
          detail,
          1,
          "center",
        );
      }
      label(
        j
          ? "剔除 " + names[maxIndex]
          : names[maxIndex] + " 占 " + fmt(share[maxIndex]),
        at,
        4.581,
        side - 0.054,
        0.405,
        12.25,
        j ? detail : brand,
        j,
        "center",
      );
    }
    rule(L, 5.032, divider - L - 0.149, hair, 0.69);
    label("其余各项合计", L, 5.108, 1.786, 0.359, 12.42, detail, 1);
    num(
      numeric(residual, 5) +
        " / " +
        numeric(total, 5) +
        "   =   " +
        fmt((100 * residual) / total),
      L + 1.712,
      5.078,
      divider - L - 1.875,
      0.407,
      14.78,
      mark,
      1,
      "right",
    );
    label("c   分项与两种占比", x, 1.799, w, 0.358, 13.84, ink, 1);
    rule(x, 2.191, w, hair, 0.74, 1);
    table(
      [
        [head[0], head[1], "占全部", "占其余", ...head.slice(2)],
        ...data.map((r, i) => [
          ...r.slice(0, 2),
          fmt(share[i]),
          fmt(conditional[i]),
          ...r.slice(2),
        ]),
        [
          "其余合计",
          numeric(residual, 5),
          fmt((100 * residual) / total),
          residual ? "100%" : "—",
          "—",
          "不含" + names[maxIndex],
        ],
        [
          "全部合计",
          numeric(total, 5),
          "100%",
          "—",
          "—",
          "全部 " + data.length + " 项",
        ],
      ],
      x,
      2.296,
      w,
      3.202,
      1,
      {
        weights: [1.16, 0.813, 0.92, 0.92, 1.361, 1.987],
        pt: 11.53,
        align: ["left"],
        cell(i, j) {
          if (!i) return null;
          if (i > items.length)
            return {
              bold: true,
              fill: i === items.length + 2 ? soft : light,
              color: ink,
            };
          if (!j)
            return {
              fill: cols[i - 1],
              color: contrast(cols[i - 1]),
              bold: true,
            };
          if (j === 2 || j === 3)
            return { bold: true, color: j === 2 ? brand : mark };
          return null;
        },
      },
    );
    pointsBelow(2, 5.659);
    return;
  }
  if (kind === "trials") {
    // The count is known, not the sequence. Grouped dots deliberately
    // carry no trial numbers, timestamps or pairings across rows.
    const starts = [L, 2.69, 4.153, 5.692, 9.7, 10.961, R];
    const cols = [
      head[0],
      head[1],
      head[2],
      "每个圆点代表一次试验",
      "成功率",
      head[3],
    ];
    cols.forEach((s, i) =>
      tab(
        s,
        starts[i],
        1.866,
        starts[i + 1] - starts[i] - 0.03,
        undefined,
        band,
        bandType,
        0.481,
      ),
    );
    const spacing = 3.067 / data.length;
    data.forEach(([name, k, n, object], i) => {
      const top = 2.375 + i * spacing,
        cy = top + spacing / 2,
        col = i === data.length - 1 ? mark : brand;
      if (i % 2 === 0) box(L, top, D, spacing, light);
      const position = (j) => starts[j] + 0.153,
        width = (j) => starts[j + 1] - starts[j] - 0.244;
      label(name, position(0), cy - 0.224, width(0), 0.448, 14.9, col, i);
      num(k, position(1), cy - 0.276, width(1), 0.534, 21, col, i);
      num(n, position(2), cy - 0.263, width(2), 0.497, 17, detail, i);
      const gap = width(3) / n;
      for (let j = 0; j < n; j++) {
        const x = position(3) + gap * (j + 0.43),
          r = Math.min(0.12, gap * 0.32);
        dot(x, cy, r, j < k ? col : hair, i);
        if (j >= k) dot(x, cy, r * 0.66, i % 2 === 0 ? light : paper, i);
      }
      num(
        numeric((100 * k) / n, 1) + "%",
        position(4),
        cy - 0.263,
        width(4),
        0.506,
        18,
        col,
        i,
      );
      label(object, position(5), cy - 0.227, width(5), 0.45, 12.9, ink, i);
      rule(L, top + spacing, D, hair, 0.64, i);
    });
    pointsBelow(data.length);
    return;
  }
  if (kind === "rates") {
    const rates = data.map((r) => (+r[1] / +r[2]) * 100);
    const w = (D - 0.32) / 2;
    for (const [i, [name, count, n, context, detailText]] of data.entries()) {
      const x = L + i * (w + 0.32),
        g = i,
        color = i ? mark : brand;
      tab(
        name,
        x,
        1.811,
        w,
        g,
        night ? soft : color,
        night ? color : front,
        0.472,
      );
      ring(
        [+count, n - count],
        [head[1], "其余"],
        x + 0.01,
        2.57,
        2.712,
        numeric(rates[i], 1) + "%",
        head[1] + "占比",
        g,
        [color, soft],
      );
      const a = x + 2.976,
        side = w - 3.076;
      num(count + " / " + n, a, 2.457, side, 0.58, 25.2, color, g);
      label(head[1] + " / " + head[2], a, 3.019, side, 0.32, 11.4, detail, g);
      rule(a, 3.536, side, hair);
      label(head[3], a, 3.64, side, 0.327, 11.9, color, g);
      t(context, a, 4.01, side, 0.38, 14.2, ink, g, { bold: true }, "detail");
      label(head[4], a, 4.515, side, 0.305, 11.9, color, g);
      t(detailText, a, 4.855, side, 0.37, 14, ink, g, {}, "detail");
    }
    line(L + w + 0.16, 2.45, L + w + 0.16, 5.36, hair, 0.83);
    pointsBelow();
    return;
  }
  if (kind === "bridge") {
    // Stacked columns with a transparent running baseline are supported by
    // ordinary .xlsx-backed charts. Splitting the signs avoids fake negatives.
    const labels = data.map((r) => r[0]),
      start = sum(data.map((r) => r[1])),
      end = sum(data.map((r) => r[2]));
    const diff = data.map((r) => +r[2] - r[1]);
    let running = start;
    const base = diff.map((v) => {
      running += v;
      return +Math.min(running, running - v).toFixed(6);
    });
    const titles = [head[1], ...labels, head[2]],
      series = [
        ["起点", [0, ...base, 0]],
        ["合计", [start, ...diff.map(() => 0), end]],
        ["减少", [0, ...diff.map((d) => Math.max(0, -d)), 0]],
        ["增加", [0, ...diff.map((d) => Math.max(0, d)), 0]],
      ].map(([name, values]) => ({ name, labels: titles, values }));
    const x = 5.175,
      w = R - x;
    label(head[0] + "明细", L, 1.805, 4.3, 0.38, 14.2, ink, 0);
    const list = [
      ...data.map((r, i) => [...r, sign(diff[i])]),
      ["合计", numeric(start), numeric(end), sign(end - start)],
    ];
    table([[...head, "变化"], ...list], L, 2.3, 4.453, 3.119, 0, {
      weights: [1.26, 1, 1, 0.87],
      align: ["left"],
      pt: 12.5,
      emphasis: list.length,
      cell: (i, j, v) =>
        i && j === 3
          ? { bold: true, color: parseFloat(v) > 0 ? mark : brand }
          : null,
    });
    label(
      "从" + head[1] + "到" + head[2],
      x,
      1.805,
      w - 3.54,
      0.38,
      14,
      ink,
      1,
    );
    ["合计", "减少", "增加"].forEach((s, i) => {
      const a = R - 3.314 + i * 1.12;
      box(a, 1.924, 0.15, 0.15, [brand, mid, mark][i], 1);
      label(s, a + 0.22, 1.815, 0.78, 0.35, 11.8, detail, 1);
    });
    chart("bar", series, x, 2.744, w, 2.693, 1, {
      barGrouping: "stacked",
      catAxisLabelFontSize: 10.8,
      chartColors: ["transparent", brand, mid, mark],
      showValue: false,
      showLegend: false,
      gapSizePct: 48,
      valAxisMinVal: 0,
      catAxisLineShow: true,
      overlap: 100,
      valGridLine: { style: "none" },
      valAxisHidden: true,
      layout: { x: 0, y: 0.03, w: 1, h: 0.795 },
    });
    const values = [numeric(start), ...diff.map((d) => sign(d)), numeric(end)];
    values.forEach((s, i) =>
      num(
        s,
        x + (w * i) / values.length,
        2.268,
        w / values.length,
        0.398,
        17.3,
        i === 0 || i === values.length - 1 ? ink : diff[i - 1] > 0 ? mark : mid,
        1,
        "center",
      ),
    );
    pointsBelow();
    return;
  }
  if (kind === "matrix") {
    const samples = data.map((r) => r.slice(1).map(Number)),
      all = samples.flat(),
      lo = Math.min(...all),
      hi = Math.max(...all);
    const means = samples.map((xs) => numeric(average(xs))),
      ranges = samples.map((xs) => numeric(Math.max(...xs) - Math.min(...xs)));
    label(head[0] + "与重复测量", L, 1.815, 4, 0.365, 14.3, ink, 0);
    const weights = [1.18, 1, 1, 1, 1, 1.13, 1.13];
    table(
      [
        [...head, "均值", "极差"],
        ...data.map((r, i) => [...r, means[i], ranges[i]]),
      ],
      L,
      2.318,
      7.59,
      3.081,
      0,
      {
        weights,
        pt: 14,
        cell: (i, j, val) => {
          if (!i || !j) return;
          if (j >= 5)
            return { bold: true, fill: soft, color: j === 6 ? mark : brand };
          const rate = (+val - lo) / (hi - lo || 1);
          return {
            color: rate > 0.57 ? front : ink,
            fill: blend(soft, brand, rate),
            bold: true,
          };
        },
      },
    );
    const sx = 4.796;
    label(numeric(lo), sx - 0.363, 1.867, 0.335, 0.3, 11.5, detail, 0, "right");
    for (let i = 0; i < 6; i++)
      box(sx + i * 0.423, 1.938, 0.417, 0.139, blend(soft, brand, i / 5), 0);
    label(numeric(hi), sx + 2.607, 1.867, 0.568, 0.3, 11.5, detail, 0);
    const x = 8.414,
      w = R - x;
    label("各组极差", x, 1.815, w, 0.35, 14.3, ink, 1);
    chart(
      "bar",
      [
        {
          name: "极差",
          labels: data.map((r) => r[0]),
          values: ranges.map(Number),
        },
      ],
      x,
      2.342,
      w,
      3.09,
      1,
      {
        chartColors: ranges.map((v) =>
          +v === Math.max(...ranges.map(Number)) ? mark : brand,
        ),
      },
    );
    pointsBelow();
    return;
  }
  if (kind === "sweep") {
    const ref = +data[0][2],
      vals = data.map((r) => +r[1]),
      max = 1.08 * Math.max(ref, ...vals);
    const x = L + 1.43,
      w = 5.05,
      sx = 8.63;
    label(head[1], L, 1.797, 4.34, 0.426, 14.3, ink, 0);
    label(
      head[2] + "  " + numeric(ref, 4),
      4.92,
      1.797,
      3.15,
      0.426,
      13.8,
      mark,
      0,
      "right",
    );
    data.forEach(([name, value], i) => {
      const step = 2.928 / data.length,
        y = 2.34 + step * (i + 0.5),
        len = (value / max) * w;
      label(name, L, y - 0.2, 1.32, 0.406, 14, ink, 1);
      box(x, y - 0.121, w, 0.242, soft);
      if (len > 0)
        box(x, y - 0.121, len, 0.242, value > ref ? brand : mid, 1, "track");
      dot(x + len, y, 0.081, value > ref ? mark : mid, 1, len);
      num(
        value,
        x + w + 0.125,
        y - 0.23,
        1.11,
        0.44,
        16,
        value > ref ? mark : brand,
        1,
        "right",
      );
    });
    line(
      x + (w * ref) / max,
      2.273,
      x + (w * ref) / max,
      5.36,
      mark,
      1.6,
      1,
      false,
      "grow",
    );
    label("按同一上限核对", sx, 1.797, R - sx, 0.426, 14, ink, 0);
    table(
      [
        [head[0], head[1], "剩余量", "判定"],
        ...data.map(([k, v]) => [
          k,
          v,
          sign(ref - v, 4),
          v <= ref ? "达标" : "超限",
        ]),
      ],
      sx,
      2.347,
      R - sx,
      3.015,
      0,
      {
        weights: [1, 1.44, 1, 1],
        pt: 12.1,
        cell: (i, j) =>
          i && j >= 2
            ? { color: vals[i - 1] <= ref ? brand : mark, bold: true }
            : null,
      },
    );
    pointsBelow();
    return;
  }
  drawTrends(c);
}

function drawTrends(c) {
  const {
    o,
    L,
    R,
    D,
    brand,
    ink,
    mark,
    mid,
    paper,
    hair,
    band,
    bandType,
    detail,
    soft,
    light,
    front,
    night,
    palette,
    t,
    label,
    num,
    rule,
    box,
    dot,
    line,
    tab,
    table,
    chart,
    pointsBelow,
    sidePoints,
    evidence,
    kind,
    sign,
    numeric,
    blend,
  } = c;
  const spec = chartSpec(JSON.parse(evidence.text), o.input.assets);
  const pulse = kind === "signal",
    profile = kind === "profile" || kind === "multiples",
    trend = kind === "trend";
  const { labels, series } = spec;
  const count = labels.length;
  if (
    !series ||
    series.length < 2 ||
    series.length > (pulse ? 3 : trend ? 2 : 4) ||
    !["bar", "line"].includes(spec.type) ||
    (profile && spec.type !== "bar") ||
    count > (pulse ? 40 : trend ? 12 : profile ? 8 : 6) ||
    count < (trend || pulse || profile ? 3 : 2)
  ) {
    fail(
      "SLIDE_CHART",
      "对比页 2–6 类、对齐柱图 3–8 类，均为 2–4 组。趋势页 2 组 3–12 类，信号页 2–3 组 3–40 个时刻。",
      422,
      { page: o.page },
    );
  }
  const datasets = series.map((s) => ({ ...s, labels }));
  if (kind === "multiples" || kind === "difference")
    return drawChartForm(c, spec, datasets);
  const [a, b] = series.map((s) => s.values);
  const colors = trend ? [mid, mark, brand] : palette;
  const head = [spec.title, spec.unit].filter(Boolean).join("　/　");
  function key(x, y, w, g) {
    const span = w / series.length;
    series.forEach(({ name }, i) => {
      const l = x + i * span;
      box(l, y + 0.113, 0.157, 0.157, colors[i], g);
      label(
        name,
        l + 0.243,
        y,
        span - 0.318,
        0.38,
        11.75,
        ink,
        g,
        "left",
        "detail",
      );
    });
  }
  if (pulse) {
    label(head, L, 1.807, 6.67, 0.422, 14.35, ink, 0);
    key(7.37, 1.815, R - 7.37, 0);
    chart("line", datasets, L, 2.349, D, 2.515, 0, {
      lineSize: 2.58,
      chartColors: colors,
      showMarker: false,
      lineDataSymbol: "none",
      catAxisLabelFrequency: count > 24 ? 2 : 1,
      catAxisLabelFontSize: 10.15,
      layout: { x: 0.048, y: 0.035, w: 0.933, h: 0.78 },
      catAxisLabelPos: "low",
    });
    // A line chart's categories sit at bin centres. The independent ruler
    // follows the same layout as the native plot, including its half-bins.
    const dx = (D * 0.933) / count,
      left = L + D * 0.048 + dx / 2,
      right = left + (count - 1) * dx;
    const y = 4.88;
    line(left, y, right, y, hair, 1.1);
    labels.forEach((_, i) => {
      const x = left + i * dx;
      line(x, y - 0.057, x, y + 0.057, brand, 0.76);
    });
    if (!spec.annotation) {
      box(left, y - 0.017, right - left, 0.034, mark, 1, "track");
      dot(right, y, 0.079, mark, 1, right - left);
      label("采样顺序", L, 5.074, 1.66, 0.327, 11.9, detail);
      label(
        labels[0] + "   →   " + labels.at(-1),
        R - 2.75,
        5.074,
        2.75,
        0.327,
        12,
        mark,
        1,
        "right",
      );
    } else {
      const ref = spec.annotation.point - 1,
        row = spec.annotation.series - 1;
      const signal = series[row].values;
      const threshold =
        series.length === 2 && row === 0 && b.every((v) => v === b[0]);
      // Only apply crossing logic to a horizontal reference. For ordinary
      // traces all readings are taken at the author's named sample.
      const marks = threshold
        ? [
            [spec.annotation.text, ref, 0],
            ["首次达到参考线", signal.findIndex((v) => v >= b[0]), 0],
            ["最早峰值", signal.indexOf(Math.max(...signal)), 0],
          ]
        : series.map(({ name }, i) => [name, ref, i]);
      const tick = left + dx * ref;
      if (!threshold) {
        dot(tick, y, 0.082, mark, 1, dx * ref);
      }
      let prev = 0;
      marks.forEach(([key, idx, s], i) => {
        const g = threshold ? 1 + i : 1,
          color = threshold ? [brand, mid, mark][i] : colors[i];
        const w = D / marks.length,
          x = L + i * w;
        if (threshold && idx >= 0) {
          const len = dx * Math.max(0, idx - prev);
          if (len > 0)
            box(
              left + idx * dx - len,
              y - 0.022,
              len,
              0.044,
              color,
              g,
              "track",
            );
          dot(left + dx * idx, y, 0.082, color, g, len);
          prev = idx;
        }
        if (i) line(x, 5.087, x, 5.437, hair, 0.8);
        label(key, x + 0.115, 5.071, w * 0.38, 0.393, 12.5, color, g);
        const reading = (v, unit) =>
          String(v) +
          (unit && unit.length <= 5 ? (unit === "°" ? "" : " ") + unit : "");
        const value =
          idx < 0
            ? "未达到"
            : reading(labels[idx], spec.xLabel) +
              "   ·   " +
              reading(numeric(series[s].values[idx], 4), spec.yLabel);
        num(
          value,
          x + 0.427 * w,
          5.058,
          w * 0.53,
          0.417,
          16.3,
          color,
          g,
          "right",
        );
      });
    }
    pointsBelow();
    return;
  }
  if (!trend) return drawPanels(c, spec);
  {
    label(head, L, 1.8, 7, 0.41, 14.6, ink, 0);
    key(R - 4.918, 1.824, 4.918, 0);
    const byTime = [
      ["时间", ...labels],
      ...series.map(({ name, values }) => [name, ...values]),
      [
        spec.unit === "%" ? "差 (pp)" : "差值",
        ...b.map((v, i) => sign(v - a[i], 3)),
      ],
    ];
    if (trend && a.every((v) => v > 0))
      byTime.push([
        "变化率",
        ...b.map((v, i) => sign((100 * (v - a[i])) / a[i], 1) + "%"),
      ]);
    const gaps = b.map((v, i) => Math.abs(v - a[i])),
      peak = Math.max(...gaps);
    const maxCol = (j) =>
      j > 0 && peak > 0 && Math.abs(gaps[j - 1] - peak) < 1e-8;
    chart(spec.type, datasets, L, 2.248, D, 1.575, 0, {
      chartColors: colors,
      dataLabelFormatFontSize: 10.5,
      showValue: false,
      catAxisHidden: true,
      catAxisLineShow: false,
      catAxisLabelPos: "none",
      valAxisLabelFontSize: 10.5,
      layout: {
        x: 1.53 / (1.53 + count),
        y: 0.059,
        w: count / (1.53 + count),
        h: 0.86,
      },
    });
    table(byTime, L, 3.824, D, 1.664, 1, {
      weights: [1.53, ...labels.map(() => 1)],
      pt: 11.65,
      cell: (i, j, v) =>
        maxCol(j)
          ? { bold: true, fill: !i ? mark : soft, color: !i ? front : mark }
          : i && (!j || i >= 3)
            ? {
                color: !j
                  ? i < 3
                    ? colors[i - 1]
                    : ink
                  : parseFloat(String(v).replace("−", "-")) < 0
                    ? mark
                    : brand,
                bold: true,
                fill: i >= 3 ? soft : light,
              }
            : null,
    });
    pointsBelow();
    return;
  }
}
