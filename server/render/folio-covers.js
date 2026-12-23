// Front and back matter. The typography, crops and page treatments belong
// to the layout, while every word belongs to the editable source.
export async function drawFolioCover(c) {
  const {
    kind,
    W,
    H,
    title,
    section,
    lead,
    motif,
    num,
    total,
    points,
    ink,
    paper,
    red,
    wash,
    col,
    hair,
    roman,
    grotesk,
    heavy,
    song,
    mono,
    background,
    text,
    display,
    hand,
    copy,
    label,
    point,
    photo,
    running,
    foot,
    box,
    rule,
    line,
    circle,
    globe,
  } = c;
  switch (kind) {
    case "edge":
      box(0.68, 0, 0.56, 2.01, wash, {
        colors: [c.mix(red, paper, 0.68), paper],
      });
      box(10.35, 6.42, 1.27, 1.08, wash, { colors: [wash, paper] });
      await photo(0, 8.07, 0.35, 3.456, 6.8, { focus: 0.357 });
      label(section, 0.92, 0.625, 5.44, ink, { gap: 0.2 });
      rule(0.92, 1.002, 1.34, ink, 0.9);
      box(1.16, 4.34, 0.84, 3.16, red);
      display(motif, 2.26, 4.063, 5.04, 0.46, 20.8, red, { f: roman, gap: 2 });
      display(title, 2.222, 4.515, 8.077, 1.45, 103, ink, { f: roman });
      copy(lead, 2.31, 6.08, 5.275, 0.92, 16.25, ink, { f: song });
      label(num, 12.12, 6.741, 0.61, red, { a: "right" });
      text(c.citation, 11.9, 0.68, 0.73, 5.61, 10.5, col, {
        vert: "vert",
        f: grotesk,
        gap: 1.7,
      });
      break;
    case "arches":
      await photo(1, 0, 0, W, H, { alpha: 0.091 });
      box(6.57, 0.97, 1.148, 6.53, "696766", {
        side: "top",
        colors: ["868583", "353332"],
      });
      box(8.62, 0, 0.945, 1.68, "6E6D6B", { side: "bottom" });
      await photo(0, 9.787, 0, 1.91, 6.017, { side: "bottom", focus: 0.445 });
      await photo(1, 11.98, 0, 0.945, H, { focus: 0.69 });
      await photo(2, 7.068, 2.254, 2.404, 5.246, { side: "top", focus: 0.64 });
      box(6.88, 5.43, 0.768, 2.07, "787675", { side: "top" });
      box(12.391, 0, 0.54, 4.03, "706D6D", { side: "bottom" });
      globe(11.786, 6.09, 0.84);
      globe(9.413, 6.921, 0.28);
      globe(7.725, 1.882, 0.162);
      label(section, 0.824, 0.452, 5.223, ink, { gap: 1.54 });
      text(motif, 0.828, 2.433, 0.78, 2.814, 26, ink, {
        f: roman,
        b: true,
        i: true,
        vert: "vert270",
        g: 0,
        a: "center",
      });
      line(1.731, 2.607, 1.731, 5.03, ink, 0.87);
      display(title, 1.926, 2.727, 4.489, 1.014, 47, red, {
        f: grotesk,
        b: true,
      });
      copy(lead, 1.97, 3.882, 4.333, 1.3, 19, ink, { f: song, b: true });
      label("PAGE", 0.758, 6.494, 1.05, ink);
      display(num, 0.758, 6.79, 1, 0.52, 24, ink, { f: grotesk, b: true });
      break;
    case "module": {
      const s = W / 4,
        j = 3.51;
      box(0, 0, s, j, red);
      await photo(0, s, j, W - s, H - j, { up: 0.443 });
      line(s, 0, s, H, ink, 1.45);
      rule(0, j, W, ink, 1.9);
      label(section, 0.365, 0.306, s - 0.77, paper, { gap: 1.28 });
      display(motif, 0.326, 1.873, s - 0.66, 1.31, 73, paper, {
        b: true,
        f: grotesk,
      });
      label(c.citation, s + 0.465, 0.283, W - s - 2.438, col, { gap: 1.22 });
      label(num + "  /  " + total, W - 1.67, 0.277, 1.275, red, { a: "right" });
      display(title, s + 0.43, 1.147, W - s - 0.811, 1.357, 69, ink, {
        b: true,
        f: c.sans,
      });
      copy(lead, s + 0.489, 2.661, W - s - 0.933, 0.589, 16.6, ink, {
        b: true,
      });
      point(0, 0.36, 3.886, s - 0.736, 2.245, ink, red, {
        pt: 14.45,
        size: 14.2,
      });
      rule(0.36, 6.436, s - 0.741);
      label(c.o.chapter || section, 0.36, 6.725, s - 0.741, ink);
      break;
    }
    case "zine":
      await photo(0, 0, 0, W, H, { up: 0.49 });
      box(0, 0, W, 0.8, ink, { trans: 10 });
      label(section, 0.64, 0.212, 4.99, paper);
      label(motif, 6.44, 0.212, 4.8, paper);
      label("(" + num + ")", 11.868, 0.212, 0.92, paper, { a: "right" });
      await photo(1, 0.725, 1.017, 1.421, 1.39);
      await photo(2, 10.269, 1.789, 2.202, 1.64);
      box(0.683, 3.732, 6.631, 0.644, paper, { trans: 6 });
      copy(lead, 0.833, 3.836, 6.327, 0.472, 12.4, ink, { b: true });
      box(0, 4.352, W, H - 4.352, paper, { trans: 74 });
      display(title, 0.431, 4.266, W - 0.862, 2.846, 179, ink, {
        f: heavy,
        a: "center",
      });
      break;
    case "monogram":
      background(ink);
      box(0.151, 0.151, W - 0.302, H - 0.302, paper);
      await photo(0, 0.151, 0.151, W - 0.302, H - 0.302, {
        alpha: 0.073,
        up: 0.38,
      });
      box(0.151, 2.836, 0.135, 1.94, red);
      box(W - 0.286, 2.836, 0.135, 1.94, red);
      running(ink, 0.778, W - 0.778, 0.517);
      display(title, 2.244, 1.154, 8.774, 2.847, 166, ink, {
        f: roman,
        i: true,
        b: true,
        a: "center",
        gap: -2.1,
      });
      text(motif, 2.28, 3.979, 8.762, 0.992, 47, red, {
        f: heavy,
        i: true,
        gap: 3.2,
        a: "center",
        g: 0,
      });
      circle(W / 2, 5.751, 0.673, ink);
      hand(c.o.chapter || num, 5.871, 5.274, 1.59, 1.03, 33, wash, {
        a: "center",
      });
      copy(lead, 0.749, 6.604, 11.56, 0.45, 13.24, ink, { b: true });
      line(11.944, 6.763, 12.527, 6.763, red, 1.7, true);
      break;
    case "letter": {
      await photo(0, 1.135, 1.482, 3.403, 4.01);
      label(section, 1.139, 5.628, 4.036, ink, { gap: 0.9 });
      const chars = Array.from(title);
      if (chars.length <= 7) {
        const step = Math.min(0.746, 3.817 / chars.length);
        chars.forEach((ch, i) =>
          display(ch, 11.541, 0.655 + step * i, 0.911, step, 35, ink, {
            f: song,
            a: "center",
          }),
        );
      } else
        display(title, 5.475, 0.908, 6.75, 1.04, 37, ink, {
          f: song,
          a: "right",
        });
      hand(motif, 1.256, 5.973, 10.89, 1.264, 75, red, {
        gap: 3.64,
        a: "center",
      });
      copy(lead, 6.407, 4.486, 5.77, 0.693, 14.2, ink, { a: "right", f: song });
      point(0, 7.58, 2.731, 3.211, 1.493, col, red, {
        a: "right",
        size: 11.6,
        pt: 14.32,
      });
      break;
    }
    case "vows":
      background(ink);
      await photo(1, 0, 0, 7.71, H, { alpha: 0.27 });
      await photo(0, 7.71, 0, W - 7.71, H);
      box(7.71, 0, W - 7.71, H, red, { trans: 76 });
      box(0.336, 0.326, W - 0.672, H - 0.652, null, {
        edge: c.mix(wash, ink, 0.45),
        pt: 0.684,
      });
      label(section, 0.819, 1.004, 6.4, wash, { gap: 1.64 });
      display(title, 0.739, 1.597, 6.66, 2.081, 101, paper, { f: roman });
      hand(motif, 1.911, 3.551, 4.71, 1.606, 82, wash, { a: "right" });
      rule(0.823, 5.503, 4.54, c.mix(wash, ink, 0.35), 0.78);
      copy(lead, 0.848, 5.822, 6.27, 0.811, 15.33, paper, { f: song });
      break;
    case "leap":
      await photo(0, 6.136, 0, W - 6.136, H, { focus: 0.58 });
      label(section, 0.496, 0.347, 5.14, ink);
      display(title, 0.414, 0.922, 5.544, 2.214, 132, ink, { f: heavy });
      display(motif, 0.411, 2.937, 5.47, 2.012, 112, ink, { f: heavy });
      box(0.506, 5.194, 0.733, 0.104, red);
      copy(lead, 0.511, 5.6, 5.107, 0.796, 16, ink, { b: true });
      text(
        points[0].title + "     /     " + points[0].copy,
        0.505,
        6.743,
        5.306,
        0.478,
        12.2,
        red,
        { b: true, g: 1 },
      );
      break;
    case "drift":
      await photo(0, 0, 0, W, H, { alpha: 0.16 });
      display(title, 1.46, 2.27, W - 2.92, 1.543, 81, ink, {
        f: roman,
        a: "center",
        gap: 2.3,
      });
      copy(lead, 2.1, 4.087, W - 4.2, 0.767, 15, ink, { a: "center", f: song });
      box(10.631, 4.964, 1.046, H - 4.964, red);
      text(motif, 10.906, 5.129, 0.477, 2.142, 12, paper, {
        f: grotesk,
        vert: "vert",
        gap: 1.42,
        a: "center",
        g: 0,
      });
      break;
    case "aside":
      await photo(0, 0, 0, W, H, { alpha: 0.09 });
      await photo(0, 8.07, 1.373, 2.201, 6.127, { side: "top", focus: 0.42 });
      await photo(1, 10.653, 0, 1.902, 5.935, { side: "bottom", focus: 0.839 });
      box(7.534, 0, 0.809, 3.764, "646262", { side: "bottom" });
      globe(10.479, 5.934, 0.565);
      display(title, 1.446, 2.846, 5.655, 0.998, 50, red, {
        f: grotesk,
        b: true,
      });
      hand(motif, 1.524, 3.994, 4.856, 0.784, 38, ink);
      copy(lead, 1.528, 5.108, 5.434, 1.073, 15.5, ink);
      running(ink, 0.785, 6.914, 0.439);
      break;
    case "exit":
      box(0, 0, 4.113, H, ink);
      await photo(0, 4.114, 0, W - 4.114, 4.509);
      box(4.114, 4.509, W - 4.114, 2.991, red);
      label(section, 0.44, 0.341, 3.385, paper);
      display(motif, 0.421, 1.422, 3.248, 2.456, 96, paper, {
        f: grotesk,
        b: true,
      });
      copy(lead, 0.458, 5.143, 3.189, 1.953, 15.4, paper, { b: true });
      display(title, 4.631, 5.071, 8.11, 1.844, 80, paper, { b: true });
      break;
    case "imprint":
      await photo(0, 0, 0, 5.31, H, { focus: 0.403 });
      box(4.363, 0.488, 1.963, 0.719, red);
      label(num, 4.53, 0.692, 1.567, paper, { a: "center", gap: 2.4 });
      label(section, 7.041, 0.687, 5.593, ink, { a: "right" });
      display(title, 5.657, 1.877, 7.182, 2.02, 112, ink, {
        f: heavy,
        a: "right",
      });
      hand(motif, 6.082, 3.788, 6.612, 1.334, 71, red, { a: "right" });
      rule(6.016, 5.858, 6.675, ink, 1.8);
      copy(lead, 6.016, 6.129, 6.636, 0.985, 15.02, ink, { a: "right" });
      break;
    case "blackout":
      background(ink);
      running(paper);
      display(title, 0.469, 1.224, W - 0.938, 2.95, 164, wash, {
        f: heavy,
        a: "center",
      });
      hand(motif, 2.79, 4.062, 7.629, 1.358, 70, paper, { a: "center" });
      copy(lead, 0.714, 5.92, 6.081, 1.096, 14.135, paper);
      await photo(0, 10.38, 5.254, 2.172, 1.658);
      break;
    case "colophon":
      background(ink);
      await photo(0, 1.02, 0.748, 5.436, 6.039);
      rule(7.203, 1.422, 5.136, red, 2.7);
      display(title, 7.237, 2.343, 5.019, 1.705, 65, paper, {
        f: roman,
        b: true,
        i: true,
      });
      display(motif, 7.226, 4.253, 5.565, 0.743, 28, wash, {
        f: roman,
        i: true,
      });
      copy(lead, 7.246, 5.748, 5.18, 1.011, 15.1, paper);
      break;
    case "note":
      await photo(0, 5.146, 0.649, 3.054, 3.931);
      hand(motif, 2.02, 4.52, W - 4.04, 1.117, 57, red, {
        a: "center",
        gap: 2.4,
      });
      display(title, 1.94, 5.789, W - 3.88, 0.621, 24.7, ink, {
        f: song,
        gap: 3,
        a: "center",
      });
      copy(lead, 2.215, 6.629, W - 4.43, 0.513, 12.31, ink, { a: "center" });
      break;
    case "seal":
      background(ink);
      await photo(0, 0, 0, W, H, { alpha: 0.24 });
      await photo(1, 0.688, 0.659, 4.582, 6.178);
      box(0.802, 0.767, 4.355, 5.962, null, { edge: wash, pt: 0.631 });
      hand(motif, 5.616, 1.683, 7.154, 1.2, 53, wash, { a: "center" });
      display(title, 5.583, 3.017, 7.226, 1.259, 47, paper, {
        f: roman,
        a: "center",
      });
      rule(8.096, 4.781, 2.14, wash, 0.76);
      copy(lead, 6.525, 5.136, 5.363, 1.317, 14.52, paper, {
        a: "center",
        f: song,
      });
      break;
    default:
      return false;
  }
  return true;
}
