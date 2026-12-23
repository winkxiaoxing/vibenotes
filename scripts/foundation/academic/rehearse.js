// One scoped SDK authoring exercise. No app data, real projects or credentials.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import JSZip from "jszip";
import { auditCharts } from "./check-charts.js";
import { harness } from "../../../tests/harness.js";
import { readLayoutGuide } from "../../../server/core/layout-guide.js";
import {
  exportPackage,
  importPackage,
  readPackage,
} from "../../../server/core/packages.js";

const h = await harness({ hidden: true });
const client = new Client({ name: "layout-rehearsal", version: "1.0.0" });
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args }, undefined, {
    timeout: 70000,
  });
  assert.ok(!r.isError, name + " " + r.content[0].text.slice(0, 400));
  return JSON.parse(r.content[0].text);
};
try {
  const { store } = h;
  const tpl = store.template("role-service");
  const parsed = await readPackage(
    (await exportPackage(store, "template", tpl.id)).bytes,
  );
  const { template: copy } = await importPackage(store, parsed, {
    sha256: parsed.sha256,
    name: "检索评测练习",
  });
  assert.notEqual(tpl.id, copy.id);
  const { id: projectId } = await store.createProject({ name: "版式复现练习" });
  const binding = await store.createBinding({
    projectId,
    scope: "write",
    agent: "Layout SDK test",
  });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve("server/mcp.js")],
      env: {
        ...process.env,
        VIBENOTES_URL: h.url,
        VIBENOTES_TOKEN: binding.token,
      },
    }),
  );
  const skill = await call("read_guide", { id: "vibenotes-design" });
  assert.equal(Object.keys(skill.references).length, 3);
  const expected = readLayoutGuide(tpl.format);
  assert.equal(expected.pages.length, tpl.examplePages);
  assert.deepEqual(
    (await call("get_template", { templateId: copy.id })).layoutGuide,
    expected,
  );
  const p = await call("get_project", { projectId });
  const { id: noteId } = await call("create_note", {
    projectId,
    templateId: copy.id,
    expectedContext: p.context.hash,
    title: "检索基准复盘",
    type: "pptx",
  });
  const ids = { projectId, noteId };
  const n = await call("get_note", ids);
  assert.deepEqual(n.layoutGuide, expected);
  assert.equal(n.content, tpl.starter);
  assert.deepEqual(n.renderConfig, tpl.renderConfig);
  const d = await call("design_resolve", ids);
  assert.equal(d.layoutGuide.master, "RETRIEVAL");
  const latest = (n) => ({
    ...ids,
    expectedRevision: n.revision,
    expectedContext: n.context.hash,
  });
  const title = "检索覆盖率";
  const content = n.content
    .replace("检索评测｜岗位述职", title + "｜候选段落复核")
    .replace(
      "换入带完整图例的技术图，按读图顺序列出条件与含义。",
      "同一批问题由两个编码器处理，核查前二十个候选段落。",
    )
    // Exercise a data edit that reverses the sign of a comparison. These
    // values belong only to the temporary draft, never to the publication.
    .replace(/(`{3}chart\n)([\s\S]*?)(\n`{3})/, (_, open, json, close) => {
      const spec = JSON.parse(json);
      spec.labels[0] = "复核组";
      spec.series[0].values[0] = 68.25;
      spec.series[1].values[0] = 60.5;
      return open + JSON.stringify(spec, null, 2) + close;
    });
  assert.notEqual(content, n.content);
  await call("update_note", { ...latest(n), content });
  const next = await call("get_note", ids);
  assert.equal(next.revision, 2);
  assert.deepEqual(next.layoutGuide, expected);
  assert.equal(next.format, n.format);
  await call("validate_note", latest(next));
  const e = await call("render_note", { ...latest(next), wait: true });
  assert.equal(e.pages, expected.pages.length);
  assert.ok(
    !e.diagnostics.some(
      (v) =>
        v.severity === "error" ||
        ["SLIDE_REFLOW", "SLIDE_BUILD_FALLBACK"].includes(v.code),
    ),
  );
  const dir = path.join(h.dir, "exports", e.id);
  const zip = await JSZip.loadAsync(
    await fs.readFile(path.join(dir, "document.pptx")),
  );
  assert.ok(
    (await zip.file("ppt/slides/slide1.xml").async("string")).includes(title),
  );
  const editedPage =
    content.split("\n\n---\n\n").findIndex((s) => s.includes('"复核组"')) + 1;
  assert.ok(editedPage > 0);
  const side = await zip
    .file("ppt/slides/slide" + editedPage + ".xml")
    .async("string");
  for (const text of ["复核组", "68.25", "60.50", "−7.75"])
    assert.ok(side.includes(text), "Missing table cell " + text);
  const data = await auditCharts(zip, tpl.id);
  const edited = [];
  for (const f of zip.file(/^ppt\/charts\/chart\d+\.xml$/)) {
    const chart = await f.async("string");
    if (chart.includes("复核组")) edited.push(chart);
  }
  assert.equal(edited.length, 2);
  assert.ok(
    edited.some(
      (s) => s.includes("<c:v>68.25</c:v>") && s.includes("<c:v>60.5</c:v>"),
    ),
  );
  assert.ok(edited.some((s) => s.includes("<c:v>-7.75</c:v>")));
  const effects = JSON.parse(
    await fs.readFile(path.join(dir, "layout.json")),
  ).effects;
  assert.equal(effects.length, e.pages);
  assert.ok(effects.some((s) => s.steps > 0));
  assert.equal((await call("get_export", { exportId: e.id })).revision, 2);
  const record = {
    client: "MCP SDK",
    template: tpl.id,
    guide: expected.schema,
    references: Object.keys(skill.references).length,
    revision: next.revision,
    master: d.layoutGuide.master,
    pages: e.pages,
    clicks: effects.reduce((n, s) => n + s.steps, 0),
    reflow: false,
    draftEdit: {
      page: editedPage,
      raw: [68.25, 60.5],
      difference: -7.75,
      updatedCharts: edited.length,
      audited: data,
    },
  };
  const pathOut = "qa/foundation/gallery";
  await fs.mkdir(pathOut, { recursive: true });
  await fs.writeFile(
    pathOut + "/layout-rehearsal.json",
    JSON.stringify(record, null, 2) + "\n",
  );
  console.log(JSON.stringify(record));
} finally {
  await client.close();
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
