const TAU = 2 * Math.PI;
const optics = {
  background: "#121e2d",
  text: "#eef3fa",
  accent: "#75dddb",
  muted: "#a0b2c7",
  rule: "#314459",
};
const analysis = {
  background: "#f5f1e9",
  text: "#24322e",
  accent: "#086f66",
  muted: "#516c65",
  rule: "#d5dfd3",
};
const warm = {
  background: "#231c28",
  text: "#f9efe9",
  accent: "#fbb777",
  muted: "#c6aebf",
  rule: "#533d56",
};

export const labScenes = [
  {
    id: "rayfield",
    name: "光线与体渲染",
    tag: "OPTICS / VOLUME RENDERING",
    description: "沿光线逐点积累颜色与不透明度，观察遮挡如何形成。",
    category: "成像与空间",
    style: "lab",
    colors: warm,
    parameter: {
      key: "density",
      label: "介质密度",
      min: 0,
      max: 2.5,
      step: 0.05,
      value: 1.15,
      unit: "×",
    },
    limit: "沿单条光线离散积分。密度分布为解析合成数据。",
  },
  {
    id: "stereo",
    name: "双目视差与深度",
    tag: "GEOMETRY / BINOCULAR DISPARITY",
    description: "联动俯视光路与左右投影，量化基线和距离的关系。",
    category: "成像与空间",
    style: "lab",
    colors: optics,
    parameter: {
      key: "baseline",
      label: "相机基线",
      min: 0.06,
      max: 0.56,
      step: 0.01,
      value: 0.24,
      unit: "m",
    },
    limit: "两台针孔相机已对齐。f=820 px，测距使用 Z=fB/d。",
  },
  {
    id: "registration",
    name: "点云刚体配准",
    tag: "GEOMETRY / POINT ALIGNMENT",
    description: "对照两组点云与对应点，查看旋转、平移和误差如何收敛。",
    category: "成像与空间",
    style: "lab",
    colors: optics,
    parameter: {
      key: "alignment",
      label: "应用校正",
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.45,
      unit: "×",
    },
    limit: "已知点对应的受控刚体问题。绕竖轴拟合，读数来自合成坐标。",
  },
  {
    id: "optimizer",
    name: "动量优化地形",
    tag: "NUMERICAL METHODS / OPTIMIZATION",
    description: "在同一损失等高线上对照梯度下降和动量轨迹。",
    category: "计算与信号",
    style: "lab",
    colors: analysis,
    parameter: {
      key: "momentum",
      label: "动量系数 β",
      min: 0,
      max: 0.92,
      step: 0.02,
      value: 0.74,
      unit: "",
    },
    limit: "二维凸二次函数。两条路径使用相同初值和步长，默认步长 0.105。",
  },
  {
    id: "attention",
    name: "注意力矩阵",
    tag: "MACHINE LEARNING / ATTENTION",
    description: "跟踪查询、归一化权重和加权值，观察温度如何改变信息分配。",
    category: "计算与信号",
    style: "lab",
    colors: warm,
    parameter: {
      key: "temperature",
      label: "Softmax 温度",
      min: 0.35,
      max: 2.35,
      step: 0.05,
      value: 1,
      unit: "T",
    },
    limit: "固定词元和向量构成单头注意力，矩阵各行的权重之和为 1。",
  },
  {
    id: "fourier",
    name: "傅里叶谐波重建",
    tag: "SIGNAL / FOURIER SYNTHESIS",
    description: "让旋转向量叠加成方波，可控制保留的奇次谐波。",
    category: "计算与信号",
    style: "lab",
    colors: analysis,
    parameter: {
      key: "terms",
      label: "谐波项数",
      min: 1,
      max: 8,
      step: 1,
      value: 5,
      unit: "项",
    },
    limit: "单位幅值方波的有限傅里叶和。跳变附近保留 Gibbs 超调。",
  },
];

