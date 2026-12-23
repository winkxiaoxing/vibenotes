// A self-contained companion for the speaker. Public CSV data, rendered
// tables, speaker notes and the actual slide have separate origins.
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { DOMParser } from "linkedom";
import { hash } from "../../../server/core/utils.js";
import { datasets, exportTable, sources } from "./datasets.js";
import { sourceLabels, scAbstract } from "./reading-list.js";
import { chartSheet } from "./check-charts.js";
export const indexName = "按页查数.html";

// These are related public datasets. Slide-specific tables are read directly
// from the PPTX, including calculations which were absent from the paper.
const contents = {
  "study-spectral": [
    "推理路径",
    "自一致性解码",
    {
      4: ["reasoning", "answer-bounds"],
      5: ["task-gains", "reasoning"],
      6: ["reasoning"],
      7: ["reasoning"],
      8: ["inference"],
      9: ["prompt-comparison"],
      10: ["answer-bounds", "reasoning"],
    },
  ],
  slides: [
    "分组查询",
    "分组查询注意力",
    {
      4: ["attention"],
      5: ["attention"],
      6: ["attention"],
      7: ["kv-cache"],
      8: ["cache-series", "kv-cache"],
      9: ["cache-groups"],
      10: ["cache-scenarios"],
      11: ["attention", "kv-cache"],
    },
  ],
  "research-briefing": [
    "双臂操作",
    "双臂机器人学习",
    {
      6: ["rdt-total"],
      7: ["rdt"],
      8: ["rdt-omission", "rdt"],
      9: ["pi-timing", "pi-windows"],
      10: ["rdt"],
    },
  ],
  "role-service": [
    "检索评测",
    "检索评测工程师",
    {
      2: ["dpr-splits", "dpr-test", "dpr-selection"],
      3: ["dpr-splits"],
      4: ["dpr-test"],
      5: ["dpr-test"],
      6: ["dpr-test"],
      7: ["dpr-negatives"],
      8: ["dpr-test"],
      9: ["dpr-test"],
      10: ["dpr-selection", "dpr-test"],
      11: ["dpr-test"],
      13: ["dpr-selection"],
    },
  ],
  "role-curator": [
    "语料审核",
    "语料质量审核员",
    {
      2: ["fineweb-filters", "filter-boundaries"],
      4: ["fineweb-filters"],
      5: ["filter-boundaries", "fineweb-filters"],
      7: ["fineweb-endpoints"],
      8: ["paloma"],
      9: ["paloma"],
      11: ["fineweb-filters", "paloma"],
    },
  ],
  "annual-city": [
    "模型选型",
    "Llama 3 模型选型",
    {
      2: ["llama-december", "llama-interruptions"],
      5: ["kv-cache"],
      6: ["llama-interruptions"],
      7: ["llama-sft"],
      8: ["llama-sft"],
      9: ["llama-bench"],
      10: ["llama-bench"],
      11: ["llama-december"],
      12: ["llama-sft", "llama-interruptions"],
      13: ["llama-december"],
    },
  ],
  "annual-network": [
    "训练核算",
    "DeepSeek 训练核算",
    {
      2: ["deepseek-hours", "deepseek-base"],
      3: ["deepseek-september", "deepseek-hours"],
      4: ["deepseek-september"],
      6: ["deepseek-hours"],
      7: ["deepseek-hours"],
      8: ["deepseek-context"],
      9: ["deepseek-base"],
      10: ["deepseek-base"],
      11: ["deepseek-mtp-design"],
      12: ["mtp", "deepseek-mtp-design"],
      13: ["deepseek-hours", "deepseek-base", "mtp"],
    },
  ],
};
const el = (node, name) => Array.from(node.getElementsByTagName(name));
const norm = (s) => s.trim().replace(/\s+/g, " ");
const xml = async (zip, item) =>
  new DOMParser().parseFromString(
    await zip.file(item).async("string"),
    "text/xml",
  );
