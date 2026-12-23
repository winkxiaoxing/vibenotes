import {compositionSchema, compositionState} from "./composition.js";
import { escape, fail, whitelist } from "../core/utils.js";

// A scene is data. Both renderers below use the same projection and equations.
// OBJ geometry and bounded numeric operators never become JavaScript.
const number = (minimum, maximum, value) => ({
  type: "number",
  minimum,
  maximum,
  default: value,
});
const measure = {
  type: "object",
  additionalProperties: false,
  required: ["symbol", "program"],
  properties: {
    symbol: { type: "string", pattern: "^[a-zA-Z][a-zA-Z0-9_]{0,5}$" },
    unit: { type: "string", pattern: "^[a-zA-Z0-9°/%²³·^-]{0,8}$" },
    program: {
      type: "array",
      minItems: 1,
      maxItems: 48,
      description: "逆波兰式。角度单位为度，三角函数使用弧度。",
      items: {
        oneOf: [
          { type: "number", minimum: -1e9, maximum: 1e9 },
          {
            enum: [
              "x",
              "y",
              "angle",
              "length",
              "magnitude",
              "pi",
              "+",
              "-",
              "*",
              "/",
              "^",
              "sqrt",
              "abs",
              "sin",
              "cos",
              "hypot",
              "rad",
            ],
          },
        ],
      },
    },
  },
};
// A pair of bounded real functions of u defines a live plane curve. It shares
// the endpoint coordinates and operator set with the scalar measurement.
const plotProgram = structuredClone(measure.properties.program);
plotProgram.items.oneOf[1].enum = plotProgram.items.oneOf[1].enum
  .filter((op) => op !== "length")
  .concat("u");
plotProgram.description =
  "以 u 为参数，取值范围由 domain 指定。x、y、angle 和 magnitude 来自端点。";
const plot = {
  type: "object",
  additionalProperties: false,
  required: ["x", "y", "domain"],
  properties: {
    x: plotProgram,
    y: plotProgram,
    domain: {
      type: "array",
      items: { type: "number", minimum: -10000, maximum: 10000 },
      minItems: 2,
      maxItems: 2,
    },
  },
};
// Scene programs use the same scalar arithmetic as measurements. Only the
// clock is visible to the drive, so scrubbing never integrates stale state.
function scopedProgram(variables, description) {
  const program = structuredClone(measure.properties.program);
  const ops = program.items.oneOf[1];
  ops.enum = [...variables, ...ops.enum.slice(ops.enum.indexOf("pi"))];
  program.description = description;
  return program;
}
const clockProgram = scopedProgram(
  ["t"],
  "时间 t 以秒计，t=0 时须和图中初值一致。",
);
const coordinate = {
  oneOf: [
    number(-5, 5, 0),
    scopedProgram(["x", "y", "magnitude", "angle"], "随端点更新的坐标表达式。"),
  ],
};
const paths = {
  type: "array",
  minItems: 1,
  maxItems: 12,
  items: {
    type: "object",
    additionalProperties: false,
    required: ["points"],
    properties: {
      tone: { enum: ["accent", "ink", "muted"] },
      closed: { type: "boolean" },
      points: {
        type: "array",
        minItems: 2,
        maxItems: 16,
        items: { type: "array", minItems: 2, maxItems: 2, items: coordinate },
      },
    },
  },
};
function drive(...axes) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["duration", ...axes],
    properties: {
      duration: { type: "number", minimum: 0.2, maximum: 120 },
      repeat: { type: "boolean", default: false },
      ...Object.fromEntries(axes.map((k) => [k, clockProgram])),
    },
  };
}
export const sceneSchema = {
  oneOf: [
    {
      type: "object",
      additionalProperties: false,
      required: ["kind"],
      properties: {
        kind: { const: "vector" },
        measure,
        plot,
        paths,
        drive: drive("x", "y"),
        x: number(-5, 5, 3),
        y: number(-5, 5, 4),
      },
    },
    {
      type: "object",
      additionalProperties: false,
      required: ["kind"],
      properties: {
        kind: { const: "arm" },
        drive: drive("angle"),
        measure,
        angle: number(-70, 120, 35),
        length: number(0.1, 100, 2),
        model: { type: "string", pattern: "^assets/[^/]+\\.[oO][bB][jJ]$" },
      },
    },
    compositionSchema,
  ],
};

function objMesh(asset) {
  const invalid = (why) =>
    fail("SCENE_MODEL_INVALID", "OBJ 末端模型：" + why, 422, {
      asset: asset.reference,
    });
  if (!asset.data || asset.data.length > 256 * 1024)
    invalid("文件超过 256 KiB 或未读取");
  const vertices = [],
    faces = [];
  for (const line of asset.data.toString("utf8").split(/\r?\n/)) {
    const [op, ...tokens] = line.split("#", 1)[0].trim().split(/\s+/);
    if (op === "v") {
      const v = tokens.map(Number);
      if (
        v.length !== 3 ||
        v.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e8) ||
        vertices.length >= 512
      )
        invalid("顶点应为三维有限坐标，最多 512 个");
      vertices.push(v);
    } else if (op === "f") {
      const idx = tokens.map((t) => Number(t.split("/")[0]) - 1);
      if (
        idx.length < 3 ||
        idx.length > 8 ||
        idx.some(
          (i) => !Number.isInteger(i) || i < 0 || i >= vertices.length,
        ) ||
        faces.length >= 384
      )
        invalid("面应引用现有正索引，每面 3–8 个顶点，最多 384 面");
      faces.push(idx);
    } else if (op && !["o", "g", "s", "vn", "vt", "usemtl"].includes(op))
      invalid("不支持外部依赖或指令 " + op.slice(0, 32));
  }
  if (!faces.length) invalid("缺少面");
  const axes = [0, 1, 2].map((i) => vertices.map((v) => v[i]));
  const center = axes.map((a) => (Math.min(...a) + Math.max(...a)) / 2);
  const span = Math.max(...axes.map((a) => Math.max(...a) - Math.min(...a)));
  if (!span || !Number.isFinite(1 / span)) invalid("无有效尺寸");
  return {
    vertices: vertices.map((v) => v.map((x, i) => (x - center[i]) / span)),
    faces,
  };
}

