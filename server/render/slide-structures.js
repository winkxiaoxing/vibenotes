// Short semantic groups use native PowerPoint text. Longer rows deliberately
// fall through to the publisher's existing paginated table path.
export function shortStructure({
  instance,
  slide,
  layout,
  rows,
  runs,
  lines,
  text,
  shape,
  M,
  y,
  bodyW,
  accent,
  muted,
  ink,
  rule,
  v,
  bottom,
}) {
  if (!instance || instance.caption || bodyW < 9) return;
  const kind = instance.kind;
  const role = {
    indicator: "metrics",
    comparison: "comparison",
    chronology: "timeline",
    steps: "timeline",
  }[kind];
  if (!role || role !== layout) return;
  const head = rows[0],
    data = rows.slice(1),
    n = data.length;
  if (n < 1 || n > 4) return;
  const gap = v["slide.gutter"] ?? 0.32,
    body = Math.min(21, v["type.size.body"]),
    minor = Math.max(14, body - 4),
    available = bottom - y;
  const line = (x, yy, w, color) =>
    shape(slide, x, yy, w, (v["graphic.stroke.thin"] ?? 0.8) / 72, color);
  const field = v["slide.master.label"];
  const themed = field === "技术评审" || field === "VibeNotes";
  const wash = field === "技术评审" ? "E1F1EB" : "E0E8FD";
  if (kind === "comparison") {
    const count = head.length - 1;
    if (count < 2 || count > 3) return;
    const keyWidth = bodyW * 0.158,
      w = (bodyW - keyWidth) / count - gap,
      h = Math.min(0.93, (available - 0.92) / n);
    if (
      h < 0.61 ||
      head.slice(1).some((s) => lines(s, w, body + 4) > 1) ||
      data.some(
        (row) =>
          lines(row[0], keyWidth - 0.1, minor) > 1 ||
          row.slice(1).some((s) => lines(s, w, body) > 1),
      )
    )
      return;
    const total = 0.85 + n * h;
    if (total > available) return;
    const left = (i) => M + keyWidth + (i - 1) * (w + gap);
    if (themed && instance.data.focus > 0 && instance.data.focus <= count)
      shape(
        slide,
        left(instance.data.focus) - 0.09,
        y - 0.04,
        w + 0.16,
        total - 0.08,
        wash,
      );
    text(slide, runs[0][0], M, y + 0.12, keyWidth - 0.1, 0.38, minor, {
      color: muted,
    });
    for (let i = 1; i < head.length; i++)
      text(slide, runs[0][i], left(i), y, w, 0.57, body + 4, {
        bold: true,
        color: instance.data.focus === i ? accent : ink,
      });
    for (let j = 0; j < n; j++) {
      const at = y + 0.65 + h * j;
      line(M, at, bodyW, j ? rule : accent);
      text(slide, runs[j + 1][0], M, at + 0.15, keyWidth - 0.1, 0.42, minor, {
        color: muted,
      });
      for (let i = 1; i < head.length; i++)
        text(slide, runs[j + 1][i], left(i), at + 0.1, w, h - 0.11, body, {
          bold: instance.data.focus === i,
          color: instance.data.focus === i ? accent : ink,
        });
    }
    return y + total;
  }
  const w = (bodyW - gap * (n - 1)) / n;
  if (head.length !== 3 || data.some((r) => r.length !== 3) || available < 2.5)
    return;
  const metrics = kind === "indicator",
    big = metrics ? Math.min(48, v["type.size.title"] + 3) : body + 4;
  if (
    data.some(
      (row) =>
        lines(row[0], w, body) > 1 ||
        lines(row[1], w, big) > 1 ||
        lines(row[2], w, minor) > 2,
    )
  )
    return;
  const scale = metrics && instance.data.scale;
  const height = scale ? 3.23 : metrics ? 2.63 : 2.87;
  if (height > available) return;
  const start = y + Math.min(0.48, (available - height) * 0.32);
  for (let i = 0; i < n; i++) {
    const cell = runs[i + 1],
      x = M + i * (w + gap);
    const active = instance.data.current === i + 1;
    if (metrics) {
      if (
        themed &&
        scale &&
        scale.mark !== undefined &&
        instance.data.items[i].value <= scale.mark
      )
        shape(slide, x - 0.09, start, w + 0.17, height + 0.05, wash);
      line(x, start, w, accent);
      text(slide, cell[0], x, start + 0.2, w, 0.45, body, {
        color: ink,
        bold: true,
      });
      text(slide, cell[1], x, start + 0.76, w, 0.94, big, {
        color: accent,
        bold: true,
      });
      if (scale) {
        const value = instance.data.items[i].value;
        const left = x + 0.02,
          span = w - 0.04;
        shape(slide, left, start + 1.91, span, 0.088, rule);
        if (value > 0)
          shape(
            slide,
            left,
            start + 1.91,
            span * (value / scale.max),
            0.088,
            accent,
          );
        if (scale.mark !== undefined)
          shape(
            slide,
            left + span * (scale.mark / scale.max) - 0.012,
            start + 1.79,
            0.024,
            0.33,
            ink,
          );
      }
      if (data[i][2])
        text(slide, cell[2], x, start + (scale ? 2.33 : 1.85), w, 0.77, minor, {
          color: muted,
        });
    } else {
      if (themed)
        shape(slide, x, start - 0.035, 0.86, 0.71, active ? accent : wash);
      text(
        slide,
        cell[1],
        x + (themed ? 0.08 : 0),
        start,
        w - (themed ? 0.08 : 0),
        0.58,
        big,
        {
          color: themed && active ? "FFFFFF" : accent,
          bold: true,
        },
      );
      line(x, start + 0.81, i === n - 1 ? w : w + gap, rule);
      line(x, start + 0.8, active ? w : Math.min(0.65, w), accent);
      text(slide, cell[0], x, start + 1.2, w, 0.52, body, {
        color: ink,
        bold: true,
      });
      if (data[i][2])
        text(slide, cell[2], x, start + 1.91, w, 0.77, minor, { color: muted });
    }
  }
  return start + height;
}