export function raySamples(density, count = 18) {
  let remaining = 1,
    composite = 0;
  const samples = Array.from({ length: count }, (_, i) => {
    const x = (i + 0.5) / count,
      near = 5.6 * Math.exp(-((x - 0.34) ** 2) / 0.012),
      far = 5.1 * Math.exp(-((x - 0.72) ** 2) / 0.019),
      sigma = (near + far) * density,
      alpha = -Math.expm1(-sigma / count),
      weight = remaining * alpha,
      color = near / (near + far);
    composite += color * weight;
    remaining *= 1 - alpha;
    return { x, sigma, alpha, weight, color, remaining, composite };
  });
  return { samples, remaining, composite };
}

const focal = 820;
export function stereoTargets(baseline) {
  return [
    [-0.19, 1.45],
    [0.12, 2.35],
    [0.44, 4.1],
  ].map(([x, depth]) => {
    const left = (focal * (x + baseline / 2)) / depth,
      right = (focal * (x - baseline / 2)) / depth,
      disparity = left - right;
    return {
      x,
      depth,
      left,
      right,
      disparity,
      recovered: (focal * baseline) / disparity,
    };
  });
}

const points = Array.from({ length: 72 }, (_, i) => {
  const az = i * 2.399963229728653,
    y = ((i % 18) - 8.5) / 6.6,
    ring = 0.61 + 0.16 * Math.cos(y * 2) + 0.12 * Math.sin(az * 3);
  return [ring * Math.cos(az), y, 0.72 * ring * Math.sin(az) + 0.16 * y];
});
const move = [0.85, 0.24, 0.1];
function yaw([x, y, z], angle) {
  return [
    x * Math.cos(angle) - z * Math.sin(angle),
    y,
    x * Math.sin(angle) + z * Math.cos(angle),
  ];
}
const shifted = points.map((point) =>
  yaw(point, 0.68).map((x, i) => x + move[i]),
);
const centroid = (cloud) =>
  [0, 1, 2].map((i) => cloud.reduce((s, p) => s + p[i], 0) / cloud.length);
const referenceCenter = centroid(points),
  movingCenter = centroid(shifted);
const yawFit = shifted.reduce(
  ([dot, cross], p, i) => {
    const [x, , z] = p.map((n, j) => n - movingCenter[j]),
      [a, , b] = points[i].map((n, j) => n - referenceCenter[j]);
    return [dot + x * a + z * b, cross + x * b - z * a];
  },
  [0, 0],
);
const fittedYaw = Math.atan2(yawFit[1], yawFit[0]);

export function registrationState(alignment) {
  const cloud = shifted.map((p) =>
    yaw(
      p.map((n, i) => n - movingCenter[i]),
      alignment * fittedYaw,
    ).map(
      (n, i) =>
        n +
        movingCenter[i] +
        alignment * (referenceCenter[i] - movingCenter[i]),
    ),
  );
  const rmse = Math.sqrt(
    cloud.reduce(
      (sum, p, i) =>
        sum + p.reduce((error, n, j) => error + (n - points[i][j]) ** 2, 0),
      0,
    ) / cloud.length,
  );
  return { cloud, reference: points, rmse, yaw: fittedYaw };
}

const loss = ([x, y]) => (x * x + 10 * y * y) / 2;
export function optimizerPath(momentum, steps = 36, stepSize = 0.105) {
  const start = [2.65, 0.95],
    path = [start],
    velocity = [0, 0];
  for (let i = 0; i < steps; i++) {
    const [x, y] = path[i];
    velocity[0] = momentum * velocity[0] + x;
    velocity[1] = momentum * velocity[1] + 10 * y;
    path.push([x - stepSize * velocity[0], y - stepSize * velocity[1]]);
  }
  return path.map((position) => ({ position, loss: loss(position) }));
}

export const attentionWords = ["光线", "表面", "颜色", "阴影", "背景", "相机"];
const words = attentionWords,
  query = [
    [1.2, 0.6],
    [0.7, -0.9],
    [0.5, 1.2],
    [-0.8, 0.1],
    [-1.1, 0.8],
    [0.4, -1.1],
  ],
  key = [
    [1.0, 0.2],
    [1.2, -1.0],
    [0.7, 1.4],
    [-0.8, 0.3],
    [-1.4, 1.0],
    [0.4, -0.9],
  ],
  values = [0.36, 0.81, 0.69, 0.27, 0.17, 0.48];
