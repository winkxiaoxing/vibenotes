import { fail } from "../core/utils.js";

// Short entries, a full secondary note and an illustration have separate
// text frames. Changing a crop or a line of copy never moves a second frame.
function entry(c, i, x, y, w, fg, accent, bar, large = false) {
  const { title, copy } = c.points[i],
    g = i + 1;
  c.rule(x, y, w, bar, 0.81, g);
  c.label(c.serial(i + 1), x, y + 0.238, 0.48, accent, { f: c.mono, g });
  if (large) {
    c.display(title, x + 0.61, y + 0.155, w - 0.66, 0.53, 22, fg, {
      g,
      f: c.body,
      b: true,
    });
    c.copy(copy, x + 0.61, y + 0.718, w - 0.66, 0.58, 13.9, fg, { g });
  } else {
    c.display(title, x + 0.63, y + 0.126, w * 0.31, 0.52, 18, fg, {
      g,
      f: c.body,
      b: true,
    });
    c.text(
      copy,
      x + 0.78 + w * 0.31,
      y + 0.163,
      w * 0.69 - 0.78,
      0.45,
      14.2,
      fg,
      { a: "right", g },
    );
  }
}

async function indexPages(c) {
  const {
    kind,
    W,
    H,
    title,
    motif,
    lead,
    ink,
    paper,
    red,
    wash,
    col,
    hair,
    grotesk,
    roman,
    heavy,
    song,
    points,
    running,
    background,
    box,
    photo,
    display,
    label,
    copy,
    text,
    rule,
    line,
    circle,
    globe,
    hand,
    mix,
  } = c;
  switch (kind) {
    case "veil":
      await photo(0, 0, 0, W, H, { alpha: 0.127, up: 0.268 });
      running();
      box(0.627, 0.785, 1.205, 0.057, red);
      display(title, 0.908, 3.633, 6.43, 0.893, 35);
      copy(lead, 0.952, 4.684, 6.365, 0.762, 14.9, ink, { f: song });
      display(motif, 0.47, 5.597, 7.455, 1.61, 95, mix(ink, paper, 0.82), {
        f: heavy,
      });
      points.forEach(({ title, copy }, i) => {
        const y = 2.671 + i * 0.777,
          g = i + 1;
        circle(8.709, y + 0.215, 0.209, red, { g });
        text(c.serial(g), 8.524, y + 0.071, 0.369, 0.29, 11, paper, {
          f: c.grotesk,
          b: true,
          a: "center",
          g,
        });
        display(title, 9.122, y, 1.331, 0.404, 15.3, ink, {
          f: song,
          b: true,
          g,
        });
        text(copy, 10.56, y, 2.213, 0.407, 13.95, col, { f: song, g });
      });
      break;
    case "catalogue":
      background(ink);
      await photo(1, 0, 0, W, H, { alpha: 0.12 });
      box(0.687, 0, 1.447, 5.691, "4B4848", {
        side: "bottom",
        colors: ["393838", "6B6867"],
      });
      await photo(0, 1.441, 0.67, 2.893, H - 0.67, {
        side: "top",
        focus: 0.416,
      });
      box(3.711, 0, 0.624, 1.892, "777473", { side: "bottom" });
      globe(4.136, 5.853, 0.564);
      running(paper, 5.422, W - 0.722);
      display(motif, 5.408, 1.161, 6.987, 1.01, 51, paper, {
        f: grotesk,
        b: true,
        gap: 4.52,
      });
      display(title, 5.446, 2.265, 6.97, 0.511, 22.4, wash);
      copy(lead, 5.472, 2.953, 6.886, 0.53, 13.4, paper);
      points.forEach((_, i) =>
        entry(
          c,
          i,
          5.46,
          3.845 + 0.758 * i,
          7.044,
          paper,
          wash,
          mix(ink, paper, 0.45),
        ),
      );
      break;
    case "index":
      box(0, 0, W / 3, H, red);
      label(c.section, 0.436, 0.311, W / 3 - 0.98, paper);
      display(motif, 0.413, 1.199, 3.654, 1.144, 52, paper, {
        f: grotesk,
        b: true,
      });
      display(title, 0.416, 2.649, 3.636, 1.604, 32, paper, {
        rows: 2,
        vertical: "top",
      });
      rule(0.431, 5.29, 3.537, paper);
      copy(lead, 0.443, 5.579, 3.498, 1.465, 15.4, paper, { b: true });
      label(c.num + "   /   " + c.total, W - 2.068, 0.317, 1.496, red, {
        a: "right",
      });
      points.forEach((_, i) =>
        entry(c, i, 5.068, 0.919 + 1.539 * i, 7.65, ink, red, ink, true),
      );
      break;
    case "aisle":
      await photo(0, 0, 0, 6.626, H, { focus: 0.493 });
      box(0, 0.505, 3.424, 0.551, ink);
      label(motif, 0.337, 0.62, 2.855, paper, { gap: 1.15 });
      running(ink, 7.026, W - 0.459);
      rule(7.029, 0.767, 5.898, ink, 1.43);
      display(title, 7.006, 1.067, 5.888, 0.689, 28.65);
      copy(lead, 7.043, 1.926, 5.78, 0.783, 14.55);
      points.forEach(({ title, copy }, i) => {
        const y = 2.914 + i * 0.995;
        rule(7.026, y, 5.872, hair, 0.89, i + 1);
        label(c.serial(i + 1), 7.048, y + 0.25, 0.44, red, { g: i + 1 });
        display(title, 7.66, y + 0.177, 1.278, 0.446, 16.5, ink, { g: i + 1 });
        text(copy, 9.064, y + 0.171, 3.819, 0.51, 13.65, col, {
          g: i + 1,
          rows: c.units(copy) > 18 ? 2 : 1,
        });
      });
      break;
    case "contents":
      await photo(0, 0, 0, 5.114, H, { alpha: 0.088 });
      label(c.section, 0.845, 1.838, 3.964, red);
      hand(title, 0.706, 2.469, 4.278, 1.235, 63, ink);
      copy(lead, 0.872, 4.12, 3.649, 1.531, 15.2, ink, { f: song });
      label(motif, 5.694, 0.743, 5.981, red, { gap: 2 });
      points.forEach(({ title, copy }, i) => {
        const y = 1.365 + i * 1.037,
          g = i + 1;
        const part = /^(.+?)\s+(\d{1,3})$/.exec(copy);
        rule(5.695, y, 6.827, hair, 0.718, g);
        display(title, 5.707, y + 0.175, 4.051, 0.661, 28.4, ink, {
          f: roman,
          g,
        });
        text(
          part?.[1] || copy,
          9.876,
          y + 0.209,
          part ? 1.868 : 2.607,
          0.603,
          13.2,
          col,
          { a: "right", f: song, g },
        );
        if (part)
          label(part[2], 11.949, y + 0.333, 0.546, red, { a: "right", g });
      });
      break;
    default:
      return false;
  }
  return true;
}

