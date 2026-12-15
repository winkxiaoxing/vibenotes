// Visual style, numeric model and authored content are independent.
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clamp = (x, a, b) => Math.max(a, Math.min(b, Number.isFinite(+x) ? +x : a));
const fixed = (n, precision = 2) => Number(n.toFixed(precision));
const crop = (value, length) => {
  const characters = Array.from(value || "");
  return characters.length <= length ? value : characters.slice(0, length - 1).join("") + "…";
};
const labels = ["对象 A", "对象 B", "对象 C", "对象 D"];
const palettes = {
  storyboard: ["#f8edd7", "#30241f", "#a63025", "#b54230", "#357e79", "#b37929", "#72509c", "#5f793b"],
  assembly: ["#0a263e", "#dcf1ff", "#79e5de", "#59c6d1", "#b29cff", "#f7af6f", "#64a5f7", "#b4d584"],
  conveyor: ["#f0f4e9", "#1c3334", "#176e65", "#3b9f89", "#dc8c3d", "#517bb0", "#b1647d", "#72a44c"],
  geartrain: ["#171a24", "#fbebd4", "#ffd074", "#e0a861", "#6caebf", "#c77d90", "#879aca", "#eac87d"],
  transport: ["#170f35", "#efe6ff", "#cb9aff", "#ba8cff", "#4ecbff", "#fb94b3", "#7ff3bf", "#fee38c"],
  wavebench: ["#082928", "#d4f8e9", "#58f2ae", "#76cefb", "#ff9bc4", "#f8d976", "#c6a5ff", "#71d6a7"],
  graph: ["#eef0fa", "#232648", "#46359d", "#6451c9", "#d06756", "#287f86", "#ab588c", "#526dad"],
  orbit: ["#1b2137", "#eff1ff", "#a7d5ff", "#66b5e4", "#f28c69", "#b097f6", "#75ccb6", "#f1c673"],
};
const kinds = [
  ["storyboard", "手绘状态与分镜", "纸张与彩墨", "speed", "推进速度", .25, 2, .05, 1, "×", "用节点和分支讲解步骤、判断与反馈。"],
  ["assembly", "蓝图分层与拆解", "工程蓝图", "explode", "展开距离", 0, 1, .01, .65, "", "沿装配轴展开部件，追踪引线和装配顺序。"],
  ["conveyor", "微缩工站与队列", "微缩工场", "interval", "输入间隔", .4, 4, .1, 1.2, "s", "对比可替换工站的服务时间，观察排队、生产和吞吐。"],
  ["geartrain", "机械传动与耦合", "金属传动台", "speed", "输入转速", .2, 2, .05, 1, "rad/s", "观察齿轮啮合方向和实际角速度比。"],
  ["transport", "粒子路径与传输", "荧光流场", "speed", "传输速度", .2, 2, .05, 1, "×", "用分流、汇流、连线和移动轨迹表达传输。"],
  ["wavebench", "科学波场与叠加", "示波器", "frequency", "基频", .4, 3, .05, 1, "Hz", "比较不同分量、合成波形和固定游标处的读数。"],
  ["graph", "关系网络与聚焦", "双色关系图", "speed", "聚焦速度", .25, 2, .05, 1, "×", "切换焦点，辨认直接邻居、关系和权重。"],
  ["orbit", "空间结构与环绕", "彩色空间模型", "explode", "层间距离", 0, 1, .01, .45, "", "拖动观察空间结构，用颜色和透视辨认局部。"],
];
const limits = {
  conveyor: "确定性串行工站，缓冲不设上限。读数按填入的服务时长计算。",
  geartrain: "外啮合刚性齿轮，角速度与齿数成反比。模型省略载荷与损耗。",
  wavebench: "按整数倍频叠加正弦分量。各分量使用填入的幅值。",
  transport: "每条连接显示独立的流动方向，轨迹用于表达关系。",
};
export const styleScenes = kinds.map(([id, name, visual, key, label, min, max, step, value, unit, description]) => {
  const [background, text, accent] = palettes[id];
  return {
    id, name, visual, style: id, category: "可填充的视觉样式", description,
    colors: { background, text, accent },
    parameter: { key, label, min, max, step, value, unit },
    limit: limits[id] || "部件、标签与关系可替换，图形用于说明结构。",
    content: {
      title: name, subtitle: "", unit: "",
      items: labels.map((label, i) => ({
        id: String(i), label, value: id === "geartrain" ? [18, 30, 24, 20][i] : [1.5, 2.2, 1.1, 1.7][i],
        detail: "", shape: i % 2 ? "cylinder" : "box",
      })),
      links: [{ from: "0", to: "1" }, { from: "1", to: "2" }, { from: "2", to: "3" }],
    },
  };
});
const models = new Map(styleScenes.map((scene) => [scene.id, scene]));
export const styleIds = new Set(models.keys());

