import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { hash, escape } from "../server/core/utils.js";
const h = await harness(),
  receipts = [],
  evidence = {};
await fs.mkdir("qa/project", { recursive: true });
try {
  for (const [key, file] of Object.entries({
    templates: "qa/templates/results.json",
    compatibility: "qa/templates/compatibility.json",
    components: "qa/components/results.json",
    ui: "qa/ui/results.json",
  })) {
    const bytes = await fs.readFile(file),
      json = JSON.parse(bytes),
      rows = Array.isArray(json) ? json : json.results;
    evidence[key] = {
      source: file,
      sha256: hash(bytes),
      cases: rows.length,
      passed: rows.filter((r) => r.status === "passed").length,
      failed: rows.filter((r) => r.status !== "passed").length,
    };
  }
  const files = [
    "package-lock.json",
    "reference/index.html",
    "server/app.js",
    "server/core/store.js",
    "server/core/packages.js",
    "server/render/index.js",
    "server/mcp.js",
    "server/library-thumbnails.js",
    "server/render/markdown.js",
    "server/render/pdf.js",
    "shared/components.json",
    "shared/motion-placements.json",
    "web/library.js",
  ];
  const agentEvidence = "qa/agent/model-driven-self-test.json",
    agentBytes = await fs.readFile(agentEvidence),
    agent = JSON.parse(agentBytes);
  assert.ok(agent.sessionCount === 2 && agent.reviews.length === 3);
  const agentSummary = `当前 Agent 完成 ${agent.sessionCount} 个 MCP 会话，生成 ${agent.outputs.length} 份真实 PDF，并审阅 ${agent.reviews.length} 页。规则冲突保护和重启前任务查询均经过实测。`;
  const cliStatus = "独立 Codex CLI 的工具调用仍待客户端审批。";
  const manifest = {
    project: "VibeNotes V1.0",
    capturedAt: new Date().toISOString(),
    evidence,
    sourceFiles: await Promise.all(
      files.map(async (file) => ({
        file,
        sha256: hash(await fs.readFile(file)),
      })),
    ),
    currentAgent: {
      source: agentEvidence,
      sha256: hash(agentBytes),
      sessions: agent.sessionCount,
      exports: agent.outputs.length,
      reviewedPages: agent.reviews.length,
    },
    externalAgent: cliStatus,
  };
  const p = await h.store.createProject({
    name: "VibeNotes 工程验收",
    description: "使用当前工程源码与实际测试记录，非合成业绩数据。",
    instructions:
      "数字来自当前 qa JSON。保留来源哈希、当前 Agent 实测及独立客户端审批状态。",
  });
  const asset = await h.store.uploadAsset(
    p.id,
    "工程验收数据.json",
    Buffer.from(JSON.stringify(manifest, null, 2)),
  );
  const table =
    "| 验证范围 | 通过 | 用例 | 失败 |\n|---|---|---|---|\n" +
    Object.entries(evidence)
      .map(
        ([key, value]) =>
          `| ${key} | ${value.passed} | ${value.cases} | ${value.failed} |`,
      )
      .join("\n");
  const sources = manifest.sourceFiles
    .map((file) => `- ${file.file}：\`${file.sha256}\``)
    .join("\n");
  const pdf = `# VibeNotes 工程验收记录\n\n证据截取：${manifest.capturedAt}\n\n本记录使用工程真实源码与测试输出，不代表完整产品已获验收。\n\n<!-- pagebreak -->\n\n## 测试证据\n\n${table}\n\n所有计数来自 qa JSON，来源哈希保存在共享资产中。\n\n## Agent 验收\n\n${agentSummary}\n\n${cliStatus}\n\n<!-- pagebreak -->\n\n## 源码可追溯性\n\n${sources}\n\n## 附录 · 验收数据\n\n项目共享资产：${asset.reference}`;
  const pptx = `<!-- layout: cover -->\n# VibeNotes 工程验收\n\n基于实际源码与测试输出\n\n${manifest.capturedAt}\n\n---\n\n<!-- layout: evidence -->\n## 验证记录\n\n${table}\n\n---\n\n<!-- layout: architecture -->\n## 本地统一业务服务\n\n- 原工作台与外部 MCP 调用统一 Core/API。\n- 本地文件保存 revision、历史与资产哈希。\n- Chromium、PptxGenJS、离线 HTML 生成实际文件。\n\n---\n\n<!-- layout: summary -->\n## Agent 验收\n\n- ${agentSummary}\n- ${cliStatus}\n- 每份成品绑定输入版本与 SHA-256。`;
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VibeNotes 工程验收</title><style>body{margin:0;background:#f5f8f7;color:#213d36;font:16px/1.8 'Noto Sans CJK SC',sans-serif}main{max-width:1040px;margin:auto;padding:50px 40px}section{min-height:70vh;padding:30px 0;border-bottom:1px solid #d4dfda}h1{font-size:40px;letter-spacing:-1px}h2{font-size:28px}small{color:#557368}input{font:inherit;padding:9px 12px;border:1px solid #b6c9bf;border-radius:6px}table{width:100%;border-collapse:collapse;margin:25px 0}th,td{padding:14px;border-bottom:1px solid #d4dfda;text-align:left}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}</style></head><body><main><section data-page="overview"><small>VIBENOTES / ENGINEERING EVIDENCE</small><h1>工程验收记录</h1><p>以当前真实源码和测试输出为依据。</p><p>${escape(manifest.capturedAt)}</p><p>${escape(agentSummary)}</p><p>${escape(cliStatus)}</p></section><section data-page="tests"><h2>测试证据检索</h2><label>筛选范围 <input id="query" type="search"></label><output id="count"></output><table><thead><tr><th>范围</th><th>通过</th><th>用例</th><th>失败</th></tr></thead><tbody id="rows"></tbody></table></section><section data-page="provenance"><h2>来源与哈希</h2><pre id="provenance"></pre></section></main><script>window.__VIBENOTES_READY__=fetch('${asset.reference}').then(response=>response.json()).then(data=>{window.evidence=data;const query=document.getElementById('query');function update(){const rows=Object.entries(data.evidence).filter(([key])=>key.includes(query.value));document.getElementById('rows').replaceChildren(...rows.map(([key,value])=>{const tr=document.createElement('tr');for(const item of [key,value.passed,value.cases,value.failed]){const td=document.createElement('td');td.textContent=item;tr.append(td)}return tr}));document.getElementById('count').textContent='显示 '+rows.length+' 个范围'}query.addEventListener('input',update);update();document.getElementById('provenance').textContent=JSON.stringify(data.sourceFiles,null,2)});</script></body></html>`;
  for (const [type, templateId, content] of [
    ["pdf", "style-brief", pdf],
    ["pptx", "style-clarity", pptx],
    ["html", "style-folio", html],
  ]) {
    const note = await h.store.createNote(p.id, {
      title: "工程验收 · " + type.toUpperCase(),
      templateId,
      content,
    });
    const receipt = await h.renderer.render(p.id, note.id, {
        expectedRevision: 1,
      }),
      dest = path.join("qa/project", type);
    await fs.cp(path.join(h.dir, "exports", receipt.id), dest, {
      recursive: true,
    });
    if (type === "html") {
      const page = await (await getBrowser()).newPage();
      try {
        await page.setContent(
          await fs.readFile(path.join(h.dir, receipt.file), "utf8"),
        );
        await page.evaluate(() => window.__VIBENOTES_READY__);
        assert.equal(
          await page.locator("#rows tr").count(),
          Object.keys(evidence).length,
        );
        await page.locator("#query").fill("components");
        assert.equal(await page.locator("#rows tr").count(), 1);
        await page.screenshot({
          path: dest + "/interaction.png",
          fullPage: true,
        });
      } finally {
        await page.close();
      }
    }
    receipts.push({
      format: type,
      revision: receipt.revision,
      pages: receipt.pages,
      sha256: receipt.sha256,
      previewStatus: receipt.previewStatus,
    });
    console.log(type, receipt.pages, receipt.previewStatus);
  }
  await fs.writeFile(
    "qa/project/manifest.json",
    JSON.stringify({ ...manifest, receipts }, null, 2),
  );
} finally {
  await h.close();
}