async function plates(c) {
  const {
    kind,
    W,
    H,
    title,
    motif,
    lead,
    ink,
    paper,
    red,
    wash,
    hair,
    col,
    roman,
    heavy,
    grotesk,
    song,
    running,
    box,
    photo,
    display,
    label,
    copy,
    point,
    rule,
    line,
    globe,
    background,
    mix,
  } = c;
  switch (kind) {
    case "triptych":
      running();
      rule(0.59, 0.719, 1.214, ink);
      await photo(0, 7.535, 1.108, 4.997, 2.648, { up: 0.561 });
      await photo(1, 7.535, 3.826, 2.45, 2.644, { g: 1 });
      await photo(2, 10.058, 3.826, 2.474, 2.644, { g: 2 });
      display(title, 3.151, 1.225, 4.009, 0.685, 28.33);
      copy(lead, 3.169, 2.091, 3.852, 1.516, 14.65, ink, { f: song });
      box(3.15, 3.704, 5.268, 0.164, red);
      point(0, 0.787, 4.395, 5.791, 1.445, ink, red, { pt: 17.3, size: 13.85 });
      display(motif, 0.589, 5.708, 6.821, 1.545, 94, mix(ink, paper, 0.868), {
        f: heavy,
        gap: 1.52,
      });
      break;
    case "mono":
      await photo(0, 0, 0, 5.837, H, { focus: 0.5 });
      running(ink, 6.877, W - 0.715);
      display(motif, 2.814, 2.253, 6.783, 1.54, 92, mix(paper, ink, 0.075), {
        f: heavy,
        gap: 2.11,
        outline: { size: 0.68, color: ink },
      });
      box(2.89, 3.966, 5.724, 0.185, red);
      display(title, 6.48, 4.461, 6.201, 0.73, 30, ink, { a: "right" });
      copy(lead, 6.518, 5.338, 6.14, 0.473, 15, col, { a: "right", f: song });
      point(0, 6.536, 5.956, 6.116, 1.345, ink, red, {
        a: "right",
        pt: 13.83,
        size: 12.35,
      });
      break;
    case "offset":
      running(ink, 0.564, 6.567);
      await photo(0, 9.611, 0.393, 3.1, 3.183, { focus: 0.59 });
      await photo(1, 7.521, 1.171, 1.958, 3.385, { focus: 0.512, g: 1 });
      await photo(2, 0.603, 4.12, 5.65, 2.751, { up: 0.381, g: 2 });
      display(title, 0.953, 1.505, 5.604, 0.746, 30, ink, { a: "center" });
      copy(lead, 1.008, 2.459, 5.461, 1.029, 14.92, col, {
        f: song,
        a: "center",
      });
      box(3.522, 1.251, 0.454, 0.047, red);
      display(motif, 9.82, 3.876, 2.848, 0.744, 37, ink, {
        f: heavy,
        a: "right",
      });
      point(0, 7.147, 5.01, 5.532, 1.605, ink, ink, {
        pt: 22.3,
        size: 14.1,
        a: "right",
      });
      box(10.522, 6.785, 2.162, 0.136, red);
      break;
    case "panorama":
      running(ink, 0.574, W - 0.502, 0.193);
      for (let i = 0; i < 2; i++) {
        const x = 1.81 + i * 5.507;
        await photo(i, x, 0.836, 5.416, 2.983, { g: i, up: i ? 0.506 : 0.562 });
        point(i, x, 4.12, 5.276, 1.24, ink, ink, { pt: 19.6, size: 13.64 });
      }
      label(motif, 0.524, 3.504, 1.134, red);
      box(7.346, 5.443, 4.376, 0.137, red);
      display(title, 1.779, 5.806, 5.387, 0.856, 32);
      copy(lead, 7.336, 6.063, 5.381, 0.719, 14.71, col, { f: song });
      break;
    case "botany":
      await photo(1, 0, 0, W, H, { alpha: 0.056 });
      await photo(0, 1.2, 0, 2.503, 5.886, { side: "bottom", focus: 0.446 });
      await photo(1, 3.872, 2.47, 1.967, 5.03, {
        side: "top",
        focus: 0.824,
        g: 1,
      });
      box(0.682, 0, 0.778, 3.904, "72706F", { side: "bottom" });
      globe(3.624, 5.023, 0.414);
      running(ink, 6.588, W - 0.677);
      display(motif, 6.551, 1.038, 5.934, 0.897, 36, red, {
        f: roman,
        gap: 3.3,
      });
      display(title, 6.571, 2.152, 6.136, 0.649, 26, ink);
      copy(lead, 6.588, 3.013, 5.954, 0.695, 15.65, col, { f: song });
      point(0, 6.59, 3.938, 5.895, 1.443);
      point(1, 6.59, 5.563, 5.895, 1.536);
      break;
    case "twin":
      background(ink);
      await photo(0, 0, 0, W, H, { alpha: 0.101 });
      await photo(1, 1.25, 0, 2.64, 6.151, { side: "bottom", focus: 0.5 });
      await photo(0, 4.072, 3.047, 1.78, 4.453, { side: "top", g: 1 });
      box(0.613, 0, 0.883, 4.112, "615E5F", { side: "bottom", trans: 22 });
      globe(5.676, 5.886, 0.542);
      running(paper, 6.317, W - 0.69);
      display(title, 6.291, 1.021, 5.926, 0.739, 29, paper, { gap: 3 });
      copy(lead, 6.339, 1.958, 5.881, 0.863, 15.31, paper, { f: song });
      point(0, 6.311, 3.035, 4.849, 1.438, paper, wash, { pt: 22.3 });
      point(1, 7.402, 4.947, 5.074, 1.511, paper, wash, {
        pt: 22.3,
        a: "right",
      });
      display(motif, 6.237, 6.335, 3.32, 0.804, 33, wash, {
        f: roman,
        gap: 2.25,
      });
      break;
    case "orbit":
      background(ink);
      await photo(0, 0, 0, W, H, { alpha: 0.108 });
      running(paper);
      display(title, 0.731, 1.084, 4.825, 0.791, 30, paper, { gap: 1 });
      copy(lead, 0.763, 2.097, 3.991, 1.219, 14.88, wash, { f: song });
      await photo(0, 4.911, 1.619, 4.063, H - 1.619, {
        side: "top",
        focus: 0.481,
      });
      box(4.493, 5.574, 0.926, 1.926, "575455", { side: "top" });
      globe(8.824, 3.734, 0.437);
      display(motif, 6.079, 0.658, 3.086, 0.64, 23, wash, { gap: 3 });
      const notes = [
        [9.951, 1.756],
        [1.192, 4.325],
        [9.9, 5.246],
      ];
      notes.forEach(([x, y], i) => {
        const l = i === 1;
        line(
          l ? x + 2.31 : x - 0.105,
          y + 0.232,
          l ? 4.697 : i ? 9.185 : 8.909,
          y + (i === 0 ? 0.838 : 0.013),
          wash,
          0.795,
          false,
          i + 1,
        );
        point(i, x, y, l ? 2.349 : 2.931, 1.722, paper, wash, {
          pt: 19.45,
          size: 14.1,
        });
      });
      break;
    default:
      return false;
  }
  return true;
}

