// Report compositions. Source columns are kept in reading order, including
// the counter-evidence and scope columns. Everything here is a native Office
// object. Only an author's illustration is inserted as an image.
import { contrast } from "./review-color.js";
import {
  axisFor,
  panelDifferences,
  subtract,
  wrapCategory,
} from "./review-panels.js";

const transpose = (rows) => rows[0].map((_, j) => rows.map((r) => r[j]));
const center = { align: "center" };
const weights = (c, rows) =>
  transpose(rows).map(
    (col) => Math.max(3.6, ...col.map((s) => c.units(String(s)))) + 1.15,
  );
const ruled =
  (c, dark = c.brand) =>
  (i, j) =>
    !i
      ? { fill: dark, color: contrast(dark) }
      : { fill: j ? c.paper : c.light, color: j ? c.ink : dark };

function notes(c, x, y, w, end, g) {
  const width = (w - 0.32) / 2;
  c.points.forEach(({ title, copy }, i) => {
    const l = x + i * (width + 0.32),
      color = i ? c.mark : c.brand;
    c.label(title, l, y, width, 0.39, 15.5, color, i + g);
    c.copy(copy, l, y + 0.48, width, end - y - 0.48, 13.4, c.detail, i + g, {
      valign: "top",
    });
  });
}

// The rail is chronological, not proportional to elapsed time. An editable
// register under it preserves the dated observations as a single range.
function calendar(c) {
  if (c.o.series === "EXPERTS") return quarterly(c);
  const {
    L,
    D,
    rows,
    data,
    brand,
    mark,
    ink,
    paper,
    label,
    num,
    rule,
    line,
    dot,
  } = c;
  const w = D / data.length,
    y = 2.914;
  rule(L, y, D, brand, 1.45);
  data.forEach(([date, title], i) => {
    const below = i % 2,
      g = i + 1,
      cx = L + (i + 0.5) * w;
    const hue = below ? mark : brand;
    const x = cx - w / 2 + 0.024;
    line(cx, y, cx, y + (below ? 0.27 : -0.27), hue, 1.37, g);
    dot(cx, y, 0.119, hue, g);
    dot(cx, y, 0.054, paper, g);
    num(
      date,
      x,
      below ? y + 0.303 : y - 1.035,
      w - 0.048,
      0.327,
      15.3,
      hue,
      g,
      "center",
    );
    label(
      title,
      x,
      below ? y + 0.628 : y - 0.719,
      w - 0.048,
      0.43,
      18.4,
      ink,
      g,
      "center",
    );
  });
  c.table(rows, L, 4.202, D, 2.59, data.length + 1, {
    pt: 12.8,
    headerH: 0.418,
    weights: weights(c, rows),
    cell(i, j) {
      if (!i) return { fill: c.soft, color: ink };
      const hue = i % 2 ? brand : mark;
      if (!j) return { fill: hue, color: contrast(hue) };
      return { fill: paper, bold: j === 1, color: j === 1 ? hue : c.detail };
    },
  });
}

// The four equal-height stages show the sequence of filters. The widths
// are schematic: snapshots, tokens and compute hours have different units.
function screening(c) {
  const { L, D, head, data, brand, mark, paper, ink, detail } = c;
  const top = 1.89,
    headerH = 0.49,
    h = 4.84;
  const rowH = (h - headerH) / data.length;
  const span = 2.28,
    taper = 0.43 * rowH;
  c.label(head[0], L, top, span, headerH, 12.5, detail, 0, "center");
  data.forEach(([id], i) => {
    const w = span - i * taper;
    const hue = i === data.length - 1 ? mark : c.blend(brand, ink, i * 0.26);
    const y = top + headerH + i * rowH;
    c.box(
      L + (span - w) / 2,
      y + 0.032,
      w,
      rowH - 0.064,
      hue,
      i + 1,
      "reveal",
      "trapezoid",
      head[0] + " " + id,
      true,
    );
    c.num(
      id,
      L + 0.33,
      y,
      span - 0.66,
      rowH,
      19,
      contrast(hue),
      i + 1,
      "center",
    );
  });
  const matrix = c.rows.map((r) => r.slice(1));
  c.table(matrix, L + span + 0.21, top, D - span - 0.21, h, data.length + 1, {
    register: "screening",
    headerH,
    pt: 12.25,
    weights: weights(c, matrix),
    align: ["left", "left", "center", "left", "left"],
    cell(i, j) {
      const col = i === data.length ? mark : brand;
      if (!i) return { fill: paper, color: detail, pt: 12.1 };
      if (j === 2) return { fill: c.light, color: col, bold: true, pt: 13.1 };
      return { fill: paper, color: j ? detail : ink };
    },
  });
}

