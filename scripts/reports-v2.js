// Derive the release report from executed suites. Do not manufacture a
// complete result by aggregating partial reruns or stale offline receipts.
import fs from "node:fs/promises";
import { hash } from "../server/core/utils.js";
import { verifyPackedPreview } from "../server/library-preview-pack.js";
import { engineInfo } from "../server/render/index.js";

const json = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
const qa = (name) => json("qa/" + name + ".json");
const digest = async (file) => hash(await fs.readFile(file));
const run = await qa("verification");
const failures = [];
function verify(condition, message) {
  if (!condition) failures.push(message);
}
const expected = [
  "check",
  "build",
  "core-api",
  "render",
  "mcp-sdk",
  "v2",
  "templates",
  "components",
  ...(run.runs.some((s) => s.name === "previews") ? ["previews"] : []),
  "ui",
  "v2-ui",
  "acceptance",
  "offline",
];
verify(
  run.version === "2.0.0" &&
    run.complete &&
    run.selection === "all" &&
    run.runs.map((s) => s.name).join() === expected.join(),
  "缺少连续的 V2 全套验证",
);
const tests = { total: 0, passed: 0, failed: 0, skipped: 0, cancelled: 0 };
const batches = [];
for (const { name, exitCode, startedAt, finishedAt } of run.runs) {
  verify(exitCode === 0, "命令失败 " + name);
  const log = await fs.readFile("qa/logs/" + name + ".log", "utf8");
  const row = { name, exitCode, startedAt, finishedAt, sha256: hash(log) };
  if (["core-api", "render", "mcp-sdk", "v2"].includes(name)) {
    const count = (key) =>
      Number(log.match(new RegExp("^# " + key + " (\\d+)$", "m"))?.[1] ?? NaN);
    row.tests = {
      total: count("tests"),
      passed: count("pass"),
      failed: count("fail"),
      skipped: count("skipped"),
      cancelled: count("cancelled"),
    };
    for (const key in tests) tests[key] += row.tests[key];
    verify(
      row.tests.total > 0 && row.tests.passed === row.tests.total,
      "测试统计异常 " + name,
    );
  }
  batches.push(row);
}
const counts = {};
for (const [name, file] of Object.entries({
  templates: "templates/results",
  compatibility: "templates/compatibility",
  components: "components/results",
  workbench: "ui/results",
})) {
  const report = await qa(file);
  const rows = report.results ?? report;
  const passed = rows.filter((r) => r.status === "passed").length;
  counts[name] = {
    passed,
    total: rows.length,
    examples: new Set(rows.map((r) => r.id ?? r.case)).size,
  };
  verify(
    passed === rows.length && passed > 0 && !report.errors?.length,
    "存在未通过的用例 " + name,
  );
}
verify(counts.components.examples === 111, "未验证全部样例");
const previews = await json("library-previews/index.json");
verify(previews.engine === engineInfo.sourceHash, "预览与渲染器版本不一致");
for (const entry of Object.values(previews.entries))
  verify(
    await verifyPackedPreview(entry),
    "缺失或损坏的预览 " + entry.id + "/" + entry.format,
  );
if (run.runs.some((s) => s.name === "previews")) {
  for (const { id, format, digest } of await qa("components/results")) {
    const entry = previews.entries[digest];
    verify(
      entry?.id === id && entry.format === format,
      "缺少本轮组件预览 " + id + "/" + format,
    );
  }
}
const input = await qa("v2/input"),
  ui = await qa("v2/ui"),
  agent = await qa("v2/agent-check"),
  works = await qa("v2/works/results");
verify(
  input.issues.length === 0 && input.results.touch && input.results.mouse,
  "缺少触摸或鼠标记录",
);
verify(ui.checks.length && ui.errors.length === 0, "V2 工作台错误");
verify(
  agent.check.status === "passed" &&
    agent.diagnostic.status === "needs_revision",
  "缺少 Agent 故障与修复记录",
);
for (const [file, meta] of Object.entries(works.files))
  verify(
    meta.sha256 === (await digest("qa/v2/works/" + file)),
    "作品不匹配 " + file,
  );
for (const key of ["atlas", "report", "seminar", "lab"]) {
  const work = works.works[key];
  verify(
    work?.status === "passed" && work.reimport === "passed",
    "成品或回导失败 " + key,
  );
}
const offline = [];
for (const [dir, file] of [
  ["", "lab"],
  ["/works", "works/lab"],
]) {
  const target = "qa/v2/interop" + dir;
  const archive = await digest("qa/v2/" + file + ".vnote");
  const html = await digest("qa/v2/" + file + ".html");
  let hits = 0;
  for (const filename of (await fs.readdir(target)).sort()) {
    if (!filename.endsWith(".json")) continue;
    const r = await json(target + "/" + filename);
    if (r.sha256 !== archive || r.htmlSha256 !== html) continue;
    const ok =
      r.cases.length === 4 &&
      r.cases.every(
        (c) =>
          !c.errors.length &&
          c.results.length === 2 &&
          c.results.every((v) => v.error < 1e-8 && v.after.y !== v.before.y),
      );
    verify(ok, "离线输入失败 " + filename);
    offline.push({
      file,
      engine: r.engine,
      version: r.version,
      platform: r.platform,
      cases: r.cases.length,
      archive,
      html,
    });
    hits++;
  }
  verify(hits > 0, "无法匹配实际成品的离线记录 " + file);
}
const declarations = await qa("v2/declarations");
const result = {
  version: run.version,
  generatedAt: new Date().toISOString(),
  engine: engineInfo.sourceHash,
  platform: process.platform,
  node: process.version,
  failures,
  batches,
  tests,
  counts,
  previewEntries: Object.keys(previews.entries).length,
  declarations: declarations.filter((a) => a.source === "component").length,
  checks: ui.checks.length,
  interaction: {
    browser: input.browser,
    cpu: input.cpu,
    models: input.models,
    metrics: input.results.metrics,
  },
  agent: {
    client: agent.client,
    calls: agent.steps.length,
    status: agent.check.status,
  },
  offline,
  works: Object.fromEntries(
    Object.entries(works.works).map(([name, w]) => [
      name,
      { pages: w.pages, status: w.status, reimport: w.reimport },
    ]),
  ),
};
await fs.writeFile(
  "qa/v2/verification.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    tests,
    counts,
    offline: offline.reduce((sum, r) => sum + r.cases, 0),
    failures,
  }),
);
if (failures.length) process.exitCode = 1;