async function exhibitions(c) {
  const {
    kind,
    W,
    H,
    section,
    title,
    motif,
    lead,
    points,
    ink,
    paper,
    red,
    wash,
    col,
    heavy,
    grotesk,
    roman,
    running,
    box,
    photo,
    display,
    label,
    copy,
    point,
    rule,
    line,
    background,
  } = c;
  switch (kind) {
    case "route": {
      running();
      rule(0, 0.853, W, ink, 1.37);
      display(title, 0.513, 1.081, 6.56, 0.792, 35.4);
      copy(lead, 0.56, 2.013, 9.622, 0.707, 16.4);
      display(motif, 10.466, 1.063, 2.28, 0.795, 29, red, { a: "right" });
      const stops = [
        [0.58, 3.22],
        [7.479, 3.22],
        [7.479, 5.456],
        [0.58, 5.456],
      ];
      // A continuous return route. The shaft stops clear of the next number.
      line(5.826, 3.696, 7.194, 3.696, red, 2.5, true, 2);
      line(12.372, 4.74, 12.372, 5.322, red, 2.5, true, 3);
      line(7.226, 5.926, 5.822, 5.926, red, 2.5, true, 4);
      stops.forEach(([x, y], i) => {
        const g = i + 1,
          bg = i === 0 || i === 2 ? red : ink;
        box(x, y, 1.047, 1.047, bg, { g });
        display(c.serial(g), x + 0.049, y + 0.085, 0.94, 0.833, 31, paper, {
          b: true,
          a: "center",
          g,
        });
        rule(x + 1.251, y, 3.77, ink, 1.19, g);
        point(i, x + 1.265, y + 0.09, 3.833, 1.508, ink, ink, {
          pt: 18.45,
          size: 14.6,
        });
      });
      break;
    }
    case "split":
      background(ink);
      running(paper, 0.448, W - 0.424, 0.213);
      await photo(0, 0, 0.784, 5.097, 4.314, { up: 0.392 });
      await photo(1, 5.147, 0.784, W - 5.147, 4.314, { up: 0.376, g: 1 });
      box(5.147, 5.14, W - 5.147, 2.36, paper);
      label(motif, 0.45, 5.361, 4, c.mix(red, paper, 0.57));
      display(title, 0.424, 5.774, 4.168, 0.619, 24.6, paper);
      copy(lead, 0.458, 6.569, 4.391, 0.798, 13.37, paper, { b: true });
      points.forEach((_, i) =>
        point(i, 5.482 + 3.966 * i, 5.636, 3.523, 1.498, ink, red, {
          size: 13.96,
        }),
      );
      break;
    case "reach":
      await photo(0, 6.638, 0, W - 6.638, H, { focus: 0.51 });
      running(ink, 0.619, 6.08);
      display(motif, 0.553, 1.025, 5.822, 2.268, 135, ink, { f: heavy });
      display(title, 0.635, 3.586, 5.538, 0.788, 31, red, { b: true });
      copy(lead, 0.642, 4.55, 5.368, 0.87, 15.39, ink);
      rule(0.652, 5.592, 5.262, col, 1.19);
      point(0, 0.649, 5.794, 5.411, 1.515, ink, ink, { size: 14.1 });
      break;
    case "feat":
      background(ink);
      running(paper);
      display(motif, 0.523, 0.821, 11.951, 2.656, 165, wash, { f: heavy });
      await photo(0, 7.643, 3.335, 5.001, 3.567, { up: 0.579, g: 1 });
      display(title, 0.673, 3.609, 5.717, 0.714, 28.9, paper);
      copy(lead, 0.698, 4.429, 6.328, 0.757, 15.28, paper, { b: true });
      point(0, 0.685, 5.413, 5.96, 1.61, paper, wash, {
        pt: 19.41,
        size: 14.59,
      });
      rule(7.123, 5.846, 1.45, red, 4.07);
      break;
    case "proofs": {
      label(c.section, 0.572, 0.353, 4.513, ink);
      display(motif, 0.504, 0.944, 4.797, 2.061, 123, ink, { f: heavy });
      display(title, 0.565, 3.215, 4.397, 0.656, 24.2, red, { b: true });
      copy(lead, 0.581, 4.093, 4.231, 1.191, 15.4, ink);
      // Different crop widths carry the progression from broad brushwork
      // through the narrow plate seam to the final dry red stroke.
      const cuts = [
        [5.621, 0.431, 4.054, 3.655],
        [9.781, 0.431, 3.018, 3.655],
        [5.621, 4.526, 2.796, 2.201],
        [8.525, 4.526, 4.274, 2.201],
      ];
      for (const [i, [x, y, w, h]] of cuts.entries()) {
        await photo(i, x, y, w, h, { g: i + 1 });
        label(c.serial(i + 1), x, y + h + 0.017, 0.565, red, { g: i + 1 });
        c.text(
          c.images[i].alt,
          x + 0.665,
          y + h + 0.021,
          w - 0.665,
          0.304,
          10.42,
          ink,
          { g: i + 1 },
        );
      }
      rule(0.568, 6.579, 3.856, ink, 2.1);
      label(c.num, 0.573, 6.766, 1.103, red);
      break;
    }
    case "prints":
      display(motif, 0.356, 0.107, W - 0.712, 2.849, 173, ink, {
        f: heavy,
        a: "center",
      });
      display(title, 0.544, 3.174, 5.491, 0.575, 22.5, ink);
      copy(lead, 6.213, 3.305, 6.594, 0.597, 13.81, ink, {
        a: "right",
        b: true,
      });
      for (let i = 0; i < 4; i++) {
        const x = 0.466 + 3.139 * i;
        await photo(i, x, 4.001, 2.965, 2.474, {
          g: i + 1,
          up: [0.55, 0.25, 0.05, 0.83][i],
        });
        label("[  " + c.serial(i + 1) + "  ]", x, 6.798, 1.086, red, {
          g: i + 1,
        });
        c.text(c.images[i].alt, x + 0.975, 6.798, 1.992, 0.309, 10.74, col, {
          g: i + 1,
        });
      }
      break;
    case "layers":
      background(ink);
      running(wash);
      display(motif, 0.536, 0.843, 8.219, 1.975, 112, wash, { f: heavy });
      display(title, 9.032, 1.156, 3.519, 0.607, 24, paper);
      copy(lead, 9.063, 1.955, 3.458, 0.953, 14.51, paper);
      for (let i = 0; i < 3; i++) {
        const x = 0.567 + i * 4.132,
          y = i === 1 ? 3.031 : 3.496;
        await photo(i, x, y, 3.883, 5.61 - y, { up: 0.482, g: i + 1 });
        box(x, 5.608, 3.883, 0.074, red, { g: i + 1 });
        point(i, x, 5.808, 3.868, 1.465, paper, wash, { pt: 17, size: 13.7 });
      }
      break;
    case "compare":
      await photo(0, 0.538, 0.581, 4.453, 4.552);
      await photo(1, 5.122, 0.581, 4.382, 4.552, { g: 1 });
      box(9.637, 0.581, 3.129, 4.552, red);
      display(motif, 9.882, 1.06, 2.614, 1.943, 48, paper, {
        f: heavy,
        rows: 2,
      });
      display(title, 9.932, 3.226, 2.569, 0.55, 20.48, paper, { b: true });
      copy(lead, 9.946, 3.957, 2.569, 1.028, 13.84, paper, { b: true });
      points.forEach((_, i) =>
        point(i, 0.557 + i * 4.567, 5.514, 4.285, 1.714, ink, ink, {
          size: 13.82,
        }),
      );
      label(section, 9.704, 6.661, 2.477, ink);
      label(c.num, 12.291, 6.659, 0.475, red, { a: "right" });
      break;
    case "contact":
      background(ink);
      label(section, 0.595, 0.372, 5.348, wash);
      display(title, 0.624, 1.153, 2.072, 1.722, 24, paper, {
        rows: 2,
        vertical: "top",
      });
      copy(lead, 0.64, 2.964, 2.382, 1.695, 13.65, wash);
      for (let i = 0; i < 3; i++) {
        const x = 3.529 + i * 3.146,
          g = i + 1;
        await photo(i, x, 0.736, 2.89, 2.479, { g });
        box(x, 3.263, 2.89, 0.508, red, { g });
        display(points[i].title, x + 0.152, 3.271, 2.573, 0.45, 16.5, paper, {
          a: "center",
          g,
        });
        copy(points[i].copy, x + 0.026, 3.951, 2.833, 0.871, 13.26, paper, {
          g,
        });
      }
      display(motif, 0.462, 4.811, W - 0.924, 2.338, 138, wash, {
        f: heavy,
        a: "center",
        gap: 1.95,
      });
      break;
    case "sweep":
      background(ink);
      await photo(0, 0, 0, 6.815, 4.499, { up: 0.025 });
      await photo(1, 6.861, 3.329, W - 6.861, 4.171, { up: 0.887, g: 1 });
      display(motif, 7.21, 0.333, 5.677, 1.243, 69, wash, { f: heavy });
      point(1, 7.326, 1.821, 5.193, 1.367, paper, wash, { size: 14.13 });
      display(title, 0.495, 4.714, 2.804, 0.648, 24.81, paper, { b: true });
      copy(lead, 0.533, 5.687, 2.91, 1.491, 13.86, paper);
      point(0, 3.798, 5.141, 2.716, 1.913, paper, wash, { size: 13.7 });
      break;
    default:
      return false;
  }
  return true;
}