// Follow a single prompt through several possible paths and back to one
// decision. The ellipsis marks omitted paths. Counts come from the table.
function sampling(c) {
  const { L, R, data, head, label, num, line, dot, brand, mark, paper } = c;
  const stub = 1.37,
    w = (R - L - stub) / 4;
  const x = (i) => L + stub + (i + 0.5) * w,
    y = 2.465;
  const input = x(0),
    output = x(3);
  for (const [i, offset] of [-0.48, -0.24, 0.24, 0.48].entries()) {
    const col = i % 2 ? c.mid : brand;
    const y0 = y + offset;
    line(input, y, x(1), y0, col, 1.18, 2);
    line(x(1), y0, x(2), y0, col, 1.18, 3, true);
    line(x(2), y0, output, y, mark, 1.18, 4);
    dot(x(1), y0, 0.069, col, 2);
    dot(x(2), y0, 0.066, mark, 3);
  }
  for (const i of [1, 2]) {
    for (const dx of [-0.084, 0, 0.084])
      dot(x(i) + dx, y, 0.023, c.detail, i + 1);
  }
  for (const i of [0, 3]) {
    const col = i ? mark : brand;
    dot(x(i), y, 0.164, col, i + 1);
    dot(x(i), y, 0.076, paper, i + 1);
  }
  label(head[0], L, 3.075, stub - 0.06, 0.348, 12.75, c.detail, 0);
  data.forEach(([id], i) =>
    num(
      id,
      x(i) - w / 2,
      3.075,
      w,
      0.348,
      14.3,
      i === 3 ? mark : brand,
      i + 1,
      "center",
    ),
  );
  const matrix = transpose(c.rows.map((r) => r.slice(1)));
  c.table(matrix, L, 3.47, R - L, 3.28, 5, {
    register: "sampling",
    headerH: 0.53,
    pt: 13,
    weights: [stub, w, w, w, w],
    align: ["left"],
    cell(i, j) {
      const col = j === 4 ? mark : brand;
      if (!j) return { fill: paper, color: c.detail, pt: 12.15 };
      if (!i) return { fill: col, color: contrast(col), pt: 14.5 };
      if (i === 2)
        return { fill: c.blend(paper, col, 0.075), color: col, bold: true };
      return { fill: paper, color: c.ink };
    },
  });
}

// Each step names the input to the column beneath it. The row labels, units
// and values remain selectable as a single, transposed Office table.
function steps(c) {
  const {
    L,
    R,
    head,
    data,
    brand,
    mark,
    ink,
    detail,
    paper,
    label,
    num,
    line,
    rule,
    box,
  } = c;
  const stub = 1.29,
    start = L + stub,
    w = (R - start) / data.length;
  label(head[0], L, 3.01, stub - 0.075, 0.42, 12.5, detail, 0);
  data.forEach(([id], i) => {
    const x = start + w * i,
      y = 2.95 - i * Math.min(0.36, 1.08 / (data.length - 1)),
      col = i === data.length - 1 ? mark : brand,
      g = i + 1;
    if (i) {
      const prev = 2.95 - (i - 1) * Math.min(0.36, 1.08 / (data.length - 1));
      line(x - 0.098, prev, x - 0.033, prev, brand, 1.4, g);
      line(x - 0.033, prev, x - 0.033, y, brand, 1.4, g);
      line(x - 0.033, y, x + 0.033, y, brand, 1.4, g);
    }
    box(
      x + 0.025,
      y,
      w - 0.095,
      3.527 - y,
      c.blend(paper, col, 0.115),
      g,
      "grow",
    );
    rule(x + 0.025, y, w - 0.095, col, 3, g);
    num(id, x + 0.14, y + 0.046, w - 0.287, 0.455, 20, col, g);
  });
  const matrix = transpose(c.rows.map((r) => r.slice(1)));
  c.table(matrix, L, 3.53, R - L, 3.217, data.length + 1, {
    weights: [stub, ...data.map(() => w)],
    headerH: 0.502,
    pt: 13.2,
    align: matrix[0].map(() => "left"),
    cell(i, j) {
      const hue = j === data.length ? mark : brand;
      if (!j) return { fill: paper, color: detail, pt: 12.5 };
      if (!i) return { fill: c.blend(paper, hue, 0.115), color: ink, pt: 14.3 };
      return {
        fill: i % 2 ? paper : c.light,
        color: i === 2 ? hue : detail,
        bold: i === 2,
      };
    },
  });
}

// Pivoting keeps common row labels under the task titles. The checklist
// variant uses the same columns as data; the side index becomes the key.
// A dated spine shares its baselines with the ledger. Keep every field
// (including the date) in the native table for copying to a spreadsheet.
function quarterly(c) {
  const { L, D, rows, data, mark, brand, paper, ink } = c;
  const y = 1.925,
    h = 4.79,
    headerH = 0.52;
  const step = (h - headerH) / data.length;
  const first = y + headerH + step / 2,
    x = L + 0.134;
  c.line(x, first, x, first + step * (data.length - 1), brand, 1.46);
  data.forEach((row, i) => {
    const cy = first + i * step;
    const color = i === data.length - 1 ? mark : brand;
    c.rule(x, cy, 0.37, color, 1.2, i + 1);
    c.dot(x, cy, 0.113, color, i + 1);
    c.dot(x, cy, 0.05, paper, i + 1);
  });
  c.table(rows, L + 0.51, y, D - 0.51, h, 1, {
    register: "quarterly",
    headerH,
    pt: 13.2,
    weights: weights(c, rows),
    cell(i, j) {
      if (!i) return { fill: paper, color: ink };
      const color = i === data.length ? mark : brand;
      if (!j) return { fill: color, color: contrast(color), pt: 14.1 };
      if (j === 1) return { fill: c.light, color, bold: true };
      return { fill: paper, color: j === 3 ? color : ink, bold: j === 3 };
    },
  });
}

function editorialClose(c) {
  const { L, D, W, rows, brand, ink, paper, mark } = c;
  c.box(0, 0.566, W, 1.06, brand);
  c.label(c.title, L, 0.736, D - 3.2, 0.714, 29.5, contrast(brand), 0);
  c.num(c.motif, c.R - 3.04, 0.785, 3.04, 0.596, 22, c.bright, 0, "right");
  c.copy(c.lead, L, 1.69, D, 0.674, 15.4, ink, 0);
  const w = D * 0.69;
  c.table(rows, L, 2.545, w, 4.058, 1, {
    register: "decisions",
    weights: weights(c, rows),
    headerH: 0.521,
    pt: 13,
    cell: (i, j) => ({
      fill: !i ? c.soft : j ? paper : c.light,
      color: i && !j ? mark : i ? ink : brand,
    }),
  });
  c.sidePoints(L + w + 0.364, 2.545, D - w - 0.364, 4.16);
}