// This entire pure kernel also runs in the browser. Keep closure-free.
function sceneKernel() {
  const rad = Math.PI / 180;
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const fmt = (n) => (Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2));
  const between = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
  // A straight-line scalar program has no jumps, allocation, names, property
  // access or host calls. Undefined geometry propagates as a missing reading.
  const unary = {
    sqrt: Math.sqrt,
    abs: Math.abs,
    sin: Math.sin,
    cos: Math.cos,
    rad: (x) => x * rad,
  };
  const binary = {
    "+": (x, y) => x + y,
    "-": (x, y) => x - y,
    "*": (x, y) => x * y,
    "/": (x, y) => x / y,
    "^": Math.pow,
    hypot: Math.hypot,
  };
  function calculate(measure, v) {
    const invalid = () => {
      throw Error("计算式仅接受有效的数值、变量和定长栈运算");
    };
    if (
      !measure ||
      typeof measure.symbol !== "string" ||
      !/^[a-zA-Z][a-zA-Z0-9_]{0,5}$/.test(measure.symbol) ||
      (measure.unit !== undefined &&
        (typeof measure.unit !== "string" ||
          !/^[a-zA-Z0-9°/%²³·^-]{0,8}$/.test(measure.unit))) ||
      Object.keys(measure).some(
        (k) => !["symbol", "unit", "program"].includes(k),
      ) ||
      !Array.isArray(measure.program) ||
      measure.program.length > 48
    )
      invalid();
    return evaluate(measure.program, v);
  }
  function evaluate(program, v) {
    const invalid = () => {
      throw Error("数值程序的参数、运算或栈深度无效");
    };
    if (!Array.isArray(program) || !program.length || program.length > 48)
      invalid();
    const stack = [];
    for (const op of program) {
      if (between(op, -1e9, 1e9)) stack.push(op);
      else if (typeof op !== "string") invalid();
      else if (op === "pi") stack.push(Math.PI);
      else if (
        ["x", "y", "angle", "length", "magnitude", "u", "t"].includes(op) &&
        Object.hasOwn(v, op)
      )
        stack.push(v[op] ?? NaN);
      else if (Object.hasOwn(unary, op) && stack.length)
        stack.push(unary[op](stack.pop()));
      else if (Object.hasOwn(binary, op) && stack.length >= 2) {
        const y = stack.pop(),
          x = stack.pop();
        stack.push(binary[op](x, y));
      } else invalid();
      if (!Number.isFinite(stack.at(-1))) stack[stack.length - 1] = NaN;
    }
    if (stack.length !== 1) invalid();
    return Number.isFinite(stack[0]) ? stack[0] : null;
  }
  function driveAt(data, seconds) {
    const { drive } = data;
    const t = clamp(seconds, 0, drive.duration);
    const read = (program, min, max) => {
      const value = evaluate(program, { t });
      if (!between(value, min, max))
        throw Error("运动方程无定义或超出场景范围");
      return value;
    };
    return data.kind === "vector"
      ? { x: read(drive.x, -5, 5), y: read(drive.y, -5, 5) }
      : { angle: read(drive.angle, -70, 120) };
  }
  function checkDrive(data) {
    const { drive } = data;
    if (drive === undefined) return;
    const keys = data.kind === "vector" ? ["x", "y"] : ["angle"];
    if (
      !drive ||
      !between(drive.duration, 0.2, 120) ||
      (drive.repeat !== undefined && typeof drive.repeat !== "boolean") ||
      Object.keys(drive).some(
        (k) => !["duration", "repeat", ...keys].includes(k),
      )
    )
      throw Error("运动方程需要 0.2 至 120 秒的时长及对应坐标");
    const start = driveAt(data, 0);
    if (keys.some((k) => Math.abs(data[k] - start[k]) > 1e-6))
      throw Error("运动方程在 t=0 时须与静态图初值一致");
    // Check representative positions up front. At runtime every individual
    // sample is still checked, including discontinuities between these times.
    for (let i = 1; i <= 24; i++) driveAt(data, (drive.duration * i) / 24);
  }
  function dynamicPaths(paths, state, palette) {
    if (paths === undefined) return "";
    const invalid = () => {
      throw Error("联动路径需要 2 至 16 个合法平面坐标点");
    };
    if (!Array.isArray(paths) || !paths.length || paths.length > 12) invalid();
    const read = (point) =>
      between(point, -5, 5) ? point : evaluate(point, state);
    return paths
      .map((path) => {
        if (
          !path ||
          !Array.isArray(path.points) ||
          Object.keys(path).some(
            (k) => !["points", "tone", "closed"].includes(k),
          ) ||
          (path.tone !== undefined &&
            !["accent", "muted", "ink"].includes(path.tone)) ||
          (path.closed !== undefined && typeof path.closed !== "boolean") ||
          path.points.length < (path.closed ? 3 : 2) ||
          path.points.length > 16
        )
          invalid();
        const ink = palette[path.tone ?? "accent"];
        // Evaluate all coordinates even for currently invisible paths. A
        // missing value can never hide an invalid program later in the list.
        const points = path.points.map((pair) => {
          if (!Array.isArray(pair) || pair.length !== 2) invalid();
          const [x, y] = pair.map(read);
          if (!between(x, -5, 5) || !between(y, -5, 5)) return null;
          return fmt(183 + 26 * x) + " " + fmt(171 - 26 * y);
        });
        if (points.includes(null)) return "";
        return (
          '<path data-geometry="" stroke-linejoin="round" stroke-width="2.4" stroke="' +
          ink +
          '" fill="' +
          (path.closed ? ink : "none") +
          '" fill-opacity=".13" d="M' +
          points.join("L") +
          (path.closed ? "Z" : "") +
          '"/>'
        );
      })
      .join("");
  }
  function checkPlot(plot, state) {
    if (
      !plot ||
      typeof plot !== "object" ||
      Array.isArray(plot) ||
      Object.keys(plot).some((k) => !["domain", "x", "y"].includes(k)) ||
      !Array.isArray(plot.domain) ||
      plot.domain.length !== 2 ||
      !plot.domain.every((value) => between(value, -1e4, 1e4)) ||
      !(plot.domain[0] < plot.domain[1])
    )
      throw Error("曲线需要两条参数方程和递增的有限定义域");
    const sample = { ...coordinates(state), u: plot.domain[0] };
    evaluate(plot.x, sample);
    evaluate(plot.y, sample);
  }
  function trace(plot, state, color) {
    const [lo, hi] = plot.domain;
    let path = "",
      previous;
    const point = { ...state };
    // Fixed work budget. Break at undefined or out-of-bounds samples and
    // large jumps, so a pole doesn't become a false vertical line.
    for (let i = 0; i <= 160; i++) {
      point.u = lo + ((hi - lo) * i) / 160;
      const x = evaluate(plot.x, point),
        y = evaluate(plot.y, point);
      if (!between(x, -5, 5) || !between(y, -5, 5)) {
        previous = null;
        continue;
      }
      const joined =
        previous && Math.hypot(x - previous.x, y - previous.y) < 1.25;
      path +=
        (joined ? "L" : "M") + fmt(183 + 26 * x) + " " + fmt(171 - 26 * y);
      previous = { x, y };
    }
    return (
      '<path data-curve="" aria-hidden="true" fill="none" stroke="' +
      color +
      '" stroke-width="2" stroke-opacity=".76" d="' +
      path +
      '"/>'
    );
  }
  const format = (n) =>
    n === null
      ? "—"
      : Math.abs(n) >= 1e5 || (n !== 0 && Math.abs(n) < 0.005)
        ? n.toExponential(2)
        : fmt(n);
  function initial(data) {
    const { kind, x, y, length, angle, mesh, accent } = data;
    if (typeof accent !== "string" || !/^#[\da-f]{6}$/i.test(accent))
      throw Error("场景颜色错误");
    checkDrive(data);
    if (kind === "vector" && between(x, -5, 5) && between(y, -5, 5)) {
      const state = { kind, x, y };
      if (data.plot !== undefined) checkPlot(data.plot, state);
      if (data.paths !== undefined)
        dynamicPaths(data.paths, coordinates(state), {
          accent,
          ink: accent,
          muted: accent,
        });
      return state;
    }
    if (data.plot !== undefined || data.paths !== undefined)
      throw Error("参数曲线与路径仅适用于平面场景");
    if (
      kind !== "arm" ||
      !between(angle, -70, 120) ||
      !between(length, 0.1, 100)
    )
      throw Error("场景参数错误");
    if (mesh !== undefined) {
      const { vertices: v, faces: f } = mesh;
      if (
        !Array.isArray(v) ||
        !v.length ||
        v.length > 512 ||
        v.some(
          (p) =>
            !Array.isArray(p) ||
            p.length !== 3 ||
            p.some((x) => !between(x, -1, 1)),
        ) ||
        !Array.isArray(f) ||
        !f.length ||
        f.length > 384 ||
        f.some(
          (p) =>
            !Array.isArray(p) ||
            p.length < 3 ||
            p.length > 8 ||
            p.some((i) => !Number.isInteger(i) || !v[i]),
        )
      )
        throw Error("场景模型错误");
    }
    return { kind, length, angle, yaw: 28, pitch: 22, zoom: 1 };
  }
  function coordinates(s) {
    if (s.kind === "vector")
      return {
        ...s,
        magnitude: Math.hypot(s.x, s.y),
        angle: s.x || s.y ? Math.atan2(s.y, s.x) / rad : null,
      };
    return {
      ...s,
      x: s.length * Math.cos(s.angle * rad),
      y: s.length * Math.sin(s.angle * rad),
      z: 0,
    };
  }
  function values(s, data) {
    const v = coordinates(s);
    if (data.measure !== undefined) v.reading = calculate(data.measure, v);
    return v;
  }
  const reading = (v, m) =>
    m.symbol + " = " + format(v.reading) + (m.unit ? " " + m.unit : "");
  const describe = (v, m) =>
    (v.kind === "vector"
      ? "x = " +
        fmt(v.x) +
        "   y = " +
        fmt(v.y) +
        "   |v| = " +
        fmt(v.magnitude) +
        "   θ = " +
        (v.angle === null ? "—" : fmt(v.angle) + "°")
      : "θ = " +
        fmt(v.angle) +
        "°   x = " +
        fmt(v.x) +
        " m   y = " +
        fmt(v.y) +
        " m   视角 " +
        Math.round(v.yaw) +
        "° / " +
        Math.round(v.pitch) +
        "°") + (m ? "   " + reading(v, m) : "");
  function camera(s) {
    const cy = Math.cos(s.yaw * rad),
      sy = Math.sin(s.yaw * rad),
      cp = Math.cos(s.pitch * rad),
      sp = Math.sin(s.pitch * rad),
      k = s.zoom * 109;
    return {
      // Orthographic view and inverse picking on the z=0 joint plane.
      project: ([x, y, z]) => [
        183 + k * (cy * x + sy * z),
        171 - k * (sp * sy * x + cp * y - sp * cy * z),
        -cp * sy * x + sp * y + cp * cy * z,
      ],
      joint: ([u, v]) => {
        const x = (u - 183) / k / cy,
          y = ((171 - v) / k - sp * sy * x) / cp;
        return Math.atan2(y, x) / rad;
      },
    };
  }
  function svg(data, s) {
    const v = values(s, data),
      vector = v.kind === "vector",
      c = data.accent;
    const grid = "#d5e1e6",
      ink = "#192f43",
      muted = "#445e72";
    const line = (x, y, u, w, color = grid, width = 1, dash = "") =>
      '<line x1="' +
      fmt(x) +
      '" y1="' +
      fmt(y) +
      '" x2="' +
      fmt(u) +
      '" y2="' +
      fmt(w) +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '" stroke-dasharray="' +
      dash +
      '"/>';
    const label = (x, y, t, size = 15, color = ink, weight = 400) =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" font-size="' +
      size +
      '" fill="' +
      color +
      '" font-weight="' +
      weight +
      '">' +
      t +
      "</text>";
    const circle = (x, y, r, fill, stroke, extra = "") =>
      '<circle cx="' +
      fmt(x) +
      '" cy="' +
      fmt(y) +
      '" r="' +
      r +
      '" fill="' +
      fill +
      '" stroke="' +
      stroke +
      '" stroke-width="2" ' +
      extra +
      "/>";
    let canvas = "",
      caption = "",
      tip;
    if (vector) {
      tip = [183 + 26 * v.x, 171 - 26 * v.y];
      for (let i = -5; i <= 5; i++) {
        const x = 183 + i * 26,
          y = 171 - i * 26;
        canvas += line(x, 41, x, 301) + line(53, y, 313, y);
        if (i !== 0 && Math.abs(i) % 2 === 0)
          canvas +=
            label(x - 6, 321, i, 14, muted) + label(26, y + 5, i, 14, muted);
      }
      const [x, y] = tip;
      canvas +=
        line(38, 171, 330, 171, muted, 1.4) +
        line(183, 26, 183, 316, muted, 1.4) +
        label(335, 176, "x") +
        label(178, 20, "y") +
        (data.plot ? trace(data.plot, v, c) : "") +
        dynamicPaths(data.paths, coordinates(s), { accent: c, ink, muted }) +
        line(183, y, x, y, c, 1.7, "6 4") +
        line(x, y, x, 171, c, 1.7, "6 4") +
        line(183, 171, x, y, c, 4) +
        circle(183, 171, 4, ink, ink);
      caption =
        label(396, 60, "PLANE   /   2D", 16, muted, 600) +
        label(396, 109, "|v| = " + fmt(v.magnitude), 29, c, 600) +
        label(396, 148, "√(x² + y²)", 20) +
        line(396, 175, 607, 175) +
        label(396, 213, "x   " + fmt(v.x), 20) +
        label(506, 213, "y   " + fmt(v.y), 20) +
        label(
          396,
          261,
          "θ   " + (v.angle === null ? "—" : fmt(v.angle) + "°"),
          20,
        ) +
        label(396, 299, "θ = atan2(y, x)", 16, muted);
    } else {
      const { project } = camera(s);
      const a = s.angle * rad,
        cs = Math.cos(a),
        sn = Math.sin(a);
      const local = ([x, y, z]) => [cs * x - sn * y, sn * x + cs * y, z];
      tip = project(local([1, 0, 0]));
      const segment = (p, q, color, width, dash) =>
        line(
          ...project(p).slice(0, 2),
          ...project(q).slice(0, 2),
          color,
          width,
          dash,
        );
      const ground = -1.2;
      for (let i = -4; i <= 4; i++) {
        canvas +=
          segment([i / 4, ground, -1], [i / 4, ground, 1], grid) +
          segment([-1, ground, i / 4], [1, ground, i / 4], grid);
      }
      canvas +=
        segment([0, 0, 0], [1.18, 0, 0], muted, 1.3) +
        segment([0, 0, 0], [0, 1.18, 0], muted, 1.3) +
        segment([0, 0, 0], [0, 0, 1.1], muted, 1.3);
      for (const [t, p] of [
        ["x", [1.24, 0, 0]],
        ["y", [0, 1.24, 0]],
        ["z", [0, 0, 1.18]],
      ]) {
        const [x, y] = project(p);
        canvas += label(fmt(x), fmt(y), t, 16, muted, 600);
      }
      canvas +=
        segment([cs, 0, 0], [cs, sn, 0], c, 1.6, "5 4") +
        segment([0, sn, 0], [cs, sn, 0], c, 1.6, "5 4");
      const polygons = [];
      function object(vertices, faces, color, part) {
        const p = vertices.map(project);
        for (const f of faces) {
          const points = f.map((i) => p[i]);
          const [q, r, t] = points;
          const ux = r[0] - q[0],
            uy = r[1] - q[1],
            uz = (r[2] - q[2]) * 109 * s.zoom;
          const vx = t[0] - q[0],
            vy = t[1] - q[1],
            vz = (t[2] - q[2]) * 109 * s.zoom;
          const nx = uy * vz - vy * uz,
            ny = uz * vx - vz * ux,
            nz = ux * vy - vx * uy;
          const light = Math.abs(
            (nx * 0.22 + ny * 0.78 + nz * 0.45) / (Math.hypot(nx, ny, nz) || 1),
          );
          const fill =
            "#" +
            [1, 3, 5]
              .map((i) =>
                Math.round(
                  parseInt(color.slice(i, i + 2), 16) * 0.74 + light * 62,
                )
                  .toString(16)
                  .padStart(2, "0"),
              )
              .join("");
          const shape =
            '<polygon data-object="' +
            part +
            '" points="' +
            points.map(([x, y]) => fmt(x) + "," + fmt(y)).join(" ") +
            '" fill="' +
            fill +
            '" stroke="' +
            ink +
            '" stroke-width=".65"/>';
          polygons.push({
            depth: points.reduce((n, p) => n + p[2], 0) / points.length,
            shape,
          });
        }
      }
      const box = (x0, x1, dy, dz, color, part, transform = local) =>
        object(
          [-dz, dz].flatMap((z) =>
            [
              [x0, -dy, z],
              [x1, -dy, z],
              [x1, dy, z],
              [x0, dy, z],
            ].map(transform),
          ),
          [
            [0, 1, 2, 3],
            [4, 5, 6, 7],
            [0, 1, 5, 4],
            [1, 2, 6, 5],
            [2, 3, 7, 6],
            [3, 0, 4, 7],
          ],
          color,
          part,
        );
      // The fixed stand sits behind the z=0 plane. Only the link, tool and
      // hub rotate. The foot clears the lowest position of the tool.
      const offset =
        (dy, dz) =>
        ([x, y, z]) => [x, y + dy, z + dz];
      box(
        -0.35,
        0.35,
        0.055,
        0.27,
        "#9aaeba",
        "base",
        offset(ground + 0.055, -0.34),
      );
      box(-0.09, 0.09, 0.6, 0.09, "#8ba5b2", "base", offset(-0.5, -0.34));
      box(-0.12, 0.12, 0.12, 0.15, "#536d80", "base", offset(0, -0.13));
      box(-0.11, 0.11, 0.12, 0.13, "#647789", "base");
      box(0.06, 0.94, 0.085, 0.09, c, "arm");
      if (data.mesh)
        object(
          data.mesh.vertices.map(([x, y, z]) =>
            local([1 + x * 0.33, y * 0.33, z * 0.33]),
          ),
          data.mesh.faces,
          "#cf8b38",
          "tool",
        );
      else box(0.89, 1.1, 0.11, 0.12, "#ce8c46", "tool");
      canvas += polygons
        .sort((a, b) => a.depth - b.depth)
        .map((p) => p.shape)
        .join("");
      caption =
        label(396, 60, "JOINT   /   3D", 16, muted, 600) +
        label(396, 109, "θ = " + fmt(v.angle) + "°", 28, c, 600) +
        label(396, 148, "L = " + fmt(v.length) + " m", 20) +
        line(396, 175, 607, 175) +
        label(396, 207, "x = L cos θ", 16, muted) +
        label(396, 236, fmt(v.x) + " m", 23, ink, 600) +
        label(396, 274, "y = L sin θ", 16, muted) +
        label(396, 303, fmt(v.y) + " m", 23, ink, 600);
    }
    if (data.measure)
      caption += label(396, 329, reading(v, data.measure), 14, ink, 600);
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 644 342" width="644" height="342" style="width:100%;max-width:100%;height:auto;display:block" font-family="DejaVu Sans,sans-serif" role="img" aria-label="' +
      describe(v, data.measure) +
      '">' +
      '<rect width="644" height="342" rx="9" fill="#f6f9fb"/>' +
      '<rect width="365" height="342" fill="transparent" data-object="' +
      (vector ? "plane" : "camera") +
      '"/>' +
      '<g pointer-events="none">' +
      canvas +
      line(364, 26, 364, 316, grid) +
      caption +
      "</g>" +
      circle(tip[0], tip[1], vector ? 8 : 5, "#ffffff", c) +
      circle(
        tip[0],
        tip[1],
        18,
        "transparent",
        "transparent",
        'data-object="tip"',
      ) +
      "</svg>"
    );
  }
  return { initial, values, describe, svg, camera, clamp, format, driveAt };
}