export function attentionMatrix(temperature) {
  return query.map(([x, y]) => {
    const logits = key.map(
        ([u, v]) => (x * u + y * v) / (Math.SQRT2 * temperature),
      ),
      max = Math.max(...logits),
      weights = logits.map((x) => Math.exp(x - max)),
      sum = weights.reduce((a, b) => a + b, 0);
    const normalized = weights.map((w) => w / sum);
    return {
      weights: normalized,
      value: normalized.reduce((a, w, i) => a + w * values[i], 0),
    };
  });
}

const harmonic = (term) => {
  const n = 2 * term + 1;
  return { n, a: 4 / (Math.PI * n) };
};
export function fourierValue(phase, terms) {
  return Array.from({ length: terms }, (_, i) => harmonic(i)).reduce(
    (sum, { n, a }) => sum + a * Math.sin(phase * n),
    0,
  );
}

export function drawLabScene(kind, t, options, p, svg) {
  const { rect, line, text, circle, blend } = svg,
    { bg, ink, muted, accent, rule, wash } = p,
    second = ["stereo", "registration"].includes(kind)
      ? "#f5c47f"
      : kind === "attention"
        ? "#e79cba"
        : blend(accent, ink, 0.4),
    dots = (coords, color, radius) =>
      coords.map(([x, y]) => circle(x, y, radius, color)).join(""),
    path = (coords, color, width = 2) =>
      `<polyline points="${coords.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join(" ")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`,
    label = (x, y, value, color = muted) => text(x, y, value, color, 14),
    heading = (value) => text(38, 88, value, ink, 28, 'font-weight="650"');
  let body = "",
    readout = "";
  switch (kind) {
    case "rayfield": {
      const { samples } = raySamples(options.density),
        index = Math.floor(t * 5) % samples.length,
        current = samples[index],
        x = (s) => 90 + s.x * 550,
        height = (s) => Math.min(1, s.sigma / 15) * 105;
      body =
        heading("一次光线积分") +
        label(87, 125, "近处") +
        label(605, 125, "远处");
      body +=
        line(88, 185, 643, 185, muted, 1.5) +
        rect(86, 215, 561, 151, wash, rule, 8);
      body += samples
        .map((s, i) => {
          const col = blend(accent, "#ad92ed", s.color),
            size = 6 + Math.min(1, s.sigma / 12) * 29;
          return (
            circle(
              x(s),
              185,
              size,
              blend(col, bg, 0.16 + s.alpha * 0.75),
              i === index ? ink : "none",
              1.5,
            ) +
            rect(
              x(s) - 9,
              346 - height(s),
              18,
              height(s),
              i <= index ? col : rule,
              "none",
              2,
            )
          );
        })
        .join("");
      body += line(x(current), 150, x(current), 347, ink, 1, "3 6");
      body +=
        label(103, 392, "沿光线的采样密度 σ") + label(682, 157, "累计像素");
      const opacity = 1 - current.remaining;
      const sampledColor = blend(
        accent,
        "#ad92ed",
        opacity > 0 ? current.composite / opacity : 0,
      );
      body += rect(
        682,
        173,
        159,
        132,
        blend(sampledColor, bg, opacity),
        rule,
        8,
      );
      body +=
        text(700, 345, `T = ${current.remaining.toFixed(3)}`, ink, 23) +
        label(700, 374, "未吸收的透射比例");
      readout = `采样 ${index + 1}/18   ·   α=${current.alpha.toFixed(3)}   ·   已累计权重 ${opacity.toFixed(3)}`;
      break;
    }
    case "stereo": {
      const targets = stereoTargets(options.baseline),
        index = Math.floor(t / 1.3) % targets.length,
        target = targets[index],
        base = 75 * options.baseline,
        left = 238 - base,
        right = 238 + base,
        position = ({ x, depth }) => [238 + x * 130, 365 - depth * 47];
      body =
        heading("同一物点，两次投影") +
        label(49, 129, "俯视光路") +
        label(484, 129, "水平校正后的图像");
      body +=
        rect(48, 147, 389, 233, wash, rule, 9) +
        rect(484, 147, 363, 233, wash, rule, 9);
      body += targets
        .map((item, i) => {
          const [x, y] = position(item),
            active = i === index,
            c = active ? accent : rule;
          return (
            line(left, 346, x, y, c, active ? 2 : 1) +
            line(right, 346, x, y, active ? second : rule, active ? 2 : 1) +
            circle(x, y, active ? 7 : 4, c)
          );
        })
        .join("");
      body +=
        circle(left, 346, 6, accent) +
        circle(right, 346, 6, second) +
        line(left, 362, right, 362, muted);
      const xl = 665 + target.left * 0.6,
        xr = 665 + target.right * 0.6;
      body +=
        line(512, 218, 817, 218, muted) +
        line(512, 290, 817, 290, muted) +
        label(511, 205, "左相机", accent) +
        label(511, 278, "右相机", second);
      body +=
        circle(xl, 218, 7, accent) +
        circle(xr, 290, 7, second) +
        line(xl, 222, xl, 329, accent, 1, "4 6") +
        line(xr, 299, xr, 329, second, 1, "4 6") +
        line(xr, 329, xl, 329, ink, 2);
      body += text(511, 356, `${target.disparity.toFixed(1)} px`, ink, 22);
      readout = `基线 ${options.baseline.toFixed(2)} m   ·   Z=fB/d   ·   估计深度 ${target.recovered.toFixed(2)} m`;
      break;
    }
    case "registration": {
      const { cloud, reference, rmse } = registrationState(options.alignment),
        angle = 0.42 + 0.3 * Math.sin(t * 0.57),
        project = (point) => {
          const [x, y, z] = yaw(point, angle);
          return [485 + 168 * x, 257 - 81 * y + 31 * z];
        };
      const a = reference.map(project),
        b = cloud.map(project);
      body = heading("对齐两组空间观测");
      body +=
        label(43, 134, "参考点", accent) +
        label(43, 163, "移动点", second) +
        circle(111, 129, 4, accent) +
        circle(111, 158, 4, second);
      body += a
        .map(([x, y], i) =>
          i % 6 === 0 ? line(x, y, ...b[i], muted, 1, "3 5") : "",
        )
        .join("");
      body += dots(a, accent, 4) + dots(b, second, 3);
      body +=
        label(43, 303, "点间 RMSE") + text(43, 339, rmse.toFixed(3), ink, 29);
      readout = `72 对点   ·   刚体修正 ${Math.round(options.alignment * 100)}%   ·   对应点误差 ${rmse.toFixed(3)}`;
      break;
    }
    case "optimizer": {
      const iteration = Math.floor(t * 9) % 37,
        stepSize = Math.max(
          0.025,
          Math.min(0.16, Number(options.stepSize) || 0.105),
        ),
        plain = optimizerPath(0, 36, stepSize),
        momentum = optimizerPath(options.momentum, 36, stepSize),
        angle = -0.34,
        project = ([x, y]) => [
          301 + 72 * (x * Math.cos(angle) - y * Math.sin(angle)),
          257 + 72 * (x * Math.sin(angle) + y * Math.cos(angle)),
        ],
        contour = (v) =>
          Array.from({ length: 80 }, (_, i) => {
            const a = (TAU * i) / 79;
            return project([
              v * Math.cos(a),
              (v * Math.sin(a)) / Math.sqrt(10),
            ]);
          });
      body = heading("在狭长谷底比较两条路径");
      for (const radius of [0.48, 0.82, 1.26, 1.78, 2.39, 3.05])
        body += path(contour(radius), rule, 1.15);
      body += circle(...project([0, 0]), 4, ink);
      const plainTrace = plain
          .slice(0, iteration + 1)
          .map((n) => project(n.position)),
        momentumTrace = momentum
          .slice(0, iteration + 1)
          .map((n) => project(n.position));
      const orange = "#b7643c";
      body +=
        path(plainTrace, orange) +
        path(momentumTrace, accent) +
        dots(
          plainTrace.filter((_, i) => i % 4 === 0),
          orange,
          2,
        ) +
        dots(
          momentumTrace.filter((_, i) => i % 4 === 0),
          accent,
          2,
        ) +
        circle(...plainTrace.at(-1), 6, orange) +
        circle(...momentumTrace.at(-1), 6, accent);
      body +=
        rect(596, 131, 251, 237, wash, rule, 9) + label(618, 163, "当前损失");
      body +=
        label(618, 206, "梯度下降", orange) +
        text(618, 234, plain[iteration].loss.toFixed(4), ink, 24);
      body +=
        label(618, 287, "动量下降", accent) +
        text(618, 319, momentum[iteration].loss.toFixed(4), ink, 24);
      readout = `迭代 ${iteration}/36   ·   β=${options.momentum.toFixed(2)}   ·   α=${stepSize.toFixed(3)}`;
      break;
    }
    case "attention": {
      const matrix = attentionMatrix(options.temperature),
        selected = Math.floor(t / 1.1) % words.length,
        active = matrix[selected],
        size = 42;
      body =
        heading("从查询到信息分配") +
        label(46, 137, "查询词元") +
        label(640, 137, "当前行的权重");
      body += words
        .map((word, i) => {
          const y = 158 + i * size;
          return (
            label(51, y + 24, word, i === selected ? accent : muted) +
            line(
              130,
              y + 18,
              248,
              y + 18,
              i === selected ? accent : rule,
              i === selected ? 2 : 1,
            )
          );
        })
        .join("");
      body += words.map((w, i) => label(265 + i * size, 141, w)).join("");
      for (const [row, { weights }] of matrix.entries()) {
        body += weights
          .map(
            (weight, col) =>
              rect(
                257 + col * size,
                156 + row * size,
                size - 4,
                size - 4,
                blend(accent, bg, Math.min(0.94, 0.1 + weight * 1.22)),
                row === selected ? accent : rule,
                4,
              ) +
              text(
                260 + col * size,
                179 + row * size,
                weight.toFixed(2),
                weight > 0.47 ? bg : ink,
                11,
              ),
          )
          .join("");
      }
      body += active.weights
        .map(
          (w, i) =>
            label(640, 175 + i * 30, words[i]) +
            rect(
              684,
              163 + i * 30,
              Math.max(2, w * 137),
              12,
              i === selected ? second : accent,
              "none",
              3,
            ),
        )
        .join("");
      body += label(640, 370, `加权值 ${active.value.toFixed(3)}`, ink);
      readout = `查询「${words[selected]}」   ·   行和 1.000   ·   T=${options.temperature.toFixed(2)}`;
      break;
    }
    case "fourier": {
      const terms = Math.round(options.terms),
        phase = (t * 0.65) % TAU,
        trace = Array.from({ length: 180 }, (_, i) => [
          417 + i * 2.29,
          246 - 73 * fourierValue((TAU * i) / 179, terms),
        ]);
      body =
        heading("用旋转叠加一个方波") +
        label(77, 132, "旋转向量") +
        label(418, 132, "周期波形");
      body +=
        line(417, 246, 828, 246, rule) +
        line(417, 146, 417, 343, rule) +
        path(
          [
            [417, 173],
            [623, 173],
            [623, 319],
            [828, 319],
          ],
          muted,
          1,
        );
      let x = 196,
        y = 249;
      for (let i = 0; i < terms; i++) {
        const { n, a } = harmonic(i),
          r = 73 * a,
          col = blend(accent, ink, 1 - i * 0.09),
          nx = x + r * Math.cos(phase * n),
          ny = y - r * Math.sin(phase * n);
        body +=
          circle(x, y, r, "none", rule, 1) +
          line(x, y, nx, ny, col, 2) +
          circle(nx, ny, 3, col);
        x = nx;
        y = ny;
      }
      body +=
        path(trace, accent, 2.5) +
        circle(
          417 + (phase / TAU) * 410,
          246 - 73 * fourierValue(phase, terms),
          6,
          accent,
        );
      body +=
        line(x, y, 411, y, muted, 1, "4 6") +
        label(417, 363, "0") +
        label(617, 363, "π") +
        label(813, 363, "2π");
      readout = `保留 ${terms} 个奇次项   ·   最高阶 ${2 * terms - 1}   ·   幅值 ${fourierValue(phase, terms).toFixed(3)}`;
      break;
    }
  }
  return { body, readout };
}