// The inference-budget deck reads down the conditions. In the cache
// comparison, transpose the original cells to compare all cases across.
function evidenceClose(c) {
  const { L, R, W, D, ink, brand, soft, paper, bright } = c;
  const dark = c.o.series === "REASONING";
  const grid = dark ? c.rows : transpose(c.rows);
  const fg = contrast(ink);
  c.box(0, dark ? 0.565 : 5.347, W, dark ? 6.416 : 1.634, ink);
  c.label(c.title, L, 0.674, D - 3.43, 0.577, 27.8, dark ? fg : ink, 0);
  c.num(
    c.motif,
    R - 3.32,
    0.703,
    3.32,
    0.536,
    25,
    dark ? bright : brand,
    0,
    "right",
  );
  c.copy(c.lead, L, 1.28, D, 0.552, 14.6, dark ? c.soft : c.detail, 0);
  c.table(grid, L, 1.982, D, 3.125, 1, {
    register: dark ? "boundaries" : "criteria",
    weights: weights(c, grid),
    pt: 13.42,
    headerH: 0.482,
    cell(i, j) {
      if (!i)
        return {
          fill: dark ? soft : brand,
          color: dark ? ink : contrast(brand),
        };
      if (!j)
        return {
          fill: dark ? brand : soft,
          color: dark ? contrast(brand) : brand,
        };
      const limit = dark ? j === grid[0].length - 1 : i === grid.length - 1;
      return { fill: limit ? c.light : paper, color: limit ? c.mark : ink };
    },
  });
  const w = (D - 0.55) / 2;
  c.points.forEach(({ title, copy }, i) => {
    const x = L + i * (w + 0.55);
    c.label(title, x, 5.47, w, 0.361, 15.65, bright, i + 2);
    c.copy(copy, x, 5.927, w, 0.905, 13.5, fg, i + 2, { valign: "top" });
  });
}

function scope(c) {
  const {
    kind,
    L,
    R,
    D,
    ink,
    detail,
    brand,
    mark,
    head,
    hair,
    soft,
    paper,
    rows,
    data,
    box,
    rule,
    label,
    num,
    table,
  } = c;
  if (kind === "brief") {
    const matrix = transpose(rows),
      n = data.length,
      span = (D - 1.45) / n;
    data.forEach(([name], i) => {
      const x = L + 1.45 + i * span,
        tone = i === n - 1 ? mark : brand;
      num(
        c.serial(i + 1),
        x + 0.07,
        1.79,
        span - 0.14,
        0.51,
        24,
        tone,
        1,
        "center",
      );
      rule(x + 0.09, 2.91, span - 0.18, tone, 2, 1);
    });
    table(matrix, L, 2.335, D, 3.02, 1, {
      weights: [1.45, ...data.map(() => span)],
      headerH: 0.54,
      pt: 13.6,
      cell: (i, j) => ({
        fill: !i ? paper : !j ? soft : paper,
        color: i && j ? detail : !j ? ink : j === n ? mark : brand,
        pt: !i ? 15.4 : 13.25,
      }),
    });
    c.pointsBelow(2, 5.55);
    return;
  }
  if (kind === "directory") {
    label(c.title, L, 0.672, D, 0.66, 30, ink, 0);
    rule(L, 1.53, D, ink, 1.7);
    num(c.motif, L, 1.8, 3.18, 0.76, 34, brand, 0);
    c.copy(c.lead, L, 2.72, 3.06, 2.08, 16, detail, 0, { valign: "top" });
    const x = L + 3.47,
      y = 1.85,
      w = R - x,
      h = 3.32;
    table(rows, x + 0.57, y, w - 0.57, h, 1, {
      pt: 12.9,
      weights: weights(c, rows),
      headerH: 0.5,
      cell: (i, j) => ({
        fill: i ? paper : soft,
        color: i ? (j ? detail : ink) : brand,
      }),
    });
    const delta = (h - 0.5) / data.length;
    data.forEach((_, i) =>
      num(c.serial(i + 1), x, y + 0.5 + delta * i, 0.49, delta, 14, mark, 1),
    );
    rule(L, 5.38, D, hair, 1);
    notes(c, L, 5.59, D, 6.96, 2);
    return;
  }
  if (kind === "verdict") {
    if (c.o.series === "CORPUS") return editorialClose(c);
    if (["REASONING", "GROUPED"].includes(c.o.series)) return evidenceClose(c);
    const w = 3.75,
      x = L + w + 0.37;
    box(0, 0.565, L + w, 6.416, ink);
    num(c.motif, L, 0.97, w - 0.34, 0.68, 30, contrast(ink), 0);
    rule(L, 1.92, 0.78, c.blend(contrast(ink), ink, 0.18), 2.6);
    c.copy(c.title, L, 2.14, w - 0.32, 1.98, 25, contrast(ink), 0, {
      bold: true,
      valign: "top",
    });
    c.copy(
      c.lead,
      L,
      4.46,
      w - 0.33,
      2.02,
      15.5,
      c.blend(contrast(ink), ink, 0.12),
      0,
      { valign: "bottom" },
    );
    rule(x, 1.08, R - x, brand, 2.2);
    table(rows, x, 1.12, R - x, 3.14, 1, {
      weights: weights(c, rows),
      pt: 13.3,
      headerH: 0.48,
      cell: (i, j) => ({
        fill: !i ? soft : paper,
        color: !i || !j ? brand : ink,
      }),
    });
    c.points.forEach(({ title, copy }, i) => {
      const top = 4.58 + i * 1.17;
      const col = i ? mark : brand;
      num("0" + (i + 1), x, top, 0.59, 0.52, 21, col, i + 2);
      label(title, x + 0.73, top, R - x - 0.73, 0.37, 15.1, col, i + 2);
      c.copy(
        copy,
        x + 0.73,
        top + 0.398,
        R - x - 0.73,
        0.695,
        12.75,
        detail,
        i + 2,
        { valign: "top" },
      );
    });
    return;
  }
  if (kind === "mirror") {
    // Place the topic on the axis. The two columns to its left give
    // context and evidence, the column on the right qualifies the claim.
    const grid = rows.map(([what, basis, reading, limit]) => [
      basis,
      what,
      reading,
      limit,
    ]);
    const w = weights(c, grid);
    table(grid, L, 1.92, D, 3.388, 1, {
      weights: w,
      pt: 14.1,
      headerH: 0.53,
      cell: (i, j) =>
        !i
          ? {
              fill: j === 3 ? mark : j === 1 ? ink : brand,
              color: contrast(j === 3 ? mark : j === 1 ? ink : brand),
            }
          : {
              fill:
                j === 1 ? soft : j === 3 ? c.blend(paper, mark, 0.076) : paper,
              color: j === 1 ? brand : j === 3 ? mark : ink,
              bold: j === 1,
            },
    });
    c.pointsBelow(2, 5.55);
    return;
  }
  // Financial or engineering calculation with a result column at the end.
  const span = 3.18 / data.length;
  const cols = [0.17, 0.28, 0.253, 0.235],
    offset = [0, 0.2, 0.49, 0.765];
  head.forEach((s, i) =>
    label(s, L + offset[i] * D, 1.825, cols[i] * D, 0.425, 12.4, detail, 0),
  );
  data.forEach((r, j) => {
    const y = 2.335 + span * j,
      g = j + 1,
      end = j === data.length - 1;
    if (end) box(L, y, D, span, soft, g);
    rule(L, y, D, end ? brand : hair, end ? 1.55 : 0.75, g);
    r.forEach((s, i) => {
      const x = L + offset[i] * D,
        w = cols[i] * D;
      (i > 1 ? num : label)(
        s,
        x + 0.065,
        y,
        w - 0.1,
        span,
        i === 3 ? 19 : i === 2 ? 16 : 13.4,
        i === 3 ? (end ? mark : brand) : i === 1 ? detail : ink,
        g,
      );
    });
    label("=", L + D * 0.723, y, 0.32, span, 18, mark, g);
  });
  c.pointsBelow(data.length + 1, 5.68);
}

