import test from "node:test";
import PptxGenJS from "pptxgenjs";
import JSZip from "jszip";
import { officeChartSeries } from "../server/render/review-canvas.js";
import { auditCharts } from "../scripts/foundation/academic/check-charts.js";
import {
  datedPages,
  isDailyLog,
  localDay,
  logDraft,
} from "../web/log-dates.js";
import {
  datasets,
  sources,
  exportTable,
} from "../scripts/foundation/academic/datasets.js";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { templateFacets, purposesByStyle } from "../shared/library-taxonomy.js";
import { checkReviewTable } from "../shared/academic-masters.js";
import {
  panelDifferences,
  axisFor,
  wrapCategory,
} from "../server/render/review-panels.js";
import { changeRows } from "../server/render/review-comparisons.js";
import { measureBounds } from "../server/render/review-registers.js";
import { phaseTotals, omissions } from "../server/render/review-experiments.js";
import { splitShares } from "../server/render/review-analysis.js";
import { comparisonFormat } from "../server/render/review-comparisons.js";
import { tableMarkup, tableSpec } from "../server/render/tables.js";
import {
  arithmetic,
  symbolic,
  reasoning,
  differences,
  t5,
  llamaShapes,
  cacheGiB,
  adapterBudget,
  adapterRanks,
  adapterScores,
  humanEval,
  passAtK,
  robots,
  timing,
  deepHours,
  llamaSft,
  tasks,
  retrieval,
  papers,
  allGains,
  taskGains,
  bySubject,
  palmArithmetic,
  selectionAudit,
  thresholdAudit,
  decemberBench,
  cacheScenarios,
  cacheHeads,
  cacheCurve,
  causalPairs,
  robotTotals,
  llamaInterruptions,
  unexpectedCount,
  contextPhases,
  fineEndpoint,
  mtp,
  onboard,
  remote,
  durationShare,
} from "../scripts/foundation/academic/evidence.js";

test("Academic shelf: seven purposes and separate examples and drafts", async () => {
  const types = { pdf: 0, pptx: 0, html: 0 },
    counts = { ...types };
  const purposes = new Set(),
    titles = new Set(),
    plates = new Set();
  const entries = await fs.readdir("templates", { withFileTypes: true });
  const fullCatalog = entries.some((entry) => entry.name === "paper-rdt");
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
    const read = (file) =>
      fs.readFile("templates/" + entry.name + "/" + file, "utf8");
    const meta = JSON.parse(await read("template.json"));
    const { visualStyle, purpose } = templateFacets(meta);
    if (visualStyle !== "grid") continue;
    assert.equal(meta.exampleIsSynthetic, false, meta.id);
    assert.equal(meta.id, entry.name);
    assert.ok(meta.editionTitle && !titles.has(meta.editionTitle), meta.id);
    titles.add(meta.editionTitle);
    purposes.add(purpose);
    types[meta.type]++;
    counts[meta.type] += meta.exampleSections || meta.examplePages;
    const ext = meta.type === "html" ? ".html" : ".md";
    const body = await read("example" + ext);
    const draft = await read("starter" + ext);
    assert.ok(draft.trim() && body.trim() && draft !== body, meta.id);
    if (meta.type === "pptx") {
      const notes = Array.from(
        body.matchAll(/<!-- notes: (.*?) -->/g),
        (m) => m[1],
      );
      assert.equal(notes.length, meta.examplePages, meta.id);
      for (const note of notes)
        assert.ok(
          Object.values(papers).some((p) => note.includes(p[3])),
          note,
        );
    }
    for (const [, asset] of body.matchAll(/\b(vn-[a-z0-9-]+\.svg)\b/g))
      plates.add(asset);
  }
  assert.deepEqual(types, fullCatalog ? { pdf: 10, pptx: 7, html: 3 } : { pdf: 7, pptx: 6, html: 2 });
  assert.deepEqual(counts, fullCatalog ? { pdf: 47, pptx: 82, html: 13 } : { pdf: 26, pptx: 72, html: 8 });
  assert.deepEqual(purposes, new Set(purposesByStyle.grid));
  assert.ok(plates.size >= 25);
  for (const asset of plates) {
    const source = await fs.readFile("templates/_assets/" + asset, "utf8");
    assert.match(source, /<svg[^>]+viewBox=/, asset);
    assert.doesNotMatch(
      source,
      /\b(?:Infinity|NaN|undefined)\b|<script|href="https?:/i,
      asset,
    );
  }
});

