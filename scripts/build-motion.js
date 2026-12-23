import {resolveDesign} from "../server/render/design.js";
import fs from "node:fs/promises";
import { buildStudies } from "./build-studies.js";
import { scenes, sceneLabels } from "../shared/motion.js";
import { publicationFigure } from "../shared/motion-figure.js";
import { motionExamples } from "../shared/motion-examples.js";
// These captions explain how to read the evidence, and travel with the inserted figure.
const reading = {
  handflow:
    "沿连线读四次交接。高亮节点是当前步骤，下一步开始前先确认交接材料。",
  exploded:
    "从基座沿虚线向上读到端盖。标注线连接同一个零件，可以沿轴反推装配顺序。",
  factory:
    "比较三道工序的服务时间，再看各站等待件数。队列先在哪一站增长，瓶颈就可能在哪里。",
  crank: "同时看曲柄端点和滑块中心。连杆长度固定，两个端点的运动轨迹不同。",
  blueprint:
    "沿事件的方向读连线。节点下方的状态区分已经通过的环节和仍在等待的环节。",
  layers: "沿引线把每一层和右侧名称配对，再按依赖顺序从底层向上读。",
  spring:
    "以平衡位置为零点，对照相邻峰值的高度。峰间距反映振动周期，峰值的变化反映衰减。",
  rayfield:
    "横向从相机近端读到远端。每根柱表示一段采样的像素权重，右侧读数对应高亮段末端。",
  stereo: "左右图中标记的是同一个点。量出水平位移，再用焦距与基线换算距离。",
  registration:
    "虚线连接一对已知对应点。先看偏移的方向，再用点间均方根误差检查整体配准。",
  optimizer:
    "沿轨迹对照等高线。相邻两步在谷底两侧来回跨越时，当前位置仍可能逐步接近最低点。",
  attention:
    "固定查询词，逐列比较分到各键的权重。总和为一，各列仍可以相差很大。",
  fourier: "从旋转向量的末端读合成值，再沿曲线看跳变附近的过冲。",
  sampling:
    "将各段权重与下方细样点的位置对齐。累计概率上升较快的区间会分到更多样点。",
  homography:
    "沿相同编号追踪两个平面上的角点。直线仍映成直线，平行线的间距可以改变。",
  mask: "先确定查询的位置，再看右侧哪些键被屏蔽。其余位置共享归一化后的全部权重。",
  backprop:
    "上排从左向右读激活值，下排反向读梯度。比较首尾两端的量级，能看出多次相乘的影响。",
  filter: "先比较阶跃两边的平坦区，再看边界与细纹。两种细节经过同一个卷积核。",
  phase: "以中央亮纹为原点，读取相邻亮纹的距离。左右两侧的亮暗起伏应当对称。",
};
export async function buildMotionCatalog() {
  const file = "shared/components.json",
    original = JSON.parse(await fs.readFile(file, "utf8")).filter(
      (c) => c.group !== "advanced",
    );
  const additions = [];
  const examples = scenes.flatMap((scene) =>
    (motionExamples[scene.id] ?? [null]).map((example) => ({ scene, example })));
  for (const { scene, example } of examples) {
    const id = "motion-" + scene.id + (example?.suffix ? "-" + example.suffix : ""),
      asset = id + ".svg",
      title = example?.content.title || scene.name,
      name = example?.suffix ? title : scene.name,
      content = example?.content,
      parameters = { [scene.parameter.key]: scene.parameter.value, ...example?.parameters },
      snapshotTime = example?.time ?? scene.snapshotTime ?? 1.6,
      theme = example?.theme,
      duration = example?.duration,
      data = { style: scene.id, parameters, content, theme, duration },
      options = { ...parameters, content, theme, duration, time: snapshotTime },
      instructions = example?.usage || reading[scene.id] || scene.description,
      md = "```motion\n" + JSON.stringify(data, null, 2) + "\n```\n\n" + instructions + "\n\n" + scene.limit;
    await fs.writeFile("templates/_assets/" + asset, publicationFigure(scene.id, snapshotTime, options));
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>:root{--bg:#eef0f2;--ink:#1d2635;--muted:#526274;--panel:#fff;--rule:#cbd4de;--accent:${theme?.accent || scene.colors?.accent || "#2a6b72"}}*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 'Noto Sans CJK SC',sans-serif}main{max-width:1160px;margin:auto;padding:clamp(13px,3vw,32px)}
header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 16px;margin-bottom:16px}h1{font-size:clamp(21px,3.2vw,33px);margin:0}header p{margin:0;color:var(--muted);font-size:14px}
.study-sheet{background:var(--panel);border:1px solid var(--rule);border-radius:10px;padding:clamp(8px,1.8vw,17px)}#study-stage svg{border-radius:5px}
aside{margin-top:13px;max-width:76ch;color:var(--muted);font-size:13px}aside p{margin:0}
</style><script src="vibenotes:motion"></script></head><body><main><header><h1>${title}</h1><p>${scene.name === title ? "" : scene.name}</p></header>
<section data-vn-page="study" data-vn-title="${title}"><div class="study-sheet" id="study-stage"></div><aside><p>${instructions}</p></aside></section></main>
<script>window.__VIBENOTES_READY__=Promise.resolve().then(()=>{window.study=VibeNotesMotion.mount('#study-stage','${scene.id}',${JSON.stringify(options).replaceAll("<", "\\u003c")});});</script></body></html>`;
    additions.push({
      id,
      name,
      title,
      exampleTitle: example ? title : undefined,
      exampleStyle: scene.visual,
      exampleUse: example?.usage,
      motionOptions: example ? options : undefined,
      group: "advanced",
      category:
        scene.category ||
        (scene.style === "blueprint"
          ? "蓝图与运动学"
          : scene.style === "sketch"
            ? "手绘讲解"
            : scene.style === "lab"
              ? "科学实验"
              : "等距结构与工厂"),
      description: example?.suffix ? example.usage : scene.description,
      formats: ["pdf", "pptx", "html"],
      supportedFormats: ["pdf", "pptx", "html"],
      version: "1.4.0",
      notes: scene.limit + " 内容与视觉样式分离。HTML 可交互；PDF 含图层帧和播放控制（外部播放需阅读器支持），PPTX 嵌入循环动画。",
      exampleIsSynthetic: true,
      motion: scene.id,
      snapshotTime,
      exampleContent: content,
      assets: [asset],
      md,
      snippets: {
        pdf: md,
        pptx: `<!-- layout: content -->\n## ${title}\n\n${md}`,
        html,
      },
      parameters: [
        ...(content ? [{name:"content",type:"object",description:"可替换 title、subtitle、unit、items 和 links。items 为 1–8 个 {id,label,detail,value,shape,color}；links 为 {from,to,label}。内容不限定学科或应用场景。"}] : []),
        {
          name: scene.parameter.key,
          type: `number (${scene.parameter.min}–${scene.parameter.max})`,
          description:
            scene.parameter.label +
            "；Markdown motion 块中的 parameters 或 HTML mount 配置，三种格式共用。",
        },
        ...(sceneLabels(scene.id).length
          ? [
              {
                name: "labels",
                type: `string[${sceneLabels(scene.id).length}]`,
                description:
                  "自上游到下游 / 从底层到顶层写节点名称。每项最多 8 字符。",
              },
            ]
          : []),
        ...(scene.id === "factory"
          ? [
              {
                name: "durations",
                type: "number[3]",
                description:
                  "三道工序各自的确定性服务时间，单位秒，范围 0.25–8。",
              },
            ]
          : []),
      ],
      provenance:
        scene.id === "layers" ||
        scene.id === "exploded" ||
        scene.id === "factory"
          ? "Anatomy MIT geometry + VibeNotes model"
          : "VibeNotes model",
    });
  }
  await fs.writeFile(
    file,
    JSON.stringify(
      [...original, ...additions, ...(await buildStudies())],
      null,
      2,
    ) + "\n",
  );
  const placements = JSON.parse(
    await fs.readFile("shared/motion-placements.json", "utf8"),
  );
  // Archived publications keep their original placements and packaged art.
  // A missing template outside the archive should still fail the build.
  for (const [id, studies] of Object.entries(placements)) {
    const dir = `templates/${id}`;
    if (!studies.length) continue;
    // Prefer an active version if the same id also appears in the archive.
    try {
      await fs.access(dir);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await fs.access(`templates/_archive/${id}/template.json`);
      continue;
    }
    const template = JSON.parse(
      await fs.readFile(`${dir}/template.json`, "utf8"),
    );
    if (template.type === "html") continue;
    if (!studies.length) continue;
    // A shared source plate uses its theme's original ink. Template overrides
    // belong to the page containing it, not a document-level design patch.
    const { overrides, templateOverrides, ...base } = JSON.parse(
      await fs.readFile(`${dir}/render.json`, "utf8"),
    );
    const { config: style } = resolveDesign(base, template.type);
    const theme = {
      background: style.background,
      text: style.text,
      accent: style.accent,
      font: style.font === "serif" ? "Noto Serif CJK SC" : "Noto Sans CJK SC",
    };
    for (const placement of studies) {
      const filename = `motion-${placement.scene}-${id.slice(6)}.svg`;
      await fs.writeFile(
        `templates/_assets/${filename}`,
        publicationFigure(placement.scene, placement.time, {
          ...placement.options,
          theme,
        }),
      );
    }
  }
  return additions;
}
