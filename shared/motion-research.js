import { attentionMatrix, attentionWords } from "./motion-lab.js";

const graphite = {
  background: "#182538",
  text: "#e8f1f5",
  accent: "#80d8d5",
  muted: "#adbdcf",
  rule: "#354d63",
};
const paper = {
  background: "#f5f0e7",
  text: "#26352f",
  accent: "#176d61",
  muted: "#5c7269",
  rule: "#c4d3c8",
};
const ember = {
  background: "#261d28",
  text: "#faeee8",
  accent: "#f3ac76",
  muted: "#c7b3bd",
  rule: "#4e4053",
};

export const researchScenes = [
  {
    id: "sampling",
    name: "体渲染分层采样",
    tag: "OPTICS / HIERARCHICAL SAMPLING",
    category: "成像与空间",
    colors: ember,
    description: "对照粗采样和概率加密的射线，检查有限预算花在了哪里。",
    parameter: {
      key: "budget",
      label: "加密样点",
      min: 4,
      max: 32,
      step: 1,
      value: 18,
      unit: "点",
    },
    limit: "用离散权重构造 CDF，细采样点由分位数反解。解析密度只是教学场景。",
  },
  {
    id: "homography",
    name: "平面投影与透视",
    tag: "GEOMETRY / PROJECTIVE TRANSFORM",
    category: "成像与空间",
    colors: graphite,
    description: "改变平板倾角，追踪网格和四个对应点怎样投影到像面。",
    parameter: {
      key: "tilt",
      label: "平板倾角",
      min: -45,
      max: 65,
      step: 1,
      value: 35,
      unit: "°",
    },
    limit: "固定针孔相机和四个共面的对应点。使用齐次坐标投影。",
  },
  {
    id: "mask",
    name: "因果注意力遮罩",
    tag: "SEQUENCE / CAUSAL MASKING",
    category: "计算与信号",
    colors: graphite,
    description: "逐步放开可见前缀，区分被屏蔽的位置和归一化后的权重。",
    parameter: {
      key: "context",
      label: "可用上下文",
      min: 1,
      max: 6,
      step: 1,
      value: 4,
      unit: "词元",
    },
    limit: "屏蔽发生在 softmax 之前。屏蔽位置为 0，可见权重归一化。",
  },
  {
    id: "backprop",
    name: "反向传播与梯度",
    tag: "NEURAL NETWORKS / CHAIN RULE",
    category: "计算与信号",
    colors: paper,
    description: "沿计算图查看梯度，一次比较浅层与深层更新量。",
    parameter: {
      key: "weight",
      label: "共享权重",
      min: 0.6,
      max: 2.8,
      step: 0.05,
      value: 1.35,
      unit: "×",
    },
    limit:
      "从标量输入出发，逐层使用 z=tanh(wx)。输出梯度设为 1，沿链式法则回传。",
  },
  {
    id: "filter",
    name: "高斯滤波工作台",
    tag: "SIGNAL / SPATIAL FILTERING",
    category: "计算与信号",
    colors: paper,
    description: "加宽卷积核，观察阶跃边沿和细纹经过同一个核后的变化。",
    parameter: {
      key: "sigma",
      label: "高斯半径 σ",
      min: 0.5,
      max: 4,
      step: 0.1,
      value: 1.75,
      unit: "px",
    },
    limit: "使用固定解析像素、归一化离散高斯核与边缘夹取。读数来自实际卷积。",
  },
  {
    id: "phase",
    name: "双缝干涉实验",
    tag: "OPTICS / DOUBLE-SLIT INTERFERENCE",
    category: "物理实验",
    colors: ember,
    description: "改变波长，检验双缝在屏幕上形成的光强分布。",
    parameter: {
      key: "wavelength",
      label: "波长 λ",
      min: 410,
      max: 690,
      step: 5,
      value: 545,
      unit: "nm",
    },
    limit: "相干单色平面波与等强狭缝，忽略有限缝宽。缝距 0.25 mm，屏距 1.5 m。",
  },
].map((scene) => ({ ...scene, style: "lab" }));

