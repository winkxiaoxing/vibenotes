import { slideDraft } from "./starters.js";
import {
  academicMasters,
  academicLayouts,
  reviewTables,
  checkReviewTable,
} from "../../../shared/academic-masters.js";
import { writeEdition, json, printEditionVersion } from "./source.js";
import { plates } from "./figures.js";
import { papers, reading } from "./evidence.js";
export const cite = (key, locator, fields) => {
  const [authors, , venue] = papers[key];
  return {
    ...fields,
    credit: authors + "   ·   " + venue + "     /     " + locator,
    notes: fields.notes + "    " + reading(key) + "   " + locator,
  };
};
export const decimal = (n) => Number(n).toFixed(1);
export const pairRows = (header, labels, [a, b]) => [
  header,
  ...labels.map((s, i) => [s, decimal(a[i]), decimal(b[i])]),
];
export const plot = (type, title, unit, labels, series, source) => ({
  type,
  title,
  unit,
  labels: labels.map(String),
  series: series.map(([name, values]) => ({ name, values })),
  source,
});
export const cover = (section, title, lead, motif, image, notes) => ({
  layout: "front",
  section,
  title,
  lead,
  motif,
  image,
  notes,
  points: [],
});
export const page = (
  layout,
  chapter,
  title,
  lead,
  motif,
  media,
  points,
  notes,
  image,
) => ({ layout, chapter, title, lead, motif, media, points, notes, image });
const picture = (k) => `![${plates[k][0]}](assets/vn-${k}.svg)`;
const markdown = ([labels, ...rows]) =>
  [labels, labels.map((_, i) => (i ? "---:" : "---")), ...rows]
    .map((row) => "| " + row.join(" | ") + " |")
    .join("\n");
