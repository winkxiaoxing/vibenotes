export async function drawNarrative(c) {
  const {
    L,
    R,
    D,
    W,
    ink,
    brand,
    night,
    textile,
    school,
    paper,
    front,
    soft,
    mark,
    band,
    bandType,
    hair,
    mid,
    detail,
    light,
    bright,
    blend,
    kind,
    points,
    motif,
    images,
    rows,
    head,
    data,
    serial,
    art,
    t,
    copy,
    num,
    box,
    dot,
    line,
    label,
    tab,
    rule,
    table,
    pointsBelow,
    sidePoints,
  } = c;
  if (kind === "photo" || kind === "plate") {
    const crop = kind === "photo";
    const wide = textile || !crop;
    const w = wide ? 6.477 : 5.98,
      x = L + w + 0.33,
      side = R - x;
    const left = !crop || textile || night;
    const a = left ? L : R - w,
      b = left ? x : L;
    const tw = 6.886;
    // The image can be replaced without losing its corresponding table.
    // Technical images always fit; atmospheric photos may fill their window.
    const rect = left || !crop ? 4.64 : 4.551;
    await art(
      0,
      a,
      1.846,
      w,
      rect,
      crop,
      0.5,
      c.target(0, crop ? "photo" : "reveal", images[0].alt || "现场与图版")
        .objectName,
    );
    rule(a, 6.645, w, brand, 1.3);
    label(images[0].alt || head.join("  /  "), a, 6.697, w, 0.27, 10.9, detail);
    const h =
      data.length === 2
        ? 1.661
        : data.length === 3
          ? 2.06
          : data.length === 4
            ? 2.306
            : data.length === 5
              ? 2.62
              : 2.82;
    table(rows, b, 1.845, side, h, 1, {
      weights:
        head.length === 3
          ? [1, 1.422, 2.018]
          : head.map((_, j) =>
              Math.max(
                3.8,
                Math.min(
                  10,
                  Math.max(...rows.map((r) => c.units(r[j]))) + 0.89,
                ),
              ),
            ),
      pt: head.length > 4 ? 11.87 : 12.1,
      cell:
        head.length > 3
          ? (i, j) =>
              i
                ? j === head.length - 1
                  ? { bold: true, color: mark, fill: light }
                  : null
                : { pt: 11.32 }
          : undefined,
      align: ["left", "center", "center"],
    });
    sidePoints(b, 2.059 + h, side, tw - h - 1.96, 2);
    return;
  }
  if (kind === "route" && head.length === 6) {
    // Keep columns at the same centres as the four ticks. Step spacing
    // indicates order only. Use one editable matrix for the full register.
    const stub = 1.57,
      span = (D - stub) / data.length,
      cy = 2.569;
    label(head[0], L + 0.046, 1.934, stub - 0.112, 0.392, 14.2, detail);
    rule(L, cy, D, hair, 1.16);
    data.forEach(([when], i) => {
      const x = L + stub + i * span,
        cx = x + span / 2,
        color = i === data.length - 1 ? mark : brand;
      const start = i ? cx - span + 0.127 : L,
        delta = cx - start;
      num(when, x + 0.04, 1.833, span - 0.08, 0.57, 23.6, color, i, "center");
      box(start, cy - 0.022, delta, 0.044, color, i, "track");
      dot(cx, cy, 0.138, color, i, delta);
      dot(cx, cy, 0.069, paper, i);
      line(cx, cy + 0.132, cx, 2.893, color, 0.94, i);
    });
    const transposed = head
      .slice(1)
      .map((field, i) => [field, ...data.map((row) => row[i + 1])]);
    table(transposed, L, 2.899, D, 3.904, 4, {
      weights: [stub, ...data.map(() => span)],
      pt: 14.55,
      headerH: 0.677,
      cell(i, j) {
        if (!i)
          return {
            fill: j === data.length ? mark : band,
            color: j === data.length ? front : bandType,
            pt: j ? 15.8 : 13.4,
            bold: true,
          };
        if (!j) return { fill: soft, color: ink, pt: 13.05, bold: true };
        if (i === 2)
          return {
            fill: light,
            color: j === data.length ? mark : brand,
            pt: 16.8,
            bold: true,
          };
        return {
          color: i === 4 ? detail : ink,
          fill: i === 3 ? light : paper,
          pt: i === 4 ? 13.65 : 14.0,
        };
      },
    });
    return;
  }
  if (kind === "route" && c.journal) {
    const rail = 1.22,
      span = (D - rail) / 4,
      cy = 4.28;
    for (const [j, k] of [0, 1, 3, 2].entries()) {
      const y = [2.09, 2.85, 5.09, 5.76][j];
      rule(L, y - 0.13, rail - 0.1, hair, 0.65);
      label(head[k], L, y, rail - 0.1, 0.44, 12.9, detail);
    }
    rule(L, cy, rail, hair, 1.08);
    data.forEach(([when, task, proof, readout], i) => {
      const x = L + rail + i * span,
        end = x + span,
        cx = x + span / 2,
        color = i === 3 ? mark : brand;
      const ox = x + 0.14,
        width = span - 0.28;
      if (i) line(x, 1.97, x, 3.79, hair, 0.6);
      if (i) line(x, 4.88, x, 6.66, hair, 0.6);
      num(when, ox, 1.98, width, 0.62, 27, color, i, "center");
      label(task, ox, 2.82, width, 0.51, 18, ink, i, "center");
      line(cx, 3.56, cx, 4.96, color, 0.83, i);
      line(
        i ? x + 0.13 : x,
        cy,
        end - (i < 3 ? 0.08 : 0),
        cy,
        color,
        2.18,
        i,
        i !== 3,
      );
      dot(cx, cy, 0.206, paper, i);
      dot(cx, cy, 0.154, color, i, span * 0.39);
      dot(cx, cy, 0.068, paper, i);
      label(readout, ox, 5.04, width, 0.52, 17.4, color, i, "center");
      copy(proof, ox, 5.76, width, 0.87, 14.8, detail, i, {
        align: "center",
        valign: "top",
      });
    });
    return;
  }
  if (kind === "route") {
    const width = (D - 0.01) / 4,
      cy = 4.359;
    const c1 = night ? brand : ink;
    // Shared baseline with separate ticks. Each event owns its evidence,
    // explanatory caption and data label. The pace encodes order, not duration.
    box(L, cy - 0.07, D, 0.14, soft);
    line(L, cy, R, cy, c1, 1.75, undefined, true);
    const x0 = L + 0.15;
    data.forEach(([when, task, proof, reading], i) => {
      const x = L + i * width,
        m = x + width * 0.5,
        above = !(i % 2),
        g = i,
        accent = i === 3 ? mark : brand;
      const y = above ? 1.825 : 4.887;
      const track = i ? m - width : x0;
      box(track, cy - 0.023, m - track, 0.046, accent, g, "track");
      dot(m, cy, 0.163, accent, g, m - track);
      dot(m, cy, 0.087, paper, g);
      line(
        m,
        cy + (above ? -0.205 : 0.205),
        m,
        above ? 3.889 : 4.828,
        accent,
        1,
        g,
      );
      num(
        when,
        x + 0.069,
        above ? 4.625 : 3.426,
        width - 0.139,
        0.625,
        24.2,
        accent,
        g,
        "center",
      );
      tab(
        task,
        x + 0.089,
        y,
        width - 0.178,
        g,
        i === 3 ? mark : band,
        i === 3 ? front : bandType,
        0.423,
      );
      copy(proof, x + 0.146, y + 0.564, width - 0.288, 0.673, 13.1, detail, g, {
        valign: "top",
      });
      rule(x + 0.13, y + 1.33, width - 0.255, hair, 0.62, g);
      label(
        reading,
        x + 0.147,
        y + 1.389,
        width - 0.289,
        0.422,
        14.2,
        accent,
        g,
      );
    });
    label(
      head.join("    /    "),
      L,
      6.739,
      D,
      0.235,
      10.15,
      detail,
      undefined,
      "center",
    );
    return;
  }
  if (kind === "plan") {
    const gap = 0.139,
      span = (D - 1.176 + gap) / data.length;
    const x0 = L + 1.176;
    for (const [j, name] of head.entries()) {
      const y = [1.867, 2.794, 3.464, 4.105, 4.801][j];
      const col = j === 4 ? mark : brand;
      label(name, L, y, 1.056, 0.454, 12.15, col);
    }
    rule(L, 2.56, D, hair, 1.18);
    [3.365, 4.032, 4.716, 5.485].forEach((y) => rule(L, y, D, hair, 0.7));
    data.forEach(([when, task, owner, pass, follow], i) => {
      const g = i,
        x = x0 + i * span,
        w = span - gap,
        color = i === data.length - 1 ? mark : brand;
      box(x, 1.836, w, 0.519, night ? soft : color, g, "reveal");
      label(
        when,
        x + 0.02,
        1.836,
        w - 0.04,
        0.519,
        14,
        night ? color : front,
        g,
        "center",
      );
      const dx = i ? span : w * 0.5;
      box(x + w / 2 - dx, 2.54, dx, 0.038, color, g, "track");
      dot(x + w * 0.5, 2.56, 0.085, color, g, dx);
      if (i) line(x - 0.067, 2.794, x - 0.067, 5.393, hair, 0.75);
      label(task, x + 0.075, 2.804, w - 0.15, 0.426, 15.5, ink, g, "center");
      label(
        owner,
        x + 0.069,
        3.492,
        w - 0.138,
        0.391,
        13,
        brand,
        g,
        "center",
        "detail",
      );
      t(
        pass,
        x + 0.055,
        4.155,
        w - 0.11,
        0.412,
        12.9,
        ink,
        g,
        { align: "center" },
        "detail",
      );
      t(
        follow,
        x + 0.055,
        4.844,
        w - 0.11,
        0.414,
        12.6,
        detail,
        g,
        { align: "center" },
        "detail",
      );
    });
    pointsBelow(data.length);
    return;
  }
  if (kind === "cross") {
    const w = [2.64, 3.02, 3.37, D - 9.03];
    const x = [L, L + w[0], L + w[0] + w[1], L + 9.03];
    for (const [i, name] of head.entries()) {
      tab(
        name,
        x[i],
        1.82,
        w[i] - 0.032,
        undefined,
        i === 3 ? (night ? soft : mark) : band,
        i === 3 && !night ? front : bandType,
        0.444,
      );
    }
    const step = 3.17 / data.length;
    data.forEach((r, i) => {
      const y = 2.285 + i * step,
        g = i;
      const accent = i === data.length - 1 ? mark : brand;
      box(L, y + 0.037, w[0] - 0.045, step - 0.079, soft, g, "reveal");
      label(
        serial(i + 1),
        L + 0.087,
        y + 0.025,
        0.32,
        step - 0.05,
        11.6,
        accent,
        g,
      );
      label(
        r[0],
        L + 0.507,
        y + 0.025,
        w[0] - 0.628,
        step - 0.05,
        13.6,
        ink,
        g,
      );
      for (let j = 1; j < 4; j++) {
        const a = x[j] + 0.118;
        copy(
          r[j],
          a,
          y + 0.05,
          w[j] - 0.205,
          step - 0.118,
          13.1,
          j === 2 ? ink : detail,
          g,
          { bold: j === 2 },
        );
        if (j < 3)
          line(
            x[j] + w[j] - 0.06,
            y + step * 0.35,
            x[j] + w[j] - 0.06,
            y + step * 0.65,
            hair,
            1.1,
            g,
          );
      }
      rule(L, y + step, D, hair, 0.68, g);
    });
    pointsBelow(data.length);
    return;
  }
  if (kind === "check" && head.length > 5) {
    const weights = head.map((_, j) => {
      const width = Math.max(...rows.map((r) => c.units(r[j])));
      return Math.max(4.9, Math.min(12, width + 0.65));
    });
    table(rows, L, 1.851, D, 3.649, 0, {
      weights,
      pt: 13.6,
      align: ["left"],
      cell: (i, j) => {
        if (!i) return { pt: 12.15 };
        if (!j) return { color: ink, fill: soft, bold: true };
        if (j === head.length - 1)
          return { color: mark, bold: true, fill: light };
        return null;
      },
    });
    pointsBelow(1, 5.663);
    return;
  }
  if (kind === "check") {
    const w = 8.153,
      x = L + w + 0.308;
    table(rows, L, 1.88, w, 4.884, 0, {
      weights: [1.13, 1, 1, 1, 1.6],
      align: ["left"],
      pt: 13.1,
      cell: (i, j) =>
        i && (j === 4 || j === 0)
          ? { color: j ? mark : brand, bold: true, fill: j ? light : soft }
          : null,
    });
    sidePoints(x, 1.922, R - x, 4.918, 1);
    return;
  }
  if (kind === "hub") {
    // Four dated events can also explain their elapsed time. Do not infer a
    // duration across unknown dates, unparseable or out-of-order timestamps.
    const minutes = points.map((p) => {
      const stamp = /^([01]?\d|2[0-3])[:：]([0-5]\d)(?:\s|$)/.exec(p.title);
      return stamp ? Number(stamp[1]) * 60 + Number(stamp[2]) : NaN;
    });
    const clock = minutes.every(
      (n, i) => Number.isFinite(n) && (!i || n > minutes[i - 1]),
    );
    const span = clock ? minutes[3] - minutes[0] : 3;
    const cx = W / 2,
      cy = 4.299;
    const center = 2.685,
      sx = cx - center * 0.5,
      accent = night ? brand : bright;
    box(sx - 0.057, cy - 1.683, center + 0.114, 3.366, soft);
    box(sx, cy - 1.627, center, 3.254, band);
    label(
      "工单号",
      sx + 0.115,
      cy - 1.473,
      center - 0.23,
      0.336,
      11.8,
      accent,
      0,
      "center",
    );
    label(
      motif,
      sx + 0.09,
      cy - 1.123,
      center - 0.18,
      0.628,
      24.5,
      bandType,
      0,
      "center",
    );
    rule(
      sx + 0.202,
      cy - 0.343,
      center - 0.404,
      blend(band, bandType, 0.42),
      0.96,
      0,
    );
    const dots = points.map(
      (p, i) =>
        sx +
        0.258 +
        ((center - 0.516) * (clock ? minutes[i] - minutes[0] : i)) / span,
    );
    dots.forEach((x, i) => {
      const y = cy + 0.667;
      if (i) {
        const length = x - dots[i - 1];
        box(x - length, y - 0.019, length, 0.038, accent, i + 1, "track");
      }
      dot(x, y, 0.067, accent, i + 1, i ? x - dots[i - 1] : 0);
      if (!i || i === 3) {
        const stamp = clock
          ? points[i].title.split(/\s/)[0]
          : i
            ? "交付"
            : "受理";
        label(
          stamp,
          sx + 0.156 + i * 0.389,
          y + 0.142,
          1.15,
          0.38,
          13,
          bandType,
          i + 1,
          i ? "right" : "left",
        );
      }
    });
    label(
      clock ? "历时 " + span + " 分钟" : "4 项交接记录",
      sx + 0.09,
      cy - 0.218,
      center - 0.18,
      0.62,
      19,
      accent,
      4,
      "center",
      "number",
    );
    points.forEach(({ title, copy: body }, i) => {
      const left = i < 2,
        above = i % 2 === 0,
        k = i + 1,
        w = 3.794,
        x = left ? L : R - w;
      const y = above ? 2.036 : 4.936,
        c = left ? brand : mark;
      const a = left ? x + w : x,
        b = left ? sx - 0.07 : sx + center + 0.07;
      const h = above ? cy - 0.432 : cy + 0.432;
      const s = left ? a : b,
        e = left ? b : a;
      const y1 = left ? y + 0.263 : h,
        y2 = left ? h : y + 0.263;
      line(s, y1, s + 0.31, y1, c, 1.44, k);
      line(s + 0.31, y1, e - 0.33, y2, c, 1.44, k);
      line(e - 0.33, y2, e, y2, c, 1.44, k, true);
      tab(title, x, y, w, k, c, front, 0.537);
      copy(body, x + 0.025, y + 0.74, w - 0.05, 1.064, 14, detail, k, {
        valign: "top",
      });
      rule(x, y + 1.838, w, hair, 0.72, k);
    });
    return;
  }
  throw Error("未登记的报告页 " + kind);
}