async function storyboard(c) {
  const {
    kind,
    W,
    H,
    title,
    lead,
    motif,
    ink,
    paper,
    red,
    wash,
    col,
    roman,
    running,
    box,
    photo,
    display,
    label,
    copy,
    point,
    rule,
    line,
    background,
  } = c;
  switch (kind) {
    case "story":
      background(ink);
      await photo(0, 0.523, 0.501, 3.017, 4.271, { focus: 0.514 });
      await photo(1, 3.628, 0.501, 3.885, 2.368, { g: 1 });
      await photo(2, 7.601, 0.501, 2.947, 2.368, { g: 2 });
      await photo(3, 8.484, 2.958, 4.343, 4.041, { g: 3 });
      box(10.639, 0.501, 2.189, 2.368, paper);
      display(motif, 10.737, 0.948, 1.99, 1.34, 38, ink, {
        b: true,
        i: true,
        a: "center",
        f: roman,
      });
      box(3.628, 2.958, 4.768, 1.815, red);
      display(title, 3.88, 3.109, 4.225, 0.614, 24, paper, { b: true });
      copy(lead, 3.905, 3.875, 4.234, 0.827, 13.58, paper);
      point(0, 0.596, 5.223, 3.255, 1.716, paper, wash);
      point(1, 4.271, 5.223, 3.754, 1.716, paper, wash);
      break;
    case "border":
      background(ink);
      label(c.section, 0.552, 0.579, 3.414, paper);
      box(4.281, 0.834, W - 4.281, 5.886, paper);
      await photo(0, 4.746, 1.292, 3.756, 4.967, { focus: 0.481 });
      await photo(1, 8.757, 1.292, 4.159, 4.967, { focus: 0.49, g: 1 });
      display(motif, 0.54, 1.261, 3.371, 1.087, 41, wash, {
        f: roman,
        b: true,
        i: true,
      });
      display(title, 0.588, 2.691, 3.235, 0.54, 21.75, paper, { b: true });
      copy(lead, 0.599, 3.517, 3.248, 1.412, 14.63, paper);
      point(0, 0.617, 5.23, 3.15, 1.95, paper, wash, { pt: 16, size: 13.56 });
      line(3.115, 5.113, 5.826, 4.294, red, 1.98, true, 1);
      label(c.num, 11.897, 6.91, 0.94, wash, { a: "right" });
      break;
    case "cuts":
      await photo(2, 0, 0, W, H, { alpha: 0.049 });
      running();
      await photo(0, 0.842, 1.619, 2.218, 4.259, { focus: 0.592 });
      await photo(1, 7.823, 1.062, 2.671, 5.413, { focus: 0.49, g: 1 });
      await photo(2, 10.603, 2.034, 1.835, 4.45, { focus: 0.49, g: 2 });
      box(10.602, 1.062, 1.838, 0.862, ink);
      label(c.num, 11.082, 1.34, 0.913, paper, { a: "center" });
      display(title, 3.615, 1.816, 3.766, 0.739, 24.1, ink, {
        a: "right",
        b: true,
      });
      copy(lead, 3.534, 2.93, 3.833, 0.865, 14.54, col, { a: "right" });
      display(motif, 3.457, 3.952, 3.932, 0.933, 38, red, {
        f: roman,
        a: "right",
        i: true,
        b: true,
      });
      point(0, 3.47, 5.02, 3.914, 1.986, ink, ink, { a: "right", size: 13.44 });
      box(12.816, 0.991, 0.139, 6.509, ink);
      break;
    case "pair":
      await photo(0, 0.621, 0.75, 3.522, 4.127);
      await photo(1, 9.184, 2.669, 3.522, 4.079, { g: 1 });
      display(motif, 4.455, 0.852, 4.332, 0.891, 36, red, {
        f: roman,
        i: true,
        b: true,
        a: "center",
      });
      display(title, 4.361, 2.281, 4.625, 0.725, 26, ink, {
        a: "center",
        b: true,
      });
      copy(lead, 4.757, 3.413, 3.786, 1.447, 14.58, col, {
        f: c.song,
        a: "center",
      });
      point(0, 0.624, 5.209, 3.515, 1.831);
      point(1, 9.313, 0.88, 3.402, 1.587, ink, red, {
        a: "right",
        size: 13.67,
      });
      rule(4.471, 6.677, 4.404, ink, 1.32);
      break;
    default:
      return false;
  }
  return true;
}