export function quantileSamples(count) {
  const weights = Array.from({ length: 15 }, (_, i) => {
    const x = (i + 0.5) / 15;
    return (
      0.05 +
      1.85 * Math.exp(-((x - 0.35) ** 2) / 0.018) +
      0.76 * Math.exp(-((x - 0.72) ** 2) / 0.029)
    );
  });
  const total = weights.reduce((sum, w) => sum + w, 0),
    cdf = [0];
  for (const w of weights) cdf.push(cdf.at(-1) + w / total);
  cdf[cdf.length - 1] = 1;
  const samples = Array.from({ length: count }, (_, i) => {
    const q = (i + 0.5) / count,
      j = cdf.findIndex((x) => x >= q) - 1;
    return (j + (q - cdf[j]) / (cdf[j + 1] - cdf[j])) / weights.length;
  });
  return { weights, cdf, samples };
}

export function projectPlane(x, y, degrees) {
  const t = (degrees * Math.PI) / 180,
    z = 2.75 + 0.84 * x * Math.sin(t) + 0.34 * y;
  return [(x * Math.cos(t)) / z, (0.84 * y - 0.15 * x) / z];
}

export function backpropChain(weight) {
  const nodes = [0.62];
  for (let i = 0; i < 6; i++) nodes.push(Math.tanh(weight * nodes.at(-1)));
  const gradients = [1];
  for (let i = nodes.length - 1; i > 0; i--)
    gradients.unshift(gradients[0] * weight * (1 - nodes[i] ** 2));
  return { nodes, gradients };
}

export function blurProfile(sigma) {
  const radius = Math.ceil(3 * sigma);
  const kernel = Array.from({ length: radius * 2 + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - radius) / sigma) ** 2),
  );
  const sum = kernel.reduce((a, b) => a + b, 0);
  const source = Array.from({ length: 72 }, (_, i) =>
    i < 34 ? 0.19 + 0.09 * Math.sin(i * 2.2) : 0.79 + 0.13 * Math.sin(i * 1.65),
  );
  const out = source.map((_, i) =>
    kernel.reduce(
      (v, k, j) =>
        v + (source[Math.min(71, Math.max(0, i + j - radius))] * k) / sum,
      0,
    ),
  );
  return { source, out, kernel: kernel.map((v) => v / sum) };
}

export function slitIntensity(x, wavelength) {
  const lambda = wavelength * 1e-9,
    angle = Math.atan2(x / 1000, 1.5);
  return Math.cos((Math.PI * 0.00025 * Math.sin(angle)) / lambda) ** 2;
}

export function causalRow(temperature, row, context) {
  const visible = Math.min(row + 1, context),
    weights = attentionMatrix(temperature)[row].weights.slice(0, visible),
    total = weights.reduce((a, b) => a + b, 0);
  return Array.from({ length: 6 }, (_, i) =>
    i < visible ? weights[i] / total : 0,
  );
}

const caches = new Map();
function cached(kind, key, create) {
  let entry = caches.get(kind);
  if (!entry || entry.key !== key) {
    entry = { key, value: create() };
    caches.set(kind, entry);
  }
  return entry.value;
}

