import { robotReader } from "./robot-reader.js";
import { companionArt, integrateReadings, weightRatio } from "./companions.js";
import { saveArt } from "./art.js";
import { comparisonPages } from "./experiments.js";
import { reading } from "./evidence.js";
await saveArt(companionArt);
const chosen = new Set(process.argv.slice(2));
import { paperDraft } from "./starters.js";
import fs from "node:fs/promises";
import { read, json, writeEdition, printEditionVersion } from "./source.js";

import { academicMasters } from "../../../shared/academic-masters.js";
const lab = academicMasters.ROBOTICS;
const robotRender = await json("templates/edition-pitch/render.json");
Object.assign(robotRender.overrides, {
  "slide.master.label": "ROBOTICS",
  "color.accent": "#" + lab.brand,
  "color.text": "#" + lab.ink,
  "color.paper": "#" + lab.paper,
  "data.palette.categorical": ["#" + lab.brand, "#" + lab.mark],
  "chrome.footer.enabled": false,
});
const root = "examples/research-studio/";
const { notes, instructions } = await json(root + "manifest.json");
const specs = [
  [
    "paper-rdt",
    "RDT-1B · 单栏研读",
    "pdf",
    "英文原文节选至第 5.1 节，保留原图、公式与多级消融表。英文图表在消融实验处还原 12 组试验计数。",
    ["单栏", "ICLR", "通栏图版", "长表续排"],
    "https://arxiv.org/abs/2410.07864",
  ],
  [
    "paper-pi",
    "π₀ · 双栏研读",
    "pdf",
    "跨栏图版与双栏正文。英文原文节选至实验结果，在方法和设备说明中穿插推理时序图与三张英文量表。",
    ["双栏", "π0", "pai0", "pi0", "跨栏实验图"],
    "https://arxiv.org/abs/2410.24164",
  ],
  [
    "research-briefing",
    "双臂操作 · 论文成果汇报",
    "pptx",
    "从一条倒水指令比较两种动作策略。给出 π₀ 的采样权重推导，再用原生柱图、数据表和点阵核对 RDT-1B 的任务分母。",
    ["原生动效", "对象动画", "原生柱图", "试验计数图", "讲者备注", "RDT", "π₀"],
  ],
  [
    "research-board",
    "双臂操作 · 机器人研究成果展",
    "html",
    "切换三组原论文任务影像，对照四个版本的八次试验。按部署位置和控制频率换算推理耗时占动作窗口的比例。",
    ["连续影像", "消融对照", "时延测算", "离线交互", "RDT", "π₀"],
  ],
];
for (const [
  i,
  [id, name, type, description, capabilities, link],
] of specs.entries()) {
  if (chosen.size && !chosen.has(id)) continue;
  const item = notes[i];
  let example = await read(root + item.source);
  const paper = type === "pdf";
  if (paper) {
    const end =
      i === 0
        ? "### 5.2  Results Analysis"
        : "## VII  Discussion, Limitations, and Future Work";
    const body = example.split(end);
    if (body.length !== 2) throw Error("论文分节已改变，需要重新选取完整段落");
    const footnotes = body[1]
      .split("\n")
      .filter(
        (s) =>
          /^\[\^paper-\d+\]:/.test(s) &&
          body[0].includes(s.slice(0, s.indexOf(":"))),
      );
    // Keep both figures and the author's interpretation together. Omit the
    // individual task list as a whole, never truncate a caption or a table.
    const excerpt =
      i === 0
        ? body[0]
        : body[0].replace(
            /\*\*Laundry folding:\*\*[\s\S]*?(?=The results, showing average scores)/,
            "…\n\n",
          );
    const scope = i ? "§§I–VI, abridged" : "through §5.1";
    const sourceLine =
      (i ? "　·　" : "  \n") +
      "**Reading edition**　·　[arXiv " +
      link.split("/").at(-1) +
      "](" +
      link +
      ")　·　" +
      scope +
      "　·　Lettered exhibits are editorial calculations.";
    const typeset = i
      ? excerpt
          .trim()
          .replace("# $\\pi_0$ :", "# $\\pi_0$:")
          .replace(
            "**Physical Intelligence**",
            "**Physical Intelligence**[^paper-1]",
          )
          .replace(
            "Zhilinsky [^paper-1] [https://physicalintelligence.company/blog/pi0]",
            "Zhilinsky  \n[Project page]",
          )
      : excerpt
          .trim()
          .replace(
            /^Songming Liu.*?Department of Computer Science/m,
            "Songming Liu∗, Lingxuan Wu∗, Bangguo Li, Hengkai Tan, Huayu Chen,  \nZhengyi Wang, Ke Xu, Hang Su†, Jun Zhu†[^paper-1]  \nDepartment of Computer Science",
          );
    if (!i)
      footnotes[0] =
        "[^paper-1]: ∗ Equal contribution. † Corresponding authors at dcszj@tsinghua.edu.cn";
    const edited = typeset.replace(
      /\n\n## Abstract|\n\n!\[Original figure\]/,
      (match) => sourceLine + match,
    );
    example = [integrateReadings(edited, i === 1), ...footnotes].join("\n\n");
    if (
      /\p{Script=Han}/u.test(example) ||
      example.includes("<!-- pagebreak -->")
    )
      throw Error(id + " 英文研读稿应为全英文的单篇连续正文");
  }
  if (type === "pptx") {
    const chapters = [
      "研究问题",
      "方法比较",
      "方法比较",
      "训练规模",
      "训练规模",
      "任务消融",
      "任务消融",
      "敏感性分析",
      "推理时序",
      "研究结论",
    ];
    const pages = example.trim().split(/\n---[ \t]*\n/);
    pages.splice(
      4,
      0,
      `<!-- layout: review-window -->
<!-- section: ROBOTICS　 /　05　采样权重 -->
<!-- citation: Black et al.　π₀, §V-A, Fig. 4　 ·　按任务与机器人组合的样本量换算 -->
## 样本多十倍，采样权重只增至 2.69 倍

π₀ 把任务与机器人组成一组。若该组共有 n 份样本，预训练时赋予它的权重与 n 的 0.43 次幂成正比。

### α = 0.43

![虚线标出样本量比为 10 的位置。上下两图共用横轴。](assets/vn-pi-weight.svg)

| 样本量比 | 权重比 | 单样本相对权重 |
| --- | ---: | ---: |
${[1, 2, 5, 10, 20, 50, 100].map((r) => "| " + r + " : 1 | " + weightRatio(r).toFixed(2) + " : 1 | " + (weightRatio(r) / r).toFixed(3) + " |").join("\n")}

#### 数量优势如何缩小
数量相差十倍时，每份样本平均分到的权重只有小组的 0.269 倍。这会降低过度代表的任务在训练中的占比。

#### 先分组，再加权
自采数据中有 7.97 亿步来自双臂设备。计算整体混合比例还需要各任务与设备组合的样本数。

<!-- notes: 原论文对每一组使用 n^0.43 权重。表中两列分别为 r^0.43 和 r^0.43 / r，r 表示相对于一组参照样本的数量倍数。这是代入公式的算例。图 4 右侧给出真实混合比例。 -->`,
    );
    pages.splice(5, 2, ...comparisonPages);
    const sources = [
      ["rdt", "pi"],
      ["rdt"],
      ["pi"],
      ["rdt", "pi"],
      ["pi"],
      ["rdt"],
      ["rdt"],
      ["rdt"],
      ["pi"],
      ["rdt", "pi"],
    ];
    if (pages.length !== chapters.length) throw Error("简报原文的分节有变动");
    example = pages
      .map((source, index) =>
        source
          .trim()
          .replace(
            /^<!-- layout: .* -->$/m,
            (s) =>
              s +
              "\n<!-- chapter: " +
              chapters[index] +
              " -->\n<!-- motion: " +
              [
                "fade",
                "wipe",
                "fade",
                "push",
                "wipe",
                "fade",
                "fade",
                "push",
                "wipe",
                "fade",
              ][index] +
              "+objects -->",
          )
          .replace(
            /<!-- notes: (.*?) -->/s,
            (_, body) =>
              "<!-- notes: " +
              body +
              "    " +
              sources[index].map(reading).join("    ") +
              " -->",
          )
          .replace(
            /ROBOTICS　 \/　\d\d/,
            "ROBOTICS　 /　" + String(index + 1).padStart(2, "0"),
          ),
      )
      .join("\n\n---\n\n")
      .replace(
        "把时间步换成轨迹数，还需逐条知道采样频率、持续时间和切分规则。",
        "轨迹长度由采样频率和时长共同决定。还要知道切分规则，才能由时间步换算到轨迹。",
      )
      .replace(
        "换到未见房间，完整模型多成功了三次",
        "在未见房间 3，预训练版多成功三次",
      )
      .replace("两种建模选择", "两条生成动作的路径")
      .replace("一条指令，两种动作策略", "双臂操作，如何生成动作？")
      .replace(
        "同样一句「倒出三分之一杯水」，机器人如何把语言变成双臂协同的连续动作？",
        "以 RDT-1B 的倒水任务为例，对读扩散去噪与 π₀ 的流匹配。两篇论文采用各自的评测协议。",
      )
      .replace(
        "先看策略生成什么，再看实验究竟测了什么。",
        "从一个动作块出发，跟踪训练样本的权重、整项任务的成败与控制器的更新间隔。",
      )
      .replace("Appendix D　 ·　Table 1", "Appendix D　 ·　Table I");
  }
  if (type === "html") example = robotReader(example);
  for (const asset of type === "html"
    ? [...item.assets, "pi0-original-language-guided-filmstrip-compressed.jpg"]
    : item.assets)
    if (example.includes("assets/" + asset))
      await fs.copyFile(
        root + "figures/" + asset,
        "templates/_assets/" + asset,
      );
  const source = paper
    ? `原作及图表权利归原作者。研读节选，原始文献与附录请见 ${link} 或工程完整样例 ${item.code}。改写为新研究时须整体更换作者、单位、图表、研究数据、图注与引文。`
    : "保留两项研究的出处和试验边界。改作其他研究时同步替换图表、读数、说明、数据源和交互或讲者备注。";
  const starter = paper
    ? paperDraft(i === 1)
    : type === "pptx"
      ? example
          .replace("双臂操作，如何生成动作？", "研究问题与两条技术路线")
          .replace(
            "以 RDT-1B 的倒水任务为例，对读扩散去噪与 π₀ 的流匹配。两篇论文采用各自的评测协议。",
            "用一个具体任务引入两种方法。以下图文为研读样例，请同步替换材料、署名和原文出处。",
          )
          .replaceAll("<!-- citation: ", "<!-- citation: 示例　/　")
      : example
          .replace("一句指令，", "研究问题，")
          .replace("双臂如何配合？", "如何设计对照？")
          .replace(
            "BIMANUAL MANIPULATION",
            "研读样稿　·　请同步替换图文和数据",
          );
  await writeEdition({
    id,
    type,
    name,
    description,
    capabilities,
    english: item.kind,
    version: type === "html" ? "4.1.0" : printEditionVersion,
    pages: paper
      ? 10
      : type === "pptx"
        ? example.split("\n\n---\n\n").length
        : item.pages,
    order: i + 1,
    editionTitle:
      type === "pptx"
        ? "双臂操作的扩散模型与流匹配"
        : type === "html"
          ? "双臂操作的任务、判据与时延"
          : i
            ? "π₀ · 视觉语言动作模型的推理时延"
            : "RDT-1B · 双臂操作的任务消融",
    synthetic: false,
    example,
    starter,
    render: paper
      ? {
          ...item.layout,
          accent: i ? "#005f60" : "#20497c",
          text: "#102237",
          chrome: {
            ...item.layout.chrome,
            header: {
              ...item.layout.chrome.header,
              left: i ? "ROBOT LEARNING" : "BIMANUAL MANIPULATION",
              right: "Research reader",
            },
            footer: {
              ...item.layout.chrome.footer,
              left:
                "Research notes    /    " +
                (i ? "Vision, language and control" : "Diffusion policies"),
            },
          },
        }
      : type === "pptx"
        ? robotRender
        : {
            ...item.layout,
            designVersion: "2.0.0",
            themeId: "style-signal",
            layoutId: "interactive",
            mode: "creative",
          },
    audience: "研究人员、机器人团队与技术评审",
    instructions: instructions + "\n\n" + source,
    format:
      item.format +
      "\n\n" +
      source +
      "\n\n" +
      (paper
        ? (i
            ? '题名和作者行后紧接开篇图。保留图片地址后的 "wide" 和独立图注，使图版在 Abstract 之前横跨双栏。后文的跨栏图排在下一页顶部。'
            : "保留第一行论文标题、作者机构行和 Abstract 二级标题的位置。先完整写完一节，再放图表。") +
          "使用 Markdown 脚注。保留手工图号，不叠加自动编号。英文稿连续排版。原图表保留数字编号，二次计算随文放置，使用英文字母和 Editorial 标记。"
        : type === "pptx"
          ? "使用 ROBOTICS 母版。按组替换 briefing 页中的题目、证据与注释。review-window 放一幅等比缩放的完整技术图、三至六列表格和两条解释。review-difference 填 2–4 组、2–6 个同单位类别，两表分别列原值和末组减去各基线的差值，图中用分组柱和菱形点对照。review-counts 逐行填入组名、分母与三项成功次数，分母统一为 2–12。review-sensitivity 指定每组的成功数和试验总数，至少有一次成功和一次失败，统一分母为 3–20。review-cycle 将计算与网络按毫秒记录，控制频率填 Hz，动作数填正整数。在 VibeNotes 修改源数据后重新导出，原生图表和派生表格会一起重算。SVG 图版、正文和备注须单独维护。逐页维护 chapter、citation 和 notes。motion 中的 fade、wipe、push 或 none 指定换页方式。+objects 让图版、文字、表格与试验点阵分别运动。仅需页内动画时用 none+objects。"
          : "保留内联样式与用户操作事件，图像使用项目内相对路径。消融表 ablation 提供四行源值，行 ID 与切换按钮一致。每行三列，当前分母均为八次。替换时同步更新判据、分母和换算值。末行联动差值按完整模型减去所选对照。单次剔除区间按保留的七次试验换算。左手定量只评分水量。推理时延与动作窗口按毫秒相除。相位示意为模拟数据，独立于论文实验。折叠或打印后仍需看到结论和来源。"),
  });
}
