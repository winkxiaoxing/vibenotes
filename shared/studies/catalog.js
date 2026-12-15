import { mountThreshold } from "./threshold.js";
import { mountOptimizers } from "./optimizers.js";
import { mountNormalization } from "./normalization.js";
import { mountScheduling } from "./scheduling.js";

const svg = (className = "") =>
  `<svg class="${className}" viewBox="0 0 310 146" role="img"></svg>`;
const range = (id, label, min, max, step, value) =>
  `<label for="${id}">${label}</label><input id="${id}" class="lab-step" type="range" min="${min}" max="${max}" step="${step}" value="${value}"><output for="${id}"></output>`;

export const studies = [
  {
    id: "lab-threshold",
    name: "分类阈值实验",
    description:
      "在同一批预测上移动判定阈值，对读混淆矩阵、四项指标和 PR 曲线。",
    detail:
      "阈值越高，被判为正类的样本越少。先试一个漏报减少的阈值，再观察误报和精确率怎么变。切换样本组合可以把类别比例的影响单独拿出来看。",
    boundary:
      "教学用分数。AP 按召回率增量加权，分数相同的样本在同一个阈值进入。无预测正类时，当前精确率按 0 显示。",
    tone: "rose",
    control: ".lab-step",
    config: {
      samples: {
        balanced: [
          [0.96, 1],
          [0.91, 1],
          [0.87, 0],
          [0.82, 1],
          [0.79, 0],
          [0.74, 1],
          [0.62, 1],
          [0.58, 0],
          [0.49, 0],
          [0.41, 1],
          [0.34, 0],
          [0.29, 0],
        ],
        sparse: [
          [0.96, 1],
          [0.91, 1],
          [0.87, 0],
          [0.82, 0],
          [0.79, 0],
          [0.74, 1],
          [0.69, 0],
          [0.62, 0],
          [0.58, 0],
          [0.53, 0],
          [0.49, 0],
          [0.41, 0],
          [0.34, 0],
          [0.29, 0],
          [0.23, 0],
          [0.19, 0],
        ],
      },
    },
    parameters: [
      {
        name: "samples",
        type: "[分数, 正类标记][]",
        description:
          "每个分数在 0–1 内，正类标记为 1、负类为 0；给每个样本组合至少保留一个正类。",
      },
    ],
    content: (
      id,
    ) => `<div class="lab-control">${range(id + "-score", "判定阈值", 0, 1, 0.01, 0.78)}
      <label for="${id}-pop">样本构成</label><select id="${id}-pop"><option value="balanced">6 正 / 6 负</option><option value="sparse">3 正 / 13 负</option></select></div>
      <div class="lab-readouts">${["准确率", "精确率", "召回率", "F1"].map((label) => `<div><span>${label}</span><b>–</b></div>`).join("")}</div>
      <div class="lab-grid"><figure class="lab-cell"><h4>四格计数</h4><div class="lab-matrix">
      <div>真阳性 <b data-count="tp">–</b></div><div class="lab-error">假阴性 <b data-count="fn">–</b></div><div class="lab-error">假阳性 <b data-count="fp">–</b></div><div>真阴性 <b data-count="tn">–</b></div></div><figcaption>上排是真实正类，下排是真实负类</figcaption></figure>
      <figure class="lab-cell"><h4>阈值扫描 · 精确率与召回率</h4>${svg("lab-pr")}<figcaption class="lab-status"></figcaption></figure></div>`,
    mount: mountThreshold,
  },
  {
    id: "lab-optimizers",
    name: "三种优化器并行对照",
    description:
      "从同一起点并排观察 SGD、Momentum 和 Adam 的轨迹、步数与损失。",
    detail:
      "把损失面想成一条谷。窄谷横向很陡，优化器可能先横跨谷底很多次。比较同一步的三枚圆点，就能看出惯性和逐轴缩放的差别。",
    boundary:
      "三个算法各用演示学习率。损失面是二维二次函数，曲线只说明这组设置下的行为。",
    tone: "blue",
    control: ".lab-step",
    config: {
      start: [2.65, 1.23],
      scenarios: { valley: 12, bowl: 2 },
      rates: { sgd: 0.145, momentum: 0.035, adam: 0.18 },
    },
    parameters: [
      {
        name: "rates",
        type: "记录 <算法, 学习率>",
        description:
          "调整每种算法的步长；调整 scenarios 可以改变纵轴与横轴的曲率比。",
      },
    ],
    content: (
      id,
    ) => `<div class="lab-control">${range(id + "-step", "迭代步", 0, 24, 1, 8)}
      <label for="${id}-terrain">地形</label><select id="${id}-terrain"><option value="valley">窄谷 · 12∶1</option><option value="bowl">宽谷 · 2∶1</option></select></div>
      <div class="lab-grid" data-model-grid>${["SGD", "Momentum", "Adam"].map((name) => `<figure class="lab-cell lab-trajectory"><h4>${name}</h4>${svg()}<figcaption></figcaption></figure>`).join("")}</div>`,
    mount: mountOptimizers,
  },
  {
    id: "lab-normalization",
    name: "归一化分组解剖",
    description:
      "切换 BatchNorm、LayerNorm、RMSNorm，在输入和输出张量上高亮统计组。",
    detail:
      "同一格的归一化结果取决于和哪些格子一起计算。按通道和按样本各选一组，沿着描边追踪输入和输出，再对照均值与尺度。",
    boundary:
      "张量的行是通道、列是位置。BatchNorm 演示训练时统计；全部方法省略可学习的缩放和平移。色深反映各自刻度下的绝对值。",
    tone: "purple",
    control: "select",
    mode: "select",
    config: {
      tensor: [
        [
          [3, 5, -2, 1],
          [-1, -3, 2, 4],
          [1, 0, -2, 3],
        ],
        [
          [-2, 1, 3, -1],
          [4, 5, 0, -1],
          [-4, 2, 3, 6],
        ],
      ],
      epsilon: 0.00001,
    },
    parameters: [
      {
        name: "tensor",
        type: "number[样本][通道][位置]",
        description:
          "填入等尺寸小张量。适合用少量样本与通道观察统计范围，示例为 2 × 3 × 4。",
      },
    ],
    content: (
      id,
    ) => `<div class="lab-control"><label for="${id}-method">统计方式</label><select id="${id}-method"><option value="batch">BatchNorm</option><option value="layer">LayerNorm</option><option value="rms">RMSNorm</option></select>
      ${range(id + "-group", "统计组", 1, 3, 1, 1)}</div>
      <div class="lab-grid"><div class="lab-cell"><h4>输入张量</h4><div class="lab-tensors"></div></div><div class="lab-cell"><h4>转换结果</h4><div class="lab-tensors"></div></div></div>
      <p class="lab-status"></p>`,
    mount: mountNormalization,
  },
  {
    id: "lab-scheduling",
    name: "推理批处理时序",
    description:
      "让相同的请求分别通过静态批和连续批，逐步看清槽位利用率、排队与退出。",
    detail:
      "请求长度不同时，静态批里先结束的槽可能一直空到组尾。把读数移到第 3 步，观察新请求何时能补进腾出来的位置。",
    boundary:
      "步数代表等长的简化解码轮次。模型省略预填充、上下文内存和调度开销，读数用于讲解调度关系。",
    tone: "teal",
    control: ".lab-step",
    config: {
      slots: 2,
      jobs: [
        { id: "A", arrival: 0, steps: 6 },
        { id: "B", arrival: 0, steps: 2 },
        { id: "C", arrival: 1, steps: 3 },
        { id: "D", arrival: 2, steps: 2 },
        { id: "E", arrival: 4, steps: 2 },
      ],
    },
    parameters: [
      {
        name: "jobs",
        type: "{id, arrival, steps}[]",
        description:
          "用 A–Z 为每个请求命名。最多 10 个请求，入队步从 0 开始，执行 1–12 步；并行槽位 1–4 个。",
      },
    ],
    content: (
      id,
    ) => `<div class="lab-control">${range(id + "-tick", "定位到第几步", 1, 12, 1, 3)}</div>
      ${["静态批 · 整批释放", "连续批 · 空槽即补位"].map((label) => `<figure class="lab-cell lab-schedule"><h4>${label}</h4><div class="lab-table-region"><table class="lab-table" aria-label="${label}"></table></div><figcaption></figcaption></figure>`).join("")}<p class="lab-status"></p>`,
    mount: mountScheduling,
  },
];

export function studySection(study) {
  return `<div class="vn-study" data-expression="${study.id}"><h3>${study.name}</h3><p class="lab-intro">${study.description}</p>${study.content(study.id)}
<p class="lab-meta">${study.boundary}</p>
<script>
{
  ${study.mount.toString()}
  const config = ${JSON.stringify(study.config, null, 2)};
  ${study.mount.name}(document.currentScript.closest(".vn-study"), config);
}
</script></div>`;
}

export function studyDocument(study, css) {
  return `<!doctype html><html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${study.name}</title>
<style>body{margin:0;background:#f4f7fa;color:#203049;font-family:"Noto Sans CJK SC",system-ui,sans-serif} main{max-width:980px;margin:auto;padding:22px 26px 28px}@media(max-width:520px){main{padding:12px}}
${css}</style></head>
<body><main><section data-vn-page="experiment" data-vn-title="${study.name}">${studySection(study)}</section></main></body></html>`;
}
