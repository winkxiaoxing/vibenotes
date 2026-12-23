import fs from "node:fs/promises";
import { readComponentCatalog } from "../server/component-catalog.js";

// Historical V1 report generator. Its prose describes the original scope.
await fs.mkdir("qa/reports-v1",{recursive:true});
const read = async (file, fallback) => {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
};
const cell = (value) =>
  String(value ?? "")
    .replaceAll("|", "\\|")
    .replaceAll("\n", " ");
const table = (headers, rows) =>
  "| " +
  headers.join(" | ") +
  " |\n|" +
  headers.map(() => "---").join("|") +
  "|\n" +
  rows.map((row) => "| " + row.map(cell).join(" | ") + " |").join("\n") +
  "\n";
const tap = async (name) => {
  const log = await fs.readFile(`qa/logs/${name}.log`, "utf8").catch(() => "");
  return Object.fromEntries(
    ["tests", "pass", "fail"].map((key) => [
      key,
      Number(log.match(new RegExp(`^# ${key} (\\d+)$`, "m"))?.[1] ?? NaN),
    ]),
  );
};
const { records: components, families } = await readComponentCatalog(),
  componentResults = await read("qa/components/results.json", []),
  componentFollowups = await read("qa/components/results-targeted.json", []),
  templateResults = await read("qa/templates/results.json", []),
  legacyResults = await read("qa/templates/compatibility.json", []),
  ui = await read("qa/ui/results.json", { results: [], errors: [] }),
  install = await read("qa/clean-install.json", { results: [] }),
  review = await read("qa/review/index.json", []),
  visual = await read("qa/review/visual-notes.json", { templates: [] }),
  verification = await read("qa/verification.json", { runs: [] }),
  external = await read("qa/agent/external-client.json", { passed: false }),
  selfTest = await read("qa/agent/model-driven-self-test.json", {
    outputs: [],
    reviews: [],
    log: [],
  }),
  placementChecks = await read("qa/templates/motion-placements.json", []),
  motionPerformance = await read("qa/performance/motion.json", { results: [] }),
  gallery = await read("qa/performance/gallery.json", { results: {} }),
  galleryBefore = await read("qa/performance/gallery-before.json", {}),
  galleryPrior = await read("qa/performance/gallery-prior-families.json", {
    results: {},
  }),
  formalBefore = await read("qa/performance/formal-before.json", {
    results: [],
  }),
  formal = await read("qa/performance/formal-font-workers.json", {
    results: [],
  }),
  densityBenchmark = await read("qa/performance/formal-publication.json", {
    results: [],
  }),
  showcase = await read("qa/showcase/installed.json", { notes: [] }),
  verifiedShowcase = await read("qa/showcase/verified.json", { notes: [] }),
  focusedShowcase = await read("qa/showcase/focused.json", { notes: [] }),
  publicationUX = await read("qa/local-service.json", {}),
  performance = await read("qa/performance/results.json", {}),
  fontPerformance = await read("qa/performance/html-fonts.json", {
    results: [],
  }),
  project = await read("qa/project/manifest.json", { receipts: [] }),
  core = await tap("core-api"),
  render = await tap("render"),
  mcp = await tap("mcp-sdk"),
  rows = [];
const professional = [];
for (const id of await fs.readdir("templates"))
  if (id.startsWith("style-"))
    professional.push(await read(`templates/${id}/template.json`, {}));
const placementCount = professional.reduce(
  (sum, t) => sum + (t.motionExamples?.length || 0),
  0,
);
const advancedCount = components.filter((c) => c.group === "advanced").length;
const advancedFamilies = families.filter(
  (family) => family.group === "advanced",
).length;
const currentEvidence = new Map(
  [...verifiedShowcase.notes, ...focusedShowcase.notes].map((note) => [
    note.id,
    note,
  ]),
);
const verifiedSourceNumbers = [...currentEvidence.values()].reduce(
  (sum, note) => sum + (note.sourceNumbersVerified || 0),
  0,
);
const firstOutput = [...selfTest.outputs].sort(
    (a, b) => a.revision - b.revision,
  )[0],
  firstJob = selfTest.log.find(
    (row) =>
      row.session === 1 &&
      row.name === "get_render_job" &&
      !row.isError &&
      row.content?.some((c) => c.text?.includes(firstOutput?.id)),
  )?.arguments?.jobId;
const selfPassed =
  selfTest.sessionCount === 2 &&
  selfTest.specificationsUnchanged === true &&
  Boolean(firstJob) &&
  new Set(selfTest.outputs.map((x) => x.revision)).size >= 2 &&
  selfTest.outputs.every(
    (o) =>
      typeof o.pages === "number" &&
      selfTest.reviews.filter(
        (r) => r.exportId === o.id && r.decision === "passed",
      ).length === o.pages,
  ) &&
  selfTest.log.some(
    (row) =>
      row.name === "update_note" &&
      row.isError &&
      row.content?.some((c) => c.text?.includes("RULES_CONTEXT_CONFLICT")),
  ) &&
  selfTest.log.some(
    (row) =>
      row.session === 2 &&
      row.name === "get_render_job" &&
      !row.isError &&
      row.arguments?.jobId === firstJob &&
      row.content?.some(
        (c) =>
          c.text?.includes(firstOutput.id) &&
          c.text?.includes('"status":"done"'),
      ),
  );
const selfStatus = selfPassed
  ? "当前 Agent 两个正式 MCP 会话通过，已查回重启前任务并审阅实际成品。"
  : "当前 Agent 自测证据不完整。";