// An illustrated opening uses a right-hand plate only when both the title
// and the complete text fit. Longer manuscripts use normal slide flow.
export function coverRegions({ parts, M, bodyW, bottom, v, lines, plain }) {
  const image = parts.blocks.filter((b) => b.type === "image"),
    copy = parts.blocks.filter((b) => b.type === "text");
  if (
    image.length !== 1 ||
    copy.length > 3 ||
    parts.blocks.length !== copy.length + 1 ||
    bodyW < 9 ||
    bottom < 5
  )
    return;
  const gap = v["slide.gutter"],
    left = bodyW * 0.51,
    w = bodyW - left - gap;
  const main = v["type.size.title"],
    n = lines(parts.title, left - 0.15, main);
  let heading = parts.title;
  if (n === 2 && !heading.includes("\n")) {
    // Keep words intact and balance the two lines of a narrow cover.
    const breaks = [
      ...new Intl.Segmenter("zh", { granularity: "word" }).segment(heading),
    ]
      .map(({ index }) => index)
      .filter(
        (i) =>
          i > 0 &&
          !/[（《“]/.test(heading[i - 1]) &&
          !/[，：。）》”]/.test(heading[i]),
      )
      .map((i) => [heading.slice(0, i).trimEnd(), heading.slice(i).trimStart()])
      .filter((pair) =>
        pair.every((t) => t && lines(t, left - 0.15, main) === 1),
      )
      .sort(
        (a, b) =>
          Math.abs(a[0].length - a[1].length) -
          Math.abs(b[0].length - b[1].length),
      );
    if (breaks.length) heading = breaks[0].join("\n");
  }
  const intro = copy.map((b, i) => {
    const size =
      i === 0 ? v["type.size.subtitle"] : Math.max(15, v["type.size.note"]);
    return {
      runs: b.runs,
      size,
      h: (lines(plain(b.runs), left - 0.12, size) * size * 1.5) / 72 + 0.1,
    };
  });
  const headingHeight = (n * main * 1.44) / 72 + 0.07;
  const height =
    headingHeight + 0.3 + intro.reduce((sum, row) => sum + 0.17 + row.h, 0);
  if (n > 2 || height > bottom - 1.2) return;
  return {
    image: image[0],
    heading,
    left,
    w,
    x: M + left + gap,
    start: Math.max(1.15, (bottom - height + 0.55) / 2),
    headingHeight,
    intro,
  };
}