async function illustration(c) {
  const {
    L,
    R,
    D,
    rows,
    head,
    data,
    brand,
    mark,
    ink,
    hair,
    detail,
    paper,
    rule,
    line,
    label,
    num,
    table,
  } = c;
  const caption = c.images[0].alt || head.join(" · ");
  async function plate(x, y, w, h) {
    await c.art(
      0,
      x,
      y,
      w,
      h - 0.39,
      false,
      0.5,
      c.target(1, "reveal", caption).objectName,
    );
    label(caption, x, y + h - 0.32, w, 0.27, 10.7, detail, 1, "center");
  }
  if (c.kind === "spread") {
    const x = L + 6.52;
    label(c.title, L, 0.642, D - 2.21, 0.595, 29, ink, 0);
    num(c.motif, R - 2.14, 0.665, 2.14, 0.51, 22, mark, 0, "right");
    rule(L, 1.411, D, ink, 1.13);
    c.copy(c.lead, L, 1.595, 6.14, 1.07, 16, detail, 0, { valign: "top" });
    await plate(L, 2.83, 6.14, 3.95);
    line(x - 0.19, 1.61, x - 0.19, 6.75, hair, 0.83);
    table(rows, x, 1.635, R - x, 2.769, 2, {
      pt: 12.1,
      headerH: 0.432,
      weights: weights(c, rows),
      cell: ruled(c),
    });
    c.points.forEach(({ title, copy }, i) => {
      const left = x + i * ((R - x + 0.27) / 2),
        w = (R - x - 0.27) / 2;
      label(title, left, 4.694, w, 0.404, 14.1, i ? mark : brand, i + 3);
      c.copy(copy, left, 5.21, w, 1.658, 12.76, detail, i + 3, {
        valign: "top",
      });
    });
    return;
  }
  if (c.kind === "workflow") {
    const x = L + 6.93,
      top = 2.31,
      step = 3.22 / data.length;
    await plate(L, 1.868, 6.35, 3.59);
    const w = R - x - 0.301;
    const mid = top + step / 2;
    line(x, mid, x, mid + (data.length - 1) * step, brand, 1.5, 1, true);
    table(rows, x + 0.301, 1.836, w, 3.694, 1, {
      weights: weights(c, rows),
      headerH: 0.474,
      pt: 13.4,
      align: head.map(() => "left"),
      cell(i, j) {
        if (!i) return { fill: paper, color: detail, pt: 11.9 };
        if (!j)
          return {
            fill: paper,
            color: i === data.length ? mark : brand,
            pt: 15,
          };
        return { fill: j === 1 ? c.light : paper, color: ink };
      },
    });
    data.forEach((_, i) => {
      const y = mid + i * step,
        g = i + 2;
      const color = i === data.length - 1 ? mark : brand;
      c.dot(x, y, 0.186, color, g);
      num(
        i + 1,
        x - 0.16,
        y - 0.154,
        0.32,
        0.305,
        11.6,
        contrast(color),
        g,
        "center",
      );
    });
    c.pointsBelow(data.length + 2, 5.59);
    return;
  }
  const left = head.length >= 5 ? 6.075 : 5.318;
  table(rows, L, 1.938, left, 3.263, 1, {
    pt: 13.55,
    weights: weights(c, rows),
    headerH: 0.458,
    cell: (i, j) => ({
      fill: i ? (j ? paper : c.light) : ink,
      color: i ? (j ? detail : brand) : contrast(ink),
    }),
  });
  rule(L, 5.209, left, brand, 1.7, 1);
  await plate(L + left + 0.31, 1.772, D - left - 0.31, 3.637);
  c.pointsBelow(2, 5.59);
}