test("Comparison masters enforce measured units, dimensions and full numeric cells", () => {
  const pair = [
    ["任务", "起点", "终点"],
    ["A", "0", "100"],
    ["B", "0.001", "1.0"],
    ["C", "30", "19.0"],
  ];
  for (const layout of ["review-pairs", "review-wings", "review-range"]) {
    const valid = (rows) => checkReviewTable(layout, rows);
    assert.ok(valid(pair));
    assert.ok(!valid(pair.slice(0, 3)));
    for (const n of [
      "-1",
      "1.000001",
      "2e3",
      "3%",
      "",
      " 3",
      "—",
      "1,000",
      NaN,
    ])
      assert.ok(!valid(pair.with(1, ["A", n, "0"])), String(n));
    assert.equal(
      valid(pair.with(1, ["A", "101", "4"])),
      layout === "review-range",
    );
    assert.ok(!valid([...pair, ...pair.slice(1), ...pair.slice(1)]));
  }
  const heat = pair.map((row, i) => [...row, i ? "-51.32" : "列"]);
  assert.ok(checkReviewTable("review-heat", heat));
  assert.ok(!checkReviewTable("review-heat", pair));
  assert.ok(!checkReviewTable("review-heat", heat.with(1, ["A", "0", "0"])));
  assert.ok(
    !checkReviewTable(
      "review-heat",
      heat.map((row) => [...row, ...row]),
    ),
  );
  const format = comparisonFormat(["0.100", 10.2, "7"]);
  assert.equal(format(0.1 + 0.2, true), "+0.300");
  assert.equal(format(-17.9, true), "−17.900");
  assert.equal(format(-1e-8, true), "0.000");
  assert.equal(format(7), "7.000");
});

test("Journal numbers retain written precision, supporting grouping, minus and exponents", () => {
  const spec = tableSpec({
    caption: "预算",
    columns: 4,
    presentation: {
      preset: "academic",
      variant: "standard",
      groupStarts: [2],
      numeric: [],
      highlights: [{ row: 1, column: 2 }],
    },
    rows: [
      ["任务", "样本", "FLOPs", "编号"],
      ["A", "1,536", "1.2 × 10²⁰", "20,9"],
      ["B", "−5.0", "3 × 10⁻²", "21,1"],
      ["C", "0.12", "—", "10"],
    ].map((line, i) => ({
      header: i === 0,
      cells: line.map((text) => ({ text })),
    })),
  });
  const html = tableMarkup(spec, (x) => x);
  assert.equal((html.match(/<td class="vn-number"/g) || []).length, 6);
  assert.match(html, /data-best="true"[^>]*>1,536<span/);
  assert.ok(html.includes('padding-inline-end:2ch" data-dot'));
  assert.ok(html.includes("−5.0<span"));
  assert.ok(html.includes("3 × 10⁻²</td>"));
  assert.ok(html.includes('class="vn-table-group"'));
});

test("The self-consistency cross-tab retains the difference between 30 arithmetic gains and two ties elsewhere", () => {
  assert.equal(arithmetic.length, 6);
  assert.equal(symbolic.length, 6);
  const math = reasoning.flatMap((x) => differences(...x.math));
  const other = reasoning.flatMap((x) => differences(...x.other));
  assert.deepEqual(
    [
      math.length,
      other.length,
      math.filter((x) => x > 0).length,
      other.filter((x) => x === 0).length,
    ],
    [30, 30, 30, 2],
  );
  assert.equal(math.reduce((a, b) => a + b, 0).toFixed(1), "286.9");
  assert.deepEqual([Math.min(...math), Math.max(...math)], [1.8, 23.9]);
  assert.equal(
    differences(...reasoning.find((x) => x.model === "PaLM-540B").math)[
      arithmetic.indexOf("GSM8K")
    ],
    17.9,
  );
});

