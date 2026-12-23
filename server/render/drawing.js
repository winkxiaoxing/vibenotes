// This pure factory is also embedded in the signed-off offline reader. Keep
// it independent of DOM, modules, user code, ambient time and random state.
export function drawingEngine() {
  const { PI, sin, cos, sqrt, abs, hypot, floor, round, min, max } = Math,
    tau = PI * 2;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v)),
    mix = (a, b, t) => a + t * (b - a),
    fract = (x) => x - floor(x);
  const ease = (t) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
  const initial = (d) => ({
    time: d.state?.time ?? 0,
    value: d.state?.value ?? d.parameter?.value ?? 1,
    px: d.state?.px ?? 0.5,
    py: d.state?.py ?? 0.5,
  });
  const rnd = (n) => {
    let x = n | 0 || 731;
    return () => {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      return (x >>> 0) / 4294967296;
    };
  };
  const blend = (a, b, t) => {
    const x = parseInt(a.slice(1), 16),
      y = parseInt(b.slice(1), 16);
    const c = (n) => round(mix((x >> n) & 255, (y >> n) & 255, clamp(t)));
    return (
      "#" + (c(16) * 65536 + c(8) * 256 + c(0)).toString(16).padStart(6, "0")
    );
  };
  const unary = {
    sin,
    cos,
    abs,
    sqrt,
    floor,
    fract,
    neg: (v) => -v,
    log: Math.log,
    exp: Math.exp,
  };
  const binary = {
    "+": (a, b) => a + b,
    "-": (a, b) => a - b,
    "*": (a, b) => a * b,
    "/": (a, b) => a / b,
    "^": Math.pow,
    mod: (a, b) => a % b,
    min,
    max,
    atan2: Math.atan2,
    hypot,
  };
  // No eval, property paths, branches, recursion, dynamic dispatch or IO.
  function compile(program) {
    const code = program.map((token) =>
      typeof token === "number"
        ? [0, token]
        : Object.hasOwn(unary, token)
          ? [1, unary[token]]
          : Object.hasOwn(binary, token)
            ? [2, binary[token]]
            : [3, token],
    );
    const stack = new Float64Array(48);
    return (vars) => {
      let n = 0;
      for (const [kind, token] of code) {
        if (kind === 0) stack[n++] = token;
        else if (kind === 1) stack[n - 1] = token(stack[n - 1]);
        else if (kind === 2) {
          stack[n - 2] = token(stack[n - 2], stack[n - 1]);
          n--;
        } else stack[n++] = vars[token];
        if (!Number.isFinite(stack[n - 1])) return NaN;
      }
      return stack[0];
    };
  }
  function frame(d, s) {
    // All spatial units are local to this artboard. A single pixel ratio is
    // applied at presentation only, so the same state prints at any size.
    const W = 1000,
      H = W / (d.aspect ?? 1.8),
      short = min(W, H);
    const palette = d.palette,
      back = d.background,
      ops = [];
    const progress = clamp(s.time / (d.duration ?? 10)),
      k = s.value,
      px = s.px,
      py = s.py;
    const n = (x) => max(1, round(x * (d.density ?? 1)));
    for (const [index, l] of d.layers.entries()) {
      const start = l.from ?? 0,
        end = l.to ?? 1;
      if (progress < start || progress > end) continue;
      const t = (progress - start) / (end - start),
        phase = t * tau * (l.turns ?? 1),
        f = l.fade ?? 0;
      const opacity = (l.opacity ?? 1) * (f ? ease(min(t, 1 - t) / f) : 1);
      if (!opacity) continue;
      const random = rnd((d.seed ?? 37) + index * 36377),
        ink = (i = 0) => palette[((l.ink ?? 0) + i) % palette.length];
      const cx = W * (l.cx ?? 0.5),
        cy = H * (l.cy ?? 0.5),
        scale = l.scale ?? 1;
      const r = short * 0.46 * scale;
      const pen = (stroke = 1) => l.stroke ?? stroke;
      function path(
        points,
        color,
        width = 0,
        alpha = 1,
        closed = false,
        fill = null,
      ) {
        if (points.length > 1 && alpha > 0)
          ops.push(["p", points, color, width, opacity * alpha, closed, fill]);
      }
      const dot = (x, y, r, c, alpha = 1, w = 0) =>
        ops.push(["d", x, y, r, c, opacity * alpha, w]);
      const label = (
        x,
        y,
        txt,
        size,
        c,
        a,
        angle = 0,
        align = "middle",
        weight = "medium",
        fixed = false,
      ) =>
        ops.push([
          "s",
          x,
          y,
          txt,
          size,
          c,
          opacity * a,
          angle,
          align,
          weight,
          fixed,
        ]);
      if (l.type === "text") {
        label(
          cx,
          cy,
          l.text,
          (l.size ?? 36) * scale,
          ink(),
          1,
          0,
          l.align,
          l.weight,
        );
      }
      if (l.type === "curve") {
        const fx = compile(l.x),
          fy = compile(l.y),
          lines = n(l.count ?? 1),
          samples = l.samples ?? 144;
        const vars = {
          k,
          px,
          py,
          pi: PI,
          tau,
          t,
          time: s.time,
          u: 0,
          v: 0,
          seed: 0,
        };
        for (let j = 0; j < lines; j++) {
          vars.v = lines > 1 ? j / (lines - 1) : 0;
          vars.seed = random();
          let points = [];
          const color = ink(j);
          const emit = () => {
            if (l.mode === "fill") path(points, color, 0, 1, true, color);
            else if (l.mode === "vector" && points.length >= 2) {
              const [x, y] = points.at(-1),
                [a, b] = points.at(-2);
              const len = hypot(x - a, y - b),
                w = pen(3);
              path(points, color, w);
              if (len > 1e-5) {
                const dl = clamp(w * 4, 8, 22),
                  u = ((x - a) * dl) / len,
                  v = ((y - b) * dl) / len;
                path(
                  [
                    [x, y],
                    [x - u + v * 0.36, y - v - u * 0.36],
                    [x - u * 0.71, y - v * 0.71],
                    [x - u - v * 0.36, y - v + u * 0.36],
                  ],
                  color,
                  0,
                  1,
                  true,
                  color,
                );
              }
              dot(x, y, l.radius ?? 3, color);
            } else path(points, color, pen(1.75));
            points = [];
          };
          for (let i = 0; i < samples; i++) {
            vars.u = i / (samples - 1);
            const a = fx(vars),
              b = fy(vars);
            // A singularity is a break, never a spurious connecting segment.
            if (!Number.isFinite(a + b) || abs(a) > 8 || abs(b) > 8) {
              emit();
              continue;
            }
            const x = cx + r * a,
              y = cy - r * b;
            if (l.mode === "points") dot(x, y, l.radius ?? 2, color);
            else points.push([x, y]);
          }
          emit();
        }
      }
      if (l.type === "field") {
        const count = n(l.count ?? 600),
          steps = l.steps ?? 24;
        const w = W * scale,
          h = H * scale;
        // Advect deterministic tracers with midpoint integration. A soft
        // vortex pair and a divergence-free trigonometric field give different
        // streamline families. Re-seeking time does not accumulate drift.
        const ox = (px - 0.5) * 0.85,
          oy = (py - 0.5) * 0.85;
        const bend = 0.62 + 0.31 * sin(phase),
          sine = sin(phase),
          drift = cos(phase);
        const vector = (x, y) => {
          const u = x - ox,
            v = y - oy;
          if (l.mode === "stream")
            return [
              1 + 0.34 * sin(5 * y + phase) + 0.17 * cos(12 * y - phase),
              0.2 * sin(4 * x - phase) +
                0.36 * cos(7 * x + phase) -
                0.16 * cos(16 * u - bend),
            ];
          const a = u + 0.31 + 0.075 * drift,
            b = v + 0.08 * sine,
            c = u - 0.35,
            d = v - 0.035 * drift;
          const p = 0.18 / (a * a + b * b + 0.016),
            q = 0.16 / (c * c + d * d + 0.019);
          return [
            0.47 - b * p + d * q + 0.21 * sin(8 * y + phase),
            a * p - c * q + 0.11 * cos(5 * x - phase),
          ];
        };
        for (let j = 0; j < count; j++) {
          const size = random(),
            group = random(),
            speed = 0.0045 + 0.016 * size;
          let x = (((random() - 0.5) * w) / h) * 1.4,
            y = (random() - 0.5) * 1.32;
          const points = [];
          const dt =
            clamp(k, 0.05, 4) * speed * (1 + 0.2 * cos(phase + 6 * group));
          for (let i = 0; i <= steps; i++) {
            const [a, b] = vector(x, y),
              [u, v] = vector(x + 0.5 * dt * a, y + 0.5 * dt * b);
            x += dt * u;
            y += dt * v;
            points.push([cx + h * x, cy + h * y]);
          }
          const [tx, ty] = points.at(-1);
          const color = ink(group > 0.965 ? 2 : group > 0.67 ? 1 : 0);
          path(
            points,
            color,
            pen(1) * (0.48 + 1.28 * size),
            0.19 + size * 0.54,
          );
          if (group > 0.46) dot(tx, ty, 0.68 + size * 1.25, color, 0.92);
        }
      }
      if (l.type === "rays") {
        // Air -> circular dielectric -> air. beta is the ordinate's
        // incident angle. The second normal is 2*gamma-beta. No paraxial
        // approximation is needed. We do not model scattering or absorption.
        const count = n(l.count ?? 88),
          index = l.index ?? (d.parameter ? k : 1.5);
        const lens = r * 0.82,
          w = W * 1.3;
        const angle = 0.12 * sin(phase) + 0.66 * (py - 0.5);
        const point = (x, y) => [
          cx + x * cos(angle) - y * sin(angle),
          cy + x * sin(angle) + y * cos(angle),
        ];
        dot(cx, cy, lens, ink(1), 0.075);
        path(
          [
            [0, cy],
            [W, cy],
          ],
          ink(1),
          0.95,
          0.23,
        );
        for (let i = 0; i < count; i++) {
          const y = ((2 * (i + 0.5)) / count - 1) * 0.986,
            beta = Math.asin(y),
            gamma = Math.asin(y / index),
            theta = 2 * gamma - beta,
            exit = 2 * (gamma - beta);
          const a = point(-lens * cos(beta), lens * y),
            b = point(lens * cos(theta), lens * sin(theta)),
            c = [b[0] + w * cos(angle + exit), b[1] + w * sin(angle + exit)];
          const col = ink(i % 10 === 0 ? 2 : 0),
            bold = i % 10 === 0;
          path([point(-w, lens * y), a], col, pen(0.85), bold ? 0.9 : 0.27);
          path([a, b, c], col, pen(0.85), bold ? 0.92 : 0.41);
        }
        dot(cx, cy, lens, ink(1), 0.84, 1.7);
        dot(cx, cy, 3, ink(1));
      }

      if (l.type === "surface") {
        const N = n(l.columns ?? 68),
          M = l.rows ?? 16;
        const a = phase + (px - 0.5) * tau + 0.32,
          b = ((l.tilt ?? 32) * PI) / 180 + (py - 0.5) * PI * 0.8;
        const c = cos(a),
          sn = sin(a),
          cb = cos(b),
          sb = sin(b);
        const mesh = [],
          faces = [];
        const surface = (u, v) => {
          if (l.form === "wave") {
            const x = (u - 0.5) * 2.42,
              y = (v - 0.5) * 1.58;
            return [
              x,
              y,
              0.22 * sin(x * 4 + phase) * cos(y * 3) * clamp(k, -2, 2) +
                0.09 * cos(6 * y + phase),
            ];
          }
          const theta = u * tau;
          if (l.form === "mobius") {
            const w = (v - 0.5) * 0.81 * clamp(k, 0.15, 1.6);
            const dist = 0.98 + w * cos(theta * 0.5);
            return [dist * cos(theta), dist * sin(theta), w * sin(theta * 0.5)];
          }
          const phi = v * tau,
            minor = 0.28 * clamp(k, 0.15, 1.7);
          const dist = 0.96 + minor * cos(phi);
          return [dist * cos(theta), dist * sin(theta), minor * sin(phi)];
        };
        for (let i = 0; i <= N; i++) {
          mesh[i] = [];
          for (let j = 0; j <= M; j++) {
            const [x, y, z] = surface(i / N, j / M),
              u = x * c - y * sn,
              v = y * c + x * sn;
            mesh[i][j] = [
              cx + r * u,
              cy - r * (v * sb + z * cb),
              z * sb - v * cb,
            ];
          }
        }
        for (let i = 0; i < N; i++)
          for (let j = 0; j < M; j++) {
            const points = [
              mesh[i][j],
              mesh[i + 1][j],
              mesh[i + 1][j + 1],
              mesh[i][j + 1],
            ];
            const [p, q, , s] = points,
              ax = (q[0] - p[0]) / r,
              ay = (q[1] - p[1]) / r,
              az = q[2] - p[2],
              bx = (s[0] - p[0]) / r,
              by = (s[1] - p[1]) / r,
              bz = s[2] - p[2];
            const nx = ay * bz - az * by,
              ny = az * bx - ax * bz,
              nz = ax * by - ay * bx,
              L = hypot(nx, ny, nz) || 1;
            const light = abs((nx * 0.37 + ny * 0.54 + nz * 0.75) / L),
              specular = abs((nx * 0.19 + ny * 0.32 + nz * 0.925) / L) ** 20;
            const base = nz < 0 ? ink() : ink(1);
            const tint = blend(
              blend(back, base, 0.32 + 0.66 * light),
              ink(2),
              0.65 * specular,
            );
            faces.push({
              z: points.reduce((a, p) => a + p[2], 0),
              i,
              j,
              points,
              tint,
            });
          }
        faces.sort((a, b) => a.z - b.z);
        for (const { i, j, points, tint } of faces) {
          path(points, blend(tint, back, 0.55), pen(0.95), 1, true, tint);
          if (j === 0 && l.form !== "torus")
            path([points[0], points[1]], ink(2), pen(2.6));
          if (j === M - 1 && l.form !== "torus")
            path([points[2], points[3]], ink(2), pen(2.6));
          if (i === floor(fract(t) * N))
            path([points[0], points[3]], ink(2), pen(2.7));
        }
      }
      if (l.type === "tiles") {
        const cols = n(l.columns ?? 18),
          unit = (W / cols) * scale,
          half = unit / 2;
        const rows = min(Math.ceil(cols / (d.aspect ?? 1.8)), 62);
        const w = unit * cols,
          h = unit * rows;
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            const x = cx - w * 0.5 + unit * i,
              y = cy - h * 0.5 + unit * j;
            if (l.grid)
              path(
                [
                  [x, y],
                  [x + unit, y],
                  [x + unit, y + unit],
                  [x, y + unit],
                ],
                ink(1),
                0.7,
                0.27,
                true,
              );
            const distance = hypot((x + half) / W - px, (y + half) / H - py);
            const lag = random(),
              theta = phase - 9 * distance + lag * clamp(k, 0, 4) * 4;
            const angle = (ease(clamp(0.5 + sin(theta) * 1.45)) * PI) / 2;
            for (const side of [-1, 1]) {
              const arc = [];
              for (let step = 0; step <= 14; step++) {
                const turn = (step * PI) / 28,
                  ix = side * half * (1 - cos(turn)),
                  iy = side * half * (1 - sin(turn));
                arc.push([
                  x + half + ix * cos(angle) - iy * sin(angle),
                  y + half + ix * sin(angle) + iy * cos(angle),
                ]);
              }
              path(
                arc,
                ink(lag > 0.93 ? 2 : side === 1 ? 0 : 1),
                min(unit * 0.43, pen(unit * 0.18)),
              );
            }
          }
      }
      if (l.type === "glyphs") {
        const chars = Array.from(l.text),
          rows = l.rows ?? 14,
          cols = n(l.columns ?? 48);
        if (l.mode === "assemble") {
          const size =
              min(l.size ?? 150, (W * 0.87) / (chars.length * 0.72)) * scale,
            space = size * 0.72;
          for (let i = 0; i < chars.length; i++) {
            const bias = random(),
              disorder = clamp((cos(phase + bias * 0.55) + 0.4) / 1.4),
              amount = disorder * disorder * clamp(k, 0, 3);
            const x = cx + space * (i - (chars.length - 1) / 2),
              angle = phase + random() * tau;
            const stretch = amount * short * (0.13 + 0.26 * random());
            label(
              x + stretch * cos(angle) + (px - 0.5) * stretch,
              cy + stretch * sin(angle) + (py - 0.5) * stretch,
              chars[i],
              size * (1 - 0.3 * disorder),
              ink(disorder > 0.45 ? i % 2 : 0),
              1,
              amount * (bias - 0.52) * 3,
              "middle",
              "bold",
              true,
            );
          }
        } else {
          const dx = ((0.976 * W) / cols) * scale,
            dy = ((0.91 * H) / rows) * scale;
          for (let j = 0; j < rows; j++)
            for (let i = 0; i < cols; i++) {
              const u = (i + 0.5) / cols,
                v = (j + 0.5) / rows,
                du = u - px,
                dv = ((v - py) * H) / W;
              const wave =
                0.5 +
                0.5 *
                  sin(
                    hypot(du, dv) * tau * 3.45 * clamp(k, 0.2, 4) -
                      phase * 2 +
                      1.5 * cos(4 * v + phase),
                  );
              const arc = 0.5 + 0.5 * cos(phase + tau * u * 1.5 + v * 2.4);
              const strength = clamp(0.74 * wave + 0.26 * arc),
                matrix = l.mode === "matrix";
              const glyph = matrix
                ? chars[min(chars.length - 1, floor(chars.length * strength))]
                : chars[(i + j) % chars.length];
              if (glyph === " ") continue;
              const x = cx + (i + 0.5 - cols / 2) * dx,
                y = cy + (j + 0.5 - rows / 2) * dy;
              const a = matrix
                ? 0
                : clamp(k, -2, 2) * sin(phase + u * 6 + v * 2) * 0.24;
              const offset = matrix
                ? 0
                : (arc - 0.5) * dy * clamp(k, -2, 2) * 2.4;
              label(
                x,
                y + offset,
                glyph,
                (l.size ?? min(dx * 1.36, dy * 0.94)) *
                  (matrix ? 1 : 0.84 + 0.23 * strength),
                ink(strength > 0.89 ? 2 : strength > 0.51 ? 0 : 1),
                0.32 + 0.68 * strength,
                a,
                "middle",
                strength > 0.7 ? "bold" : "regular",
                true,
              );
            }
        }
      }
    }
    return { W, H, back, ops };
  }
  const fmt = (x) => round(x * 100) / 100;
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const font = (fixed) =>
    fixed
      ? "'DejaVu Sans Mono', 'Noto Sans CJK SC', monospace"
      : "'Noto Sans CJK SC', 'DejaVu Sans', sans-serif";
  const weight = (w) => (w === "bold" ? 700 : w === "medium" ? 500 : 400);
  function svg(d, s) {
    const { W, H, back, ops } = frame(d, s);
    if (!ops.length)
      throw Error("初始帧没有可绘制的几何，请检查公式和图层时间");
    let str =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      W +
      '" height="' +
      fmt(H) +
      '" viewBox="0 0 ' +
      W +
      " " +
      fmt(H) +
      '" role="img" aria-label="' +
      esc(d.label) +
      '" style="display:block;width:100%;height:auto;overflow:hidden"><rect width="100%" height="100%" fill="' +
      back +
      '"/>';
    for (const op of ops) {
      if (op[0] === "p") {
        const [, ps, c, w, a, close, fill] = op;
        str +=
          '<path d="M' +
          ps.map((p) => fmt(p[0]) + " " + fmt(p[1])).join("L") +
          (close ? "Z" : "") +
          '" fill="' +
          (fill || "none") +
          '" opacity="' +
          fmt(a) +
          '"' +
          (w
            ? ' stroke="' +
              c +
              '" stroke-width="' +
              fmt(w) +
              '" stroke-linejoin="round" stroke-linecap="round"'
            : "") +
          "/>";
      } else if (op[0] === "d") {
        const [, x, y, r, c, a, w] = op;
        str +=
          '<circle cx="' +
          fmt(x) +
          '" cy="' +
          fmt(y) +
          '" r="' +
          fmt(r) +
          '" opacity="' +
          fmt(a) +
          '" ' +
          (w
            ? 'fill="none" stroke="' + c + '" stroke-width="' + fmt(w) + '"'
            : 'fill="' + c + '"') +
          "/>";
      } else {
        const [, x, y, text, size, c, a, ang, anchor, bold, fixed] = op;
        str +=
          '<text transform="translate(' +
          fmt(x) +
          " " +
          fmt(y) +
          ") rotate(" +
          fmt((ang * 180) / PI) +
          ')" text-anchor="' +
          anchor +
          '" font-family="' +
          font(fixed) +
          '" font-size="' +
          fmt(size) +
          '" font-weight="' +
          weight(bold) +
          '" y="' +
          fmt(size * 0.34) +
          '" fill="' +
          c +
          '" opacity="' +
          fmt(a) +
          '">' +
          esc(text) +
          "</text>";
      }
    }
    return str + "</svg>";
  }
  function paint(ctx, d, s) {
    const { W, H, back, ops } = frame(d, s);
    ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const op of ops) {
      if (op[0] === "p") {
        const [, ps, c, w, a, close, fill] = op;
        ctx.beginPath();
        ctx.moveTo(ps[0][0], ps[0][1]);
        for (let j = 1; j < ps.length; j++) ctx.lineTo(ps[j][0], ps[j][1]);
        if (close) ctx.closePath();
        ctx.globalAlpha = a;
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill();
        }
        if (w) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.stroke();
        }
      } else if (op[0] === "d") {
        const [, x, y, r, c, a, w] = op;
        ctx.beginPath();
        ctx.globalAlpha = a;
        ctx.arc(x, y, r, 0, tau);
        if (w) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.stroke();
        } else {
          ctx.fillStyle = c;
          ctx.fill();
        }
      } else {
        const [, x, y, text, size, c, a, ang, anchor, bold, fixed] = op;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = a;
        ctx.font = weight(bold) + " " + size + "px " + font(fixed);
        ctx.fillStyle = c;
        ctx.textAlign = anchor === "middle" ? "center" : anchor;
        ctx.fillText(text, 0, size * 0.34);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  return { initial, frame, paint, svg };
}