export function styleContent(kind, input = {}) {
  const base = models.get(kind).content;
  const items = (Array.isArray(input.items) && input.items.length ? input.items : base.items).slice(0, 8).map((item, i) => ({
    id: String(item.id ?? i).slice(0, 40),
    label: String(item.label ?? labels[i % 4]).slice(0, 36),
    detail: String(item.detail ?? "").slice(0, 70),
    value: kind === "geartrain" ? Math.round(clamp(item.value ?? 24, 8, 80)) : clamp(item.value ?? 1, .1, 120),
    shape: ["box", "cylinder", "plate"].includes(item.shape) ? item.shape : "box",
    color: /^#[0-9a-f]{6}$/i.test(item.color) ? item.color : undefined,
  }));
  const ids = new Set(items.map((item) => item.id));
  const links = (Array.isArray(input.links) ? input.links : items.slice(1).map(({ id }, i) => ({
    from: items[i].id, to: id,
  }))).slice(0, 24).filter((edge) => ids.has(String(edge.from)) && ids.has(String(edge.to))).map((edge) => ({
    from: String(edge.from), to: String(edge.to), label: String(edge.label ?? "").slice(0, 24),
  }));
  return { ...base, ...input, items, links };
}

export function serialQueue(time, interval, durations) {
  const ends = durations.map(() => 0), jobs = [];
  for (let j = 0; j < Math.min(400, Math.floor(time / interval) + 1); j++) {
    let at = j * interval;
    const stages = durations.map((duration, i) => {
      const start = Math.max(at, ends[i]);
      at = start + duration;
      ends[i] = at;
      return { start, end: at };
    });
    jobs.push({ arrival: j * interval, stages, done: at <= time });
  }
  const queues = durations.map((_, i) => jobs.filter((job) =>
    (i ? job.stages[i - 1].end : job.arrival) <= time && job.stages[i].start > time).length);
  return { jobs, completed: jobs.filter((job) => job.done).length, queues };
}