// Titles belong to the particular slide, not to the underlying paper.
// The chart columns retain their order and their unrounded worksheet data.
const titles = {
  "study-spectral": {
    2: ["行程分段与三条解题算式"],
    3: ["采样、抽取与表决的控制条件"],
    4: ["PaLM 六项准确率与增量"],
    5: ["五组模型的算术增量（百分点）"],
    6: ["六项任务的准确率（%）", "表决相对贪心的增量（百分点）"],
    8: ["三种基线的准确率与分差"],
    9: ["示范条件、准确率与变化率"],
    10: ["证据边界与复核"],
  },
  slides: {
    2: ["键值头数与张量大小"],
    3: ["初始化、续训与微调的保留项和变化"],
    4: ["每样本用时与平均分"],
    5: ["五项 ROUGE-1 得分", "相邻模型分差"],
    6: ["WMT、TriviaQA 与计时"],
    7: ["三种模型的缓存参数"],
    8: ["单序列缓存（GiB）"],
    9: ["三种头数的缓存容量（GiB）", "8 头相对两种假设的增减（GiB）"],
    10: ["批量、精度与因果位置对"],
    11: ["结论与比较条件"],
  },
  "research-briefing": {
    4: ["RDT-1B 轨迹与任务数", "π₀ 自采时间步与任务数"],
    5: ["采样权重的换算"],
    6: ["六个场景的成功率（%）", "完整模型增量（百分点）"],
    8: ["剔除一次试验的成功率（%）"],
    9: ["推理分项及传输耗时（ms）", "控制频率与窗口占比"],
  },
  "role-service": {
    2: ["职责与交付"],
    3: ["训练、开发和测试问题数"],
    4: ["Top-20 命中率与增量"],
    5: ["两种检索器的命中率（%）", "增加候选后的增量（百分点）"],
    7: ["负例设置与三档命中率"],
    8: ["检索命中和答案匹配的增量"],
    9: ["四种方法的 EM（%）", "DPR 多项相对三种基线的分差（百分点）"],
    10: ["按命中率和 EM 选择的差异"],
    11: ["检索证据与验证方法"],
    13: ["回放所需材料与交付标准"],
  },
  "role-curator": {
    2: ["岗位任务与发布条件"],
    3: ["从网页归档到筛选子集的操作条件"],
    4: ["过滤阈值、准确率和移除率"],
    5: ["重复行字符比例的边界判定"],
    6: ["教育筛选与标注样本"],
    7: ["三种语料的准确率（%）", "相邻语料的分差（百分点）"],
    8: ["七个领域的困惑度与变化率"],
    11: ["复盘事项、核验步骤与协作"],
  },
  "annual-city": {
    2: ["模型选型问题与证据记录"],
    3: ["四次模型发布的范围与选型记录"],
    4: ["四个训练阶段的方法与检查项"],
    5: ["三种规模的结构参数"],
    6: ["中断事件构成"],
    7: ["微调样本的轮次与长度"],
    9: ["三种规模的八项得分"],
    10: ["六项任务的后训练得分", "相邻模型规模的得分差值"],
    11: ["三个指令版本的得分与分差"],
    12: ["决策问题与补测需求"],
    13: ["选型的三步复核"],
  },
  "annual-network": {
    2: ["年度跟踪事项与核算范围"],
    3: ["各季度的模型进展与判断依据"],
    4: ["合并前后的代码得分与差值"],
    5: ["参数与专家的激活占比"],
    6: ["训练用量、占比与折算费用"],
    8: ["两轮上下文扩展的词元预算"],
    9: ["四个基座模型的六项成绩", "V3 与各基线的分差"],
    10: ["阅读理解与中文评测变化"],
    11: ["两种规模的消融条件"],
    12: ["多词元预测的九项对照"],
    13: ["训练核算的证据边界"],
  },
};
const chartNames = {
  "study-spectral": {
    6: [
      "任务",
      "PaLM 与 002 的逐组准确率（%）",
      "两个模型各自的策略差（百分点）",
    ],
    8: ["任务", "相对两种基线的增量（百分点）"],
  },
  slides: {
    5: ["摘要集", "三种模型的 ROUGE-1", "MQA 减 MHA", "GQA-8 减 MQA"],
    8: ["长度 / K", "三种模型的容量曲线（GiB）"],
    9: ["词元数", "三种配置的缓存（GiB）", "相对两种假设的容量差（GiB）"],
  },
  "research-briefing": {
    6: ["场景", "原始任务成功率（%）", "与 ACT、从头训练的分差（百分点）"],
    8: ["原成功数", "八次中成功一至七次的剔除算例（%）"],
    9: [
      "部署",
      "按部署切分的各阶段耗时（ms）",
      "推理时长占动作窗口的比例（%）",
    ],
  },
  "role-service": {
    5: [
      "测试集",
      "Top-20 与 Top-100 的命中率（%）",
      "两种检索器的命中率差值（百分点）",
    ],
    9: [
      "测试集",
      "四种方法的答案精确匹配率（%）",
      "与三个参照方法的差值（百分点）",
    ],
  },
  "role-curator": {
    7: [
      "评测",
      "八项成绩（%）",
      "FineWeb 减 C4（百分点）",
      "FW-Edu 减 FineWeb（百分点）",
    ],
  },
  "annual-city": {
    10: ["任务", "三种规模的任务分数", "70B 减 8B", "405B 减 70B"],
    11: ["任务", "3.3 版与两种旧版的分差"],
  },
  "annual-network": {
    4: ["评测", "V2.5 相对两种旧版的分差"],
    6: [
      "阶段",
      "正式训练用量（千 H800 GPU 小时）",
      "除预训练外的用量（千 H800 GPU 小时）",
    ],
    9: ["任务", "中英文任务与数学题的得分", "对照 V2、Qwen 和 Llama 的分差"],
  },
};
async function workbookRows(zip, slide, id, n) {
  const charts = el(slide, "c:chart");
  const settings = chartNames[id][n];
  assert.equal(Boolean(charts.length), !!settings, id + " charts " + n);
  if (!charts.length) return [];
  const [column, ...titles] = settings;
  assert.equal(titles.length, charts.length);
  const rels = el(
    await xml(zip, "ppt/slides/_rels/slide" + n + ".xml.rels"),
    "Relationship",
  );
  const workbooks = [];
  for (const [i, chart] of charts.entries()) {
    const key = chart.getAttribute("r:id");
    const rel = rels.find((r) => r.getAttribute("Id") === key);
    assert.ok(rel && rel.getAttribute("Type").endsWith("/chart"));
    const file = path.posix
      .resolve("/ppt/slides", rel.getAttribute("Target"))
      .slice(1);
    assert.match(file, /^ppt\/charts\/chart\d+\.xml$/);
    const cellMap = await chartSheet(zip, file);
    const rows = [];
    for (const [addr, v] of cellMap) {
      const [, letter, idx] = /^([A-Z])([1-9]\d*)$/.exec(addr);
      (rows[+idx - 1] ??= [])[letter.charCodeAt(0) - 65] = v;
    }
    assert.ok(rows.length > 1 && cellMap.size === rows.length * rows[0].length);
    assert.ok(rows.every((row) => row.length === rows[0].length));
    if (!rows[0][0])
      rows[0][0] =
        id === "research-briefing" && n === 9 && i === 1
          ? "时延 / ms"
          : id === "annual-network" && n === 6 && i === 1
            ? "范围"
            : column;
    workbooks.push({ name: titles[i], rows });
  }
  return workbooks;
}