function plan(c) {
  const {
    kind,
    L,
    R,
    D,
    rows,
    head,
    data,
    brand,
    mark,
    ink,
    paper,
    soft,
    detail,
    hair,
    rule,
    line,
    label,
    num,
    table,
    box,
  } = c;
  const n = data.length;
  if (kind === "handoff") {
    // Read along the arrows first. Then read the role, test and exception
    // attached to each junction on the same vertical.
    const gutter = 1.43,
      span = (D - gutter) / n;
    head.forEach((s, i) =>
      label(
        s,
        L,
        [1.878, 2.71, 3.468, 4.157, 4.86][i],
        gutter - 0.17,
        0.45,
        12.65,
        detail,
        0,
      ),
    );
    data.forEach(([stage, name, ...v], i) => {
      const x = L + gutter + i * span,
        g = i + 1,
        col = i === n - 1 ? mark : brand;
      if (i < n - 1)
        line(
          x + span * 0.73,
          2.13,
          x + span * 1.25,
          2.13,
          brand,
          1.46,
          g,
          true,
        );
      box(
        x + span * 0.29,
        1.85,
        span * 0.42,
        0.561,
        col,
        g,
        "reveal",
        "roundRect",
      );
      num(
        stage,
        x + span * 0.305,
        1.88,
        span * 0.39,
        0.492,
        16.34,
        contrast(col),
        g,
        "center",
      );
      label(name, x + 0.061, 2.66, span - 0.122, 0.533, 16.5, ink, g, "center");
      v.forEach((s, j) => {
        const y = 3.345 + 0.694 * j;
        if (j !== 1)
          box(
            x + 0.045,
            y,
            span - 0.09,
            0.661,
            j ? c.blend(paper, mark, 0.092) : soft,
            g,
          );
        c.copy(
          s,
          x + 0.12,
          y + 0.043,
          span - 0.24,
          0.57,
          13.6,
          j === 2 ? mark : detail,
          g,
          center,
        );
      });
    });
    c.pointsBelow(n + 1, 5.62);
    return;
  }
  const w = D * 0.748;
  const bandH = 3.05 / n;
  table(
    rows.map((r) => r.slice(0, 4)),
    L,
    1.87,
    w,
    3.53,
    1,
    {
      weights: weights(
        c,
        rows.map((r) => r.slice(0, 4)),
      ),
      pt: 13.6,
      headerH: 0.48,
      cell: (i, j) =>
        !i
          ? { fill: soft, color: brand }
          : !j
            ? { fill: brand, color: contrast(brand), pt: 18 }
            : { fill: paper, color: ink },
    },
  );
  const x = L + w + 0.51;
  label(head[4], x, 1.897, R - x, 0.39, 13, mark, 1);
  data.forEach((r, i) => {
    const y = 2.35 + bandH * i;
    line(
      L + w + 0.045,
      y + bandH / 2,
      x - 0.12,
      y + bandH / 2,
      mark,
      1.47,
      2,
      true,
    );
    c.copy(r[4], x, y + 0.036, R - x, bandH - 0.078, 13.25, ink, 2);
    rule(x, y + bandH, R - x, hair, 0.75, 2);
  });
  c.pointsBelow(3, 5.635);
}

function banded(c) {
  const { L, D, R, rows, head, data, brand, mark, ink, detail, paper, soft } =
    c;
  // Tint each numerical column independently. Never compare e.g. tokens
  // and percentages on a common scale. Non-numeric columns stay unshaded.
  const numeric = (s) => (/^-?\d+(?:\.\d+)?%?$/.test(s) ? parseFloat(s) : NaN);
  const bounds = transpose(data).map((col) => {
    const vals = col.map(numeric);
    return [Math.min(...vals), Math.max(...vals)];
  });
  const gridW = D - 0.29;
  c.table(rows, L + 0.29, 1.92, gridW, 3.238, 1, {
    weights: weights(c, rows),
    pt: 13.62,
    headerH: 0.467,
    cell: (i, j, val) => {
      const color = j >= head.length - 2 ? mark : brand,
        [lo, hi] = bounds[j];
      if (!i) return { fill: color, color: contrast(color) };
      if (!j) return { fill: paper, color: ink };
      const t = lo < hi ? (numeric(val) - lo) / (hi - lo) : 0;
      const fill = c.blend(paper, color, 0.046 + t * 0.347);
      return { fill, color: contrast(fill), bold: t === 1 };
    },
  });
  const step = (3.238 - 0.467) / data.length;
  data.forEach((_, i) =>
    c.box(L, 2.39 + i * step, 0.074, step - 0.043, i % 2 ? mark : brand, 1),
  );
  c.t(
    c.night
      ? "每列单独比较，底色越亮，数值越大。"
      : "每列单独比较，底色越深，数值越大。",
    L,
    5.222,
    D,
    0.31,
    11.2,
    detail,
    1,
    { align: "right" },
  );
  c.pointsBelow(2, 5.64);
}

