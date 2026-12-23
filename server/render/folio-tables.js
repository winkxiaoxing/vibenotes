import { fail } from "../core/utils.js";

// A grid, a calendar and a tonal matrix are ordinary PowerPoint table
// cells. All start/end numbers are visible, including in grayscale print.
function nativeTable(c, matrix, x, y, w, h, style, opts = {}) {
  const { o, ink, paper, red, wash, hair, other, col, mix } = c;
  const widths =
    opts.weights ||
    matrix[0].map((_, i) =>
      Math.max(2.71, ...matrix.map((r) => c.units(String(r[i])) + 0.7)),
    );
  const total = widths.reduce((a, b) => a + b);
  const colW = widths.map((v) => (w * v) / total);
  const rowH = h / matrix.length;
  const values =
    style === "heat"
      ? matrix.slice(1).flatMap((row) => row.slice(1).map(Number))
      : [0, 1];
  const min = Math.min(...values),
    max = Math.max(...values);
  const rows = matrix.map((row, i) =>
    row.map((value, j) => {
      let fg = !i || !j ? ink : col,
        bg = paper;
      const head = i === 0,
        last = i === matrix.length - 1;
      let top = 0,
        bottom = 0.58,
        edge = hair,
        gap = 0,
        align = j === 0 ? "left" : "center";
      let bold = head || !j;
      const s = String(value);
      switch (style) {
        case "three":
          if (head) {
            top = 1.52;
            bottom = 0.94;
            edge = ink;
            fg = red;
          } else {
            bottom = last ? 1.52 : 0;
            edge = ink;
          }
          break;
        case "editorial":
          if (head) fg = red;
          if (j === 0 && i) fg = red;
          if (last || head) {
            edge = ink;
            bottom = 1.04;
          }
          if (!head && i % 2 === 0) bg = mix(paper, wash, 0.345);
          break;
        case "band":
          bg = head ? ink : !j ? red : i % 2 ? paper : mix(paper, wash, 0.64);
          fg = head || !j ? paper : ink;
          gap = 1;
          bottom = 1;
          edge = paper;
          break;
        case "heat":
          if (head) {
            fg = paper;
            bg = ink;
          } else if (!j) bg = wash;
          else {
            const f = max === min ? 0.5 : (Number(value) - min) / (max - min);
            bg = mix(paper, red, f);
            fg = f > 0.54 ? paper : ink;
            bold = f > 0.54;
          }
          gap = 1.62;
          bottom = 1.62;
          edge = paper;
          align = "center";
          break;
        case "frame":
          gap = 0.52;
          bottom = 0.56;
          edge = head ? ink : hair;
          bg = head ? ink : !j ? mix(paper, wash, 0.49) : paper;
          fg = head ? paper : !j ? red : ink;
          break;
        case "calendar": {
          // Row 1 carries owners. Active day cells repeat the actual day
          // number so their boundaries are readable without colour as well.
          const active = j > 0 && i >= 2 && s !== "";
          gap = 1;
          bottom = 1;
          edge = paper;
          bg = head
            ? ink
            : i === 1
              ? wash
              : !j
                ? paper
                : active
                  ? j % 2
                    ? red
                    : ink
                  : mix(paper, ink, i % 2 ? 0.117 : 0.057);
          fg = head || active ? paper : ink;
          align = "center";
          bold = head || active || !j;
          break;
        }
        case "gantt": {
          const track = j >= 4,
            day = j - 3;
          const start = +row[1],
            stop = +row[2];
          const active = track && !head && day >= start && day <= stop;
          const stripes = i % 2 === 1 ? paper : mix(paper, ink, 0.045);
          const bar = i % 2 === 1 ? red : ink;
          gap = 0.88;
          bottom = 1.33;
          edge = paper;
          bg = head
            ? ink
            : active
              ? bar
              : track
                ? mix(paper, ink, day % 2 === 0 ? 0.111 : 0.064)
                : stripes;
          fg = head || active ? paper : ink;
          bold = head || !j || active;
          break;
        }
        default:
          throw Error("未定义表格样式 " + style);
      }
      const pt = opts.pt ?? 15.25;
      const fontSize = Math.min(
        pt,
        ((colW[j] - 0.108) * 67) / Math.max(0.2, c.units(s)),
        rowH * 49,
      );
      if (fontSize < 8.7)
        fail(
          "PPTX_LAYOUT_OVERFLOW",
          "缩短表格的第 " + (i + 1) + " 行第 " + (j + 1) + " 列文字。",
          422,
          { page: o.page },
        );
      return {
        text: s,
        options: {
          fill: { color: bg },
          color: fg,
          bold,
          align,
          fontSize: +fontSize.toFixed(2),
          border: [top, gap, bottom, gap].map((pt) => ({
            type: "solid",
            pt,
            color: pt ? edge : bg,
          })),
        },
      };
    }),
  );
  const area = { x, y, w, h };
  o.track("table", area);
  c.slide.addTable(rows, {
    ...area,
    colW,
    rowH,
    fontSize: opts.pt || 15.25,
    fontFace: c.sans,
    autoPage: false,
    margin: [0, 3 / 72, 0, 3 / 72],
    valign: "middle",
    paraSpaceAfterPt: 0,
    objectName: c.mark(matrix[0].slice(0, 4).join(" · "), 1, "reveal"),
  });
}
// Place each content block in the first free horizontal strip. A merged
// cell is the true width of its span; the first row numbers the 12 columns.
function wall(c, rows) {
  const { ink, paper, red, W } = c;
  const x = 0.568,
    y = 2.501,
    w = W - 2 * x,
    h = 3.441,
    n = 12;
  const bands = [];
  for (const [i, [name, start, stop, usage]] of rows.slice(1).entries()) {
    const a = Number(start) - 1,
      b = Number(stop);
    const band =
      bands.find((row) => row.slice(a, b).every((v) => !v)) ||
      Array(n).fill(null);
    if (!bands.includes(band)) bands.push(band);
    band.fill({ name, usage, length: b - a, i }, a, b);
  }
  const rh = (h - 0.426) / bands.length;
  const empty = [0, 0, 0, 0].map(() => ({
    type: "solid",
    pt: 0,
    color: paper,
  }));
  const matrix = [
    Array.from({ length: n }, (_, i) => ({
      text: c.serial(i + 1),
      options: {
        fontSize: 12.24,
        bold: true,
        align: "center",
        color: ink,
        border: empty,
        fill: { color: paper },
      },
    })),
  ];
  for (const band of bands) {
    const row = [];
    for (let j = 0; j < n;) {
      const item = band[j],
        cols = item?.length || 1;
      const bg = item
        ? [ink, red, c.other][item.i % 3]
        : c.mix(paper, ink, j % 2 ? 0.068 : 0.034);
      let content = "";
      if (item) {
        const pair = item.name + "  /  " + item.usage;
        content =
          cols < 3 || c.units(pair) > ((cols * w) / n - 0.21) * 4
            ? item.name + "\n" + item.usage
            : pair;
      }
      const lines = content.split("\n");
      const size = Math.min(
        cols > 3 ? 23 : 16.55,
        (rh * 47) / lines.length,
        (((cols * w) / n - 0.157) * 66) / Math.max(1, ...lines.map(c.units)),
      );
      if (size < 8.7)
        fail(
          "PPTX_LAYOUT_OVERFLOW",
          "缩短展墙分区名称、减少区块或增加所占栏数。",
          422,
          { page: c.o.page },
        );
      row.push({
        text: content,
        options: {
          colspan: cols,
          fontSize: +size.toFixed(2),
          bold: true,
          align: "center",
          fill: { color: bg },
          color: paper,
          border: empty.map((b) => ({ ...b, pt: 1.75 })),
        },
      });
      j += cols;
    }
    matrix.push(row);
  }
  const area = { x, y, w, h };
  c.o.track("table", area);
  c.slide.addTable(matrix, {
    ...area,
    colW: Array(n).fill(w / n),
    rowH: [0.426, ...bands.map(() => rh)],
    fontFace: c.sans,
    autoPage: false,
    valign: "middle",
    margin: 0,
    paraSpaceAfterPt: 0,
    objectName: c.mark("十二栏展墙", 1, "reveal"),
  });
}
function timeGrid(c, rows) {
  const {
    kind,
    W,
    H,
    title,
    lead,
    motif,
    series,
    ink,
    paper,
    red,
    wash,
    heavy,
    running,
    background,
    label,
    display,
    rule,
    copy,
    text,
    box,
  } = c;
  const grid = kind === "grid";
  const n = grid ? 12 : Math.max(1, ...rows.slice(1).map((r) => Number(r[2])));
  const days = Array.from({ length: n }, (_, i) => String(i + 1));
  if (kind === "rehearsal") {
    const [fields, ...tasks] = rows;
    const schedule = [
      [fields[0], ...tasks.map((r) => r[0])],
      [fields[3], ...tasks.map((r) => r[3])],
      ...days.map((day) => [
        c.serial(day),
        ...tasks.map(([, start, stop]) =>
          +day >= +start && +day <= +stop ? day : "",
        ),
      ]),
    ];
    box(0, 0, 4.479, H, ink);
    label(c.section, 0.453, 0.433, 3.6, paper);
    display(motif, 0.41, 1.21, 3.69, 1.346, 72, wash, { f: heavy });
    display(title, 0.44, 2.786, 3.651, 0.682, 23.31, paper, { b: true });
    copy(lead, 0.47, 3.664, 3.539, 1.369, 14.78, paper);
    rule(0.459, 5.12, 3.536, red, 2.1);
    c.point(0, 0.46, 5.337, 3.572, 1.962, paper, wash, {
      pt: 18.5,
      size: 13.38,
      g: 2,
    });
    label(fields[1] + "   /   " + fields[2], 5.054, 0.437, 4.532, red);
    label(c.num + "   /   " + c.total, 10.665, 0.437, 2.101, ink, {
      a: "right",
    });
    nativeTable(c, schedule, 5.032, 1.056, 7.749, 5.966, "calendar", {
      pt: 14.56,
    });
    return;
  }
  const matrix = rows.map((r, i) => [...r, ...days.map((k) => (!i ? k : ""))]);
  const weights = [2.18, 1.08, 1.08, 1.9, ...days.map(() => 0.79)];
  if (kind !== "run") {
    running();
    rule(0, 0.811, W, ink, 1.31);
    display(title, 0.535, 1.047, 8.58, 0.705, 30.51);
    label(motif, 9.766, 1.215, 2.938, red, { a: "right", gap: 1.65 });
    copy(lead, 0.577, 1.961, 11.826, 0.513, 14.82, ink);
  } else {
    background(ink);
    box(0, 2.173, W, H - 2.173, paper);
    display(motif, 0.538, 0.219, 6.623, 1.779, 91.58, wash, { f: heavy });
    display(title, 7.426, 0.288, 5.363, 0.592, 23.67, paper, { b: true });
    copy(lead, 7.441, 1.039, 5.276, 1.033, 13.92, paper);
  }
  if (grid) wall(c, rows);
  else
    nativeTable(c, matrix, 0.547, 2.678, W - 1.094, 3.233, "gantt", {
      weights,
      pt: 13.86,
    });
  rule(0.556, 6.219, W - 1.112, ink, 1.24);
  display(c.points[0].title, 0.567, 6.482, 2.417, 0.518, 18.5, red, {
    b: true,
    g: 2,
  });
  text(c.points[0].copy, 3.244, 6.391, 9.316, 0.705, 14.32, ink, {
    g: 2,
    rows: 2,
  });
}
export async function drawFolioTable(c) {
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
    heavy,
    roman,
    song,
    label,
    photo,
    background,
    running,
    box,
    display,
    rule,
    line,
    hand,
    copy,
    point,
    text,
  } = c;
  const rows = c.evidence.rows.map((r) => r.map(c.o.plain));
  const table = (...args) => nativeTable(c, rows, ...args);
  switch (kind) {
    case "crop":
      running();
      label(motif, 7.094, 1.164, 4.172, red);
      await photo(0, 0.72, 1.436, 2.267, 3.401, { focus: 0.587 });
      await photo(1, 2.304, 4.334, 4.167, 2.344, { up: 0.315, g: 1 });
      box(3.118, 4.053, 1.986, 0.089, red);
      display(title, 7.047, 1.639, 5.574, 0.673, 25.75);
      copy(lead, 7.101, 2.502, 5.467, 0.792, 14.42);
      table(7.064, 3.486, 5.661, 1.732, "three", { pt: 13.8 });
      point(0, 7.086, 5.544, 5.628, 1.733, ink, red, { g: 2, size: 13.63 });
      break;
    case "atlas":
      label(c.section, 0.638, 0.407, 6.564, col);
      for (let i = 0; i < 4; i++) {
        const x = 0.703 + (i % 2) * 2.205,
          y = 1.231 + Math.floor(i / 2) * 2.932;
        await photo(i, x, y, 2.036, 2.285, {
          side: i % 2 ? "bottom" : "top",
          g: i < 2 ? 0 : 1,
        });
        label(c.serial(i + 1), x, y + 2.348, 2.031, red, {
          a: "center",
          g: i < 2 ? 0 : 1,
        });
      }
      display(title, 5.631, 0.819, 3.054, 0.674, 26.32);
      display(motif, 9.182, 0.78, 3.32, 0.719, 27, red, {
        f: roman,
        i: true,
        a: "right",
      });
      copy(lead, 5.658, 1.754, 6.793, 0.802, 14.39, ink, { f: song });
      table(5.678, 2.705, 6.957, 2.702, "editorial");
      point(0, 5.709, 5.717, 6.748, 1.453, ink, red, {
        g: 2,
        pt: 16.5,
        size: 14.27,
      });
      break;
    case "keepsake":
      background(ink);
      box(0.423, 0.438, W - 0.846, H - 0.876, paper);
      box(0.537, 0.553, W - 1.074, H - 1.106, null, { edge: hair, pt: 0.84 });
      hand(motif, 1.182, 0.951, 11.04, 1.053, 53, red, { a: "center" });
      display(title, 1.866, 2.205, 9.598, 0.634, 25.17, ink, {
        a: "center",
        f: song,
      });
      copy(lead, 1.765, 3.045, 9.81, 0.523, 14, ink, { a: "center", f: song });
      table(1.101, 3.927, 7.31, 2.329, "editorial", { pt: 15.16 });
      line(8.801, 3.92, 8.801, 6.23, hair, 0.81);
      point(0, 9.198, 4.159, 2.962, 2.11, ink, red, {
        g: 2,
        pt: 16.3,
        size: 13.73,
      });
      break;
    case "ledger": {
      running();
      display(title, 0.934, 1.056, 5.367, 0.896, 32, ink);
      display(motif, 7.423, 0.977, 4.88, 0.873, 36, red, {
        a: "right",
        i: true,
        gap: 2.516,
      });
      copy(lead, 0.977, 2.236, 11.099, 0.743, 16, ink, { f: song });
      table(0.96, 3.087, W - 1.92, 2.528, "three", { pt: 16.08 });
      display(c.points[0].title, 0.964, 6.159, 2.454, 0.607, 18, red, {
        g: 2,
        b: true,
      });
      text(c.points[0].copy, 3.625, 6.019, 8.552, 0.946, 14.12, col, {
        g: 2,
        rows: 2,
        f: song,
      });
      break;
    }
    case "grid":
    case "run":
    case "rehearsal":
    case "gantt":
      return timeGrid(c, rows);
    case "workshop":
      await photo(0, 8.754, 0, W - 8.754, H, { focus: 0.551 });
      display(motif, 0.434, 0.271, 7.885, 1.966, 115, ink, { f: heavy });
      display(title, 0.577, 2.484, 2.817, 0.584, 20.32, red, { b: true });
      copy(lead, 3.724, 2.516, 4.571, 0.902, 13.84, ink);
      table(0.572, 3.551, 7.656, 1.962, "band", { pt: 14.77 });
      point(0, 0.565, 5.869, 7.675, 1.52, ink, red, {
        g: 2,
        pt: 18,
        size: 14.33,
      });
      break;
    case "cues":
      box(0, 0, 3.445, H, ink);
      for (let i = 0; i < 4; i++) {
        await photo(i, 0.281, 0.249 + 1.77 * i, 2.866, 1.673, {
          g: i,
          up: [0.51, 0.254, 0.085, 0.865][i],
        });
      }
      display(motif, 3.902, 0.228, 4.987, 1.853, 107, ink, { f: heavy });
      display(title, 8.694, 0.676, 4.065, 0.775, 26, ink, {
        b: true,
        a: "right",
      });
      copy(lead, 3.984, 2.329, 8.54, 0.72, 15.26, ink);
      table(3.94, 3.195, 8.812, 2.412, "band", { pt: 15.31 });
      point(0, 3.967, 5.967, 8.462, 1.373, ink, red, {
        g: 4,
        pt: 17.02,
        size: 14.22,
      });
      break;
    case "strip": {
      box(0, 0, W, 2.633, ink);
      for (let i = 0; i < 4; i++) {
        const x = 0.469 + i * 3.117;
        await photo(i, x, 0.234, 3.048, 2.173, { up: 0.49 });
      }
      display(motif, 0.527, 2.975, 3.903, 0.871, 29.76, red, {
        f: roman,
        b: true,
        i: true,
      });
      display(title, 0.602, 4.232, 3.68, 0.577, 21, ink, { b: true });
      copy(lead, 0.625, 5.032, 3.669, 1.61, 14.79, ink);
      table(4.675, 3.227, 8.076, 2.428, "frame", { pt: 14.16 });
      point(0, 4.701, 5.921, 8.048, 1.444, ink, red, {
        g: 2,
        pt: 16.2,
        size: 13.64,
      });
      break;
    }
    case "table":
      running();
      display(title, 0.524, 0.929, 6.59, 0.822, 28.38, ink, { b: true });
      display(motif, 8.319, 0.93, 4.478, 0.86, 36, red, {
        i: true,
        b: true,
        f: roman,
        a: "right",
      });
      copy(lead, 0.553, 1.996, 10.374, 0.673, 14.8, ink);
      table(0.545, 2.874, 7.349, 3.861, "heat", { pt: 17.45 });
      point(0, 8.688, 3.004, 3.789, 1.76, ink, red, { g: 2, pt: 18.64 });
      rule(8.69, 4.914, 3.787, hair, 1.2);
      point(1, 8.688, 5.137, 3.789, 1.831, ink, red, { g: 3, pt: 18.64 });
      break;
    case "print":
      await photo(0, 1.217, 1.037, 3.597, 3.597);
      hand(motif, 1.186, 4.71, 3.642, 1.152, 58, red, { a: "center" });
      label(c.section, 1.3, 6.488, 3.423, ink, { a: "center" });
      display(title, 6.092, 1.038, 6.116, 0.674, 26.58, ink);
      copy(lead, 6.121, 1.964, 6.166, 0.818, 14.12, ink, { f: song });
      table(6.094, 2.964, 6.181, 2.068, "three", { pt: 14.11 });
      point(0, 6.136, 5.44, 6.029, 1.632, ink, red, {
        g: 2,
        pt: 17.17,
        size: 14.23,
      });
      break;
    case "negative":
      running();
      hand(motif, 0.647, 0.836, 4.338, 1.242, 56.17, red);
      for (let i = 0; i < 3; i++) {
        const x = 5.418 + i * 2.411;
        await photo(i, x, 0.977 + i * 0.202, 2.255, 2.565, { g: i });
      }
      display(title, 0.731, 2.701, 3.729, 0.692, 26.51);
      copy(lead, 0.758, 3.648, 3.857, 1.102, 14.91, ink, { f: song });
      point(0, 0.764, 5.28, 3.799, 1.814, ink, red, { g: 3, size: 13.49 });
      table(5.437, 4.672, 7.073, 1.985, "editorial", { pt: 14.39 });
      break;
    case "banquet":
      background(ink);
      await photo(0, 0, 0, 4.236, H, { focus: 0.401 });
      box(0.379, 0.342, 3.476, H - 0.684, null, { edge: wash, pt: 0.79 });
      box(4.236, 0, W - 4.236, H, paper);
      label(motif, 4.979, 0.63, 4.138, red);
      display(title, 4.921, 1.084, 7.497, 0.951, 36, ink, { f: roman });
      copy(lead, 4.991, 2.21, 7.39, 0.683, 14.85, col, { f: song });
      table(4.954, 3.097, 7.58, 2.488, "editorial", { pt: 14.98 });
      point(0, 4.997, 5.884, 7.479, 1.37, ink, red, {
        g: 2,
        pt: 16,
        size: 13.55,
      });
      break;
    default:
      fail("PPTX_LAYOUT_UNKNOWN", "未知的表格版式 " + c.layout, 422);
  }
}
