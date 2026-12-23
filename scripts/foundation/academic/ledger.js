import { day, handoff } from "./diary.js";
import { fig, tab } from "./print.js";
import { ln, pt, label, text, box, many } from "./art.js";
import {
  papers,
  dprSplits,
  tasks,
  retrieval,
  delta,
  signed,
} from "./evidence.js";

const { bm25: b, dpr: d } = retrieval;
const rust = "#9C3A20",
  ink = "#26262C",
  pine = "#17635D",
  gray = "#656569";
const f = (n) => n.toLocaleString("en-US");
const kept = (n, k) => +((100 * k) / n).toFixed(2);
const url = papers.dpr[3];
const count = (i) => dprSplits.reduce((n, r) => n + r[i], 0);
const totals = [0, 1, 2, 3].map(count);
const axis = (x, w, steps, end) =>
  many(steps + 1, (i) => {
    const X = x + (w * i) / steps;
    return (
      ln(X, 64, X, 297, "#D1CECA", 1.5) +
      label(X, 332, String((i * end) / steps), 23, gray, "middle", 400)
    );
  });
const names = () =>
  tasks.map((s, i) => label(5, 98 + i * 46, s, 25, ink)).join("");
const dif = (r, i) => delta(r[0][i], r[1][i]);
const gap = (j, i) => delta(b[j][i], d[j][i]);
export const ledgerArt = {
  "dpr-splits": [
    "五个训练集的留存比例与移除题数，分别采用百分比和绝对数量刻度。",
    1200,
    343,
    () =>
      text(155, 34, "a　实际用于训练（%）", 26, pine, 670) +
      text(700, 34, "b　未进入训练的问题数", 26, rust, 670) +
      names() +
      axis(156, 410, 4, 100) +
      axis(700, 372, 4, 22000) +
      dprSplits
        .map(([n, k], i) => {
          const y = 90 + i * 46;
          return (
            box(156, y - 11, 4.1 * kept(n, k), 22, pine) +
            label(581, y + 8, kept(n, k).toFixed(2), 24, pine) +
            ln(700, y, 700 + ((n - k) * 372) / 22000, y, rust, 4) +
            pt(700 + ((n - k) * 372) / 22000, y, 8, rust) +
            label(1193, y + 8, f(n - k), 24, rust, "end")
          );
        })
        .join(""),
  ],
  "dpr-depth": [
    "从前 20 段扩展至前 100 段，各测试集的新增命中和两种检索器间差距如何变化。",
    1200,
    346,
    () => {
      // Keep signed depths on a common quantitative scale. Offset the
      // endpoint labels (not the endpoints) where two values are close.
      const y = (v) => 59 + (20 - v) * 9.58;
      const start = 827,
        end = 1063;
      const order = [0, 2, 1, 3, 4];
      const tones = [pine, "#354E76", "#2C8290", "#6A5C94", rust];
      const target = [75, 114, 164, 220, 300];
      return (
        text(5, 31, "a　扩大候选池后的命中增量（pp）", 25, ink, 670) +
        label(225, 75, "BM25", 23, pine, "middle") +
        label(411, 75, "DPR", 23, pine, "middle") +
        tasks
          .map((name, i) => {
            const top = 88 + i * 49;
            return (
              label(4, top + 31, name, 24, ink) +
              [dif(b, i), dif(d, i)]
                .map(
                  (v, j) =>
                    box(135 + j * 186, top, 181, 45, pine, v / 18) +
                    label(
                      225 + j * 186,
                      top + 31,
                      signed(v),
                      24,
                      v > 10 ? "#fff" : ink,
                      "middle",
                    ),
                )
                .join("")
            );
          })
          .join("") +
        ln(537, 6, 537, 338, "#D1CECA", 1.25) +
        text(568, 31, "b　DPR 与 BM25 的差值（pp）", 25, ink, 670) +
        ln(start - 14, y(0), end + 17, y(0), gray, 1.4, 1, "6 5") +
        label(start, 343, "Top-20", 22, ink, "middle") +
        label(end, 343, "Top-100", 22, ink, "middle") +
        order
          .map((i, j) => {
            const u = gap(0, i),
              v = gap(1, i),
              c = tones[i],
              a = y(u),
              z = y(v),
              t = target[j];
            return (
              label(564, t + 7, tasks[i], 22, c) +
              label(751, t + 7, signed(u), 23, c, "end") +
              ln(763, t, start, a, c, 1.2) +
              pt(start, a, 4.8, c) +
              ln(start, a, end, z, c, 3.8) +
              pt(end, z, 4.8, c) +
              ln(end, z, 1118, t, c, 1.2) +
              label(1196, t + 7, signed(v), 23, c, "end")
            );
          })
          .join("")
      );
    },
  ],
};
const sampleRow = ([n, k, v, t], i) => [
  tasks[i] || "合计",
  f(n),
  f(k),
  f(n - k),
  kept(n, k).toFixed(2),
  f(v),
  f(t),
];
export const firstDay =
  day("ledger", 1, "DPR 的训练题少了多少？") +
  `**起项　整理样本清单**　原表有两列 Train。先把原始训练题数和筛选后真正送进 DPR 的问题数拆开，再对齐开发集与测试集。

### 从一篇文章到一个检索单元

论文把维基百科正文切为互不重叠的 100 词段落，得到 21,015,324 个候选段。对于 NQ 和 SQuAD，标注段得先匹配到这个新语料库。遇到维基版本或清洗规则不同，原来有答案的题也可能匹配失败。

${fig("dpr-splits", "左图以各自的原训练集为分母。右图为筛除题数，两幅图按同一任务顺序排列。")}

${tab(
  "按论文表 1 逐列核对。训练留存率为实际题数除以初始题数，其余列的单位均为题。",
  [
    ["数据集", "初始训练", "实际训练", "筛除", "留存 / %", "开发", "测试"],
    ...dprSplits.map(sampleRow),
    sampleRow(totals, 5),
  ],
  { preset: "academic", variant: "grouped", groupStarts: [6] },
)}

### 分析　同样叫作筛除，规则有两种

TriviaQA、WebQuestions（WQ）与 CuratedTREC 只有问答对。作者用 BM25 排名前 100 的段落寻找正例，取第一个含答案的段落。若找不到，训练时丢弃该题。这三组数据的留存率也受检索器影响。

留存率最低的一组未必筛掉最多题。WQ 只保留 72.40%，少了 943 题。NQ 虽然保留 74.37%，却少了 20,288 题。按比例排序和按数量排序会给出不同的复核顺序。

${handoff("五组数据共筛掉 48,448 道训练题。测试集列单独保存，不从训练留存率推算测试命中率。", "锁定 Single 设置，把同一批测试题的前 20 段和前 100 段分别抄到检索表。")}

*[Karpukhin 等，EMNLP 2020，§4、表 1](${url}#page=4)　筛除数、留存率和合计为本日志复算。*`;
export const secondDay =
  day("ledger", 2, "扩大候选集，谁多找回了答案？", "contrast") +
  `**起项　对齐样本清单**　表 2 中的 BM25 与单任务 DPR 并排列出，依次对齐五个测试集。每题只要前 k 个候选中有一段含答案就记一次命中，检索出多个正确段落也只算一次。

${tab(
  "两组命中率各以本任务的测试问题数为分母。Δ 为 Top-100 减 Top-20，单位为百分点。",
  [
    ["任务", "BM25@20", "@100", "Δ BM25", "DPR@20", "@100", "Δ DPR"],
    ...tasks.map((task, i) => [
      task,
      ...[b, d].flatMap((r) => [
        r[0][i].toFixed(1),
        r[1][i].toFixed(1),
        signed(dif(r, i)),
      ]),
    ]),
  ],
  {
    preset: "analytical",
    variant: "grouped",
    groups: [
      { title: "样本", span: 1 },
      { title: "BM25", span: 3 },
      { title: "DPR", span: 3 },
    ],
  },
)}

${fig("dpr-depth", "a　底色越深，扩大候选池的增益越大。b　连线表示两种检索器的命中率之差随深度改变，虚线为零。")}

### 复核　把深度效应与检索器差异分开

NQ 上 BM25 多找回 14.6 个百分点，DPR 多找回 7.0 个百分点。按相同深度比较，两种方法的差距从 19.3 缩到 11.7 个百分点。扩大候选集后，两个检索器都提高了命中率，领先幅度却缩小了。

SQuAD 的顺序相反。DPR 从 63.2% 提高到 77.2%，还是低于同深度 BM25 的 80.0%。这一组需单独标出，避免用其他四组的方向概括全部数据。

### 边界　留给阅读器的问题

表 2 只检查候选里有没有答案。即使新增加的 80 段中出现了正确段落，阅读器也可能选错。因此表中保留两个深度的原始读数，暂不把新增命中写成最终答对。

${handoff("已核对 20 个命中率，保留 10 个按深度计算的差值。", "把表 4 的答案 EM 与 Top-20 并排，优先核查 TREC 和 SQuAD。")}

*[Karpukhin 等，EMNLP 2020，表 2](${url}#page=5)　原始命中率单位为 %，两排对照均取测试集。*`;