// Read the first two observations above the spine, then the two below.
// The upper and lower branches have a common key and remain editable.
function branches(c) {
  const {
    L,
    R,
    D,
    head,
    data,
    ink,
    paper,
    brand,
    mark,
    detail,
    line,
    dot,
    label,
    num,
  } = c;
  const spine = 3.68,
    start = L + 1.96,
    span = (R - start) / 2;
  const colors = [ink, detail, brand, mark];
  const top = (row, field) => (row ? 3.98 : 1.84) + field * 0.376;
  line(L, spine, R, spine, brand, 2.4, 0, true);
  for (let row = 0; row < 2; row++) {
    head.forEach((field, j) =>
      label(field, L, top(row, j), 1.84, 0.372, 12.7, colors[j], 0),
    );
  }
  data.forEach((entry, i) => {
    const group = i + 1,
      row = i >= 2,
      x = start + (i % 2) * span;
    const endX = x + 0.99,
      endY = row ? 5.3 : 2.02;
    const color = row ? mark : brand;
    line(x, spine, endX, endY, color, 1.65, group);
    dot(x, spine, 0.109, brand, group);
    dot(x, spine, 0.052, paper, group);
    dot(endX, endY, 0.083, color, group);
    num(
      c.serial(group),
      x + 0.666,
      row ? 4.259 : 2.678,
      0.44,
      0.369,
      18,
      color,
      group,
      "center",
    );
    entry.forEach((s, j) =>
      c.t(
        s,
        endX + 0.21,
        top(row, j),
        span - 1.35,
        0.372,
        [16, 12.15, 14.05, 13.65][j],
        colors[j],
        group,
        { bold: j === 0 || j === 2 },
      ),
    );
  });
  c.pointsBelow(5, 5.716);
}

function slopes(c) {
  const {
    L,
    D,
    R,
    data,
    head,
    brand,
    mark,
    ink,
    hair,
    detail,
    rule,
    label,
    table,
    num,
  } = c;
  const base = 5.27,
    top = 2.331,
    h = base - top;
  const span = 6.39 / data.length;
  label(
    head[1] + "  →  " + head[2] + "    /    %",
    L,
    1.798,
    4.64,
    0.368,
    13.6,
    brand,
    0,
  );
  [0, 25, 50, 75, 100].forEach((v) => {
    const y = base - (v * h) / 100;
    num(v, L, y - 0.152, 0.43, 0.304, 10.5, detail, 0, "right");
    rule(L + 0.578, y, 6.39, hair, 0.71);
  });
  const computed = data.map(([name, a, b], i) => {
    const delta = subtract(+b, +a);
    const x = L + 0.578 + span * i,
      start = x + span * 0.17,
      end = x + span * 0.83;
    const col = delta > 0 ? brand : delta < 0 ? mark : detail;
    const y1 = base - (a * h) / 100,
      y2 = base - (b * h) / 100;
    c.line(start, y1, end, y2, col, 2, 1);
    c.dot(start, y1, 0.066, col, 1);
    c.dot(start, y1, 0.037, c.paper, 1);
    c.dot(end, y2, 0.073, col, 1);
    label(c.serial(i + 1), x, 5.346, span, 0.244, 10.5, col, 1, "center");
    return [
      c.serial(i + 1),
      name,
      a,
      b,
      c.sign(delta, 5),
      +a ? c.sign((delta * 100) / a, 1) + "%" : "—",
    ];
  });
  const cells = [["", ...head, "差 / pp", "相对变化"], ...computed];
  const x = L + 7.358;
  table(cells, x, 1.889, R - x, 3.575, 2, {
    weights: weights(c, cells),
    pt: 12.23,
    headerH: 0.461,
    cell: (i, j, v) =>
      i && j >= 4
        ? { fill: c.light, bold: true, color: parseFloat(v) < 0 ? mark : brand }
        : null,
  });
  c.pointsBelow(3, 5.708);
}

export function drawReportForm(c) {
  switch (c.kind) {
    case "steps":
      if (c.data.length === 4 && c.head.length === 6) {
        if (c.o.series === "CORPUS") return screening(c);
        if (c.o.series === "REASONING") return sampling(c);
      }
      return steps(c);
    case "calendar":
      return calendar(c);
    case "window":
    case "spread":
    case "workflow":
      return illustration(c);
    case "runway":
    case "handoff":
      return plan(c);
    case "bands":
      return banded(c);
    case "branches":
      return branches(c);
    case "slope":
      return slopes(c);
    default:
      return scope(c);
  }
}