const visualPassed = (id) => {
  const result = visual.templates.find((row) => row.id === id),
    artifact = review.find((row) => row.id === id);
  return (
    result?.decision === "passed" &&
    result.artifactSha256 === artifact?.artifactSha256 &&
    result.pages === artifact.pages
  );
};
const counts = {
  core: core.tests,
  corePassed: core.pass,
  render: render.tests,
  renderPassed: render.pass,
  components: componentResults.length,
  componentPassed: componentResults.filter((row) => row.status === "passed")
    .length,
  templates: templateResults.length,
  templatePassed: templateResults.filter((row) => row.status === "passed")
    .length,
  legacyTemplates: legacyResults.length,
  legacyTemplatesPassed: legacyResults.filter((row) => row.status === "passed")
    .length,
  componentFollowups: componentFollowups.length,
  componentFollowupsPassed: componentFollowups.filter(
    (row) => row.status === "passed",
  ).length,
  ui: ui.results.length,
  uiFailed: ui.results.filter((row) => row.status !== "passed").length,
  uiErrors: ui.errors.length,
  installFailed: install.results.filter((row) => row.exitCode !== 0).length,
  visuallyReviewedTemplates: professional.filter((t) => visualPassed(t.id))
    .length,
  motionPlacements: placementCount,
  motionPlacementsPassed: placementChecks.filter((x) => x.status === "passed")
    .length,
};
const sourceFor = (text) =>
  /Agent|MCP|授权|连接|跨会话/.test(text)
    ? [
        "server/mcp.js; server/core/auth.js; server/app.js",
        "官方 SDK stdio + Core/API 范围、冲突和撤销测试",
        "tests/mcp.test.js; tests/api.test.js; qa/agent/model-driven-self-test.json",
        selfStatus,
      ]
    : /模板/.test(text)
      ? [
          "templates/; server/render/",
          "11 套样例/骨架/长/异常输入及实际页面视觉审查",
          "qa/templates/results.json; qa/review/visual-notes.json",
          `${counts.templatePassed}/${counts.templates} 专业用例，${counts.legacyTemplatesPassed}/${counts.legacyTemplates} 兼容用例，${counts.visuallyReviewedTemplates}/11 风格审查`,
        ]
      : /组件|表达|图表|数学|图示|三维|回放/.test(text)
        ? [
            "shared/components.json; server/render/",
            "逐声明格式实际生成；HTML 专有控件真实操作",
            "qa/components/results.json; qa/components/",
            `${counts.componentPassed}/${counts.components} 格式组合；静态降级边界见 AUTHORING.md`,
          ]
        : /UI|界面|布局|编辑|分栏|标签|工作台|控件|弹窗|快捷键|缩放|拖动/.test(
              text,
            )
          ? [
              "web/reference-ui.js; web/reference.css; web/app.js; web/editor.js",
              "三尺寸几何/截图 + 原生鼠标/键盘 + 真实 API",
              "qa/ui/results.json; qa/ui/comparison.json; scripts/verify-ui.js",
              `${counts.ui} 项记录，失败 ${counts.uiFailed}；有限路径覆盖`,
            ]
          : /PDF|PPTX|HTML|渲染|分页|成品|脚注|编号/.test(text)
            ? [
                "server/render/; server/app.js",
                "实际字节、文本、字体、OOXML、工作簿、转换 PDF 与隔离交互",
                "qa/logs/render.log; qa/artifacts/; qa/templates/",
                `${render.pass}/${render.tests} 引擎测试；出版与容量边界见 AUTHORING.md`,
              ]
            : /存储|原子|历史|版本|规范|项目|工作空间|资产|备份|恢复|冲突|安全|持久/.test(
                  text,
                )
              ? [
                  "server/core/; server/app.js",
                  "Core/API + 写入故障注入、操作日志重放、重启与备份导入",
                  "tests/core.test.js; tests/api.test.js; qa/logs/core-api.log",
                  `${core.pass}/${core.tests} Core/API 测试通过`,
                ]
              : [
                  "对应模块见 IMPLEMENTATION_STATUS.md",
                  "源码审查及相应集成测试",
                  "TEST_REPORT.md; qa/verification.json",
                  "已落实约束；不据此推定全部 DoD 通过",
                ];
const sourceForId = (id, description) => {
  if (/^(?:UI-|P1-UI-)/.test(id)) return sourceFor("UI 工作台");
  if (id.startsWith("P1-CORE-")) return sourceFor("工作空间资产与历史");
  if (id.startsWith("P1-REN-")) return sourceFor("三格式渲染");
  if (id === "P1-TPL-03") return sourceFor("72 项组件");
  if (id.startsWith("P1-TPL-")) return sourceFor("完整模板");
  if (id.startsWith("P1-AG-")) return sourceFor("真实外部 Agent");
  if (id === "P1-REL-01")
    return [
      "package.json; package-lock.json; scripts/setup.js; server/index.js",
      "全新临时目录独立安装、构建、检查及启动",
      "qa/clean-install.json; scripts/test-install.js",
      `${install.results.length} 步，失败 ${counts.installFailed}；当前 Linux 环境`,
    ];
  if (id === "P1-REL-02")
    return [
      "PRD.md; SPEC.md; API.md; README.md; templates/; scripts/reports.js",
      "源码与实际 qa 汇总对照，报告从真实记录生成",
      "REQUIREMENTS_MATRIX.md; TEST_REPORT.md; qa/verification.json",
      "文档同步；完整 DoD 待外部 Agent 验收",
    ];
  return sourceFor(description);
};
for (const file of ["PRD.md", "SPEC.md"]) {
  const lines = (await fs.readFile(file, "utf8")).split("\n");
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(
      /^\|\s*((?:P1-(?:UI|CORE|REN|TPL|AG|REL)-\d+)|(?:UI-\d+))\s*\|\s*([^|]+)\|/,
    );
    if (match && !rows.some((row) => row[0] === match[1]))
      rows.push([
        match[1],
        `${file}:${i + 1}`,
        match[2].trim(),
        ...sourceForId(match[1], match[2]),
      ]);
  }
}
let taskId = 0,
  heading = "";