export function drawResearchScene(
  kind,
  t,
  o,
  { bg, ink, muted, accent, rule, wash },
  { rect, line, text, circle, blend },
) {
  const label = (x, y, s, color = muted) => text(x, y, s, color, 14);
  const title = (s) => text(38, 88, s, ink, 28, 'font-weight="650"');
  const path = (coords, color, width = 2) =>
    '<polyline points="' +
    coords.map((p) => p.map((x) => x.toFixed(2)).join(",")).join(" ") +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '" stroke-linejoin="round"/>';
  let body = "",
    readout = "";
  if (kind === "sampling") {
    const budget = Math.round(o.budget),
      { weights, cdf, samples } = cached(kind, budget, () =>
        quantileSamples(budget),
      ),
      current = Math.floor(t * 6) % samples.length,
      x = (u) => 66 + u * 581;
    body = title("把更多样点留给有贡献的区间");
    body +=
      rect(65, 128, 584, 248, wash, rule, 8) +
      label(78, 158, "粗采样") +
      label(78, 230, "权重") +
      label(78, 345, "反解 CDF");
    body += weights
      .map((w, i) =>
        rect(
          x((i + 0.12) / weights.length),
          303 - w * 32,
          28,
          w * 32,
          blend(accent, bg, 0.42),
          "none",
          3,
        ),
      )
      .join("");
    body += weights
      .map((_, i) => circle(x((i + 0.5) / weights.length), 185, 4, muted))
      .join("");
    body += samples
      .map((s, i) =>
        circle(x(s), 362, i === current ? 6 : 3, i === current ? ink : accent),
      )
      .join("");
    body += line(
      x(samples[current]),
      177,
      x(samples[current]),
      365,
      accent,
      1,
      "3 5",
    );
    body +=
      rect(676, 127, 174, 248, wash, rule, 8) + label(692, 158, "累计分布");
    body += path(
      cdf.map((v, i) => [695 + (i / weights.length) * 128, 314 - v * 112]),
      accent,
    );
    body += circle(
      695 + samples[current] * 128,
      314 - ((current + 0.5) / budget) * 112,
      5,
      ink,
    );
    readout =
      "细采样 " +
      budget +
      " 点   ·   当前分位数 " +
      ((current + 0.5) / budget).toFixed(3);
  } else if (kind === "homography") {
    const g = (u, v) => [
        646 + 454 * projectPlane(u, v, o.tilt)[0],
        265 - 320 * projectPlane(u, v, o.tilt)[1],
      ],
      a = (u, v) => [249 + 128 * u, 264 - 104 * v];
    body = title("同一张网格，两种坐标");
    body +=
      rect(52, 133, 392, 254, wash, rule, 8) +
      rect(460, 133, 392, 254, wash, rule, 8) +
      label(69, 159, "标定平板") +
      label(477, 159, "单一像平面");
    for (const transform of [a, g]) {
      for (const u of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
        body += line(
          ...transform(u, -1),
          ...transform(u, 1),
          u === 0 ? muted : rule,
          1.3,
        );
        body += line(
          ...transform(-1, u),
          ...transform(1, u),
          u === 0 ? muted : rule,
          1.3,
        );
      }
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].forEach(([u, v], i) => {
        const [x, y] = transform(u, v),
          active = i === Math.floor(t / 1.15) % 4;
        body +=
          circle(x, y, active ? 6 : 4, active ? accent : ink) +
          label(x + 8, y - 7, String(i + 1), active ? accent : muted);
      });
    }
    readout = "倾角 " + o.tilt.toFixed(0) + "°   ·   注意远侧边的间距变化";
  } else if (kind === "mask") {
    const context = Math.round(o.context),
      current = Math.floor(t * 0.9) % 6,
      words = attentionWords;
    body = title("每个词元只看已出现的部分");
    body +=
      label(105, 140, "查询位置") +
      label(263, 140, "可见的键") +
      label(651, 159, "归一化后");
    body += words.map((w, i) => label(274 + i * 46, 165, w)).join("");
    for (let row = 0; row < 6; row++) {
      const y = 178 + row * 36,
        weights = causalRow(1, row, context);
      body += label(140, y + 22, words[row], row === current ? accent : muted);
      for (let col = 0; col < 6; col++) {
        const value = weights[col],
          x = 257 + col * 46;
        body += rect(
          x,
          y,
          40,
          30,
          value ? blend(accent, bg, 0.23 + 0.72 * value) : bg,
          row === current ? accent : rule,
          3,
        );
        body += text(
          x + 6,
          y + 20,
          value ? value.toFixed(2) : "—",
          value > 0.63 ? bg : muted,
          11,
        );
      }
    }
    const active = causalRow(1, current, context);
    body += active
      .map(
        (w, i) =>
          label(652, 194 + i * 29, words[i]) +
          rect(700, 182 + i * 29, w * 142, 11, accent, "none", 3),
      )
      .join("");
    readout =
      "查询位置 " +
      (current + 1) +
      "   ·   可见 " +
      Math.min(current + 1, context) +
      " 项   ·   权重和 " +
      active.reduce((a, b) => a + b, 0).toFixed(2);
  } else if (kind === "backprop") {
    const { nodes, gradients } = cached(kind, o.weight, () =>
        backpropChain(o.weight),
      ),
      active = 6 - (Math.floor(t * 2.7) % 7),
      x = (i) => 83 + 121 * i;
    body = title("从最后一层反向量一量");
    body += label(47, 141, "前向激活") + label(47, 326, "反向梯度");
    for (let i = 0; i < 7; i++) {
      const size = 5 + 16 * nodes[i],
        pos = x(i);
      if (i < 6)
        body +=
          line(pos, 211, x(i + 1), 211, rule, 2) +
          line(
            x(i + 1),
            298,
            pos,
            298,
            i >= active ? accent : rule,
            i >= active ? 3 : 1,
          );
      body +=
        circle(pos, 211, size, i === active ? accent : wash, rule, 1.5) +
        label(pos - 15, 252, nodes[i].toFixed(2), ink);
      body +=
        circle(pos, 298, i === active ? 6 : 3, accent) +
        label(
          pos - 22,
          362,
          gradients[i].toFixed(3),
          i === active ? accent : muted,
        );
    }
    readout =
      "当前层 " +
      active +
      "   ·   输入梯度 " +
      gradients[0].toFixed(4) +
      "   ·   输出梯度 1.000";
  } else if (kind === "filter") {
    const { source, out, kernel } = cached(kind, o.sigma, () =>
        blurProfile(o.sigma),
      ),
      cursor = Math.floor(t * 10) % 72,
      sx = (i) => 65 + i * 10.7;
    body = title("一个卷积核，两种细节");
    body += label(65, 143, "原始亮度") + label(65, 197, "滤波后");
    body += source
      .map((v, i) => rect(sx(i), 153, 11, 21, blend("#eee6d8", "#2e403b", v)))
      .join("");
    body += out
      .map((v, i) => rect(sx(i), 207, 11, 21, blend("#eee6d8", "#2e403b", v)))
      .join("");
    body +=
      line(65, 366, 831, 366, rule) +
      line(65, 252, 65, 372, rule) +
      path(
        source.map((v, i) => [sx(i), 366 - 107 * v]),
        "#ad7758",
        1.15,
      ) +
      path(
        out.map((v, i) => [sx(i), 366 - 107 * v]),
        accent,
        2.2,
      ) +
      circle(sx(cursor), 366 - 107 * out[cursor], 5, accent);
    readout =
      "像素 " +
      (cursor + 1) +
      "   ·   核 " +
      kernel.length +
      " 项   ·   当前输出 " +
      out[cursor].toFixed(3);
  } else if (kind === "phase") {
    const count = 130,
      spectrum = cached(kind, o.wavelength, () =>
        Array.from({ length: count }, (_, i) =>
          slitIntensity(-18 + (36 * i) / (count - 1), o.wavelength),
        ),
      ),
      sweep = Math.floor(t * 19) % count,
      x = (i) => 79 + (746 * i) / (count - 1),
      gap = ((o.wavelength * 1e-9 * 1.5) / 0.00025) * 1000;
    body = title("屏幕上的明暗条纹");
    body += label(78, 139, "屏面亮度") + label(78, 234, "光强归一化");
    body += spectrum
      .map((v, i) =>
        rect(x(i), 149, 6.7, 49, blend(accent, bg, 0.08 + 0.92 * v)),
      )
      .join("");
    body +=
      line(78, 361, 828, 361, rule) +
      path(
        spectrum.map((v, i) => [x(i), 361 - v * 108]),
        accent,
        1.8,
      ) +
      line(x(sweep), 149, x(sweep), 368, muted, 1, "5 5") +
      circle(x(sweep), 361 - spectrum[sweep] * 108, 4, ink) +
      label(79, 394, "−18 mm") +
      label(813, 394, "18 mm");
    readout =
      "波长 " +
      Math.round(o.wavelength) +
      " nm   ·   近轴条纹间距 " +
      gap.toFixed(2) +
      " mm";
  }
  return { body, readout };
}