test("Keep published timings and cache arithmetic separate, and check budgets and denominators", () => {
  assert.deepEqual(
    t5.slice(2).map((row) => row.slice(0, 3)),
    [
      ["MHA", 1.51, 47.2],
      ["MQA", 0.24, 46.6],
      ["GQA-8", 0.28, 47.1],
    ],
  );
  assert.deepEqual(
    llamaShapes.map((m) => cacheGiB(m, 8192)),
    [1, 2.5, 3.9375],
  );
  for (const m of llamaShapes) {
    assert.equal(
      cacheGiB(m, 8192, m.queries) / cacheGiB(m, 8192),
      m.queries / m.kv,
    );
    assert.equal(cacheGiB(m, 8192, m.kv, 4, 1), 2 * cacheGiB(m, 8192));
  }
  for (const [which, r] of adapterBudget)
    assert.equal(which.split("+").length * r * 2 * 96 * 12288, 18874368);
  // The two LoRA tables report different values for the same nominal rank.
  assert.equal(adapterBudget[0][3], 91);
  assert.equal(adapterScores[3][2][adapterRanks.indexOf(8)], 90.7);
  assert.equal(
    deepHours.reduce((a, [, h]) => a + h, 0),
    2788,
  );
  assert.equal(llamaSft.reduce((a, [, s]) => a + s, 0).toFixed(2), "100.00");
  assert.equal(tasks[4], "SQuAD");
  assert.equal(differences(retrieval.bm25[0], retrieval.dpr[0])[4], -5.6);
  assert.deepEqual(
    robots
      .at(-1)
      .slice(1)
      .map((v) => (v * 8) / 100),
    [4, 5, 8],
  );
  assert.equal(
    timing.slice(0, 3).reduce((a, b) => a + b),
    73,
  );
  assert.equal(
    timing.reduce((a, b) => a + b),
    86,
  );
});

test("HumanEval pass@k matches exact enumeration of small candidate sets", () => {
  assert.equal(humanEval.at(-1)[1], 28.81);
  for (let n = 1; n <= 8; n++)
    for (let c = 0; c <= n; c++)
      for (let k = 1; k <= n; k++) {
        let total = 0,
          pass = 0;
        for (let mask = 1; mask < 1 << n; mask++) {
          if (mask.toString(2).split("1").length !== k + 1) continue;
          total++;
          if (mask & ((1 << c) - 1)) pass++;
        }
        assert.ok(Math.abs(passAtK(n, c, k) - pass / total) < 1e-12);
      }
  for (const input of [
    [0, 0, 1],
    [5, 6, 1],
    [5, -1, 2],
    [3, 1, 0],
    [3, 1, 4],
    [3, 0.1, 1],
  ])
    assert.throws(() => passAtK(...input), RangeError);
});

// Explicit changes still go through the conflict checker in resolveDesign.
test("ICLR profiles release inherited journal geometry and keep explicit overrides visible to validation", async () => {
  const { inheritConfig } = await import("../server/core/contracts.js");
  const { resolveDesign } = await import("../server/render/design.js");
  const { overrides, ...settings } = JSON.parse(
    await fs.readFile("templates/style-paper/render.json", "utf8"),
  );
  const original = { ...settings, templateOverrides: overrides };
  const baseline = structuredClone(original);
  for (const patch of [
    { publicationStyle: "iclr" },
    { ...structuredClone(original), publicationStyle: "iclr" },
  ]) {
    const current = inheritConfig(original, patch);
    assert.equal(current.overrides, undefined);
    assert.equal(current.templateOverrides, undefined);
    assert.equal(resolveDesign(current, "pdf").config.columns, 1);
  }
  const conflicting = inheritConfig(original, {
    publicationStyle: "iclr",
    overrides: { "chrome.header.enabled": true },
  });
  assert.throws(() => resolveDesign(conflicting, "pdf"), {
    code: "DESIGN_CONFLICT",
  });
  assert.deepEqual(original, baseline);
  assert.deepEqual(inheritConfig(original, {}), original);
});

const loadText = (id, file) =>
  fs.readFile("templates/" + id + "/" + file, "utf8");