async function letters(c) {
  const {
    kind,
    W,
    H,
    title,
    motif,
    lead,
    ink,
    paper,
    red,
    wash,
    col,
    hair,
    roman,
    song,
    points,
    running,
    background,
    box,
    photo,
    display,
    label,
    copy,
    text,
    point,
    rule,
    line,
    circle,
    hand,
  } = c;
  switch (kind) {
    case "poem":
      label(c.section, 0.584, 0.461, 5.777, ink);
      hand(motif, 0.891, 1.097, 4.964, 1.732, 87, red, { gap: 2.67 });
      display(title, 5.837, 0.945, 6.777, 0.943, 34, ink, { a: "right" });
      copy(lead, 6.304, 2.144, 6.317, 0.771, 16.66, ink, {
        f: song,
        a: "right",
      });
      await photo(0, 7.246, 3.322, 5.349, 3.498, { up: 0.571, g: 1 });
      point(0, 1.098, 5.107, 4.313, 1.447, ink, red, { pt: 16, size: 14.2 });
      rule(1.119, 6.779, 1.041, red, 1.3);
      break;
    case "diptych":
      await photo(0, 0.899, 1.354, 3.28, 4.243);
      await photo(1, 7.968, 2.981, 4.653, 3.273, { g: 1 });
      label(c.section, 0.914, 5.785, 3.676, ink);
      hand(motif, 4.331, 0.917, 3.662, 1.113, 52, red, { a: "center" });
      display(title, 8.398, 0.756, 4.152, 0.661, 25.49, ink, { a: "right" });
      copy(lead, 8.653, 1.723, 3.817, 1.069, 14.62, col, {
        f: song,
        a: "right",
      });
      point(0, 4.544, 4.274, 3.064, 2.016, ink, red, { pt: 16.7, size: 13.97 });
      break;
    case "clock":
      running();
      rule(0.56, 0.726, W - 1.12, hair, 0.712);
      hand(motif, 0.798, 1.016, 7.021, 1.266, 66, red);
      display(title, 8.382, 1.375, 4.108, 0.749, 30, ink, { a: "right" });
      copy(lead, 6.751, 2.226, 5.764, 0.638, 14.52, ink, {
        a: "right",
        f: song,
      });
      rule(0.828, 4.17, 11.672, red, 0.868);
      points.forEach(({ title, copy }, i) => {
        const x = 1.968 + i * 3.098,
          above = i % 2 === 0,
          g = i + 1;
        line(x, 4.163, x, above ? 3.75 : 4.588, red, 0.888, false, g);
        circle(x, 4.17, 0.095, above ? red : paper, { edge: red, pt: 1.51, g });
        display(
          title,
          x - 1.303,
          above ? 2.923 : 4.775,
          2.606,
          0.672,
          27,
          ink,
          { f: roman, a: "center", g },
        );
        text(copy, x - 1.419, above ? 4.606 : 5.747, 2.838, 0.732, 14.6, col, {
          f: song,
          a: "center",
          g,
          rows: 2,
        });
      });
      break;
    case "spare":
      running();
      rule(0, 0.735, W, hair, 0.89);
      // A typesetter's dotted halo. Keep the native guide rings editable,
      // with a single dash pattern instead of hundreds of separate dots.
      for (let i = 0; i < 10; i++) {
        const r = 1.526 + i * 0.112;
        c.slide.addShape(c.ppt.ShapeType.ellipse, {
          x: W / 2 - r,
          y: 3.69 - r,
          w: 2 * r,
          h: 2 * r,
          fill: { color: paper, transparency: 100 },
          line: {
            color: c.mix(ink, paper, i * 0.046),
            dashType: "sysDot",
            width: 1.64 - i * 0.063,
          },
          objectName: "点线 " + (i + 1),
        });
      }
      await photo(0, 5.442, 2.086, 2.452, 3.183, { focus: 0.474 });
      display(title, 0.785, 1.516, 3.167, 0.646, 23, ink, { gap: 1 });
      copy(lead, 0.814, 2.473, 2.805, 1.491, 14.6, ink, { f: song });
      point(0, 9.676, 4.828, 2.852, 1.847, ink, ink, {
        pt: 16.5,
        a: "right",
        size: 13.6,
      });
      hand(motif, 3.692, 5.751, 5.954, 1.338, 69, red, {
        a: "center",
        gap: 2.69,
      });
      break;
    case "date":
      background(wash);
      await photo(1, 0, 3.93, W, H - 3.93, { alpha: 0.124 });
      box(8.31, 0.816, 4.144, 5.913, ink);
      box(8.44, 0.943, 3.884, 5.644, null, { edge: wash, pt: 0.566 });
      await photo(0, 8.777, 1.23, 3.199, 4.402);
      label(c.section, 8.653, 5.993, 3.451, paper, { a: "center", gap: 1.66 });
      label(c.citation, 0.752, 0.822, 6.756, red);
      display(title, 0.661, 1.374, 3.532, 2.422, 129, ink, { f: roman });
      hand(motif, 4.271, 2.355, 3.369, 1.547, 75, red);
      copy(lead, 0.793, 4.439, 6.712, 0.829, 19.41, ink, { f: song });
      point(0, 0.8, 5.633, 6.704, 1.373, ink, red, { pt: 17.8, size: 15 });
      break;
    case "invite":
      await photo(0, 0, 0, 5.752, H, { focus: 0.556 });
      label(motif, 6.586, 1.112, 5.79, red, { gap: 2 });
      display(title, 6.539, 1.873, 6.142, 1.299, 49, ink, { f: roman });
      copy(lead, 6.608, 3.486, 5.662, 1.234, 18.23, ink, { f: song });
      rule(6.607, 4.841, 4.586, hair, 0.935);
      point(0, 6.612, 5.104, 5.472, 1.959, col, red, { size: 14.42, pt: 16.6 });
      break;
    case "programme":
      background(ink);
      await photo(0, 0, 0, W, 2.281, { up: 0.396 });
      await photo(1, 0, 6.751, W, 0.749, { alpha: 0.58 });
      label(motif, 0.663, 2.602, 5.334, wash, { gap: 1.748 });
      display(title, 0.595, 2.993, W - 1.18, 1.116, 48.4, paper, { f: roman });
      copy(lead, 0.675, 4.18, 8.479, 0.496, 14.59, wash, { f: song });
      points.forEach((_, i) => {
        const x = 0.677 + i * 4.114;
        rule(x, 4.931, 3.617, wash, 0.776, i + 1);
        point(i, x, 5.135, 3.617, 1.481, paper, wash, {
          pt: 19.78,
          size: 13.84,
        });
      });
      break;
    default:
      return false;
  }
  return true;
}
export async function drawFolioPhoto(c) {
  for (const compose of [
    indexPages,
    plates,
    exhibitions,
    storyboard,
    letters,
  ]) {
    if (await compose(c)) return;
  }
  fail("PPTX_LAYOUT_UNKNOWN", "缺少图版版式 " + c.layout, 422, {
    page: c.o.page,
  });
}
