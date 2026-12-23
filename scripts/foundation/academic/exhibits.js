import { json } from "./source.js";
import { mdMeta, mdTable, plate, paper } from "./print.js";
import {
  arithmetic,
  modelGains,
  taskGains,
  allGains,
  robots,
} from "./evidence.js";
import { saveArt } from "./art.js";
import { exhibitFigures } from "./print-figures.js";
import { patterns } from "../../../server/render/editorial-patterns.js";
await saveArt(exhibitFigures);
const vote = "study-vote",
  water = "study-bimanual";
const data = [
  ["模型", ...arithmetic, "均值"],
  ...modelGains.map(({ name, row, mean }) => [
    name,
    ...row.map((v) => v.toFixed(1)),
    mean.toFixed(2),
  ]),
  [
    "等权均值",
    ...taskGains.map((d) => d.mean.toFixed(2)),
    allGains.mean.toFixed(2),
  ],
];
const experiment = [
  ["模型", "杯 2", "房间 3", "水量", "房间 3 成功"],
  ...robots.map(([key, ...v]) => [
    key,
    ...v.map((n) => n.toFixed(1)),
    (v[1] * 8) / 100 + " / 8",
  ]),
];
const source = (key) => "vn-" + key + ".svg";
const picture = (id, key) => plate(id, source(key), exhibitFigures[key][0]);
const field = (meta, blocks) =>
  [mdMeta(meta) + "<!-- layout: cover -->", ...blocks].join("\n\n");