const generalNotes = `

## 准备评审

先确认听众、演讲时间和待决定的事项。把每个结论和相应图表、量纲、试验条件放在一起。文献结果和自行推导的数值应分开标注，推导和细节进入讲者备注。预览时核对图例、读数、溢出和备注。

## 插入公共组件

用 list_components 的 foundation 视图选案例，用 describe_expression 获取声明。在通用演示页上插入标为 component 的独立围栏。示例如下。

\x60\x60\x60component
component: info-block
variant: tip
preset: rule
data:
  title: 复核范围
  text: 一次只改变一个条件。记录输入、输出和仍未排除的原因。
\x60\x60\x60`;
export async function deck({
  id,
  series,
  name,
  english,
  audience,
  order,
  field,
  description,
  credit,
  pages,
}) {
  const master = academicMasters[series];
  const render = await json("templates/edition-pitch/render.json");
  Object.assign(render.overrides, {
    "slide.master.label": series,
    "color.accent": "#" + master.brand,
    "color.text": "#" + master.ink,
    "color.paper": "#" + master.paper,
    "data.palette.categorical": [master.brand, master.mark].map((s) => "#" + s),
    "chrome.footer.enabled": false,
  });
  const story = pages
    .map(
      (
        {
          layout,
          chapter,
          section,
          title,
          lead,
          motif,
          image,
          notes,
          points,
          media,
          credit: source,
        },
        i,
      ) => {
        const key = i ? "review-" + layout : "study-front",
          [imgs, low, high] = academicLayouts[key];
        const isTable = Object.hasOwn(reviewTables, layout);
        if (
          !!imgs !== !!plates[image] ||
          low > points.length ||
          high < points.length ||
          !notes ||
          title.length > 32 ||
          !lead ||
          lead.length > 88 ||
          !motif ||
          motif.length > 24 ||
          points.some(([h, p]) => !h || h.length > 21 || !p || p.length > 85) ||
          (isTable &&
            !checkReviewTable(
              key,
              media.map((r) => r.map(String)),
            )) ||
          (i && !chapter)
        )
          throw Error(id + " " + (i + 1) + " " + key + " " + title);
        const mode =
          layout === "route" || layout === "plan"
            ? "push"
            : ["photo", "plate"].includes(layout)
              ? "wipe"
              : "fade";
        return [
          [
            `<!-- layout: ${key} -->`,
            `<!-- section: ${section || field} -->`,
            chapter && `<!-- chapter: ${chapter} -->`,
            `<!-- motion: ${mode}+objects -->`,
            `<!-- citation: ${source || credit} -->`,
            (i ? "## " : "# ") + title,
          ]
            .filter(Boolean)
            .join("\n"),
          lead,
          "### " + motif,
          image && picture(image),
          media &&
            (isTable
              ? markdown(media)
              : "\x60\x60\x60chart\n" +
                JSON.stringify(media, null, 2) +
                "\n\x60\x60\x60"),
          ...points.map(([h, p]) => "#### " + h + "\n" + p),
          "<!-- notes: " + notes + " -->",
        ]
          .filter(Boolean)
          .join("\n\n");
      },
    )
    .join("\n\n---\n\n");
  const tables = [
    ...new Set(
      pages.map((p) => p.layout).filter((k) => Object.hasOwn(reviewTables, k)),
    ),
  ];
  const foundation =
    id === "slides"
      ? (await json("templates/slides/template.json")).foundation
      : undefined;
  if (foundation)
    Object.assign(foundation, {
      title: pages[0].title.replace("｜", ""),
      summary: description,
    });
  await writeEdition({
    id,
    order,
    name,
    type: "pptx",
    english,
    audience,
    description,
    render,
    foundation,
    version: printEditionVersion,
    synthetic: false,
    pages: pages.length,
    example: story,
    starter: slideDraft(id, story),
    editionTitle: pages[0].title.replace(
      "｜",
      id.startsWith("annual-") || id.startsWith("role-") ? " · " : "",
    ),
    capabilities: [
      "原生动效",
      "对象动画",
      "可编辑图表",
      "原生表格",
      "分章导航",
      "演讲者备注",
      ...(tables.includes("matrix") ? ["数值矩阵"] : []),
      ...(tables.includes("bridge") ? ["瀑布图"] : []),
      ...(tables.includes("heat") || tables.includes("effects")
        ? ["数值热图"]
        : []),
      ...(pages.some((p) =>
        ["profile", "compare", "difference", "multiples"].includes(p.layout),
      )
        ? ["并列对照图"]
        : []),
      ...(tables.includes("benchmark") ? ["多基线比较"] : []),
      ...(tables.includes("mix") ? ["分项构成"] : []),
      ...(tables.includes("curve") ? ["XY 散点连线图"] : []),
      ...(tables.includes("pairs") || tables.includes("slope")
        ? ["差值图"]
        : []),
      "矢量图",
    ],
    instructions:
      `面向${audience}。${description}

示例据公开论文编写，每页脚注给出出处和表号，完整引文在讲者备注内。文献中的实验结果、按原表计算的差值和结构示意须分别注明。写入自己的材料时，请同步替换来源、题目、读数、图注及备注。确认模型版本、评测集、解码条件、指标方向和分母后再作比较。` +
      (id.startsWith("role-")
        ? "\n\n## 述职汇报\n\n开头写明任职期间与岗位。围绕个人行动、交付物、结果、未完成的工作和所需协作组织证据。文献作者的实验、本人复核和团队协作分开标注。样例依据公开论文的复核工作编制，未经实测的部分只列核验条件。"
        : id.startsWith("annual-")
          ? "\n\n## 年终总结\n\n首表按年初目标与年底实绩逐项核对。年度进展以可靠的日期为准。区分研究报告提交、公开发布、内部验收三类时间。列明本年未完成项。下一年按季度写交付、责任和验收。样例按发布日期复核公开资料，以核查表列出缺失证据。"
          : id === "slides"
            ? generalNotes
            : ""),
    format: `# ${name} · 版式与讲述

${master.note}

画布为 16:9，使用 presentation，母版 ${series}。用单行 --- 分页。保留 layout、section、chapter、motion、citation 和 notes。封面用全角竖线分成两行。内页 chapter 指定当前章，同名页自动合并为同一章签，建议 2–7 个短章名。三级标题为核心读数，四级标题和段落为一组讲解。表格、图表与结构图各占自己的位置。技术图保留四边。

## 数据填写

${tables.map((k) => "- review-" + k + "　" + reviewTables[k][3]).join("\n")}
${pages.some((p) => p.layout === "multiples") ? "- review-multiples　3–8 个类别，2–4 组同单位数据，原值图按组比较，分差图共用另一量程。两张表分列原值和增减。差值表给出 B−A，三组另算 C−B，四组改为 B−A 和 D−C。" : ""}
${pages.some((p) => p.layout === "difference") ? "- review-difference　2–6 个类别，2–4 组同单位数据，末组逐一减去基线。两图之间分列原值表与差值表。" + (series === "GROUPED" ? "序列长度用升序的 K 档位。正值可用对数刻度比较倍数，跨零面积图显示容量增减。" : "按雷达轴读各组数值，按横条方向读正负差。") : ""}
${pages.some((p) => p.layout === "profile") ? "- review-profile　3–8 个类别，2–4 组同单位数据。左侧分组柱显示原值，右侧独立点标出组内差。两组算 B−A，三组算 B−A 和 C−B，四组算 B−A 和 D−C。表头随类别对齐，组名建议不超过六个汉字。" : ""}

${pages.some((p) => p.layout === "compare") ? "- review-compare　2–6 个类别，2–4 组同单位数据。末组减去其余每一组。百分数用百分点报告差值。" : ""}

图表区使用 chart 数据块。各组对照共用同一单位，趋势页保留采样顺序。表格中的数值用十进制，单位写入表头或单位列。修改源表后重新导出会重算原生图表和派生数字。图版中的 SVG 属于独立插图，请同步替换。叙述文字、题眼和备注由作者复核。在 PowerPoint 内单改图表工作簿时，旁边的独立表格和文本框不会跟随更新。

${tables.includes("targets") ? "达标方向必须填 ≥ 或 ≤。表中百分比直接填 83 这样的数值。达标数按项目分别计数，百分比的差按百分点读。" : ""}
${pages.some((p) => p.layout === "hub") ? "交接图中，四个四级标题可从同一天的时刻起笔，例如 09:12　受理。四个时刻严格递增时会按时距排布，并显示经过的分钟数。跨日请改用日期和事件描述。" : ""}
${pages.some((p) => p.layout === "signal") ? "信号页 chart 的 annotation 指向需核对的点，series 和 point 从 1 起算。两条曲线中若第一条有标记、第二条是常数，则额外给出首次达到参考线与最大值首次出现的位置。其余曲线对读同一位置的值。" : ""}

## 页内动画

+objects 会让题目和第一组材料在进入页面后自动出现。继续单击依次显示其余证据、解释或判断。数字、插图、图表和移动标记使用各自的动作。fade、push 和 wipe 只指定翻页方式，用 none+objects 可关闭翻页效果。+build 可换成分组淡入，删掉后缀只留切换，none 关闭两者。静态预览和打印保留全部内容。`.replace(
      /\n{3,}/g,
      "\n\n",
    ),
  });
}