export function validateSceneConfig(text, kind) {
  try {
    const data = JSON.parse(text);
    if (data.kind !== kind) throw Error();
    const kernel = sceneKernel();
    kernel.values(kernel.initial(data), data);
  } catch {
    fail("SCENE_INVALID", "运行时场景参数或模型数据无效", 422);
  }
}

export function sceneMarkup(
  spec,
  { interactive = false, accent = "#246882", assets = [] } = {},
) {
  const properties = sceneSchema.oneOf.find(
    (s) => s.properties.kind.const === spec?.kind,
  )?.properties;
  if (!properties) fail("SCENE_INVALID", "场景 kind 必须是 vector 或 arm", 422);
  whitelist(spec, Object.keys(properties));
  const data = { kind: spec.kind, accent: accent ?? "#246882" };
  for (const [key, r] of Object.entries(properties)) {
    if (r.type !== "number") continue;
    const n = spec[key] === undefined ? r.default : spec[key];
    if (!Number.isFinite(n) || n < r.minimum || n > r.maximum)
      fail(
        "SCENE_INVALID",
        key + " 必须在 " + r.minimum + " 到 " + r.maximum + " 之间",
        422,
      );
    data[key] = n;
  }
  if (spec.measure !== undefined) data.measure = spec.measure;
  if (spec.plot !== undefined) data.plot = spec.plot;
  if (spec.paths !== undefined) data.paths = spec.paths;
  if (spec.drive !== undefined) data.drive = spec.drive;
  if (spec.model !== undefined) {
    if (
      typeof spec.model !== "string" ||
      !new RegExp(properties.model.pattern).test(spec.model)
    )
      fail("SCENE_INVALID", "model 必须是项目内 OBJ 引用", 422);
    const asset = assets.find(
      (a) => a.reference === spec.model || "assets/" + a.name === spec.model,
    );
    if (!asset)
      fail("ASSET_MISSING", "场景模型不存在", 422, { asset: spec.model });
    data.mesh = objMesh(asset);
  }
  const kernel = sceneKernel();
  let svg;
  try {
    svg = kernel.svg(data, kernel.initial(data));
  } catch (e) {
    fail("SCENE_INVALID", e.message, 422, {
      field: /运动方程/.test(e.message)
        ? "data.drive"
        : /路径/.test(e.message)
          ? "data.paths"
          : spec.plot !== undefined
            ? "data.plot"
            : "data.measure",
    });
  }
  // Keep old sealed scene scripts byte-identical. Enlarge fine labels on paper only.
  if (!interactive) return svg.replace(/font-size="1[45]"/g, 'font-size="16"');
  const vector = spec.kind === "vector";
  const hint = vector
    ? "拖动圆点，或聚焦后用方向键移动。长度 |v| = √(x² + y²)。"
    : "端点坐标为 (L cos θ, L sin θ)。拖动臂杆或末端改变角度，拖动背景旋转视角。方向键调节关节，Shift + 方向键旋转视角，± 缩放。";
  return (
    '<div data-vn-scene="' +
    spec.kind +
    '" data-scene-config="' +
    escape(JSON.stringify(data)) +
    '" style="--scene-accent:' +
    data.accent +
    '">' +
    "<style>[data-vn-scene]{max-width:100%;break-inside:avoid;font:14px/1.6 system-ui,sans-serif;color:#26455b;background:#f6f9fb;border:1px solid #d5e1e6;border-radius:10px;overflow-wrap:anywhere}" +
    "[data-vn-scene] [data-object]{pointer-events:all;cursor:grab;touch-action:none}" +
    "[data-vn-scene] [data-object=plane]{pointer-events:none}" +
    "[data-vn-scene] [data-object=base]{pointer-events:none}" +
    "[data-vn-scene] [data-object]:active{cursor:grabbing}" +
    "[data-vn-scene] :focus-visible{outline:3px solid var(--scene-accent);outline-offset:-3px}" +
    "[data-selected=arm] [data-object=arm],[data-selected=tool] [data-object=tool],[data-selected=tip] [data-object=tip]{stroke:#dc6519;stroke-width:2}" +
    "[data-vn-scene] button{cursor:pointer;border:1px solid #bacbd4;border-radius:6px;padding:5px 12px;color:#173349;background:white;font:inherit;min-height:36px}" +
    "[data-vn-scene] output{display:flex;flex-wrap:wrap;gap:0 1em;font-variant-numeric:tabular-nums;font-weight:600}[data-vn-scene] output>span{white-space:nowrap}</style>" +
    '<div data-stage tabindex="0" role="group" aria-label="' +
    hint +
    '">' +
    svg +
    "</div>" +
    '<div style="padding:6px 16px 14px"><output>初始状态 · 交互未加载时可阅读上图</output><div style="margin:4px 0 9px">' +
    hint +
    "</div>" +
    (data.drive
      ? '<label style="display:flex;align-items:center;gap:10px">时间 <input type="range" data-clock min="0" max="' +
        data.drive.duration +
        '" step="any" value="0" style="min-width:0;flex:1"><span data-seconds>0.00 s</span></label>'
      : "") +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-play>演示</button><button type="button" data-reset>重置</button>' +
    (vector
      ? ""
      : '<button type="button" data-zoom="-1" aria-label="缩小">−</button><button type="button" data-zoom="1" aria-label="放大">+</button>') +
    "</div></div></div>"
  );
}