const robotPlate = plate(
  "edition-" + water,
  "rdt-original-water.jpg",
  "左手三分之一与右手三分之二两项水量测试，每组各八次。",
);
const common = { pages: 1, audience: "学术会议、开放日与研究讨论" };
const exhibits = [
  {
    id: "study-acoustics",
    pin: vote,
    order: 22,
    name: "推理路径 · 研究壁报",
    english: "Voting over reasoning paths",
    title: "多条推理路径如何改变答案？",
    subtitle: "自一致性解码的五组模型对照与六项算术评测",
    author: "LANGUAGE MODELS     /     SELF-CONSISTENCY     ·     ICLR 2023",
    description:
      "上半幅重建行程问题和六组准确率，下半幅用同一色标对读 30 个差值。零增益的反例另列。",
    accent: "#244b89",
    capabilities: ["数值热图", "成对点图", "差值比较", "计算条件"],
    instructions:
      "标题与署名留在上沿。先放双图，后填主结果、差值表和两段解释。表格中的六个数值列应为可直接比较的非负数，颜色依六个任务列的最大值计算。末行按配置等权，末列按任务等权，不重复纳入下一次汇总。保留右侧增量的单位和精度。图中数值由插图文件提供，更新表格时需另换配图。",
    nodes: [
      picture("edition-" + vote, "vote-panel"),
      "+17.9 pp",
      "PaLM-540B 在 GSM8K 上的准确率从 56.5% 提高到 74.4%。每题采样 40 次，按答案频数表决，报告十轮平均准确率。",
      "## C　自一致性相对贪心解码的准确率增量（百分点）",
      mdTable(data),
      "色深表示增幅。GPT-3 对应 code-davinci-001 / 002。末行按配置、末列按任务等权。",
      "## D　同一答案的两种推法",
      "贪心解码遗漏末段 15 英里。采样 A 扣除首尾两段，B 先求第二站位置，两条路径都得到 25。原表只节选两条路径，无法复原 40 票的分布。",
      "## E　增益有边界",
      "MultiArith 的增幅均值为 11.96，中位数仅为 4.6。换到四词末字母拼接，UL2 和 LaMDA 投票前后分别持平于 0% 和 8.2%。",
      "Wang et al.  Self-Consistency Improves Chain of Thought Reasoning in Language Models.  ICLR 2023, Tables 2–4.　图 A 据表 4 重绘，图 B 与表 C 的差值据表 2 计算。arXiv 2203.11171",
    ],
    draft: [
      picture("edition-" + vote, "vote-panel"),
      "Δ pp",
      "写明主结果、比较条件、差值和分母。上图为 Wang 等的算术示例，使用自己的数据时请同步更换两幅图。",
      "## C　数据矩阵与单位",
      mdTable([
        ["对象", 1, 2, 3, 4, 5, 6, "均值"],
        ...[1, 2, 3, 4, 5].map((i) => ["条件 " + i, 1, 2, 3, 4, 5, 6, "3.50"]),
        ["均值", 1, 2, 3, 4, 5, 6, "3.50"],
      ]),
      "示例色标。写明数值方向、取样方式和模型版本。",
      "## D　个案复核",
      "对照图 A 与图 B 解释同一条记录的两种处理过程。",
      "## E　适用条件",
      "列出一项反例，说明哪些外推没有数据支持。",
      "来源　图形示例据 Wang 等，ICLR 2023，表 2、4。替换原始数据后同步更新出处。",
    ],
  },
  {
    id: "study-robot",
    pin: water,
    order: 21,
    name: "双臂操作 · 实验壁报",
    english: "Scoring bimanual manipulation",
    title: "倒准水量就算任务成功吗？",
    subtitle: "双臂操作的评分单位与小样本消融　 /　RDT-1B",
    author:
      "ROBOT LEARNING     /     BIMANUAL MANIPULATION     ·     ICLR 2025",
    description:
      "保留原论文的两组量杯照片，将未见房间中的成功率还原为 32 次试验的计数图，分开解释水量和整项操作。",
    accent: "#19685d",
    capabilities: ["原始实验图", "试验计数图", "单元格数据条", "分项评分"],
    instructions:
      "先放完整实拍序列，后放按组重画的计数图。主图不得裁掉试验标记。表内三列百分比用同一把尺，数据条从 0 延至各自读数，整格宽度代表 100%，末列为房间 3 的成功次数与分母。试验次数、成功率、比较差值和判据须逐项对应。更换材料时请同时更换两张图片。",
    nodes: [
      robotPlate,
      "A　原论文图 10。左手倒至三分之一杯，右手倒至三分之二杯。每组各试八次，勾叉只按水量判定。",
      picture("folio-events", "robot-events"),
      "+37.5 pp",
      "换到未见房间 3，完整模型成功 5 次，从头训练的版本成功 2 次。相差 3 次，折合 37.5 个百分点。每次成败占 12.5 个百分点。",
      "## C　成功率（%）与倒水成功次数",
      mdTable(experiment),
      "## D　100% 对应哪一步",
      "水量列只判左手是否倒至三分之一杯。杯 2 换用未见过的杯子，房间 3 在新场地倒水。后者还须放回瓶子。前两列按整项任务计分。",
      "## 同列比较",
      "房间 3 中，小模型和完整模型均为 5 / 8。若剔除一次成功或失败，各自可变为 4 / 7 或 5 / 7。这个范围只描述单次试验的影响，不能当作置信区间。",
      "Liu et al.  RDT-1B: a Diffusion Foundation Model for Bimanual Manipulation.  ICLR 2025, §5.1, Figure 10, Table 2.　图 A 为原图，图 B 按表 2 换算，表 C 列名译写。arXiv 2410.07864",
    ],
    draft: [
      robotPlate,
      "A　保留标记与原始图号，说明每一组的指令和判分标准。",
      picture("folio-events", "robot-events"),
      "Δ pp",
      "填写比较对象、成功次数、分母和百分比差值。两幅图均为原论文案例，请同步替换。",
      "## C　分项成功率（%）",
      mdTable([
        ["版本", "条件一", "条件二", "条件三", "二的计数"],
        ["基线", 25, 50, 75, "4 / 8"],
        ["对照", 50, 75, 100, "6 / 8"],
        ["消融", 25, 25, 50, "2 / 8"],
        ["完整", 75, 75, 100, "6 / 8"],
      ]),
      "## D　判分对象",
      "区分整项操作与单项判定。说明表中哪些列对应主图，哪些来自另一个场景。",
      "## 适用范围",
      "写明哪一组结果构成反例，保留待复查的数据。",
      "来源　图例据 Liu 等，RDT-1B，图 10、表 2。替换原始材料后更新出处。",
    ],
  },
];
for (const {
  pin,
  accent,
  title,
  subtitle,
  author,
  nodes,
  draft,
  ...rest
} of exhibits) {
  const render = await json("templates/poster-court/render.json");
  const { front } = patterns[pin];
  Object.assign(render.overrides, {
    "chrome.header.left": "研究壁报",
    "color.text": front.ink,
    "color.accent": accent,
    "color.paper": front.stock,
    "data.palette.categorical": [front.ink, accent],
  });
  await paper({
    ...common,
    ...rest,
    title,
    render,
    example: field({ title, subtitle, author }, nodes),
    starter: field(
      {
        title: "研究问题与主要发现",
        subtitle: "研究对象与比较条件",
        author: "作者　/　单位　/　图表与读数为示例",
      },
      draft,
    ),
    format:
      "保留 edition-" +
      pin +
      " 标记、字段次序和图注。" +
      rest.instructions +
      " 版面按一张 A4 竖页设计。若文字超出图版，会回到正常分页，请缩短再复核。",
  });
}