function pptxTables(slide) {
  return el(slide, "a:tbl").map((t) => {
    const rows = el(t, "a:tr").map((row) =>
      el(row, "a:tc").map((cell) =>
        el(cell, "a:p")
          .map((p) =>
            el(p, "a:t")
              .map((run) => run.textContent)
              .join(""),
          )
          .join("\n")
          .trim(),
      ),
    );
    assert.ok(
      rows.length > 1 && rows.every((r) => r.length === rows[0].length),
    );
    return rows;
  });
}
export async function slideRecord(dir, t, bytes) {
  const [short, subject, related] = contents[t.id];
  const file = await JSZip.loadAsync(bytes);
  const src = await fs.readFile("templates/" + t.id + "/example.md", "utf8");
  const parts = src.trim().split("\n\n---\n\n");
  assert.equal(parts.length, t.pages, t.id);
  const pages = [];
  for (const [idx, md] of parts.entries()) {
    const n = idx + 1,
      ref = t.id + " " + n;
    const title = md.match(/^#{1,2} (.+)$/m)[1].replace("｜", " · ");
    const chapter = md.match(/<!-- chapter: (.*?) -->/)?.[1] || "题名页";
    const citation = norm(md.match(/<!-- citation: (.*?) -->/)[1]);
    const notes = norm(md.match(/<!-- notes: (.*?) -->/)[1]);
    const note = await xml(file, "ppt/notesSlides/notesSlide" + n + ".xml");
    assert.ok(
      norm(
        el(note, "a:t")
          .map((e) => e.textContent)
          .join(" "),
      ).includes(notes),
      ref + " notes",
    );
    const view = t.pagesData[idx];
    const image = await fs.readFile(path.resolve(dir, view.file));
    assert.equal(hash(image), view.sha256, ref + " image");
    const slide = await xml(file, "ppt/slides/slide" + n + ".xml");
    const tables = pptxTables(slide);
    const names = titles[t.id][n] || [];
    assert.equal(names.length, tables.length, ref + " native table names");
    const books = await workbookRows(file, slide, t.id, n);
    const keys = t.keys.filter((id) => notes.includes(sources[id][3]));
    assert.ok(keys.length, ref + " source");
    const data = related[n] || [];
    for (const key of data)
      assert.ok(
        datasets.some((d) => d.id === key && t.keys.includes(d.key)),
        ref + " " + key,
      );
    const slidesText = norm(
      el(slide, "a:t")
        .map((e) => e.textContent)
        .join(" "),
    );
    const talk = md
      .match(/<!-- notes: (.*?) -->/)[1]
      .split(/ {3,}/)[0]
      .replace(/ https:\/\/\S+ /g, "")
      .trim();
    assert.ok(talk.length > 5 && !talk.includes("https://"), ref + " talk");
    pages.push({
      title,
      chapter,
      citation,
      talk,
      keys,
      data,
      tables,
      charts: books.length,
      names,
      books,
      text: slidesText,
      src: "data:image/webp;base64," + image.toString("base64"),
    });
  }
  return {
    id: t.id,
    short,
    subject,
    genre: t.category,
    name: t.name,
    focus: t.focus,
    pages,
  };
}

export async function slideIndex(decks, selected) {
  const assets = (name) => fs.readFile(new URL(name, import.meta.url), "utf8");
  const [markup, styles, code] = await Promise.all(
    ["slide-index.html", "slide-index.css", "slide-index-controls.js"].map(
      assets,
    ),
  );
  const pages = decks.flatMap((d) => d.pages);
  assert.deepEqual(
    new Set(pages.flatMap((p) => p.data)),
    new Set(selected.map((t) => t.id)),
  );
  const keys = new Set([
    ...pages.flatMap((p) => p.keys),
    ...selected.map((t) => t.key),
  ]);
  const stats = {
    decks: decks.length,
    pages: pages.length,
    charts: pages.reduce((n, p) => n + p.charts, 0),
    tables: pages.flatMap((p) => p.tables).length,
    cells: pages.flatMap((p) => p.tables).flat(2).length,
    points: pages
      .flatMap((p) => p.books)
      .reduce((n, b) => n + (b.rows.length - 1) * (b.rows[0].length - 1), 0),
    datasets: selected.length,
    sources: keys.size,
  };
  const payload = {
    decks,
    labels: Object.fromEntries([...keys].map((k) => [k, sourceLabels[k]])),
    scAbstract,
    refs: Object.fromEntries([...keys].map((key) => [key, sources[key]])),
    data: Object.fromEntries(
      selected.map((t) => [t.id, { ...t, csv: exportTable(t) }]),
    ),
    stats,
  };
  const safe = JSON.stringify(payload)
    .replaceAll("<", "\\u003c")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
  const digest = createHash("sha256").update(code).digest("base64");
  const html = markup
    .replace("{{css}}", () => styles)
    .replace("{{digest}}", () => digest)
    .replace("{{data}}", () => safe)
    .replace("{{code}}", () => code);
  return { bytes: Buffer.from(html), stats };
}