function blend(a, b, alpha) {
  return "#" + [1, 3, 5].map((i) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * alpha + parseInt(b.slice(i, i + 2), 16) * (1 - alpha))
      .toString(16).padStart(2, "0")).join("");
}
const shade = (color, alpha) => blend(color, "#141821", alpha);
const light = (color, alpha) => blend(color, "#ffffff", alpha);
const rect = (x, y, w, h, color, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" ${extra}/>`;
const path = (d, stroke, width = 1, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const disk = (x, y, r, fill, extra = "") => `<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(r)}" fill="${fill}" ${extra}/>`;
const polygon = (points, fill, extra = "") =>
  `<polygon points="${points.map(([x, y]) => fixed(x) + "," + fixed(y)).join(" ")}" fill="${fill}" ${extra}/>`;
const text = (x, y, value, color, size = 14, extra = "") =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" ${extra}>${esc(value)}</text>`;
const mid = 'text-anchor="middle"';
const bold = 'font-weight="720"';
const hit = (i, inner) => `<g data-vn-part="${i}">${inner}</g>`;
const pace = (time, speed, count, focus) =>
  Number.isInteger(focus) && focus >= 0 && focus < count ? focus : Math.floor(time * speed) % count;

function colorsFor(kind, options) {
  const [background, text, accent, ...series] = palettes[kind];
  const overrides = options.theme || {};
  const pick = (key, fallback) => /^#[0-9a-f]{6}$/i.test(overrides[key]) ? overrides[key] : fallback;
  const bg = pick("background", background), ink = pick("text", text), key = pick("accent", accent);
  return {
    bg, ink, key, muted: blend(ink, bg, .67), rule: blend(ink, bg, .21),
    series: overrides.accent ? [key, ...series.slice(1)] : series,
  };
}
function grid(x, y, w, h, step, color) {
  let lines = "";
  for (let i = x; i <= x + w; i += step) lines += `M${i} ${y}v${h}`;
  for (let i = y; i <= y + h; i += step) lines += `M${x} ${i}h${w}`;
  return path(lines, color, .6);
}
function cable(a, b, arc = 0) {
  const [x1, y1] = a, [x2, y2] = b;
  const x = (x1 + x2) / 2, bend = x1 === x2 ? 76 : 0;
  const p = [x + bend, y1 + arc], q = [x + bend, y2 + arc];
  return {
    d: `M${x1} ${y1}C${p.join(" ")},${q.join(" ")},${x2} ${y2}`,
    at(t) {
      const u = 1 - t;
      return [0, 1].map((axis) => u ** 3 * a[axis] + 3 * u * u * t * p[axis] + 3 * u * t * t * q[axis] + t ** 3 * b[axis]);
    },
  };
}
const edgesFor = (data) => {
  const indices = new Map(data.items.map((item, i) => [item.id, i]));
  return data.links.map(({ from, to, label }) => ({ from: indices.get(from), to: indices.get(to), label }));
};

function storyboard(time, options, data, c) {
  const { items } = data, n = items.length, stage = pace(time, options.speed, n, options.focus);
  const columns = n <= 5 ? n : Math.ceil(n / 2);
  const points = items.map((_, i) => {
    if (n <= 5) return [n === 1 ? 450 : 112 + i * (676 / (n - 1)), i % 2 ? 292 : 212];
    return [126 + (i < columns ? i : n - i - 1) * (654 / (columns - 1)), i < columns ? 190 : 320];
  });
  let body = grid(34, 122, 832, 261, 21, blend(c.key, c.bg, .18));
  const progress = (time * options.speed) % 1;
  for (const edge of edgesFor(data)) {
    const curve = cable(points[edge.from], points[edge.to], -42);
    const active = edge.from === stage;
    body += path(curve.d, active ? c.key : c.muted, 2, 'stroke-dasharray="3 5"');
    if (active) {
      const [x, y] = curve.at(progress);
      body += path(curve.d, c.key, 4, `pathLength="100" stroke-dasharray="${progress * 100} 100" stroke-linecap="round"`);
      body += disk(x, y, 8, c.key, `stroke="${c.bg}" stroke-width="3"`);
    }
    if (edge.label && (active || n < 5)) {
      const [x, y] = curve.at(.5);
      body += text(x, y - 6, crop(edge.label, 10), c.ink, 12, mid);
    }
  }
  items.forEach((item, i) => {
    const [x, y] = points[i], color = item.color || c.series[i % c.series.length], active = i === stage;
    const outline = `M${x - 67} ${y - 39}q70 -8 133 -1l4 75q-64 7 -138 -1Z`;
    body += hit(i, `<path d="${outline}" transform="translate(3 6)" fill="${blend(c.ink, c.bg, .22)}"/>` +
      `<path d="${outline}" fill="${blend(color, c.bg, active ? .26 : .09)}" stroke="${color}" stroke-width="${active ? 3 : 1.5}"/>` +
      path(`M${x - 53} ${y - 18}h106`, color, 2) +
      text(x - 51, y - 24, String(i + 1).padStart(2, "0"), c.ink, 12, bold) +
      text(x, y + 9, crop(item.label, 11), c.ink, 17, mid + " " + bold));
  });
  return { body, status: items[stage].label, detail: items[stage].detail };
}

function solidFaces(item, width, length, thickness, z) {
  const height = z + thickness;
  const shape = item.shape === "cylinder"
    ? Array.from({ length: 20 }, (_, i) => [Math.cos(i * Math.PI / 10) * width, Math.sin(i * Math.PI / 10) * length])
    : [[-width, -length], [width, -length], [width, length], [-width, length]];
  const top = shape.map(([x, y]) => [x, y, height]), base = shape.map(([x, y]) => [x, y, z]);
  return [
    ...shape.map((_, i) => {
      const j = (i + 1) % shape.length;
      return { points: [base[i], base[j], top[j], top[i]], shade: .46 + .40 * (1 + Math.sin((i / shape.length) * Math.PI * 2 + .8)) / 2 };
    }),
    { points: base, shade: .52 }, { points: top, shade: 1.15 },
  ];
}

function spatial(kind, time, options, data, c) {
  const orbit = kind === "orbit", { items } = data;
  const focus = Number.isInteger(options.focus) ? options.focus : -1;
  const yaw = Number.isFinite(options.yaw) ? clamp(options.yaw, -Math.PI * 2, Math.PI * 2) : orbit ? -.6 + time * .68 : -.56 + .15 * Math.sin(time * .9);
  const pitch = Number.isFinite(options.pitch) ? clamp(options.pitch, .12, 1.15) : orbit ? .48 : .60;
  const cos = Math.cos(yaw), sin = Math.sin(yaw), down = Math.sin(pitch), up = Math.cos(pitch);
  const amount = options.explode * (orbit ? 1 : .52 + .48 * Math.sin(time * 1.45) ** 2);
  const gap = Math.min(21 + amount * 42, 214 / Math.max(1, items.length - 1));
  const rawProject = (x, y, z) => {
    const u = x * cos - y * sin, v = x * sin + y * cos;
    const depth = v * up + z * down, perspective = orbit ? 560 / (660 - depth) : 1;
    return [312 + u * perspective, (orbit ? 317 : 333) + (v * down - z * up) * perspective, depth];
  };
  const ground = [[-158, -108, -7], [158, -108, -7], [158, 108, -7], [-158, 108, -7]];
  const bounds = [-130, 130].flatMap((x) => [-76, 76].flatMap((y) =>
    [0, Math.max(32, (items.length - 1) * gap + 35)].map((z) => rawProject(x, y, z)[1])));
  if (orbit) bounds.push(...ground.map((point) => rawProject(...point)[1]));
  const low = Math.min(...bounds), high = Math.max(...bounds), fit = Math.min(1, 274 / (high - low));
  const shift = clamp(258 * (1 - fit), 118 - low * fit, 397 - high * fit);
  const project = (...point) => {
    const [x, y, depth] = rawProject(...point);
    return [312 + (x - 312) * fit, y * fit + shift, depth];
  };
  const max = Math.max(...items.map((item) => item.value));
  let body = "";
  if (orbit) {
    const floor = ground.map((point) => project(...point));
    body += polygon(floor, blend(c.ink, c.bg, .07), `stroke="${c.rule}"`);
    for (let x = -120; x <= 120; x += 30) {
      const a = project(x, -108, -7), b = project(x, 108, -7);
      body += path(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, c.rule, .7);
    }
    for (let y = -81; y <= 81; y += 27) {
      const a = project(-158, y, -7), b = project(158, y, -7);
      body += path(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, c.rule, .7);
    }
    const [sx, sy] = project(0, 0, -4);
    body += `<ellipse cx="${sx}" cy="${sy}" rx="${94 * fit}" ry="${31 * fit}" fill="#090d17" opacity=".34"/>`;
  } else {
    body += grid(33, 120, 527, 256, 18, c.rule);
    const a = project(0, 0, -17), b = project(0, 0, 251);
    body += path(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, c.key, 2, 'stroke-dasharray="7 5"');
  }
  const faces = [], leaders = [];
  items.forEach((item, i) => {
    const color = item.color || c.series[i % c.series.length];
    const halfWidth = 66 + 65 * item.value / max, halfLength = 42 + 34 * item.value / max;
    const thickness = item.shape === "plate" ? 7 : 18 + 9 * item.value / max;
    const z = i * gap + (i === focus ? Math.min(9, 6 * amount) : 0);
    for (const face of solidFaces(item, halfWidth, halfLength, thickness, z)) {
      const points = face.points.map((point) => project(...point));
      faces.push({ i, points, depth: points.reduce((total, pt) => total + pt[2], 0) / points.length,
        fill: face.shade > 1 ? light(color, .75) : shade(color, face.shade), color });
    }
    const itemPoint = project(halfWidth, -halfLength, z + thickness);
    leaders.push({ item, i, color, point: itemPoint, y: 129 + (items.length - i - 1) * Math.min(45, 247 / Math.max(1, items.length - 1)) });
  });
  faces.sort((a, b) => a.depth - b.depth);
  for (const { i, points, fill, color } of faces) {
    const stroke = focus === i ? "#fff3cc" : orbit ? shade(color, .84) : light(color, .75);
    body += hit(i, polygon(points, orbit ? fill : blend(fill, c.bg, .76),
      `stroke="${stroke}" stroke-width="${focus === i ? 1.65 : .72}"`));
  }
  for (const { item, i, color, point: [x, y], y: labelY } of leaders) {
    const active = i === focus;
    if (!orbit || active) body += path(`M${x} ${y}L560 ${labelY}H600`, color, active ? 2 : 1, 'stroke-linecap="round"') + disk(x, y, 3, color);
    body += hit(i, rect(608, labelY - 14, 258, 27, blend(active ? color : c.ink, c.bg, active ? .20 : .075), 'rx="3"') +
      rect(608, labelY - 14, 4, 27, color) +
      text(622, labelY + 5, String(i + 1).padStart(2, "0"), color, 12, bold) +
      text(650, labelY + 5, crop(item.label, 14), c.ink, 15, bold));
  }
  const item = items[focus];
  const angle = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
  return { body, status: item?.label || (orbit ? `方位 ${fixed(angle, 0)}°` : `展开 ${fixed(amount * 100, 0)}%`),
    detail: item?.detail || (orbit ? `俯角 ${fixed(pitch * 180 / Math.PI, 0)}° · ${items.length} 个部件` : `${items.length} 个部件 · 沿引线追踪层次`) };
}

function conveyor(time, options, data, c) {
  const { items } = data, n = items.length, weight = 806 / n, times = items.map((item) => item.value);
  const state = serialQueue(time, options.interval, times);
  const focus = Number.isInteger(options.focus) ? options.focus : times.indexOf(Math.max(...times));
  let body = polygon([[36, 279], [837, 279], [865, 322], [64, 322]], blend(c.ink, c.bg, .16)) +
    polygon([[36, 262], [837, 262], [865, 304], [64, 304]], shade(c.series[0], .47)) +
    polygon([[64, 304], [865, 304], [865, 313], [64, 313]], shade(c.series[0], .27)) +
    path("M50 282H850", "#d4e9dd", 1.7, `stroke-dasharray="8 12" stroke-dashoffset="${fixed(-time * 28 % 20)}"`);
  const active = new Set();
  for (const job of state.jobs.filter((job) => !job.done).slice(0, 42)) {
    const i = job.stages.findIndex((stage) => stage.end > time), stage = job.stages[i];
    const phase = clamp((time - stage.start) / (stage.end - stage.start), 0, 1);
    if (time >= stage.start) active.add(i);
    const x = 50 + weight * (i + .14 + .72 * phase);
    const color = c.series[(i + 2) % c.series.length];
    body += polygon([[x, 271], [x + 15, 271], [x + 21, 282], [x + 6, 282]], light(color, .72)) +
      polygon([[x + 6, 282], [x + 21, 282], [x + 21, 293], [x + 6, 293]], color);
  }
  items.forEach((item, i) => {
    const x = 52 + i * weight, w = Math.min(weight - 18, 142), y = 151 + (i % 2) * 12;
    const color = item.color || c.series[i % c.series.length];
    body += hit(i,
      polygon([[x, y], [x + w, y], [x + w + 15, y - 16], [x + 15, y - 16]], light(color, .60)) +
      polygon([[x + w, y], [x + w + 15, y - 16], [x + w + 15, 239], [x + w, 255]], shade(color, .68)) +
      rect(x, y, w, 255 - y, blend(color, c.bg, .30), `stroke="${i === focus ? c.key : c.rule}" stroke-width="${i === focus ? 2 : 1}"`) +
      disk(x + 12, y + 14, 4.5, active.has(i) ? "#327e38" : c.muted) +
      text(x + 10, y + 37, crop(item.label, n > 5 ? 6 : 9), c.ink, n > 5 ? 13 : 16, bold) +
      text(x + 10, y + 63, fixed(item.value) + " s", c.ink, 19, bold) +
      text(x + 3, 351, "等待 " + state.queues[i], c.ink, 13));
    for (let j = 0; j < Math.min(state.queues[i], 6); j++)
      body += rect(x + 4 + j * 8, 368, 6, 9, color, 'rx="1"');
  });
  return { body, status: `完成 ${state.completed} · ${fixed(state.completed / Math.max(time, .1) * 60, 1)} /min`,
    detail: items[focus] ? items[focus].label + (items[focus].detail ? " · " + items[focus].detail : "") : "" };
}

const teethPaths = new Map();
function toothOutline(count) {
  if (!teethPaths.has(count)) {
    let outline = "";
    for (let k = 0; k < count * 4; k++) {
      const a = k * Math.PI * 2 / (count * 4), r = k % 4 < 2 ? 1 : .88;
      outline += (k ? "L" : "M") + fixed(r * Math.cos(a), 5) + " " + fixed(r * Math.sin(a), 5);
    }
    teethPaths.set(count, outline + "Z");
  }
  return teethPaths.get(count);
}
function geartrain(time, options, data, c) {
  const { items } = data, counts = items.map((item) => item.value), sum = counts.reduce((a, b) => a + b, 0);
  const unit = Math.min(380 / sum, 109 / Math.max(...counts));
  const focus = Number.isInteger(options.focus) && items[options.focus] ? options.focus : Math.floor(time * .6) % items.length;
  const cy = 241, width = sum * unit * 1.86;
  let x = (900 - width) / 2, body = rect(34, 122, 832, 247, blend(c.ink, c.bg, .048), `rx="10" stroke="${c.rule}"`);
  body += path("M60 241H840", c.rule, 1, 'stroke-dasharray="12 8"');
  items.forEach((item, i) => {
    const z = counts[i], radius = z * unit, speed = options.speed * (counts[0] / z) * (i % 2 ? -1 : 1);
    const angle = (time * speed * 180 / Math.PI + (i % 2 ? 180 / z : 0)) % 360;
    const color = item.color || c.series[i % c.series.length], active = i === focus;
    x += radius * .93;
    let diskBody = `<path d="${toothOutline(z)}" fill="${color}" stroke="${light(color, .80)}" stroke-width=".025"/>` +
      disk(0, 0, .73, shade(color, .80)) + disk(0, 0, .57, light(color, .82)) +
      disk(0, 0, .45, shade(color, .61)) + rect(-.033, -.74, .066, .54, c.ink) +
      disk(0, 0, .18, c.bg, `stroke="${light(color, .6)}" stroke-width=".05"`);
    // Geometry inside the normalized gear is authored at unit radius.
    body += hit(i, disk(x, cy + 5, radius, "#10131d", 'opacity=".72"') +
      (active ? disk(x, cy, radius + 7, "none", `stroke="${c.key}" opacity=".6" stroke-dasharray="4 4"`) : "") +
      `<g transform="translate(${fixed(x)} ${cy}) scale(${fixed(radius, 5)}) rotate(${fixed(angle)})">${diskBody}</g>` +
      path(`M${x} ${cy + radius + 3}V365`, c.rule, 1) +
      text(x, i % 2 ? 393 : 382, crop(item.label, items.length > 5 ? 5 : 9), c.ink, 13, mid));
    x += radius * .93;
  });
  const selected = items[focus], omega = options.speed * counts[0] / counts[focus] * (focus % 2 ? -1 : 1);
  return { body, status: `${selected.label} · ${selected.value} 齿 · ${fixed(omega)} rad/s`,
    detail: selected.detail || `输入 ${fixed(options.speed)} rad/s · ${omega < 0 ? "反向" : "同向"}` };
}

function transport(time, options, data, c) {
  const { items } = data, n = items.length, active = pace(time, options.speed * .65, n, options.focus);
  const points = items.map((_, i) => [n === 1 ? 450 : 100 + 700 * i / Math.max(1, n - 1), [252, 170, 328, 238][i % 4]]);
  let body = grid(38, 120, 823, 267, 24, blend(c.key, c.bg, .16));
  edgesFor(data).forEach((edge, k) => {
    const curve = cable(points[edge.from], points[edge.to], (k % 3 - 1) * 54);
    const color = items[edge.from].color || c.series[k % c.series.length];
    const focus = active === edge.from || active === edge.to;
    body += path(curve.d, color, focus ? 12 : 7, 'opacity=".13" stroke-linecap="round"') +
      path(curve.d, color, focus ? 2.9 : 1.25, `opacity="${focus ? .86 : .49}"`);
    for (let i = 0; i < 3; i++) {
      const phase = (time * options.speed * .5 + i / 3 + k * .13) % 1;
      const [x, y] = curve.at(phase), [tx, ty] = curve.at(Math.max(0, phase - .055));
      body += path(`M${tx} ${ty}L${x} ${y}`, color, focus ? 4 : 2, 'opacity=".56" stroke-linecap="round"') +
        disk(x, y, focus ? 5 : 3, light(color, .65));
    }
    if (edge.label && focus) {
      const [x, y] = curve.at(.52);
      body += text(x, y - 10, crop(edge.label, 10), c.ink, 12, mid);
    }
  });
  items.forEach((item, i) => {
    const [x, y] = points[i], color = item.color || c.series[i % c.series.length];
    const ring = i === active ? 25 + 4 * Math.sin(time * 5) : 17;
    body += hit(i, disk(x, y, ring, c.bg, `stroke="${color}" stroke-width="2"`) +
      disk(x, y, 7, color) + text(x, y + 43, crop(item.label, n > 6 ? 7 : 10), c.ink, 15, mid + " " + bold));
  });
  return { body, status: items[active].label, detail: items[active].detail };
}

function wavebench(time, options, data, c) {
  const { items } = data, frequency = options.frequency, x0 = 46, width = 584, centre = 253;
  const max = Math.max(1, items.reduce((sum, item) => sum + item.value, 0)), factor = 105 / max;
  const wave = (item, i, t) => item.value * Math.sin(2 * Math.PI * frequency * ((i + 1) * t - time));
  const sum = (t) => items.reduce((total, item, i) => total + wave(item, i, t), 0);
  let body = rect(x0, 122, width, 260, blend(c.ink, c.bg, .025), `rx="5" stroke="${c.rule}"`) +
    grid(x0, 123, width, 259, 26, c.rule) + path(`M${x0} ${centre}h${width}`, c.muted, 1, 'stroke-dasharray="4 4"');
  const trace = (formula, color, w) => {
    let d = "";
    for (let i = 0; i <= 128; i++) d += `${i ? "L" : "M"}${fixed(x0 + i * width / 128)} ${fixed(centre - formula(i / 128) * factor)}`;
    return path(d, color, w, 'stroke-linejoin="round" stroke-linecap="round"');
  };
  items.forEach((item, i) => {
    const color = item.color || c.series[i % c.series.length];
    body += trace((x) => wave(item, i, x), color, i === options.focus ? 3 : 1.25);
    const y = 145 + i * 28;
    body += hit(i, rect(650, y - 15, 218, 23, blend(c.ink, c.bg, .06), 'rx="4"') + disk(660, y - 3, 4, color) +
      text(671, y, crop(item.label, 12), c.ink, 13) +
      text(856, y, fixed(wave(item, i, .62)).toFixed(2), color, 13, 'text-anchor="end"'));
  });
  body += trace(sum, c.key, 3.3);
  const probe = x0 + .62 * width;
  body += path(`M${probe} 123V382`, c.ink, 1, 'stroke-dasharray="4 4"') +
    disk(probe, centre - sum(.62) * factor, 6, c.key, `stroke="${c.bg}" stroke-width="2"`);
  return { body, status: `合成值 ${fixed(sum(.62)).toFixed(2)} ${data.unit || ""}`,
    detail: items[options.focus]?.detail || `基频 ${fixed(frequency)} Hz · ${items.length} 个分量` };
}

function graph(time, options, data, c) {
  const { items } = data, n = items.length, active = pace(time, options.speed * .77, n, options.focus);
  const points = items.map((_, i) => {
    const a = 2 * Math.PI * (i - active) / n - Math.PI / 2;
    return [i === active ? 315 : 315 + 213 * Math.cos(a), i === active ? 249 : 251 + 100 * Math.sin(a)];
  });
  let body = `<ellipse cx="315" cy="249" rx="255" ry="124" fill="${blend(c.key, c.bg, .07)}" stroke="${c.rule}"/>`;
  const connected = new Set();
  for (const edge of edgesFor(data)) {
    const curve = cable(points[edge.from], points[edge.to], 10);
    const focus = edge.from === active || edge.to === active;
    if (focus) connected.add(edge.from === active ? edge.to : edge.from);
    body += path(curve.d, focus ? c.key : c.rule, focus ? 3.5 : 1.1, focus ? "" : 'stroke-dasharray="4 4"');
    if (focus) {
      const [x, y] = curve.at((time * .7) % 1);
      body += disk(x, y, 4, c.series[1]);
      if (edge.label && n < 7) {
        const [mx, my] = curve.at(.52);
        body += text(mx, my - 10, crop(edge.label, 9), c.ink, 11, mid);
      }
    }
  }
  items.forEach((item, i) => {
    const [x, y] = points[i], color = item.color || c.series[i % c.series.length], focus = i === active;
    const r = focus ? 39 : connected.has(i) ? 24 : 16;
    body += hit(i, disk(x, y, r + (focus ? 9 + 3 * Math.sin(time * 4) : 4), blend(color, c.bg, .23)) +
      disk(x, y, r, color) + disk(x, y, r * .25, "#fff9ee") +
      text(x, y + r + 19, crop(item.label, 10), c.ink, focus ? 17 : 13, mid + " " + bold));
  });
  const item = items[active];
  body += rect(616, 133, 253, 238, blend(c.key, c.bg, .10), 'rx="12"') +
    text(640, 165, "当前节点", c.key, 12, bold) +
    text(640, 203, crop(item.label, 12), c.ink, 23, bold) +
    text(640, 232, `权重 ${fixed(item.value)} ${data.unit || ""}`, c.ink, 15) +
    text(640, 265, "直接相连", c.key, 12, bold);
  [...connected].slice(0, 6).forEach((index, i) => {
    const x = 640 + (i % 2) * 109, y = 288 + Math.floor(i / 2) * 23;
    body += text(x, y, crop(items[index].label, 8), c.ink, 12);
  });
  return { body, status: item.label, detail: item.detail || `${connected.size} 个直接连接` };
}

export function styleSceneSVG(kind, time, options) {
  const data = styleContent(kind, options.content), c = colorsFor(kind, options);
  const model = models.get(kind);
  const renderer = { storyboard, conveyor, geartrain, transport, wavebench, graph }[kind];
  const { body, status, detail } = renderer
    ? renderer(time, options, data, c) : spatial(kind, time, options, data, c);
  const backdrop = rect(0, 0, 900, 470, c.bg) +
    polygon([[430, 470], [900, 92], [900, 470]], blend(c.key, c.bg, .055));
  const header = rect(32, 29, 5, 64, c.key, 'rx="1"') +
    text(50, 55, crop(data.title, 35), c.ink, 30, bold) +
    text(50, 85, crop(data.subtitle, 57), c.muted, 15) +
    text(865, 41, model.visual, c.muted, 13, 'text-anchor="end"') +
    path("M33 105H867", c.rule);
  const footer = rect(32, 412, 836, 35, blend(c.ink, c.bg, .085), 'rx="4"') +
    text(48, 435, crop(status, 38), c.ink, 15, bold) +
    text(853, 435, crop(detail, 32), c.muted, 13, 'text-anchor="end"');
  const size = options.publication ? 'width="720" height="376"' : 'width="900" height="470"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 470" ${size} role="img" aria-label="${esc(data.title)}" font-family="Noto Sans CJK SC,sans-serif"><g data-vn-motion-background="">${backdrop}${header}</g><g data-vn-motion-frame="">${body}${footer}</g></svg>`;
}