for (const [i, line] of (await fs.readFile("docs/DEVELOPMENT_TASK.md", "utf8"))
  .split("\n")
  .entries()) {
  if (/^## /.test(line)) heading = line.slice(3);
  if (!/^[-*] /.test(line)) continue;
  const text = line.replace(/^[-*] /, "").trim();
  if (text.length < 6) continue;
  const entry = sourceFor(text);
  if (/Definition of Done|最终完成标准/.test(heading))
    entry[3] = "完整 DoD 待真实外部 Agent 验收；不作全部完成声明";
  rows.push([
    `TASK-${String(++taskId).padStart(3, "0")}`,
    `任务书 ${heading} · L${i + 1}`,
    text,
    ...entry,
  ]);
}
for (const component of components) {
  const result = componentResults.filter((row) => row.id === component.id);
  rows.push([
    "COMP-" + component.id,
    "最新 HTML / " + component.group,
    component.name + ": " + component.formats.join("/"),
    "shared/components.json; server/render/",
    "实际逐格式生成；HTML 专有控件真实交互",
    `qa/components/${component.id}/; qa/components/results.json`,
    result.length === component.formats.length &&
    result.every((row) => row.status === "passed")
      ? "声明格式程序验证通过"
      : "未通过/未覆盖",
  ]);
}
for (const template of professional) {
  const result = templateResults.filter((row) => row.id === template.id);
  rows.push([
    "TPL-" + template.id,
    "最新 HTML / " + template.type,
    template.name +
      " " +
      template.english +
      "；源设计 " +
      template.examplePages +
      " 页/节",
    `templates/${template.id}/`,
    "完整样例、骨架、长内容、异常输入及逐页联系表",
    `qa/templates/${template.id}/; qa/review/${template.id}/; qa/review/visual-notes.json`,
    result.length === 4 && result.every((row) => row.status === "passed")
      ? "四类程序验证通过；" +
        (visualPassed(template.id) ? "完整样例视觉审查通过" : "视觉审查待完成")
      : "未通过/未覆盖",
  ]);
}
rows.push(
  [
    "ITER-AG-01",
    "PRD §18",
    "当前 Agent 依规则持续维护",
    "server/core/store.js; server/mcp.js; server/render/index.js; agent-skills/",
    "两个主动 MCP 会话、重启查任务、规则冲突、组件插入、真实页审阅",
    "qa/agent/model-driven-self-test.json; qa/logs/mcp-sdk.log",
    selfStatus,
  ],
  [
    "ITER-SHARE-01/02",
    "PRD §18",
    "模板、项目及 Note 独立分享与导入",
    "server/core/packages.js; web/sharing.js",
    "往返、旧包、同名资源保护、哈希预检、失败回滚、重启恢复及 UI 导入",
    "tests/packages.test.js; qa/logs/core-api.log; qa/ui/results.json; qa/ui/sharing-roundtrip.json",
    core.fail === 0 ? "往返与核心校验通过" : "检查最新 Core 日志",
  ],
  [
    "ITER-THEME-01",
    "PRD §18",
    "三格式共享外观适配",
    "server/render/theme.js; pdf.js; pptx.js; html.js",
    "主题配置往返、PDF/HTML 实际样式、PPTX OOXML 字体和颜色",
    "qa/artifacts/sharing-theme.json; qa/logs/render.log",
    render.fail === 0 ? "实际三格式验证通过" : "检查最新渲染日志",
  ],
  [
    "ITER-MOTION-01",
    "PRD §18",
    "调研、七个高级组件与模板样例复用",
    "shared/motion.js; third_party/anatomy/; templates/",
    "解析模型不变量、HTML 控件、图片引用与模板物理页数",
    "docs/research/MOTION_COMPONENT_PLAN.md; qa/templates/motion-placements.json; qa/components/results.json",
    `${counts.motionPlacementsPassed}/${placementCount} 处实际应用。anima 按用户要求跳过。`,
  ],
  [
    "ITER-LIB-01",
    "PRD §18",
    "真实计数、页内预览及代码动效封面",
    "web/library.js; web/covers.js; server/library-cards.js",
    "三尺寸、鼠标/键盘、真实模型时钟、原样例控件、减少动态效果和插入草稿",
    "qa/ui/results.json; qa/ui/motion-cover-animated.png",
    `${counts.ui} 项，失败 ${counts.uiFailed}`,
  ],
  [
    "CHECK-CANCEL",
    "SPEC §8/任务书 §7",
    "运行中/排队任务取消与旧成品保留",
    "server/render/index.js; scheduler.js; web/app.js; server/mcp.js",
    "取消真实运行/排队任务；备份等待任务时允许取消；UI 取消按钮",
    "tests/render.test.js; qa/ui/results.json",
    "已实现并验证",
  ],
  [
    "CHECK-PUBLICATION",
    "任务书 §7.1",
    "物理页脚注、全局脚注定义、自动编号与交叉引用",
    "server/render/footnotes.js; publication.js; pdf.js",
    "实际 PDF 文本页定位、字体 Unicode、引用页脚注与书封背景像素",
    "qa/artifacts/physical-footnotes.pdf; publication.pdf; book-cover.png",
    "已实现并验证；脚注安全区上限 65mm，复杂浮动体不作承诺",
  ],
  [
    "CHECK-GROUPS",
    "任务书 §4.2",
    "五分栏、原生拖放/取消、独立预览/滚动与草稿",
    "web/reference-ui.js; web/app.js; web/editor.js",
    "原生鼠标/键盘、分组转移/关闭、PDF/HTML 状态恢复",
    "scripts/verify-ui.js; qa/ui/results.json",
    "列出的真实路径已通过；不等于穷举所有交互组合",
  ],
  [
    "GAP-AGENT",
    "任务书 §9/SPEC §13",
    "真实外部 Agent 两次会话维护",
    "server/mcp.js",
    "真实 Codex 启动并发现工具；审批拒绝后未写入/渲染",
    "qa/agent/external-client.json; qa/agent/APPROVAL_BLOCKER.md",
    external.passed ? "真实外部客户端通过" : "客户端调用审批阻塞",
  ],
  [
    "STUDIO-PERF-01",
    "PRD §19",
    "缩短模板和组件库首屏及页内预览",
    "server/library-preview-pack.js; web/library.js; web/app.js",
    "同机实际首屏计时、预览画布与切换标签保留节点",
    "qa/performance/gallery-before.json; qa/performance/gallery.json; qa/ui/results.json",
    gallery.diskRenderInvoked === false
      ? "内置页首屏直接从实物预览包加载"
      : "待实测",
  ],
  [
    "STUDIO-MOTION-01",
    "PRD §19",
    "增加可复算的成像、空间、神经网络和信号模型",
    "shared/motion-lab.js; shared/motion-research.js; templates/_assets/",
    "数值不变量、三格式成品和实际 HTML 操作",
    "tests/motion.test.js; qa/components/results.json; qa/showcase/",
    `${advancedCount} 项高级表达`,
  ],
  [
    "STUDIO-DEMO-01",
    "PRD §19",
    "真实工作区研究样例",
    "examples/research-studio/; scripts/showcase.js",
    "源包往返、逐页检查、原始数值核对与离线操作",
    "qa/showcase/verified.json; qa/showcase/installed.json",
    `${showcase.notes.length} 份 Note 已安装，核对 ${verifiedSourceNumbers} 个原始数值`,
  ],
  [
    "STUDIO-FORMAL-02",
    "PRD §19",
    "正式成品生成和传输优化",
    "server/render/fonts.js; server/render/font-worker.js; server/render/pptx.js; server/html-transfers.js",
    "同一个项目 ZIP 对照，并验证离线字体、Brotli 解码字节、条件请求和范围请求",
    "qa/performance/formal-before.json; qa/performance/formal-font-workers.json",
    formal.results.length === 3 && formal.results.every((r) => r.shaVerified)
      ? "三种正式文件已实测"
      : "待实测",
  ],
  [
    "STUDIO-DENSITY-01",
    "PRD §19",
    "模板 1.4 与研究样例的图文密度、出版插图、原生表格和逐页内容",
    "templates/; examples/research-studio/",
    "核对页面内容和计划页数、实际渲染逐页审查",
    "qa/review/index.json; qa/review/visual-notes.json; qa/showcase/verified.json",
    `${counts.visuallyReviewedTemplates}/11 套已审查`,
  ],
  [
    "STUDIO-CATALOG-01",
    "PRD §公共表达组件库",
    "归并同类表达与模型场景，维持历史 ID、插入和实际预览",
    "shared/component-families.json; server/component-catalog.js; web/library.js",
    "默认目录计数、变体全覆盖、旧 ID 直读、浏览器切换源码与正式预览",
    "tests/api.test.js; qa/ui/results.json",
    `${families.length} 个表达入口，${advancedFamilies} 类高级模型，${components.length} 个兼容示例`,
  ],
  [
    "STUDIO-REFERENCE-01",
    "PRD §专业样例",
    "单栏与双栏可编辑论文、学术简报、原论文图版与互动图谱",
    "server/render/paper-layout.js; server/render/briefing.js; examples/research-studio/",
    "核对文本、论文表格和原生图表，检查图谱的实际计算与离线操作",
    "qa/showcase/focused.json; qa/showcase/asset-migration.json",
    `${focusedShowcase.notes.length} 份新增或更新的正式成品`,
  ],
  [
    "STUDIO-PREVIEW-FACETS",
    "PRD §样例与书写体验",
    "预览适配、滚轮与分类",
    "web/app.js; web/library.js; shared/library-taxonomy.js",
    "真实浏览器操作当前成品、文件头和分类入口",
    "qa/local-service.json",
    publicationUX.targetedUI ? "本地定向核对通过" : "待本地核对",
  ],
  [
    "CHECK-AESTHETIC",
    "任务书 §8/§13",
    "11 套完整样例逐页专业审美审查",
    "templates/; qa/review/",
    "实际产物光栅页、完整联系表、风格专项记录与产物 SHA-256",
    "qa/review/visual-notes.json; qa/review/index.json",
    `${counts.visuallyReviewedTemplates}/11 套审查通过`,
  ],
);
await fs.writeFile(
  "qa/reports-v1/REQUIREMENTS_MATRIX.md",
  `# 需求追踪矩阵\n\n覆盖 PRD/SPEC 验收编号、任务书、原 72 项组件、${advancedCount} 项高级表达和 11 套模板。${selfStatus}\n\n` +
    table(
      [
        "需求ID",
        "需求来源",
        "功能描述",
        "实现文件",
        "测试方法",
        "验收证据",
        "当前状态",
      ],
      rows,
    ),
);
const localPassed =
  verification.runs.length === 8 &&
  verification.runs.every((run) => run.exitCode === 0);
await fs.writeFile(
  "qa/reports-v1/IMPLEMENTATION_STATUS.md",
  `# 真实实现状态

本地完整套件${localPassed ? " 8 组通过" : "尚未全部通过，见原始汇总"}。${selfStatus}

工程根目录为包含 package.json 的 VibeNotes 目录。表达组件馆有 ${families.length} 个入口，包含 ${advancedFamilies} 类高级动画与模型。${components.length} 个示例 ID 支持独立调用和预览。11 套专业模板共 73 个源设计页和章节。研究项目已安装 ${showcase.notes.length} 份示例。

${table(
  ["模块", "实际能力", "验证"],
  [
    [
      "Core 与工作空间",
      "空白首启；创建/切换/导入并跨重启保持当前空间；项目/Note 复制、移动、归档和恢复；双规范、revision、历史和成品",
      `${core.pass}/${core.tests} Core/API；操作日志和提交故障注入`,
    ],
    [
      "资产与恢复",
      "一次编码、签名/路径检查、字面间接依赖、引用保护；移动/回收操作日志与重启恢复；备份等待写入，CRC/哈希/解压预算",
      "tests/core.test.js; tests/api.test.js; tests/render.test.js",
    ],
    [
      "工作台",
      "原布局/控件；CodeMirror、草稿、搜索替换、撤销重做、历史差异、真实预览、审阅、独立分栏状态、取消生成、外部更新保护",
      `${counts.ui} 项，失败 ${counts.uiFailed}，页面错误 ${counts.uiErrors}；三尺寸几何对照`,
    ],
    [
      "PDF",
      "A4 和 Letter、论文精确版式及单/双栏流排、可选文字、字体、目录、交叉引用、公式、长表和物理页脚注",
      "实际文字/字体、物理页定位、书封像素与完整模板",
    ],
    [
      "PPTX",
      "十种基础版式与两种密集简报版式。原生富文本、表格、基础图表与工作簿，配图、公式、备注、续页和实际 LO 预览",
      "OOXML/工作簿、实际转换 PDF、长内容与容量检查",
    ],
    [
      "HTML",
      "四种完整风格；真实筛选/表格/计算/三维/流程/回放/章节进度；本地依赖、隔离、离线自包含、字体子集",
      "实际交互、脚本诊断、溢出检查、无外网/API/父 DOM 权限",
    ],
    [
      `${families.length} 个表达入口`,
      `${counts.componentPassed}/${counts.components} 声明格式组合。高级组件封面运行实际模型，HTML 原样例控件和印刷预览也有对应动效。`,
      "qa/components/results.json; qa/ui/results.json",
    ],
    [
      "11 套模板",
      `${counts.templatePassed}/${counts.templates} 样例/骨架/长/异常。${counts.legacyTemplatesPassed}/${counts.legacyTemplates} 兼容模板样例和骨架。${counts.visuallyReviewedTemplates}/11 完整样例风格审查。${counts.motionPlacementsPassed}/${placementCount} 处高级表达应用。`,
      "qa/templates/; qa/review/visual-notes.json",
    ],
    [
      "MCP",
      "官方 SDK 23 工具，规则上下文、版本冲突、持久异步任务、实际页预览和编写技能包",
      selfStatus,
    ],
    [
      "独立分享",
      "模板、项目、单文档包可预检及导入导出。支持历史模板/源码包，复制资源、规范和配置，可适配外观。",
      "tests/packages.test.js; qa/artifacts/sharing-theme.json; qa/ui/sharing-roundtrip.json",
    ],
    [
      "性能",
      "ETag 轻量变更、PDF 按视野绘制/有界字节缓存、仅冻结可达资产、字体子集、有界渲染队列",
      "qa/performance/；数据仅代表记录的本机工作量",
    ],
    [
      "安装",
      "锁定版本；全新临时目录独立 npm ci/build/setup/start",
      `${install.results.length} 步，失败 ${counts.installFailed}；当前 Linux 环境`,
    ],
  ],
)}
## 剩余验收与边界

- ${selfStatus}独立 Codex CLI 的授权尝试见 qa/agent/APPROVAL_BLOCKER.md。
- 测试验证列出的样例、故障与交互路径，不能证明所有输入均无缺陷。Windows/macOS、PowerPoint/WPS 和任意字体组合未实机验收。
- PDF 脚注按真实引用页放置，保留可选择文字；统一安全区最大 65mm，超限明确诊断。复杂浮动体及 PDF/A/UA 认证未作承诺。
- PPTX 基础图表可编辑；复杂统计图、图示和公式使用高清图形并给出边界。HTML 子集覆盖文档/脚本/资产中的已知文字，任意新增文本可选择 full 字体模式。

逐项证据见 REQUIREMENTS_MATRIX.md 与 TEST_REPORT.md。
`,
);
const comparisons = await read("qa/ui/comparison.json", {}),
  diffs = Object.entries(comparisons).filter(([, value]) => value.length),
  sha = (await fs.readFile("reference/SHA256SUMS", "utf8")).split(" ")[0];
await fs.writeFile(
  "qa/reports-v1/UI_COMPARISON.md",
  `# 原版 UI 对照

冻结基线 SHA-256：\`${sha}\`。浏览器 ${ui.browser || "见环境记录"}，DPR 1；同机字体，尺寸 1600×1000、1920×1080、900×780。

原始截图 qa/baseline，正式截图 qa/ui；主要区域尺寸在两目录 geometry.json，原始差异 qa/ui/comparison.json。${Object.keys(comparisons).length} 个页面/尺寸组合，存在主要区域几何差异的组合 ${diffs.length}。这是实际测量，不是主观“还原度”。

${table(
  ["页面", "1600 原版", "1600 正式", "其它尺寸"],
  [
    "empty",
    "workbench",
    "templates",
    "template-detail",
    "components",
    "component-detail",
    "assets",
    "modal",
  ].map((name) => [
    name,
    `[原版](qa/baseline/${name}-1600.png)`,
    `[正式](qa/ui/${name}-1600.png)`,
    "同目录 -1920.png / -900.png",
  ]),
)}
## 同环境对照

![原版工作台](qa/baseline/workbench-1600.png)

![正式工作台：实际 PDF.js 成品](qa/ui/workbench-1600.png)

![原版模板馆](qa/baseline/templates-1600.png)

![正式模板馆：真实成品缩略图](qa/ui/templates-1600.png)

模板详情把实际成品、双规范与样例中的高级组件放在同页。表达组件封面在悬停或键盘聚焦时播放，由浏览器检查几何帧或原样例控件的实际值。[模板页内预览](qa/ui/template-detail-1600.png) · [高级动画封面实拍](qa/ui/motion-cover-animated.png)

原背景、顶部/侧栏/状态栏、文件 Head、功能行、编辑/预览比例和控件继承原 DOM/CSS。正式预览来自真实 PDF 或 PPTX 转换结果；内容、版本、状态文字和成品排版允许存在业务差异。

${counts.ui} 项记录，失败 ${counts.uiFailed}，页面/非 HTTP 控制台错误 ${counts.uiErrors}。原生鼠标覆盖侧栏拖动/双击、内分隔线、组宽、标签重排/跨栏/Escape；还检查五栏、关闭组、重复文件转移、保存同一编辑器 DOM/选区/滚动/撤销重做、PDF 懒绘制及滚动恢复、隔离 HTML 章节状态、取消生成、外部成品/草稿保护、归档取消/放弃/恢复和深色。有限路径不等于所有状态组合的穷举证明。
`,
);
const commandRows = verification.runs.map((run) => [
  run.command,
  run.exitCode === 0 ? "通过" : "失败",
  `[日志](qa/logs/${run.name}.log)`,
]);
commandRows.push(
  [
    "npm run test:install",
    counts.installFailed ? "失败" : "通过",
    "[独立安装](qa/clean-install.json)",
  ],
  [
    "npm run test:performance",
    performance.payloadReductionPercent !== undefined &&
    fontPerformance.results.length === 4 &&
    motionPerformance.results.length >= 7
      ? "测量完成"
      : "待执行",
    "[变更接口](qa/performance/results.json) · [字体对照](qa/performance/html-fonts.json) · [实际动效](qa/performance/motion.json)",
  ],
  [
    "npm run test:project",
    project.receipts.length === 3 ? "三格式生成" : "待执行",
    "[真实工程证据项目](qa/project/manifest.json)",
  ],
  [
    "npm run review:templates",
    `${counts.visuallyReviewedTemplates}/11 审查`,
    "[实际页面](qa/review/index.json)；[风格记录](qa/review/visual-notes.json)",
  ],
);
await fs.writeFile(
  "qa/reports-v1/TEST_REPORT.md",
  `# 实际测试与验收报告

生成时间：${new Date().toISOString()}。环境 Ubuntu 22.04.5 LTS，Node 22.23.2，Chromium 135.0.7049.84，DPR 1，LibreOffice 7.3.7.2、系统 Poppler、Noto CJK。依赖精确锁定；仅此环境经过本次实测。

本次包含独立分享、Agent 规则上下文、持久任务、代码动效封面和专业模板样例复用。最新执行范围为 ${Array.isArray(verification.selection) ? verification.selection.join("、") : "全部八组"}。qa/verification.json 保留每组实际结果。

${table(["实际命令", "结果", "证据"], commandRows)}
## 文档版面与读图

11 套模板沿用原有出版、汇报和交互结构。19 个高级组件携带读图说明，注意力、因果遮罩、体渲染和分层采样使用紧凑的出版图。11 种统计图的成品附有对应数据的解释。工作台几何沿用原验收基准。

本轮对同一冻结项目包的正式生成耗时为 ${densityBenchmark.results.map((r) => r.type.toUpperCase() + " " + (r.renderMs / 1000).toFixed(2) + " 秒").join("、") || "待测"}。[本轮性能记录](qa/performance/formal-publication.json)

## 功能与可靠性

- Core/API：${core.pass}/${core.tests}，失败 ${core.fail}。并发 revision、保存故障、首次写入中断、资产回收/恢复故障、跨项目移动中断/日志重放、撤销竞争、重启恢复当前工作空间、CRC/压缩预算及备份导入。
- 实际渲染：${render.pass}/${render.tests}，失败 ${render.fail}。PDF 文字/字体/Unicode、目录/编号/交叉引用、物理页脚注、GFM 旁注、书封像素和主题对比度；PPTX 原生 OOXML/工作簿/续页/实际转换；HTML 计算/离线依赖/章节/隔离；运行/排队取消、备份等待、失败输出重启。
- 官方 SDK ${mcp.pass}/${mcp.tests}，23 个工具。${selfStatus}当前 Agent 的记录包括 ${selfTest.outputs.length} 份实际成品和 ${selfTest.reviews.length} 张逐页审阅。
- 专业模板 ${counts.templatePassed}/${counts.templates}。包含完整样例、骨架、长内容和异常输入。高级模型有 ${counts.motionPlacementsPassed}/${placementCount} 处实际应用。九套兼容模板的完整样例和骨架实测 ${counts.legacyTemplatesPassed}/${counts.legacyTemplates}。[兼容模板](qa/templates/compatibility.json)
- 组件 ${counts.componentPassed}/${counts.components} 声明格式组合。覆盖 10 项 HTML 控件的原生操作、甘特任务与里程碑、思维导图层级、PPTX 对象和缩略图逐像素对照。受影响的两项时序图和七项高级模型又复测 ${counts.componentFollowupsPassed}/${counts.componentFollowups} 个格式组合。[组件专项记录](qa/components/results-targeted.json)
- UI ${counts.ui} 项记录，失败 ${counts.uiFailed}，页面错误 ${counts.uiErrors}。三尺寸覆盖 24 个页面组合。[项目与单文档真实下载和导入](qa/ui/sharing-roundtrip.json)
- 全新临时目录：${install.results.length} 步，失败 ${counts.installFailed}。从锁文件独立安装，未复用工程 node_modules；本地缓存用于依赖取得，不是全新联网操作系统验收。

## 性能测量

新工作区和新浏览器会话，1600×1000 视口。读取首次可见缩略图和 PDF.js 真实画布。本轮组件库显示 ${gallery.results.components?.cards} 个入口，精修前显示 ${galleryPrior.results.components?.cards} 个卡片。毫秒数来自本机实际计时。

${table(
  ["库", "早期首屏 / 详情 ms", "精修前首屏 / 详情 ms", "本轮首屏 / 详情 ms"],
  Object.entries(gallery.results).map(([id, t]) => [
    id,
    `${galleryBefore[id]?.visibleMs ?? "待测"} / ${galleryBefore[id]?.detailMs ?? "待测"}`,
    `${galleryPrior.results[id]?.visibleMs ?? "待测"} / ${galleryPrior.results[id]?.detailMs ?? "待测"}`,
    `${t.visibleMs} / ${t.detailMs}`,
  ]),
)}

80 份合成 Note，本机回环 API，每项 25 次。snapshot ${performance.snapshot?.bytes ?? "待测"} 字节，changes ${performance.changes?.bytes ?? "待测"} 字节，响应体减少 ${performance.payloadReductionPercent ?? "待测"}%；未变化 304 响应体 ${performance.unchanged?.bytes ?? "待测"} 字节。snapshot p50/p95 ${performance.snapshot?.p50ms}/${performance.snapshot?.p95ms}ms，changes ${performance.changes?.p50ms}/${performance.changes?.p95ms}ms。数据不代表渲染吞吐或其它机器。

使用同一旧版项目 ZIP，隔离生成三种正式成品。生成列为本机单次记录，读取字节取实际 HTTP 响应。引擎在两个后台线程生成字形子集，同一字体只解包一次。四套字体在相同字符集合下的输出字节与原算法一致。

${table(
  [
    "类型",
    "页/章节",
    "早期生成 ms",
    "精修前生成 ms",
    "本轮生成 ms",
    "本轮原文件字节",
    "本轮预览传输字节",
    "条件请求",
  ],
  densityBenchmark.results.map((result) => [
    result.type.toUpperCase(),
    result.pages,
    formalBefore.results.find((old) => old.type === result.type)?.renderMs,
    formal.results.find((previous) => previous.type === result.type)?.renderMs,
    result.renderMs,
    result.bytes,
    result.deliveredBytes,
    result.revalidated,
  ]),
)}

字体对照使用同一完整模板/同一引擎实际生成 full 与 subset HTML。检查可见文字和章节数一致，记录文件 SHA-256，测量后移除临时完整成品。

${table(
  ["HTML 模板", "full 字节", "subset 字节", "减少", "可见文本"],
  fontPerformance.results.map((row) => [
    row.theme,
    row.full.bytes,
    row.subset.bytes,
    row.reductionPercent + "%",
    row.textUnchanged ? "一致" : "不一致",
  ]),
)}
A/B 动效测量针对同一个 HTML 模型、时钟与参数，各更新 80 次。数值仅包含 DOM 更新耗时。

${table(
  ["模型", "完整替换 p50/p95 ms", "保留底图 p50/p95 ms", "同帧截图"],
  motionPerformance.results.map((r) => [
    r.id,
    `${r.full.p50ms}/${r.full.p95ms}`,
    `${r.current.p50ms}/${r.current.p95ms}`,
    r.pixelsEqual ? "一致" : "不同",
  ]),
)}
## 失败与修复记录

1. 沙箱 DNS/浏览器系统调用受限：依赖和真实浏览器经本地执行审批；锁定版本，未降低测试范围。
2. PATH 中 Poppler 的 glibc 不兼容：固定 /usr/bin；首次失败 qa/templates/results-poppler-failure.json。
3. errorbar mean/lower/upper 映射修复；原失败 qa/components/results-errorbar-failure.json。
4. 实际文字检查发现卡片表头丢失，已保留表头；混排同时保存阅读/原始绘制顺序并继续检查缺字。
5. 依赖含 </body> 字符串曾错误注入脚本：改为真实文档尾部；JSON/帮助字符串中的 import 改用实际语法分析。
6. 前端全局重名和 PDF.js 浏览器兼容问题：合并经典脚本语法检查，使用官方 legacy PDF.js。
7. 多余续页、Folio 图片超宽、阅读工具条遮挡、经纬书封脚注白带：修正比例/宽度/布局，重生成实际产物；书封增加像素回归。组件卡片缩放后内容难辨，改为实际 PDF/HTML 局部裁图并逐像素核对；PDF 页级组件保留整页。封面组件的浅字白底修复为正确主题；甘特从阶段表补为真实时间轴，思维导图采用实际层级节点；补齐 GFM 旁注并校验真实文字和布局。清理静态遗留重复图例和“三维库候选”文案，保留真实图表图例及实际能力边界。
8. 移动/资产回收中断、失败目录阻碍重启、备份并发写入、ZIP 解压预算、撤销竞争和当前空间丢失：实现恢复日志、写入屏障和持久化，以故障注入和重启验证。
9. 编辑/预览状态丢失、重复视图、脏稿归档和轮询开销：保留 DOM、转移分组状态、保护草稿、ETag feed 和不可变输出有界缓存。
10. UI 测试曾使用错误 Shift+z 事件、未关闭回收站弹窗、重复“关闭”按钮定位：修正真实操作顺序及准确定位后重跑全部路径，未跳过断言。
11. 真实 Codex 调用被客户端审批拒绝；嵌套自动审批重试被审查拒绝，原始日志 qa/agent/ 保留，未标记通过。
12. 增补旁注时终止了一次已经使用旧模块的验收，保留 qa/aborted-verification.json 与部分日志；最终结果来自源码冻结后重新执行的完整套件。旁注首次断言未处理正常换行，改为按全文规范化空白后验证完整字符，未删除内容检查。
13. 组件卡片内嵌预览有时停在初始帧。高级封面改用本地模型循环，浏览器回归核对实际 SVG 帧变化、离开取消与减少动态效果。
14. 加入快照后晨笺和清衡初次出现尾页。通过图幅和末节压缩复测设计页数，同时调整等距基座和工站标注让出读数区域。
15. 旧包导入后首次使用和再次使用的资源引用曾不同。文本资源在依赖重命名后按实际字节比较，保留同一份兼容文件。
16. 页内预览没有初始页参数时页码为空。现在从第一页开始，浏览器回归检查默认页和下一页的实际画布。
17. 打印时序图时，序列化曾使参与者文字与色块同色。生成阶段显式设置文字颜色，实际 PDF 模板回归检查标签与色块的显示颜色。[模板复测](qa/logs/templates-sequence-final.log)
18. 离线字体包曾依赖系统字库显示生成后的部分动态图标签。现在把运行时文字及引用资源纳入子集，并核对 Chromium 实际使用的内嵌字形。[渲染复测](qa/logs/render.log)
19. 旧模板中的单系列图表可能省略类型。按柱状图读取这类已有文档并保留显式图表类型校验。[兼容模板](qa/templates/compatibility.json)

## 实际产物与视觉审查

研究样例包含 ${showcase.notes.length} 份 Note，共 ${showcase.notes.reduce((sum, note) => sum + note.pages, 0)} 页或章节。本轮重点核对 ${focusedShowcase.notes.length} 份新增或更新的成品，保留其它样例的既有记录。[样例来源](examples/research-studio/README.md) · [正式工作区安装记录](qa/showcase/installed.json) · [本轮样例证据](qa/showcase/focused.json)

RDT-1B 与 π₀ 使用普通 Markdown 组织可编辑正文、公式和表格，链接两张可复用架构图。工作区预览记录覆盖实际高度、缩放、标签滚动、分类和互动封面。本轮采用定向核对，本文其它测试记录保留其原来的执行范围。[预览与分类](qa/local-service.json) · [资产整理](qa/showcase/asset-migration.json)

[PDF](qa/artifacts/validation.pdf)、[原生 PPTX](qa/artifacts/validation.pptx)、[实际转换 PDF](qa/artifacts/validation-pptx.pdf)、[独立 HTML](qa/artifacts/validation.html)。真实工程证据项目另见 qa/project/；数字来自当前 qa JSON 和真实源码哈希。

${table(
  ["模板", "实际页/章节", "审查", "联系表"],
  review.map((row) => [
    row.id,
    row.pages,
    visualPassed(row.id) ? "通过" : "待完成",
    `[查看](<${row.contact}>)`,
  ]),
)}
风格审查记录包含目标、检查点、修复和产物哈希。程序成功不替代视觉审查；长/异常输入按容量和诊断边界处理，不宣称任意内容均有最佳构图。

## 剩余阻塞

${selfStatus}独立 Codex CLI 的自动审批重试被审查拒绝，记录保留。当前用户授权的 Agent 自测证据见 [两会话记录](qa/agent/model-driven-self-test.json)，独立客户端见 [审批记录](qa/agent/APPROVAL_BLOCKER.md)。

完整 DoD 未通过；没有所有输入无 bug 的证明。未验收的操作系统、Office 客户端和出版边界见 IMPLEMENTATION_STATUS.md 与 AUTHORING.md。
`,
);
await fs.writeFile(
  "qa/reports-v1/summary.json",
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      counts,
      rows: rows.length,
      localSuitePassed: localPassed,
      geometryDifferenceCases: diffs.length,
      reviewedPages: review.reduce(
        (sum, row) => sum + (visualPassed(row.id) ? row.pages : 0),
        0,
      ),
      externalAgentPassed: external.passed === true,
      currentAgentPassed: selfPassed,
      definitionOfDone:
        localPassed &&
        external.passed === true &&
        counts.visuallyReviewedTemplates === 11,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    counts,
    requirements: rows.length,
    localSuitePassed: localPassed,
    externalAgentPassed: external.passed === true,
  }),
);
