// Borders are boundaries between rows / columns, not strokes laid on top of
// the table. Put the same stroke on both neighbours so it survives a native
// Office edit (and LibreOffice's collapsed-border conflict resolution).
// r=0 is the top, r=1 separates the heading, r=height closes the table.
// A custom value fill (for example, a signed heat scale) always takes
// precedence over the base stock of the table.
export function reviewTableStyle(kind, ordinal, matrix, theme) {
  const { paper, ink, brand, mark, hair, light, soft, band, bandType } = theme;
  const H = matrix.length,
    W = matrix[0].length;
  const stroke = (pt, color = hair) => ({ type: "solid", pt, color });
  const fine = stroke(0.56),
    heavy = stroke(1.25, ink),
    accent = stroke(1.25, brand);
  const gap = stroke(1.8, paper);
  const bare = { fill: paper, color: ink },
    muted = { fill: light, color: ink },
    dark = { fill: band, color: bandType },
    key = { fill: soft, color: brand };
  const book = (r) => (!r || r === H ? heavy : r === 1 && fine);
  const stripe = (r) => (r % 2 ? muted : bare);
  const rowRules = (r) => r > 0 && (r === 1 ? accent : fine);
  const split = (col) => (v) => v === col && fine;
  const isolated = (v) => v && v < W && gap;
  const none = () => null;
  // A named treatment is tied to the field's job on the page. No page
  // number, filename, sample label or language is required by the template.
  const variants = {
    brief: { h: (r) => r === H && fine, v: isolated },
    directory: {
      h: (r) => (r === 1 || r === H ? heavy : r > 1 && fine),
      v: split(1),
    },
    calendar: {
      h: (r) => r > 0 && fine,
      v: (v) => (v === 1 ? gap : v === 2 && fine),
    },
    quarterly: {
      h: (r) => (r === 1 ? heavy : r > 1 && fine),
      v: (v) => (v === 1 ? gap : v === 4 && accent),
    },
    steps: { v: isolated, h: (r) => r === 1 && accent },
    screening: {
      h: (r) => (r === 1 ? heavy : r === H ? accent : r > 1 && fine),
      v: (v) => v === 2 && gap,
    },
    sampling: {
      h: (r) => r > 1 && r < H && fine,
      v: (v) => (v === 1 ? accent : v === W - 1 && gap),
    },
    workflow: {
      h: (r) => (r === 1 ? accent : r > 1 && fine),
      v: (v) => v === 2 && gap,
    },
    plate: { head: bare, body: (i, j) => (j ? bare : key), h: book },
    photo: {
      head: key,
      body: () => bare,
      h: (r) => (r === 1 || r === H ? accent : false),
      v: (v) => (v === 1 ? fine : false),
    },
    window: {
      h: (r) => (r === 1 ? heavy : r === H && fine),
      v: (v) => v === 1 && accent,
    },
    spread: { h: (r) => r > 1 && fine, v: (v) => (v === 1 ? gap : false) },
    check: {
      head: muted,
      body: () => bare,
      h: (r) => (r === H ? stroke(1, mark) : r > 0 && fine),
      v: (v) => (v === W - 1 ? stroke(1.15, mark) : v === 1 && gap),
    },
    measures: {
      head: bare,
      h: (r) => (r === 1 ? fine : r === H && heavy),
      v: (v) => v >= 2 && v < W && gap,
    },
    bands: {
      h: (r) => r > 0 && r % 2 === 1 && fine,
      v: (v) => v === W - 1 && accent,
    },
    pairs: { head: bare, h: book, v: (v) => v === 3 && stroke(1.05, brand) },
    range: {
      head: key,
      h: (r) => (r === 1 ? heavy : r > 1 && fine),
      v: (v) => v === 4 && gap,
    },
    slope: { head: dark, h: (r) => r >= 2 && r < H && gap, v: split(1) },
    heat: { head: bare, h: (r) => r > 0 && r < H && gap, v: isolated },
    effects: {
      head: key,
      h: (r) => (r === 1 ? heavy : r > 1 && fine),
      v: (v) => v % 2 === 1 && v < W && gap,
    },
    mirror: {
      h: (r) => (r === 1 || r === H ? heavy : false),
      v: (v) => (v === 1 || v === 2 ? gap : false),
    },
    runway: { h: (r) => (r === 1 ? accent : r >= 2 && gap), v: split(2) },
    verdict: { h: (r) => r > 0 && gap, v: (v) => v === W - 1 && gap },
    decisions: { h: (r) => (r === 0 || r === H ? accent : fine), v: split(2) },
    boundaries: {
      h: (r) => r > 0 && r < H && fine,
      v: (v) => v === W - 1 && accent,
    },
    criteria: {
      h: (r) => (r === H ? heavy : r === H - 1 && fine),
      v: (v) => v > 1 && v < W && fine,
    },
    benchmark: {
      head: muted,
      h: (r) => r > 1 && fine,
      v: (v) => (v === W - 2 ? accent : v === W - 1 && gap),
    },
    fraction: {
      head: bare,
      h: rowRules,
      v: (v) => (v === 2 || v === 4 ? fine : false),
    },
    mix: {
      head: dark,
      body: () => bare,
      h: (r) => (r === H - 2 ? heavy : r === H - 1 ? accent : r === 1 && fine),
      v: (v) => (v === 1 || v === 4 ? gap : false),
    },
    curve: {
      h: (r) => (r === 1 ? accent : r > 1 && fine),
      v: (v) => v === 1 && heavy,
    },
    sensitivity: {
      h: (r) => (r === 1 ? heavy : r > 1 && fine),
      v: (v) => (v === 3 || v === 4 ? gap : false),
    },
    profile:
      ordinal === 0
        ? { head: dark, h: (r) => r > 1 && fine, v: split(1) }
        : {
            head: bare,
            h: (r) => (r === 1 ? accent : r > 1 && gap),
            v: isolated,
          },
    compare:
      ordinal === 0
        ? { head: muted, h: book, v: (v) => v === 1 && gap }
        : {
            head: bare,
            h: (r) => r > 0 && gap,
            v: (v) => v > 1 && v < W && fine,
          },
    multiples:
      ordinal === 0
        ? {
            h: (r) => (r === 1 ? accent : r > 1 && fine),
            v: (v) => v === 1 && gap,
          }
        : {
            h: (r) => (r === 1 ? heavy : r > 1 && gap),
            v: (v) => (v === 1 ? fine : isolated(v)),
          },
    difference:
      ordinal === 0
        ? {
            head: dark,
            h: (r) => (r === H ? accent : r > 1 && fine),
            v: split(1),
          }
        : { h: (r) => r > 0 && fine, v: isolated },
    cycle:
      ordinal === 0
        ? {
            head: bare,
            h: (r) =>
              r === 1 ? heavy : r === H - 1 ? accent : r === H && fine,
            v: split(2),
          }
        : {
            head: dark,
            h: (r) => r > 1 && gap,
            v: (v) => (v === W - 2 ? gap : v === W - 1 && fine),
          },
  };
  const {
    head = dark,
    body = stripe,
    h = none,
    v = none,
  } = variants[kind] || { h: rowRules };
  return (i, j, cell, emphasis) => {
    const base = !i ? head : i === emphasis ? key : body(i, j);
    const fill = cell.fill || base.fill;
    const color =
      cell.color ||
      (!i || i === emphasis ? base.color : j ? theme.detail : ink);
    const border = [h(i), v(j + 1), h(i + 1), v(j)].map(
      (edge) => edge || stroke(0, fill),
    );
    return { fill: { color: fill }, color, border };
  };
}
