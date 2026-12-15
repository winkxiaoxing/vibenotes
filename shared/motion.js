// Anatomy geometry: MIT, Ryan (2026). Pinned provenance and license: third_party/anatomy/.
import { slabOf, cylinder, iso } from "../third_party/anatomy/iso-kit.mjs";
import { labScenes, drawLabScene } from "./motion-lab.js";
import { researchScenes, drawResearchScene } from "./motion-research.js";
import { styleScenes, styleIds, styleSceneSVG, styleContent } from "./motion-styles.js";
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const clamp = (x, a, b) =>
  Math.max(a, Math.min(b, Number.isFinite(+x) ? +x : a));
const fixed = (x) => (Math.round(x * 10) / 10).toFixed(1);
const blend = (a, b, w) =>
  "#" +
  [0, 2, 4]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i + 1, i + 3), 16) * w +
          parseInt(b.slice(i + 1, i + 3), 16) * (1 - w),
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const backdropCache = new Map();
export const scenes = [
  {
    id: "handflow",
    name: "手绘过程讲解",
    tag: "SKETCH / STATE",
    description: "用清晰的状态切换讲解流程与反馈。",
    style: "sketch",
    parameter: {
      key: "speed",
      label: "播放速度",
      min: 0.4,
      max: 2,
      step: 0.1,
      value: 1,
      unit: "×",
    },
    limit: "确定性状态演示；请将节点文案换成实际流程。",
  },
  {
    id: "exploded",
    name: "等距机械拆解",
    tag: "MECHANISM / EXPLODED",
    description: "沿轴拆解外壳、转子与端盖，展示装配关系。",
    style: "mineral",
    parameter: {
      key: "explode",
      label: "拆解距离",
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.65,
      unit: "",
    },
    limit: "参数化几何示意，不是制造图纸或受力验证。",
  },
  {
    id: "factory",
    name: "微缩工厂流水线",
    tag: "FACTORY / DISCRETE EVENT",
    description: "从实际排队事件观察工序瓶颈与生产节拍。",
    style: "mineral",
    parameter: {
      key: "interval",
      label: "投料间隔",
      min: 0.4,
      max: 2.4,
      step: 0.1,
      value: 1.2,
      unit: "s",
    },
    snapshotTime: 8.2,
    limit: "单件、无限缓冲、确定性服务时间的教学模型，非实测产能。",
  },
  {
    id: "crank",
    name: "曲柄连杆运动学",
    tag: "MACHINE / KINEMATICS",
    description: "观察旋转如何转为往复运动，改变连杆长度。",
    style: "blueprint",
    parameter: {
      key: "length",
      label: "连杆长度",
      min: 2.2,
      max: 4.2,
      step: 0.1,
      value: 3,
      unit: "r",
    },
    limit: "刚性、无摩擦的平面机构；未模拟热力学、载荷或材料。",
  },
  {
    id: "blueprint",
    name: "蓝图数据流",
    tag: "BLUEPRINT / DATA FLOW",
    description: "沿节点和连线跟踪输入、处理、校验与输出。",
    style: "blueprint",
    parameter: {
      key: "speed",
      label: "事件速度",
      min: 0.4,
      max: 2,
      step: 0.1,
      value: 1,
      unit: "×",
    },
    limit: "确定性演示事件，应用到项目时应替换为真实步骤。",
  },
  {
    id: "layers",
    name: "等距系统分层",
    tag: "ANATOMY / SYSTEM LAYERS",
    description: "按层展开界面、编排与持久化之间的关系。",
    style: "mineral",
    parameter: {
      key: "explode",
      label: "层间距离",
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.6,
      unit: "",
    },
    limit: "展示架构与依赖关系；不是三维 CAD。几何来自 Anatomy MIT 绘图库。",
  },
  {
    id: "spring",
    name: "阻尼振子实验",
    tag: "LAB / DAMPED OSCILLATOR",
    description: "改变阻尼，实时查看位移、速度与机械能变化。",
    style: "lab",
    parameter: {
      key: "damping",
      label: "阻尼系数 c",
      min: 0,
      max: 3,
      step: 0.1,
      value: 0.7,
      unit: "N·s/m",
    },
    limit: "解析解：m=1 kg，k=9 N/m，x₀=1 m，v₀=0。无外力，线性弹簧。",
  },
  ...labScenes,
  ...researchScenes,
  ...styleScenes,
];
const sceneById = new Map(scenes.map((scene) => [scene.id, scene]));
const researchIds = new Set(researchScenes.map((scene) => scene.id));
const discreteFrames = {
  rayfield: (t) => Math.floor(t * 5),
  stereo: (t) => Math.floor(t / 1.3),
  optimizer: (t) => Math.floor(t * 9),
  attention: (t) => Math.floor(t / 1.1),
  sampling: (t) => Math.floor(t * 6),
  homography: (t) => Math.floor(t / 1.15),
  mask: (t) => Math.floor(t * 0.9),
  backprop: (t) => Math.floor(t * 2.7),
  filter: (t) => Math.floor(t * 10),
  phase: (t) => Math.floor(t * 19),
};
const defaultLabels = {
  handflow: ["提出问题", "建立模型", "验证假设", "记录结论"],
  blueprint: ["INPUT", "TRANSFORM", "VALIDATE", "OUTPUT"],
  exploded: ["基座", "转子", "中壳", "端盖"],
  layers: ["持久化", "任务编排", "文档界面"],
  factory: ["成形", "装配", "检测"],
};
export function sceneLabels(kind, labels) {
  const base = defaultLabels[kind] || [];
  if (!Array.isArray(labels)) return base;
  return base.map((label, i) => {
    const value = labels[i];
    if (typeof value !== "string" || !value.trim()) return label;
    // Keep callouts within their allocated width, including CJK labels.
    return Array.from(value.trim()).slice(0, 8).join("");
  });
}
export function springState(t, c = 0.7) {
  const m = 1,
    k = 9,
    A = 1,
    alpha = c / (2 * m),
    omega = Math.sqrt(k / m - alpha * alpha),
    e = Math.exp(-alpha * t),
    x = A * e * (Math.cos(omega * t) + (alpha / omega) * Math.sin(omega * t)),
    v = ((-A * e * (k / m)) / omega) * Math.sin(omega * t);
  return { x, v, energy: 0.5 * m * v * v + 0.5 * k * x * x };
}
export function crankState(t, length = 3) {
  const angle = t * 1.5,
    r = 1,
    L = clamp(length, 2.2, 4.2),
    pin = { x: r * Math.cos(angle), y: r * Math.sin(angle) },
    slider = pin.x + Math.sqrt(L * L - pin.y * pin.y);
  return { angle, pin, slider, length: L };
}
const defaultDurations = [1.5, 2.2, 1.1];
export function factoryState(t, interval = 1.2, processTimes) {
  t = clamp(t, 0, 3600);
  interval = clamp(interval, 0.4, 2.4);
  const durations = defaultDurations.map((duration, i) =>
      Number.isFinite(processTimes?.[i])
        ? clamp(processTimes[i], 0.25, 8)
        : duration,
    ),
    ends = [0, 0, 0],
    jobs = [];
  for (let i = 0; i < Math.min(1000, Math.floor(t / interval) + 1); i++) {
    let at = i * interval;
    const stages = [];
    for (let j = 0; j < 3; j++) {
      const start = Math.max(at, ends[j]),
        end = start + durations[j];
      stages.push({ start, end });
      at = end;
      ends[j] = end;
    }
    jobs.push({
      id: i,
      arrival: i * interval,
      stages,
      done: stages[2].end <= t,
    });
  }
  const completed = jobs.filter((j) => j.done).length;
  return {
    durations,
    jobs,
    completed,
    throughput: t > 0 ? (completed / t) * 60 : 0,
    queues: durations.map(
      (_, i) =>
        jobs.filter(
          (j) =>
            j.arrival <= t &&
            (i === 0 || j.stages[i - 1].end <= t) &&
            j.stages[i].start > t,
        ).length,
    ),
    active: durations.map(
      (_, i) =>
        jobs.find((j) => j.stages[i].start <= t && j.stages[i].end > t)?.id ??
        null,
    ),
  };
}
const rect = (x, y, w, h, fill, stroke = "none", r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const line = (x1, y1, x2, y2, color, width = 1, dash = "") =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
const text = (x, y, value, color = "#273d48", size = 15, extra = "") =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" ${extra}>${esc(value)}</text>`;
const circle = (x, y, r, fill, stroke = "none", w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
function solid(paths, fill, stroke = "#657b81") {
  return `<g>${`<path d="${paths.fill}" fill="${fill}"/>`}${paths.shades.map((d, i) => (d ? `<path d="${d}" fill="#0a2530" opacity="${0.08 + i * 0.065}"/>` : "")).join("")}<path d="${paths.top}" fill="#ffffff" opacity=".25"/><path d="${paths.outline}" fill="none" stroke="${stroke}" stroke-width="1.3"/><path d="${paths.crease}" fill="none" stroke="${stroke}" opacity=".4" stroke-width=".8"/></g>`;
}
export function sceneSVG(kind, time = 0, options = {}) {
  const meta = sceneById.get(kind);
  if (!meta) throw new Error("Unknown motion scene");
  const o = { ...options },
    param = meta.parameter,
    key = param.key;
  o[key] = clamp(o[key] ?? param.value, param.min, param.max);
  time = clamp(time, 0, 3600);
  if (styleIds.has(kind)) return styleSceneSVG(kind, time, o);
  const custom = o.theme || {},
    pick = (key, fallback) =>
      /^#[a-f0-9]{6}$/i.test(custom[key] || "") ? custom[key] : fallback;
  const blue = meta.style === "blueprint",
    colors = meta.colors || {},
    bg = pick(
      "background",
      colors.background ||
        (blue ? "#102b41" : meta.style === "sketch" ? "#fffaf0" : "#f5f7f5"),
    ),
    ink = pick("text", colors.text || (blue ? "#d9ebf4" : "#28454b")),
    muted = custom.text
      ? blend(ink, bg, 0.7)
      : colors.muted || (blue ? "#88a9be" : "#728785"),
    accent = pick(
      "accent",
      colors.accent ||
        (blue ? "#7fd3d0" : meta.style === "sketch" ? "#c46e43" : "#287e78"),
    ),
    rule = custom.text
      ? blend(ink, bg, 0.18)
      : colors.rule || (blue ? "#294b62" : "#d9e2dd");
  const labels = sceneLabels(kind, o.labels),
    panel = blend(ink, bg, 0.055),
    wash = blend(accent, bg, 0.17),
    cacheKey = bg + rule;
  let backdrop = backdropCache.get(cacheKey);
  if (!backdrop) {
    backdrop = rect(0, 0, 900, 470, bg);
    let dots = "";
    for (let y = 86; y < 418; y += 32)
      for (let x = 38; x < 875; x += 32) dots += `M${x} ${y}h.01`;
    backdrop += `<path d="${dots}" fill="none" stroke="${rule}" stroke-width="1.4" stroke-linecap="round"/>`;
    if (backdropCache.size >= 16)
      backdropCache.delete(backdropCache.keys().next().value);
    backdropCache.set(cacheKey, backdrop);
  }
  let body = "",
    readout = "",
    t = time;
  body += text(
    38,
    37,
    meta.tag,
    muted,
    11,
    'font-weight="700" letter-spacing="2"',
  );
  if (kind === "handflow" || kind === "blueprint") {
    const active = Math.floor((t * o.speed) / 1.25) % 4,
      names = labels,
      sketch = kind === "handflow";
    body += text(
      42,
      90,
      sketch ? "手绘过程讲解" : "事件传递路径",
      ink,
      29,
      'font-weight="700"',
    );
    for (let i = 0; i < 4; i++) {
      const x = 42 + i * 216,
        y = sketch ? (i % 2 === 0 ? 146 : 205) : 167;
      if (i < 3) {
        const nx = x + 216,
          ny = sketch ? ((i + 1) % 2 === 0 ? 146 : 205) : y,
          connector = i === active ? accent : blend(ink, bg, 0.42);
        body += `<path d="M${x + 166} ${y + 50} C${x + 189} ${y + 50},${nx - 26} ${ny + 50},${nx - 8} ${ny + 50}m-6 -5l6 5-6 5" fill="none" stroke="${connector}" stroke-width="2" stroke-linecap="round"/>`;
        const q = ((t * o.speed) / 1.25) % 1;
        if (i === active && i < 3)
          body += circle(
            x + 165 + q * 42,
            y + 50 + (ny - y) * (q * q * (3 - 2 * q)),
            5,
            accent,
          );
      }
      body += rect(
        x,
        y,
        165,
        112,
        i === active ? wash : panel,
        i === active ? accent : rule,
        sketch ? 12 : 2,
      );
      if (sketch)
        body += `<path d="M${x + 7} ${y + 107}Q${x + 83} ${y + 118} ${x + 158} ${y + 105}" fill="none" stroke="${ink}" opacity=".35"/>`;
      body +=
        text(x + 15, y + 27, "0" + (i + 1), muted, 13) +
        text(
          x + 82,
          y + 66,
          names[i],
          ink,
          names[i].length > 8 ? 14 : 19,
          'text-anchor="middle" font-weight="650"',
        );
    }
    if (!sketch) {
      body += line(42, 346, 853, 346, rule, 1);
      for (let i = 0; i < 4; i++) {
        const x = 42 + i * 216;
        body += rect(
          x,
          344,
          i === active ? 165 : 24,
          4,
          i === active ? accent : rule,
        );
        body += text(
          x,
          374,
          i < active ? "已通过" : i === active ? "当前事件" : "等待",
          i === active ? ink : muted,
          13,
        );
      }
    }
    readout = `阶段 ${active + 1} / 4  ·  ${names[active]}`;
  } else if (kind === "exploded" || kind === "layers") {
    const explode = o.explode,
      layered = kind === "layers",
      projection = {
        origin: [388, 309],
        scale: 3.85,
        azimuth: 42 + Math.sin(t * 0.38) * 10,
        elevation: 27,
      };
    const colors = custom.accent
      ? [
          blend(accent, bg, 0.28),
          blend(accent, bg, 0.66),
          blend(accent, bg, 0.47),
          blend(ink, bg, 0.21),
        ]
      : ["#c3d5d0", "#6f9f9c", "#d8b67e", "#dbe8e2"];
    const axis0 = iso([0, 0, -4], projection),
      axis1 = iso([0, 0, 56], projection);
    body += line(...axis0, ...axis1, accent, 1.2, "5 5");
    body += solid(
      slabOf({ x: -31, y: -23, w: 62, d: 46, r: 4 }, -5, 3, projection),
      custom.accent ? blend(accent, bg, 0.13) : "#e0e8e2",
      blend(ink, bg, 0.58),
    );
    const parts = labels.length,
      callouts = [];
    for (let i = 0; i < parts; i++) {
      const z = i * ((layered ? 4 : 6) + explode * 9),
        shape = layered
          ? slabOf(
              { x: -23, y: -17, w: 46, d: 34, r: 2 },
              z,
              2.5,
              projection,
              4,
              0.3,
            )
          : i === 1
            ? cylinder(0, 0, 13, z, 5, projection, 24, 0.4)
            : slabOf(
                { x: -18, y: -14, w: 36, d: 28, r: 4 },
                z,
                4,
                projection,
                5,
                0.45,
              );
      body += solid(shape, colors[i], blend(ink, bg, 0.67));
      if (!layered) {
        if (i === 1)
          body += solid(
            cylinder(0, 0, 4.4, z + 5, 4, projection, 20, 0.3),
            colors[3],
            blend(ink, bg, 0.67),
          );
        else if (i === 2 || i === 3)
          body += solid(
            cylinder(0, 0, i === 2 ? 10 : 6, z + 4, 0.05, projection, 20),
            blend(ink, bg, 0.15),
            blend(ink, bg, 0.67),
          );
        for (const [x, y] of i === 1
          ? []
          : [
              [-13, -9],
              [13, -9],
              [13, 9],
              [-13, 9],
            ]) {
          const point = iso([x, y, z + 4.4], projection);
          body += circle(...point, 2.9, blend(ink, bg, 0.59));
        }
      } else {
        const a = iso([-13, -8, z + 2.52], projection),
          b = iso([13, -8, z + 2.52], projection);
        body += line(...a, ...b, blend(ink, bg, 0.66), 1.3);
      }
      const point = iso(
          [i === 1 && !layered ? 12 : 19, -6, z + 2.5],
          projection,
        ),
        row = parts - 1 - i;
      callouts.push({ point, row, color: colors[i], label: labels[i] });
    }
    for (const {
      point: [px, py],
      row,
      color,
      label,
    } of callouts) {
      const yy = 128 + row * (layered ? 91 : 61);
      body += `<path d="M${px} ${py}H${540 + row * 12}L620 ${yy}H654" fill="none" stroke="${muted}" stroke-width="1.2" opacity=".85"/>`;
      body +=
        circle(px, py, 3, accent) +
        rect(666, yy - 13, 5, 18, color) +
        text(687, yy + 3, label, ink, 19, 'font-weight="650"');
    }
    body += text(
      38,
      95,
      layered ? "系统结构分层" : "轴向装配关系",
      ink,
      27,
      'font-weight="650"',
    );
    readout = `展开 ${Math.round(explode * 100)}%  ·  等距投影 / 参数化几何`;
  } else if (kind === "factory") {
    const state = factoryState(t % 32, o.interval, o.durations),
      projection = {
        origin: [420, 282],
        scale: 3.1,
        azimuth: 45,
        elevation: 28,
      };
    body += solid(
      slabOf({ x: -55, y: -30, w: 110, d: 60, r: 4 }, -3, 3, projection),
      custom.accent ? blend(accent, bg, 0.14) : "#e3e9e2",
    );
    const railA = iso([-49, 19, 1], projection),
      railB = iso([43, 19, 1], projection);
    body +=
      line(...railA, ...railB, blend(ink, bg, 0.36), 8) +
      line(...railA, ...railB, bg, 1, "5 5");
    const annotations = [];
    for (let i = 0; i < 3; i++) {
      const x = -40 + i * 30,
        active = state.active[i] !== null;
      body += solid(
        slabOf({ x, y: -10, w: 22, d: 24, r: 1 }, 0, 15, projection),
        active ? blend(accent, bg, 0.53) : blend(ink, bg, 0.21),
      );
      body += solid(
        slabOf({ x: x + 3, y: -6, w: 16, d: 16, r: 1 }, 15, 3, projection),
        active ? blend(accent, bg, 0.7) : blend(ink, bg, 0.1),
      );
      const p = iso([x + 12, 5, 22], projection);
      annotations.push(
        text(
          p[0],
          p[1] - 12,
          `${labels[i]} ${fixed(state.durations[i])}s`,
          ink,
          15,
          'text-anchor="middle"',
        ),
      );
      const q = iso([x + 10, 19, 0], projection);
      annotations.push(
        rect(q[0] - 32, q[1] + 14, 64, 24, panel, rule, 3) +
          text(
            q[0],
            q[1] + 31,
            "队列 " + state.queues[i],
            ink,
            13,
            'text-anchor="middle"',
          ),
      );
    }
    for (const job of state.jobs.filter((j) => !j.done)) {
      const stage = job.stages.findIndex(
        (s) => s.start <= t % 32 && s.end > t % 32,
      );
      if (stage < 0) continue;
      const s = job.stages[stage],
        f = ((t % 32) - s.start) / (s.end - s.start),
        pos = iso([-40 + stage * 30 + f * 20, 19, 5], projection);
      body += rect(pos[0] - 5, pos[1] - 5, 10, 10, accent, "#245e59", 2);
    }
    body += annotations.join("");
    body += text(38, 94, "工序与在制队列", ink, 27, 'font-weight="650"');
    readout = `完成 ${state.completed} 件  ·  模型平均 ${fixed(state.throughput)} 件/分  ·  t=${fixed(t % 32)}s`;
  } else if (kind === "crank") {
    const s = crankState(t, o.length),
      cx = 220,
      cy = 245,
      r = 78,
      px = cx + s.pin.x * r,
      py = cy - s.pin.y * r,
      sx = cx + s.slider * r;
    body +=
      rect(150, cy - 50, 625, 100, panel, rule, 8) +
      line(170, cy, 795, cy, muted, 1, "4 5");
    body += circle(cx, cy, r, wash, accent, 2) + circle(cx, cy, 7, accent);
    body +=
      line(cx, cy, px, py, accent, 11) +
      line(
        px,
        py,
        sx,
        cy,
        blue && !custom.accent ? "#d9b882" : blend(ink, bg, 0.56),
        15,
      );
    body +=
      rect(sx - 31, cy - 38, 62, 76, wash, accent, 4) +
      circle(px, py, 8, bg, accent, 3) +
      circle(sx, cy, 7, bg, accent, 3);
    body += text(44, 100, "旋转与往复", ink, 27, 'font-weight="650"');
    body +=
      line(cx, 376, cx + r * 2, 376, muted, 1) +
      text(cx + r, 401, "冲程 = 2r", muted, 13, 'text-anchor="middle"');
    readout = `θ=${Math.round(((s.angle * 180) / Math.PI) % 360)}°  ·  x/r=${fixed(s.slider)}  ·  L/r=${fixed(s.length)}`;
  } else if (kind === "spring") {
    const c = o.damping,
      s = springState(t % 14, c),
      x = 230 + s.x * 85;
    body += text(38, 93, "位移与能量衰减", ink, 27, 'font-weight="650"');
    body += rect(48, 127, 15, 161, blend(ink, bg, 0.18));
    let d = "M63 205L85 205";
    for (let i = 0; i < 16; i++)
      d += `L${85 + ((x - 105) * i) / 15} ${205 + (i % 2 ? 13 : -13)}`;
    d += `L${x} 205`;
    body += `<path d="${d}" fill="none" stroke="${accent}" stroke-width="3"/>`;
    body +=
      rect(x, 172, 66, 66, wash, accent, 2) +
      line(62, 241, 370, 241, rule, 2) +
      text(x + 33, 212, "1 kg", ink, 15, 'text-anchor="middle"');
    body += text(
      465,
      122,
      "DISPLACEMENT / m",
      muted,
      11,
      'letter-spacing="1.5"',
    );
    body +=
      line(465, 240, 855, 240, rule, 1) + line(465, 130, 465, 350, rule, 1);
    let curve = "";
    for (let i = 0; i <= 240; i++) {
      const at = (i / 240) * 14,
        v = springState(at, c);
      curve += `${i ? "L" : "M"}${465 + (i / 240) * 390} ${240 - v.x * 92}`;
    }
    body +=
      `<path d="${curve}" fill="none" stroke="${accent}" stroke-width="2"/>` +
      circle(465 + ((t % 14) / 14) * 390, 240 - s.x * 92, 5, "#bd7954");
    body +=
      text(465, 376, "0", muted, 11) +
      text(855, 376, "14 s", muted, 11, 'text-anchor="end"');
    readout = `x=${fixed(s.x)} m  ·  v=${fixed(s.v)} m/s  ·  E=${s.energy.toFixed(2)} J  ·  c=${fixed(c)}`;
  } else {
    const draw = researchIds.has(kind) ? drawResearchScene : drawLabScene;
    const lab = draw(
      kind,
      t,
      o,
      { bg, ink, muted, accent, rule, wash },
      { rect, line, text, circle, blend },
    );
    body += lab.body;
    readout = lab.readout;
  }
  body +=
    line(38, 430, 862, 430, rule, 1) +
    text(38, 454, readout, muted, 15) +
    text(862, 454, "教学示例", muted, 12, 'text-anchor="end"');
  if (options.publication) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="18 48 864 419" width="720" height="349" role="img" aria-label="${esc(meta.name)}" font-family="Noto Sans CJK SC,sans-serif">${rect(18, 48, 864, 419, bg)}${body}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 470" width="900" height="470" role="img" aria-label="${esc(meta.name)}" style="font-family:'${custom.font === "Noto Serif CJK SC" ? "Noto Serif CJK SC" : "Noto Sans CJK SC"}',sans-serif"><g data-vn-motion-background="">${backdrop}</g><g data-vn-motion-frame="">${body}</g></svg>`;
}
export function createStage(host, kind) {
  let frameNode, themeKey, content, lastState;
  const marker = '<g data-vn-motion-frame="">';
  const step = discreteFrames[kind];
  return (time, options = {}) => {
    if (step) {
      const state = JSON.stringify([step(clamp(time, 0, 3600)), options]);
      if (state === lastState && frameNode?.isConnected) return;
      lastState = state;
    }
    const source = sceneSVG(kind, time, options),
      activeTheme = JSON.stringify(options.theme ?? null);
    if (frameNode?.isConnected && activeTheme === themeKey && content === options.content) {
      frameNode.innerHTML = source.slice(
        source.indexOf(marker) + marker.length,
        source.lastIndexOf("</g></svg>"),
      );
    } else {
      host.innerHTML = source;
      frameNode = host.querySelector("[data-vn-motion-frame]");
      themeKey = activeTheme;
      content = options.content;
    }
  };
}

export function bindStyleInteractions(view, kind, state, update) {
  if (!styleIds.has(kind)) return () => {};
  const spatial = kind === "assembly" || kind === "orbit";
  const controller = new AbortController(), signal = controller.signal;
  let drag, moved = false;
  const camera = () => {
    const { yaw, pitch, time } = state();
    return {
      yaw: yaw ?? (kind === "orbit" ? -.6 + time * .68 : -.56 + .15 * Math.sin(time * .9)),
      pitch: pitch ?? (kind === "orbit" ? .48 : .60),
    };
  };
  const turn = (yaw, pitch) => update({ yaw: ((yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), pitch: clamp(pitch, .12, 1.15) });
  view.classList.add("vn-motion-pickable");
  view.addEventListener("click", (event) => {
    const part = event.target.closest("[data-vn-part]");
    if (!moved && part) update({ focus: Number(part.dataset.vnPart) });
  }, { signal });
  if (spatial) {
    view.classList.add("vn-motion-camera");
    view.tabIndex = 0;
    view.setAttribute("aria-label", "拖动或使用方向键旋转视角");
    view.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      moved = false;
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId, ...camera() };
    }, { signal });
    view.addEventListener("pointermove", (event) => {
      if (drag?.id !== event.pointerId || !event.buttons) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      view.setPointerCapture(event.pointerId);
      turn(drag.yaw + dx * .012, drag.pitch + dy * .006);
    }, { signal });
    view.addEventListener("pointerup", () => { drag = null; }, { signal });
    view.addEventListener("pointercancel", () => { drag = null; moved = false; }, { signal });
    view.addEventListener("keydown", (event) => {
      const move = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[event.key];
      if (!move) return;
      event.preventDefault();
      const { yaw, pitch } = camera();
      turn(yaw + move[0], pitch + move[1]);
    }, { signal });
  }
  return () => controller.abort();
}
function templateTheme(host) {
  const style = getComputedStyle(host),
    read = (key) => style.getPropertyValue(key).trim();
  return {
    background: read("--bg"),
    text: read("--ink"),
    accent: read("--accent"),
    font: style.fontFamily.includes("Noto Serif")
      ? "Noto Serif CJK SC"
      : undefined,
  };
}
export function mount(target, kind, options = {}) {
  const host =
      typeof target === "string" ? document.querySelector(target) : target,
    meta = sceneById.get(kind);
  if (!host || !meta) throw new Error("Motion target or scene unavailable");
  host.vnMotion?.dispose();
  host.replaceChildren();
  host.classList.add("vn-motion");
  const view = document.createElement("div"),
    controls = document.createElement("div"),
    param = meta.parameter,
    advanced = styleIds.has(kind),
    duration = clamp(options.duration ?? (kind === "conveyor" ? 12 : 8), 1, 60);
  controls.className = "vn-motion-controls";
  controls.innerHTML = `<button type="button" data-action="play">暂停</button><button type="button" data-action="reset">复位</button><label>${esc(param.label)} <input aria-label="${esc(param.label)}" type="range" min="${param.min}" max="${param.max}" step="${param.step}" value="${options[param.key] ?? param.value}"></label><output></output>`;
  const note = document.createElement("p");
  note.className = "vn-motion-note";
  note.textContent = meta.limit;
  host.append(view, controls);
  let seek, focus, clock, focusedDetail, focusItems = [];
  if (advanced) {
    const timeline = document.createElement("div");
    timeline.className = "vn-motion-timeline";
    timeline.innerHTML = `<label>时间轴 <input aria-label="时间轴" type="range" min="0" max="${duration}" step=".02"></label><output></output><button type="button">单步</button><select aria-label="聚焦条目"></select>`;
    seek = timeline.querySelector("input");
    clock = timeline.querySelector("output");
    focus = timeline.querySelector("select");
    focusedDetail = document.createElement("p");
    focusedDetail.className = "vn-motion-focus-detail";
    focusedDetail.hidden = true;
    host.append(timeline, focusedDetail);
    timeline.querySelector("button").onclick = () => { time = Math.min(time + .2, duration); setPlaying(false); };
    seek.oninput = () => { time = Number(seek.value); setPlaying(false); };
    focus.onchange = () => inspect({ focus: focus.value === "auto" ? undefined : Number(focus.value) });
  }
  host.append(note);
  let time = options.time ?? meta.snapshotTime ?? 1.6,
    playing =
      options.autoplay !== false &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
    visible = false,
    last = 0,
    raf = 0,
    disposed = false;
  const values = {
      ...options,
      theme:
        window.VibeNotesTheme ||
        (options.theme === "document" ? templateTheme(host) : options.theme),
      [param.key]: clamp(
        options[param.key] ?? param.value,
        param.min,
        param.max,
      ),
    },
    slider = controls.querySelector("input"),
    out = controls.querySelector("output"),
    play = controls.querySelector('[data-action="play"]');
  const choices = () => {
    if (!focus) return;
    focusItems = styleContent(kind, values.content).items;
    focus.replaceChildren(new Option("自动跟随", "auto"), ...focusItems.map((item, i) => new Option(item.label, String(i))));
  };
  choices();
  const paint = createStage(view, kind);
  const draw = () => {
    paint(time, values);
    out.value =
      Number(values[param.key]).toFixed(param.step < 0.1 ? 2 : 1) +
      " " +
      param.unit;
    play.textContent = playing ? "暂停" : "播放";
    host.dataset.time = fixed(time);
    if (seek) {
      seek.value = String(time);
      clock.value = time.toFixed(2) + " s";
      focus.value = values.focus ?? "auto";
      const item = focusItems[values.focus];
      focusedDetail.hidden = !item?.detail;
      if (item?.detail && focusedDetail.textContent !== `${item.label} · ${item.detail}`)
        focusedDetail.textContent = `${item.label} · ${item.detail}`;
    }
  };
  const inspect = (parameters) => {
    Object.assign(values, parameters);
    setPlaying(false);
  };
  const unbind = bindStyleInteractions(view, kind, () => ({ ...values, time }), inspect);
  const frame = (stamp) => {
    raf = 0;
    if (disposed) return;
    if (!host.isConnected) {
      api.dispose();
      return;
    }
    if (playing && visible && !document.hidden) {
      if (last && stamp - last >= 32) {
        time += Math.min((stamp - last) / 1000, 0.08);
        if (advanced) time %= duration;
        last = stamp;
        draw();
      } else if (!last) last = stamp;
    } else last = 0;
    schedule();
  };
  function schedule() {
    if (!disposed && playing && visible && !document.hidden && !raf)
      raf = requestAnimationFrame(frame);
  }
  function setPlaying(value) {
    playing = value;
    last = 0;
    if (!value && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    draw();
    schedule();
  }
  play.onclick = () => {
    if (!playing && advanced) values.focus = undefined;
    setPlaying(!playing);
  };
  controls.querySelector('[data-action="reset"]').onclick = () => {
    time = 0;
    last = 0;
    if (advanced) Object.assign(values, { focus: undefined, yaw: undefined, pitch: undefined });
    draw();
  };
  slider.oninput = () => {
    values[param.key] = +slider.value;
    draw();
  };
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    last = 0;
    schedule();
  });
  observer.observe(host);
  const themeChanged = (e) => {
    values.theme = e.detail;
    draw();
  };
  window.addEventListener("vibenotes:theme", themeChanged);
  const visibilityChanged = () => {
    last = 0;
    schedule();
  };
  document.addEventListener("visibilitychange", visibilityChanged);
  const api = {
    get time() {
      return time;
    },
    get values() {
      return { ...values };
    },
    configure(parameters) {
      Object.assign(values, parameters);
      values[param.key] = clamp(values[param.key], param.min, param.max);
      slider.value = String(values[param.key]);
      if (parameters.content) choices();
      draw();
    },
    seek(value) {
      time = clamp(value, 0, advanced ? duration : 3600);
      draw();
    },
    play() {
      setPlaying(true);
    },
    pause() {
      setPlaying(false);
    },
    dispose() {
      disposed = true;
      unbind();
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("vibenotes:theme", themeChanged);
      document.removeEventListener("visibilitychange", visibilityChanged);
      delete host.vnMotion;
      host.replaceChildren();
    },
  };
  host.vnMotion = api;
  draw();
  return api;
}