const descriptions = {
  record:
    "一页对齐五个测试集的 Top-20 命中率和答案精确匹配率。附评测范围、反例和下一次复核所需的原始记录。",
  daily:
    "移动同一段证据，核对六组闭卷与单段问答结果，再用键值检索检查重复提问的适用范围。",
  test: "还原八组 Codex 结果，按组合计数复算 pass@k，再追踪 EvalPlus 扩充测试后发生的名次反转。",
  "style-brief":
    "用 LoRA 原论文的两组消融拆解投影选择与秩。复算适配器存储量，记录表间差异，并提出可验收的工程复核计划。",
};
test("Four journals distinguish dated editorial checks from blank calendar entries", async () => {
  const stamps = [],
    styles = new Set();
  for (const [id, description] of Object.entries(descriptions)) {
    const meta = JSON.parse(await loadText(id, "template.json"));
    assert.equal(templateFacets(meta).purpose, "daily");
    assert.equal(meta.description, description);
    const entries = (await loadText(id, "example.md")).split(
      "<!-- pagebreak -->",
    );
    assert.equal(entries.length, meta.examplePages, id);
    for (const [index, page] of entries.entries()) {
      const found = page.match(/\d{4}-\d\d-\d\d/g);
      assert.equal(found?.length, 1, id);
      const d = found[0];
      assert.equal(d, "2026-12-20");
      assert.ok(
        page.includes(d + "　复核 " + String(index + 1).padStart(2, "0")),
      );
      assert.doesNotMatch(page, /\d\d:\d\d|收工|明天|下周一/);
      assert.match(page, /小结|本项结果/);
      assert.match(page, /下次|后续|核查|下一/);
      stamps.push(d);
    }
    const empty = await loadText(id, "starter.md");
    assert.doesNotMatch(empty, /pagebreak|2026-12-/);
    const layout = empty.match(/<!-- layout: (log-[a-z]+) -->/)[1];
    assert.match(empty, /记录人/);
    assert.match(empty, /下个工作日/);
    styles.add(layout);
    const template = { ...meta, starterBody: empty };
    assert.ok(isDailyLog(template));
    assert.equal(localDay(new Date(2026, 11, 19, 0, 1)), "2026-12-19");
    const draft = logDraft(template, "2026-12-19", "workweek");
    assert.ok(!isDailyLog({ ...template, starterBody: draft.content }));
    assert.ok(!isDailyLog({ ...template, type: "pptx" }));
    assert.match(draft.title, /2026-12-21 至 2026-12-25$/);
    const one = datedPages(empty, "2026-12-19", "one");
    assert.equal(
      one.trim(),
      empty.trim().replace("年–月–日　星期几", "2026-12-19　周六"),
    );
    const seven = datedPages(empty, "2028-02-28", "week");
    assert.equal(seven.split("<!-- pagebreak -->").length, 7);
    assert.match(seven, /2028-02-29　周二/);
    assert.match(seven, /2028-03-05　周日/);
    const keys = Array.from(
      seven.matchAll(/<!-- layout: (log-[a-z]+) -->/g),
      (m) => m[1],
    );
    assert.equal(keys.length, 7);
    assert.equal(keys[0], layout);
    assert.equal(new Set(keys).size, 7);
    const tables = seven.match(/^\| .+(?:\n\| .+){5}/gm);
    assert.equal(tables.length, 7);
    assert.equal(new Set(tables).size, 7);
    const revised = empty.replace("—", "已记录");
    assert.equal(
      datedPages(revised, "2028-02-28", "week").split("已记录").length,
      8,
    );
    const custom = empty.replace(/^(\| [^|]+ \| )[^|]+/m, "$1自定义表头 ");
    assert.equal(
      datedPages(custom, "2028-02-28", "week").split("自定义表头").length,
      8,
    );
    assert.ok(keys.every((key, i) => key !== keys[i - 1]));
    assert.deepEqual(
      datedPages(empty, "2026-12-26", "workweek").match(/\d{4}-\d\d-\d\d/g),
      ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"],
    );
    assert.throws(() => datedPages(empty, "2027-02-29", "one"));
    assert.throws(() => datedPages(empty, "2026-12-18", "invalid"));
  }
  assert.equal(styles.size, 4);
  assert.deepEqual(stamps, Array(14).fill("2026-12-20"));
});
test("Year-end reviews and role reports cite actual work and identify missing evidence", async () => {
  for (const id of [
    "annual-network",
    "annual-city",
    "role-service",
    "role-curator",
  ]) {
    const annual = id.startsWith("annual-");
    const meta = JSON.parse(await loadText(id, "template.json"));
    assert.equal(templateFacets(meta).purpose, annual ? "annual" : "role");
    const source = (await loadText(id, "example.md")).replace(
      /<!--[\s\S]*?-->/g,
      "",
    );
    const parts = source.split("\n---\n");
    assert.equal(parts.length, meta.examplePages);
    if (annual) {
      assert.match(parts[0], /^# .*年终总结/m);
      assert.match(parts[0], /### 2024/);
      assert.match(parts[1], /2024/);
      assert.match(parts.at(-2), /年末/);
      assert.match(parts.at(-1), /步骤 \| 核查表 \| 输入/);
      assert.match(parts.at(-1), /### 04/);
      assert.doesNotMatch(source, /明年|2025 年工作计划/);
    } else {
      assert.match(parts[0], /^# .*述职汇报/m);
      assert.match(parts[1], /核查表/);
      assert.doesNotMatch(source, /我负责|本周我|接手一项|12 月 \d+ 日至/);
      assert.match(parts.at(-1), /配对回放|抽检/);
    }
  }
});
test("Published means, bounds and counterexamples follow their denominators", () => {
  assert.deepEqual([allGains.mean.toFixed(2), allGains.median], ["9.56", 8.95]);
  const m = taskGains.find((row) => row.task === "MultiArith");
  assert.deepEqual([m.mean, m.median], [11.96, 4.6]);
  for (const x of palmArithmetic) {
    for (const j of [0, 1])
      assert.equal(
        Math.round((x.fixed[j] - x.lost[j]) * 10),
        Math.round(x.gain * 10),
      );
  }
  assert.deepEqual(palmArithmetic.at(-1).fixed, [17.9, 43.5]);
  assert.deepEqual(palmArithmetic.at(-1).lost, [0, 25.6]);
  assert.equal(bySubject.length, 57);
  for (const [, old, next, gain] of bySubject)
    assert.equal(Math.round((next - old) * 10), Math.round(gain * 10));
  assert.equal(bySubject.filter((a) => a[3] < 0).length, 4);
  assert.equal(bySubject.filter((a) => a[3] === 0).length, 2);
  assert.equal(
    (
      bySubject.reduce((total, row) => total + row[3], 0) / bySubject.length
    ).toFixed(2),
    "7.03",
  );
  assert.deepEqual(
    selectionAudit.filter(([, a, b]) => a !== b).map(([k]) => k),
    ["WQ", "SQuAD"],
  );
  assert.deepEqual(
    thresholdAudit.filter(([, a, , b]) => a !== b).map(([k]) => k),
    ["1.01", "5.00"],
  );
  assert.equal(decemberBench.filter((row) => row[5] > row[4]).length, 7);
  assert.equal(cacheScenarios.length, 6);
  for (const [tokens, b, total, full, half] of cacheScenarios) {
    assert.equal(total, tokens * b);
    assert.equal(full, (2 * 80 * total * 8 * 128 * 2) / 2 ** 30);
    assert.equal(half, full / 2);
  }
  assert.deepEqual(
    [onboard, remote].flatMap((ms) =>
      [500, 800].map((w) => durationShare(ms, w)),
    ),
    ["14.60", "9.13", "17.20", "10.75"],
  );
});
test("Every published CSV carries its own measurement context and paper link", () => {
  assert.equal(new Set(datasets.map((d) => d.id)).size, datasets.length);
  for (const t of datasets) {
    const url = sources[t.key][3];
    const [header, ...rows] = exportTable(t).trim().split("\r\n");
    assert.match(header, /位置.+文献链接/);
    assert.equal(rows.length, t.rows.length);
    assert.match(url, /^https:\/\//);
    assert.ok(
      rows.every((row) => row.includes(url) && row.includes(t.locator)),
      t.id,
    );
  }
});

test("Source and change panels preserve pairing, baselines, sign and an honest zero", () => {
  const rows = ["A", "B", "C", "D"].map((name, i) => ({
    name,
    values: [
      [12.1, 10, 1],
      [11, 12, 1],
      [11, 9, 0],
      [13, 6, 0],
    ][i],
  }));
  const diffs = (kind, n) =>
    panelDifferences(kind, rows.slice(0, n)).map((r) => [r.code, r.values]);
  assert.deepEqual(diffs("profile", 2), [["B − A", [-1.1, 2, 0]]]);
  assert.deepEqual(diffs("profile", 3)[1], ["C − B", [0, -3, -1]]);
  assert.deepEqual(diffs("profile", 4)[1], ["D − C", [2, -3, 0]]);
  assert.deepEqual(diffs("compare", 4), [
    ["D − A", [0.9, -4, -1]],
    ["D − B", [2, -6, -1]],
    ["D − C", [2, -3, 0]],
  ]);
  assert.equal(changeRows([["tie", "0", "0"]])[0].rate, "—");
  assert.equal(changeRows([["fall", "40", "30"]])[0].rate, "−25.0%");
  for (const xs of [
    [0, 0],
    [-10.2, -1],
    [0.001, 0.003],
    [1, -88.3],
    [370.5, 404.5],
  ]) {
    const axis = axisFor(xs);
    assert.ok(axis.valAxisMinVal <= Math.min(0, ...xs));
    assert.ok(axis.valAxisMaxVal >= Math.max(0, ...xs));
    assert.ok(
      axis.valAxisMajorUnit > 0 && axis.valAxisMaxVal > axis.valAxisMinVal,
    );
  }
  assert.deepEqual(measureBounds([0, 0]), [-1, 1]);
  assert.equal(
    wrapCategory("MMLU-Pro", (s) => s.length, 6),
    "MMLU-\nPro",
  );
});
test("The ring and stacked share chart use their stated populations, including ties and an empty remainder", () => {
  const split = splitShares(deepHours.map((r) => r[1]));
  assert.equal(split.total, 2788);
  assert.equal(split.residual, 124);
  assert.deepEqual(
    split.share.map((n) => n.toFixed(2)),
    ["95.55", "4.27", "0.18"],
  );
  assert.deepEqual(
    split.conditional.map((n) => n?.toFixed(2) ?? null),
    [null, "95.97", "4.03"],
  );
  assert.deepEqual(splitShares([3, 3, 1]).conditional, [null, 75, 25]);
  assert.deepEqual(splitShares([0, 1, 0]).conditional, [null, null, null]);
});
test("A single trial and a control cycle use different denominators", () => {
  const controls = [
    ["A", "控制", "50", "25"],
    ["B", "控制", "20", "16"],
  ];
  const source = [
    ["阶段", "类别", "读数", "动作数"],
    ...timing.map((v, i) => [
      "s" + i,
      i === 3 ? "网络" : "计算",
      String(v),
      "—",
    ]),
    ...controls,
  ];
  const valid = (r) => checkReviewTable("review-cycle", r);
  assert.ok(valid(source));
  for (const item of [
    ["A", "控制", "0", "25"],
    ["A", "控制", "20", "0.25"],
    ["A", "计算", "50", "10"],
    ["A", "网络", "4", "—"],
  ])
    assert.ok(!valid(source.with(5, item)));
  const { local, remote, controls: readings } = phaseTotals(source.slice(1));
  assert.deepEqual([local, remote], [73, 86]);
  assert.deepEqual(
    readings.map((c) => [c.ms, c.localShare, c.remoteShare]),
    [
      [500, 14.6, 17.2],
      [800, 9.13, 10.75],
    ],
  );
  assert.deepEqual(omissions(5, 8), [57.1, 62.5, 71.4]);
  const table = [
    ["模型", "成功", "试验"],
    ["A", "4", "8"],
    ["B", "5", "8"],
    ["C", "2", "8"],
  ];
  assert.ok(checkReviewTable("review-sensitivity", table));
  for (const [k, n] of [
    ["0", "8"],
    ["8", "8"],
    ["9", "8"],
    ["2", "7"],
    ["2.1", "8"],
  ])
    assert.ok(
      !checkReviewTable("review-sensitivity", table.with(1, ["A", k, n])),
    );
  assert.equal(robotTotals.length, 6);
  assert.deepEqual(
    robotTotals.slice(-3).map((r) => ((r[5] - r[4]) * 8) / 100),
    [3, 2, 3],
  );
  const counted = [
    ["角色", "试验", "杯", "房间", "水量"],
    ...robots.map(([id, ...v]) => [id, "8", ...v.map((n) => String(n / 12.5))]),
  ];
  assert.ok(checkReviewTable("review-counts", counted));
  assert.ok(
    !checkReviewTable(
      "review-counts",
      counted.with(1, ["A", "8", "9", "0", "0"]),
    ),
  );
});
test("Nonuniform cache plots preserve real X values and prefill pair counts", () => {
  assert.deepEqual(cacheHeads.at(-1), [131072, 320, 5, 40]);
  assert.equal(cacheCurve.length, 9);
  const source = [
    ["词元", "小", "中", "大"],
    ...cacheCurve.map((r) => r.map(String)),
  ];
  assert.ok(checkReviewTable("review-curve", source));
  assert.ok(!checkReviewTable("review-curve", source.with(3, source[2])));
  for (const [n, ...vals] of cacheCurve)
    assert.deepEqual(
      vals,
      llamaShapes.map((m) => cacheGiB(m, n * 1024)),
    );
  assert.equal(causalPairs(131072, 1), 8590000128);
  assert.equal(causalPairs(32768, 4), 2147549184);
  assert.equal(
    cacheGiB(llamaShapes[1], 131072),
    cacheGiB(llamaShapes[1], 32768, 8, 4),
  );
  assert.deepEqual(
    contextPhases.map(([k, b, n]) => k * b * n * 1024),
    [62914560000, 62914560000],
  );
});
test("Published discrepancies are preserved, not backfilled from rounded percentages", () => {
  assert.equal(llamaInterruptions.length, 18);
  assert.equal(unexpectedCount, 419);
  assert.equal(llamaInterruptions[0][3], 30.1);
  assert.equal(
    ((llamaInterruptions[0][2] * 100) / unexpectedCount).toFixed(1),
    "35.3",
  );
  assert.deepEqual(llamaSft.at(-1).slice(3), [38135.6, 37395.2, 740.5]);
  assert.equal(fineEndpoint.length, 8);
  assert.equal(fineEndpoint.filter((row) => row[4] > row[3]).length, 5);
  assert.equal(mtp.length, 9);
  for (const i of [1, 3])
    assert.equal(mtp.filter((row) => row[i + 1] > row[i]).length, 8);
  const records = datasets.find((t) => t.id === "mtp").rows;
  assert.deepEqual(
    records.find((r) => r[0] === "HumanEval").slice(-2),
    [6.1, 9.2],
  );
  assert.equal(records.find((r) => r[0] === "DROP")[5], "F1");
});
test("Expanded registers admit the original forms and reject ragged or ambiguous input", () => {
  const grid = (h, w) => Array.from({ length: h }, () => Array(w).fill("例"));
  for (const [name, n, ok, bad] of [
    ["route", 5, [4, 6], [3, 5, 7]],
    ["plate", 7, [3, 4, 5, 6], [2, 7]],
    ["check", 6, [5, 6, 7, 8], [4, 9]],
  ]) {
    for (const k of ok)
      assert.ok(checkReviewTable("review-" + name, grid(n, k)));
    for (const k of bad)
      assert.ok(!checkReviewTable("review-" + name, grid(n, k)));
    assert.ok(
      !checkReviewTable("review-" + name, grid(n, ok[0]).with(2, ["A"])),
    );
  }
});

test("Office keeps zero as a number when editing the Excel sheet, and the audit rejects an empty cell", async () => {
  const sample = [
    { name: "涨跌", labels: ["负", "平", "正"], values: [-2.25, 0, 3.75] },
  ];
  const ppt = new PptxGenJS();
  for (const kind of ["bar", "line"]) {
    const slide = ppt.addSlide();
    slide.addChart(ppt.ChartType[kind], officeChartSeries(sample), {
      x: 1,
      y: 1,
      w: 7,
      h: 3,
    });
  }
  assert.deepEqual(sample[0].values, [-2.25, 0, 3.75]);
  assert.deepEqual(officeChartSeries([{ values: [null, 0] }])[0].values, [
    null,
    "0",
  ]);
  const zip = await JSZip.loadAsync(
    await ppt.write({ outputType: "nodebuffer" }),
  );
  const r = await auditCharts(zip, "Zeros");
  assert.equal(r.points, 6);
  assert.equal(r.zeros, 2);
  const sheet = "xl/worksheets/sheet1.xml";
  const workbook = zip.file(/^ppt\/embeddings\/.*\.xlsx$/)[0];
  const book = await JSZip.loadAsync(await workbook.async("nodebuffer"));
  const xml = await book.file(sheet).async("string");
  assert.match(xml, /<c r="B3"(?: t="n")?><v>0<\/v>/);
  book.file(sheet, xml.replace(/(<c r="B3"(?: t="n")?><v>)0<\/v>/, "$1</v>"));
  zip.file(workbook.name, await book.generateAsync({ type: "nodebuffer" }));
  await assert.rejects(
    auditCharts(zip, "Blank"),
    /Blank or nonnumeric chart cell B3/,
  );
});