export function sceneValues(spec) {
  if(spec.kind==="composition")return compositionState(spec);
  const k = sceneKernel();
  const data = { accent: "#123456", x: 3, y: 4, angle: 35, length: 2, ...spec };
  return k.values(k.initial(data), data);
}
export const formatReading = sceneKernel().format;
function bootScenes(kernel) {
  const { initial, values, describe, svg, camera, clamp } = kernel;
  const roots = Array.from(document.querySelectorAll("[data-vn-scene]"));
  function mount(root) {
    const stage = root.querySelector("[data-stage]"),
      output = root.querySelector("output");
    const data = JSON.parse(root.dataset.sceneConfig);
    let s = initial(data),
      drag = null,
      raf = 0,
      play = false,
      visible = true,
      last = 0,
      elapsed = 0;
    const vector = s.kind === "vector";
    const events = new AbortController(),
      { signal } = events;
    const button = root.querySelector("[data-play]");
    const slider = root.querySelector("[data-clock]");
    const seconds = root.querySelector("[data-seconds]");
    const id = root.closest("figure")?.id;
    const bound = id
      ? Array.from(document.querySelectorAll("[data-vn-bind]")).filter(
          (el) => el.dataset.vnBind === id,
        )
      : [];
    const snapshot = () => ({
      ...values(s, data),
      playing: play,
      ...(data.drive ? { time: elapsed } : {}),
      selected: root.dataset.selected || null,
    });
    function notify() {
      const v = values(s, data);
      if (slider && seconds) {
        slider.value = String(elapsed);
        seconds.textContent = elapsed.toFixed(2) + " s";
      }
      const segments = describe(v, data.measure).split("   ");
      if (segments.length !== output.children.length) {
        output.replaceChildren(
          ...segments.map(() => document.createElement("span")),
        );
      }
      segments.forEach((value, index) => {
        output.children[index].textContent = value + " ";
      });
      for (const el of bound) {
        const n = v[el.dataset.field];
        if (n === null || Number.isFinite(n)) el.textContent = kernel.format(n);
      }
      root.dispatchEvent(
        new CustomEvent("vnote:state", { bubbles: true, detail: snapshot() }),
      );
    }
    function fit() {
      const image = stage.querySelector("svg");
      const narrow = stage.clientWidth > 0 && stage.clientWidth < 480;
      image.setAttribute("viewBox", narrow ? "0 0 365 342" : "0 0 644 342");
      image.setAttribute("width", narrow ? "365" : "644");
      image.style.overflow = "hidden";
    }
    function draw() {
      stage.innerHTML = svg(data, s);
      fit();
      notify();
    }
    function update(change) {
      const bounds = vector
        ? { x: [-5, 5], y: [-5, 5] }
        : {
            angle: [-70, 120],
            yaw: [-70, 70],
            pitch: [-38, 38],
            zoom: [0.55, 1.12],
          };
      for (const [key, [min, max]] of Object.entries(bounds)) {
        if (Number.isFinite(change[key])) s[key] = clamp(change[key], min, max);
      }
      draw();
    }
    function seek(t) {
      if (!data.drive || !Number.isFinite(t)) return false;
      const time = clamp(t, 0, data.drive.duration);
      let position;
      try {
        position = kernel.driveAt(data, time);
      } catch (error) {
        toggle(false);
        notify();
        output.append(
          document.createTextNode(
            " · " + time.toFixed(3) + " s " + error.message + "，已暂停。",
          ),
        );
        return false;
      }
      elapsed = time;
      update(position);
      return true;
    }
    slider?.addEventListener(
      "input",
      () => {
        toggle(false);
        seek(slider.valueAsNumber);
      },
      { signal },
    );
    function tick(t) {
      const dt = last ? Math.min(50, t - last) : 0;
      last = t;
      const next = elapsed + dt * 0.001;
      if (data.drive) {
        const { duration, repeat } = data.drive;
        if (!repeat && next >= duration) toggle(false);
        seek(repeat ? next % duration : next);
      } else {
        elapsed = next;
        if (vector)
          update({ x: 4 * Math.cos(elapsed), y: 4 * Math.sin(elapsed) });
        else update({ angle: 25 + 85 * Math.sin(elapsed) });
      }
      if (play && visible && !document.hidden && !signal.aborted)
        raf = requestAnimationFrame(tick);
    }
    function schedule() {
      cancelAnimationFrame(raf);
      last = 0;
      if (play && visible && !document.hidden && !signal.aborted)
        raf = requestAnimationFrame(tick);
    }
    function toggle(on) {
      play = on;
      if (on && data.drive && elapsed >= data.drive.duration) elapsed = 0;
      button.textContent = play ? "暂停" : "演示";
      schedule();
    }
    function reset() {
      toggle(false);
      elapsed = 0;
      s = initial(data);
      drag = null;
      delete root.dataset.selected;
      draw();
    }
    function local(e) {
      const m = stage.querySelector("svg").getScreenCTM();
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      return [p.x, p.y];
    }
    const pickable = (part) => ["tip", "arm", "tool", "camera"].includes(part);
    // Chromium may decide to pan after an SVG child has been redrawn. Keep
    // normal page scrolling everywhere except an actual draggable target.
    stage.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 1 && pickable(e.target.dataset.object))
          e.preventDefault();
      },
      { passive: false, signal },
    );
    stage.addEventListener(
      "pointerdown",
      (e) => {
        const part = e.target.dataset.object;
        if (drag || !e.isPrimary || e.button !== 0 || !pickable(part)) return;
        e.preventDefault();
        stage.focus({ preventScroll: true });
        toggle(false);
        const pt = local(e);
        drag = {
          id: e.pointerId,
          part,
          pt,
          origin: { ...s },
          angle: vector ? 0 : camera(s).joint(pt),
        };
        stage.setPointerCapture(e.pointerId);
        root.dataset.selected = part;
        notify();
      },
      { signal },
    );
    function dragTo(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const pt = local(e),
        dx = pt[0] - drag.pt[0],
        dy = pt[1] - drag.pt[1],
        o = drag.origin;
      if (vector) update({ x: o.x + dx / 26, y: o.y - dy / 26 });
      else if (drag.part === "camera")
        update({ yaw: o.yaw + dx * 0.48, pitch: o.pitch + dy * 0.48 });
      else {
        const angle = camera(o).joint(pt);
        const delta = ((angle - drag.angle + 540) % 360) - 180;
        drag.angle = angle;
        update({ angle: s.angle + delta });
      }
    }
    stage.addEventListener("pointermove", dragTo, { signal });
    // Touch devices may coalesce the last movement into pointerup.
    stage.addEventListener("pointerup", dragTo, { signal });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      stage.addEventListener(
        event,
        (e) => {
          if (drag?.id === e.pointerId) drag = null;
        },
        { signal },
      );
    stage.addEventListener(
      "keydown",
      (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const d = {
          ArrowRight: [1, 0],
          ArrowLeft: [-1, 0],
          ArrowDown: [0, -1],
          ArrowUp: [0, 1],
        }[e.key];
        if (e.key === "Home") {
          e.preventDefault();
          return reset();
        }
        if (!d && (vector || !["+", "-", "="].includes(e.key))) return;
        e.preventDefault();
        toggle(false);
        if (!d) update({ zoom: s.zoom + (e.key === "-" ? -0.1 : 0.1) });
        else if (vector) update({ x: s.x + d[0] * 0.25, y: s.y + d[1] * 0.25 });
        else if (e.shiftKey)
          update({ yaw: s.yaw + d[0] * 4, pitch: s.pitch + d[1] * 4 });
        else update({ angle: s.angle + (d[0] + d[1]) * 2 });
      },
      { signal },
    );
    root
      .querySelector("[data-reset]")
      .addEventListener("click", reset, { signal });
    button.addEventListener(
      "click",
      () => {
        toggle(!play);
        notify();
      },
      { signal },
    );
    for (const b of root.querySelectorAll("[data-zoom]"))
      b.addEventListener(
        "click",
        () => update({ zoom: s.zoom + Number(b.dataset.zoom) * 0.1 }),
        { signal },
      );
    const observer = window.IntersectionObserver
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          schedule();
        })
      : null;
    observer?.observe(root);
    const resize = window.ResizeObserver ? new ResizeObserver(fit) : null;
    resize?.observe(stage);
    document.addEventListener("visibilitychange", schedule, { signal });
    function dispose() {
      toggle(false);
      observer?.disconnect();
      resize?.disconnect();
      events.abort();
      drag = null;
      delete root.sceneController;
    }
    window.addEventListener(
      "pagehide",
      (e) => {
        if (!e.persisted) dispose();
      },
      { signal },
    );
    root.sceneController = Object.freeze({
      snapshot,
      reset,
      update,
      ...(data.drive
        ? {
            seek(t) {
              toggle(false);
              return seek(t);
            },
          }
        : {}),
      dispose,
      pause() {
        toggle(false);
        notify();
      },
      play() {
        toggle(true);
        notify();
      },
      subscribe(fn) {
        const listener = (e) => fn(e.detail);
        root.addEventListener("vnote:state", listener, { signal });
        return () => root.removeEventListener("vnote:state", listener);
      },
    });
    draw();
  }
  // The HTML already contains the static projection. Defer creation of
  // observers and input handlers for distant scenes until the reader nears them.
  function activate(root) {
    if (root.sceneController) return;
    try {
      mount(root);
    } catch {
      root.insertAdjacentText("afterend", "场景数据异常，交互已停用。");
    }
  }
  const pending = new Set(roots.slice(0, 24));
  const loader = window.IntersectionObserver
    ? new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            loader.unobserve(target);
            pending.delete(target);
            activate(target);
          }
          if (!pending.size) loader.disconnect();
        },
        { rootMargin: "480px" },
      )
    : null;
  for (const root of pending) {
    const box = root.getBoundingClientRect();
    if (!loader || (box.top < innerHeight + 480 && box.bottom > -480)) {
      activate(root);
      pending.delete(root);
    } else {
      loader.observe(root);
      root.addEventListener("focusin", () => activate(root), { once: true });
    }
  }
  window.addEventListener("pagehide", (e) => {
    if (!e.persisted) loader?.disconnect();
  });
}
export const sceneRuntime =
  "(" + bootScenes.toString() + ")((" + sceneKernel.toString() + ")());";