// Retain the original measurements and every contrast in both the visible
// grids and the embedded worksheets. Never connect nominal tasks as a trend.
export function drawChartForm(c, spec, sets) {
  const { kind, o, L, D, R, ink, brand, mark, mid, palette, label } = c;
  const { unit, labels, title } = spec;
  const multi = kind === "multiples";
  const changes = panelDifferences(multi ? "profile" : "compare", sets);
  const diffUnit = unit === "%" ? "百分点" : unit;
  const colors =
    sets.length === 3 ? [brand, mid, mark] : palette.slice(0, sets.length);
  const contrastColors =
    changes.length === 2 ? [brand, mark] : colors.slice(0, changes.length);
  const heading = [title || "原始读数", unit].filter(Boolean).join("   /   ");
  const delta = (s) => [s, diffUnit].filter(Boolean).join("   /   ");
  const letter = (i) => String.fromCharCode(65 + i);
  const limits = axisFor(
    sets.flatMap((s) => s.values),
    unit === "%",
  );
  const radial =
    labels.length >= 3 &&
    limits.valAxisMinVal >= 0 &&
    o.series === (multi ? "SCALE" : "RETRIEVAL");
  const capacity =
    !multi &&
    o.series === "GROUPED" &&
    labels.every(
      (s, i) =>
        /^\d+(?:\.\d+)?K$/i.test(s) &&
        (!i || parseFloat(s) > parseFloat(labels[i - 1])),
    ) &&
    changes.length === 2 &&
    changes[0].values.every((v, i) => v * changes[1].values[i] <= 0);
  const logarithmic =
    capacity && sets.every((s) => s.values.every((v) => v > 0));
  const guides = {
    showValue: false,
    valAxisLabelFontSize: 9,
    catAxisLabelFontSize: 9.7,
    catAxisLabelPos: "low",
    legendFontSize: 10,
    legendColor: c.detail,
    legendPos: "b",
  };
  const sourcePlot = (x, y, w, h, legend) => {
    const dense = labels.some(
      (s) => c.units(s) * 9.8 > ((w - 0.51) * 72) / labels.length,
    );
    c.chart(radial ? "radar" : capacity ? "line" : "bar", sets, x, y, w, h, 1, {
      ...guides,
      ...limits,
      chartColors: colors,
      showLegend: legend,
      gapSizePct: 50,
      lineSize: radial ? 1.55 : 2.2,
      lineDataSymbolSize: 4,
      radarStyle: "marker",
      catAxisLabelRotate: dense && !radial ? -25 : 0,
      ...(logarithmic
        ? {
            valAxisLogScaleBase: 2,
            valAxisMinVal:
              2 **
              Math.floor(Math.log2(Math.min(...sets.flatMap((s) => s.values)))),
            valAxisMaxVal:
              2 **
              Math.ceil(Math.log2(Math.max(...sets.flatMap((s) => s.values)))),
            valAxisMajorUnit: 2,
            lineDataSymbol: "square",
            lineDataSymbolSize: 6,
          }
        : {}),
      ...(radial
        ? {
            catAxisLabelPos: "nextTo",
            catGridLine: { color: c.hair, size: 0.55, style: "solid" },
          }
        : {}),
    });
  };
  if (multi) {
    // The first panel compares every group. The two narrower panels each
    // answer a different question (e.g. B−A, C−B) on a signed scale.
    const baseW = D * 0.532,
      gap = 0.218,
      x = L + baseW + gap,
      w = R - x;
    const paneW = (w - (changes.length - 1) * 0.172) / changes.length;
    const tabTop = sets.length === 4 ? 3.926 : 4.08;
    label(heading, L, 1.774, baseW, 0.376, 13.4, ink, 1);
    c.rule(L, 2.173, baseW, brand, 1.4, 1);
    sourcePlot(L, 2.225, baseW, tabTop - 2.278, false);
    const changeAxis = axisFor(changes.flatMap((s) => s.values));
    changes.forEach((s, i) => {
      const px = x + i * (paneW + 0.172),
        hue = contrastColors[i];
      label(delta(s.code), px, 1.774, paneW, 0.376, 12.4, hue, 2);
      c.rule(px, 2.173, paneW, hue, 1.4, 2);
      const horizontal = !radial && !i;
      const dense = labels.some(
        (v) => c.units(v) * 9 > ((paneW - 0.45) * 72) / labels.length,
      );
      c.chart(
        i ? "line" : "bar",
        [
          {
            name: s.code,
            labels: horizontal ? labels.toReversed() : labels,
            values: horizontal ? s.values.toReversed() : s.values,
          },
        ],
        px,
        2.232,
        paneW,
        tabTop - 2.29,
        2,
        {
          ...guides,
          ...changeAxis,
          chartColors: [hue],
          gapSizePct: 48,
          barDir: horizontal ? "bar" : "col",
          catAxisLabelFontSize: horizontal && labels.length > 7 ? 8.5 : 9,
          ...(horizontal && labels.length <= 8
            ? {
                catAxisLabelFrequency: 1,
                catAxisLabelFontFace: labels.every((s) => /^[ -~]+$/.test(s))
                  ? "Liberation Sans"
                  : "Noto Sans CJK SC",
              }
            : {}),
          valAxisLabelFontSize: 8.75,
          catAxisLabelRotate: !horizontal && dense ? -49 : 0,
          catAxisLineColor: c.detail,
          lineSize: 0,
          lineDataSymbol: "diamond",
          lineDataSymbolSize: 8.4,
        },
      );
    });
    const stub = 1.25,
      keyW = 0.84;
    const header = labels.map((v) =>
      wrapCategory(
        v,
        c.units,
        Math.min((w - keyW) / labels.length, (baseW - stub) / labels.length) *
          5.72,
      ),
    );
    const tabH = 5.584 - tabTop,
      headerH = header.some((v) => v.includes("\n")) ? 0.464 : 0.337;
    c.table(
      [
        ["组别", ...header],
        ...sets.map((s, i) => [
          letter(i) + "  " + s.name,
          ...s.values.map(String),
        ]),
      ],
      L,
      tabTop,
      baseW,
      tabH,
      1,
      {
        headerH,
        weights: [stub, ...labels.map(() => (baseW - stub) / labels.length)],
        pt: 11.5,
        align: ["left"],
        cell: (i, j) =>
          !i
            ? { fill: c.light, color: ink, pt: 10.5 }
            : !j
              ? {
                  fill: colors[i - 1],
                  color: contrast(colors[i - 1]),
                  pt: 11.2,
                }
              : {
                  fill: c.paper,
                  bold:
                    sets[i - 1].values[j - 1] ===
                    Math.max(...sets.map((s) => s.values[j - 1])),
                },
      },
    );
    c.table(
      [
        ["差值", ...header],
        ...changes.map((s) => [s.code, ...s.values.map((v) => c.sign(v, 5))]),
      ],
      x,
      tabTop,
      w,
      tabH,
      2,
      {
        headerH,
        weights: [keyW, ...labels.map(() => (w - keyW) / labels.length)],
        pt: 11.6,
        cell: (i, j, v) =>
          !i
            ? { fill: c.paper, color: c.detail, pt: 10.1 }
            : !j
              ? { fill: c.paper, color: contrastColors[i - 1] }
              : {
                  fill: c.blend(
                    c.paper,
                    parseFloat(v) < 0 ? mark : brand,
                    0.045 +
                      (0.22 * Math.abs(parseFloat(v))) /
                        (Math.max(...changes[i - 1].values.map(Math.abs)) || 1),
                  ),
                  color: ink,
                  bold:
                    Math.abs(parseFloat(v)) ===
                    Math.max(...changes[i - 1].values.map(Math.abs)),
                },
      },
    );
    c.pointsBelow(3, 5.714);
    return;
  }

  // Put both registers between the plots. The middle column can be read
  // vertically while discussing the change from each individual baseline.
  const centerW = Math.min(
    5.39,
    4.37 + 0.16 * (labels.length - 3) + 0.32 * (sets.length - 2),
  );
  const chartW = (D - centerW - 0.42) / 2,
    x = L + chartW + 0.21,
    right = x + centerW + 0.21;
  const rightTitle = delta(capacity ? "容量增减" : "末组减各基线");
  label(
    heading + (logarithmic ? "（对数轴）" : ""),
    L,
    1.794,
    chartW,
    0.402,
    logarithmic ? 12.25 : 13.7,
    ink,
    1,
  );
  label(rightTitle, right, 1.794, chartW, 0.402, 13.7, ink, 2);
  c.rule(L, 2.231, chartW, brand, 1.29, 1);
  c.rule(right, 2.231, chartW, mark, 1.29, 2);
  sourcePlot(L, 2.344, chartW, 3.12, true);
  const points = o.series === "ROBOTICS";
  const horizontal = !points && !capacity;
  const comparisons = changes.map((s) => ({
    name: s.code,
    labels: horizontal ? labels.toReversed() : labels,
    values: horizontal ? s.values.toReversed() : s.values,
  }));
  c.chart(
    capacity ? "area" : points ? "line" : "bar",
    comparisons,
    right,
    2.344,
    chartW,
    3.12,
    2,
    {
      ...guides,
      ...axisFor(changes.flatMap((s) => s.values)),
      showLegend: changes.length > 1,
      barDir: "bar",
      chartColors: contrastColors,
      gapSizePct: 65,
      catAxisLineColor: c.detail,
      catAxisLabelRotate: points && labels.length > 4 ? -36 : 0,
      ...(points
        ? { lineSize: 0, lineDataSymbol: "diamond", lineDataSymbolSize: 9 }
        : {}),
      ...(capacity ? { chartColorsOpacity: 77, lineSize: 1.1 } : {}),
    },
  );
  const rawStub = 1.16,
    diffStub = 0.9;
  const headers = labels.map((v) =>
    wrapCategory(
      v,
      c.units,
      ((centerW - rawStub) / labels.length - 0.096) * 6.6,
    ),
  );
  const wrapped = headers.some((v) => v.includes("\n"));
  const row =
    (3.52 - (wrapped ? 0.86 : 0.678)) / (sets.length + changes.length);
  const headerH = wrapped ? 0.43 : 0.339;
  const rawH = headerH + row * sets.length;
  const h = headerH + row * changes.length;
  c.table(
    [
      ["原值", ...headers],
      ...sets.map((s, i) => [
        letter(i) + "  " + s.name,
        ...s.values.map(String),
      ]),
    ],
    x,
    1.873,
    centerW,
    rawH,
    1,
    {
      weights: [
        rawStub,
        ...labels.map(() => (centerW - rawStub) / labels.length),
      ],
      headerH,
      pt: 11.4,
      align: ["left"],
      cell: (i, j) =>
        !i
          ? { pt: 10.35 }
          : !j
            ? { fill: c.light, color: colors[i - 1], pt: 11 }
            : {
                fill: c.paper,
                bold:
                  sets[i - 1].values[j - 1] ===
                  Math.max(...sets.map((s) => s.values[j - 1])),
              },
    },
  );
  c.table(
    [
      ["增减", ...headers],
      ...changes.map((s) => [s.code, ...s.values.map((v) => c.sign(v, 5))]),
    ],
    x,
    1.873 + rawH + 0.115,
    centerW,
    h,
    2,
    {
      weights: [
        diffStub,
        ...labels.map(() => (centerW - diffStub) / labels.length),
      ],
      headerH,
      pt: 11.45,
      cell: (i, j, v) =>
        !i
          ? { fill: c.paper, color: ink, pt: 10.3 }
          : !j
            ? {
                fill: contrastColors[i - 1],
                color: contrast(contrastColors[i - 1]),
              }
            : {
                fill:
                  parseFloat(v) < 0 ? c.blend(c.paper, mark, 0.14) : c.light,
                color: ink,
                bold: true,
              },
    },
  );
  c.pointsBelow(3, 5.654);
}
