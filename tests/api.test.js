import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import JSZip from "jszip";
import { harness } from "./harness.js";
import { createApp } from "../server/app.js";
import fs from "node:fs/promises";
import path from "node:path";
import { atomic, id } from "../server/core/utils.js";
import { Renderer } from "../server/render/index.js";
let h, p, n, b;
test.before(async () => {
  h = await harness();
  p = await h.store.createProject({ name: "API 项目" });
  n = await h.store.createNote(p.id, { title: "API 文档", type: "pdf" });
  b = await h.store.createBinding({
    projectId: p.id,
    noteId: n.id,
    scope: "write",
  });
});
test.after(async () => h.close());
const request = (route, options = {}) =>
  fetch(h.url + "/api" + route, {
    ...options,
    headers: {
      Authorization: "Bearer " + h.store.adminToken,
      "Content-Type": "application/json",
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
test("token and browser session protection; foreign Origin, null Origin, DNS rebinding rejected", async () => {
  assert.equal((await fetch(h.url + "/api/projects")).status, 401);
  for (const origin of ["https://attacker.example", "null"])
    assert.equal(
      (await request("/projects", { headers: { Origin: origin } })).status,
      403,
    );
  const badHost = await new Promise((resolve, reject) => {
    const req = http.get(
      h.url + "/api/projects",
      {
        headers: {
          Host: "evil.example",
          Authorization: "Bearer " + h.store.adminToken,
        },
      },
      (r) => {
        r.resume();
        resolve(r.statusCode);
      },
    );
    req.on("error", reject);
  });
  assert.equal(badHost, 403);
  const root = await fetch(h.url);
  const cookie = root.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await fetch(h.url + "/api/projects", { headers: { Cookie: cookie } }))
      .status,
    200,
  );
  assert.ok(
    !JSON.stringify(await (await request("/workspace")).json()).includes(
      h.store.adminToken,
    ),
  );
});
test("lightweight ETag change feed omits large content, returns 304 and detects saved revisions", async () => {
  const large = await h.store.createNote(p.id, {
    title: "轻量轮询",
    type: "pdf",
    content: "# 内容\n\n" + "性能验证文本。".repeat(80000),
  });
  const response = await request("/changes"),
    text = await response.text(),
    tag = response.headers.get("etag");
  assert.ok(Buffer.byteLength(text) < 12000);
  assert.ok(!text.includes("性能验证文本"));
  assert.ok(tag);
  assert.equal(
    (await request("/changes", { headers: { "If-None-Match": tag } })).status,
    304,
  );
  await h.store.updateNote(p.id, large.id, {
    expectedRevision: 1,
    content: large.content + "\n保存变化",
  });
  const changed = await request("/changes", {
    headers: { "If-None-Match": tag },
  });
  assert.equal(changed.status, 200);
  assert.equal(
    (await changed.json()).notes.find((note) => note.id === large.id).revision,
    2,
  );
  assert.equal(
    (
      await request("/changes", {
        headers: { Authorization: "Bearer " + b.token },
      })
    ).status,
    403,
  );
});
test("workbench catalog, workspace changes and versioned previews keep private data separate", async () => {
  await h.store.createNote(p.id, { title: "长文压缩", type: "pdf", content: "验证文本".repeat(18000) });
  const scoped = { Authorization: "Bearer " + b.token };
  for (const url of ["/snapshot?view=workbench", "/workbench/catalog"])
    assert.equal((await request(url, { headers: scoped })).status, 403);
  const catalog = await request("/workbench/catalog");
  assert.equal(catalog.headers.get("content-encoding"), "gzip");
  const data = await catalog.json();
  assert.equal(data.templates.length, h.store.templates.size);
  assert.equal(data.components.length, 111);
  assert.equal(data.foundation.length, 12);
  assert.ok(!data.notes && !data.bindings && !data.workspace);
  const tag = catalog.headers.get("etag");
  assert.equal((await request("/workbench/catalog", { headers: { "If-None-Match": tag } })).status, 304);
  const identity = await request("/workbench/catalog", {
    headers: { "Accept-Encoding": "identity", "If-None-Match": tag },
  });
  assert.equal(identity.status, 200);
  assert.notEqual(identity.headers.get("etag"), tag);
  assert.equal(identity.headers.get("content-encoding"), null);
  assert.equal((await identity.json()).templates.length, data.templates.length);
  const snap = await request("/snapshot?view=workbench");
  assert.match(snap.headers.get("cache-control"), /no-store/);
  assert.equal(snap.headers.get("content-encoding"), "gzip");
  const state = await snap.json();
  assert.deepEqual(state.notes, h.store.listProjects().flatMap(p => h.store.listNotes(p.id)));
  assert.equal(state.changes.token, h.store.changes().token);
  assert.equal(state.templates.length, 0);
  assert.ok(!state.samples && !state.components);
  const item = data.previews["templates/daily/pdf"];
  const url = "/templates/daily/thumbnail?size=card";
  const versionedURL = url + "&v=" + (item?.cover || "uncached");
  const card = await request(versionedURL);
  assert.equal(card.status, 200);
  assert.match(card.headers.get("content-type"), /^image\//);
  if (item) assert.match(card.headers.get("cache-control"), /immutable/);
  else assert.match(card.headers.get("cache-control"), /private, no-cache/);
  assert.equal((await request(versionedURL, {
    headers: { "Cache-Control": "max-age=0", "If-None-Match": card.headers.get("etag") },
  })).status, 304);
  assert.match((await request(url + "&v=old")).headers.get("cache-control"), /no-cache/);
  const inlineUrl = "/components/case-rotate/preview?format=html&inline=true";
  const inline = await request(inlineUrl);
  assert.match(await inline.text(), /vibenotes-sample-size/);
  assert.match(inline.headers.get("content-security-policy"), /sandbox allow-scripts/);
  assert.equal((await request(inlineUrl, {
    headers: { "Cache-Control": "max-age=0", "If-None-Match": inline.headers.get("etag") },
  })).status, 304);
  const list = await (await request("/templates?summary=1")).json();
  assert.ok(list.some(t => t.id === "daily"));
  assert.ok(list.every(t => !t.example && !t.starter && !t.format));
  assert.ok((await (await request("/templates")).json()).find(t => t.id === "daily").example);
});
test("Agent read/write scope, specification protection, cross-project denial, revocation", async () => {
  const headers = { Authorization: "Bearer " + b.token };
  const current = await (
    await request(`/projects/${p.id}/notes/${n.id}`, { headers })
  ).json();
  assert.equal(
    (await request(`/projects/${p.id}/notes/${n.id}`, { headers })).status,
    200,
  );
  assert.equal(
    (
      await request(`/projects/${p.id}/notes/${n.id}`, {
        method: "PATCH",
        headers,
        body: { expectedRevision: 1, instructions: "不可修改" },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(`/projects/${p.id}/notes/${n.id}`, {
        method: "PATCH",
        headers,
        body: {
          expectedRevision: 1,
          expectedContext: current.context.hash,
          content: "# Agent 实际写入",
        },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(`/projects/${p.id}/notes/${n.id}`, {
        method: "PATCH",
        headers,
        body: {
          expectedRevision: 1,
          expectedContext: current.context.hash,
          content: "旧内容",
        },
      })
    ).status,
    409,
  );
  const other = await h.store.createProject({ name: "隔离项目" });
  assert.equal(
    (await request("/projects/" + other.id, { headers })).status,
    403,
  );
  await h.store.revokeBinding(b.id);
  assert.equal((await request("/projects", { headers })).status, 401);
});
test("Agent context guard rejects changed project and workspace rules without losing a draft", async () => {
  const project = await h.store.createProject({
      name: "规则上下文保护",
      instructions: "仅写已经验证的事实",
    }),
    note = await h.store.createNote(project.id, {
      title: "按规则改稿",
      type: "pdf",
    }),
    binding = await h.store.createBinding({
      projectId: project.id,
      noteId: note.id,
      scope: "write",
    }),
    headers = { Authorization: "Bearer " + binding.token },
    route = `/projects/${project.id}/notes/${note.id}`;
  const read = () =>
    request(route, { headers }).then((response) => response.json());
  const original = await read();
  const missing = await request(route, {
    method: "PATCH",
    headers,
    body: { expectedRevision: 1, content: "# 应被拒绝" },
  });
  assert.equal(missing.status, 409);
  assert.equal((await missing.json()).error.code, "RULES_CONTEXT_REQUIRED");
  await h.store.updateProject(project.id, {
    expectedRevision: 1,
    instructions: "仅写验证事实，并明确资料来源",
  });
  const stale = await request(route, {
    method: "PATCH",
    headers,
    body: {
      expectedRevision: 1,
      expectedContext: original.context.hash,
      content: "# 旧规则草稿",
    },
  });
  assert.equal((await stale.json()).error.code, "RULES_CONTEXT_CONFLICT");
  const latest = await read();
  assert.match(latest.project.instructions, /资料来源/);
  await h.store.updateWorkspace({
    expectedRevision: h.store.workspace.revision,
    rules: h.store.workspace.rules + " 不得把合成测试写成真实业绩。",
  });
  const changed = await request(route, {
    method: "PATCH",
    headers,
    body: {
      expectedRevision: 1,
      expectedContext: latest.context.hash,
      content: "# 仍是旧规则",
    },
  });
  assert.equal((await changed.json()).error.code, "RULES_CONTEXT_CONFLICT");
  assert.equal(h.store.note(project.id, note.id).revision, 1);
  const refreshed = await read(),
    saved = await request(route, {
      method: "PATCH",
      headers,
      body: {
        expectedRevision: 1,
        expectedContext: refreshed.context.hash,
        content: "# 已验证事实\n\n资料来源：测试所读取的当前规则。",
      },
    });
  assert.equal(saved.status, 200);
  const current = await saved.json();
  assert.equal(current.revision, 2);
  assert.notEqual(current.context.hash, refreshed.context.hash);
  assert.equal(
    h.store.note(project.id, note.id).instructions,
    original.instructions,
  );
});
test("raw JSON asset upload, protected deletion, wrong project and real binary download", async () => {
  const res = await fetch(
    h.url +
      `/api/projects/${p.id}/assets?name=` +
      encodeURIComponent("数据 (1).json"),
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + h.store.adminToken,
        "Content-Type": "application/json",
      },
      body: '{"hello":1}',
    },
  );
  assert.equal(res.status, 201);
  const a = await res.json();
  const source = await request(`/projects/${p.id}/assets/${a.id}/content`);
  assert.equal(await source.text(), '{"hello":1}');
  const other = await h.store.createProject({ name: "资产隔离" });
  assert.equal(
    (await request(`/projects/${other.id}/assets/${a.id}/content`)).status,
    404,
  );
  const portable = await h.store.createNote(p.id, {
    title: "可迁移源文件包",
    type: "html",
    content: `<html><body><script>fetch('${a.reference}')</script></body></html>`,
  });
  const packageResponse = await request(
    `/projects/${p.id}/notes/${portable.id}/source-package`,
  );
  const bundle = await JSZip.loadAsync(await packageResponse.arrayBuffer());
  assert.equal(
    await bundle.file("assets/" + a.name).async("string"),
    '{"hello":1}',
  );
  assert.equal(
    JSON.parse(await bundle.file("source-manifest.json").async("string"))
      .revision,
    1,
  );
});
test("catalog counts and pure types, independent template copy, archive/trash", async () => {
  const families = await (await request("/components")).json();
  const components = await (await request("/components?variants=1")).json();
  assert.equal(families.length, 18);
  assert.equal(
    families.filter((family) => family.group === "advanced").length,
    8,
  );
  assert.deepEqual(
    families
      .flatMap((family) => [
        family.id,
        ...family.variants.map((variant) => variant.id),
      ])
      .sort(),
    components.map((component) => component.id).sort(),
  );
  const table = families.find((family) => family.id === "text-table");
  assert.ok(table.variants.some((variant) => variant.id === "text-table-long"));
  const legacyVariant = await (
    await request("/components/text-table-long")
  ).json();
  assert.match(legacyVariant.snippets.pdf, /^\| 编号 \| 用例 \| 结果 \| 依据 \|/);
  assert.equal(components.filter((c) => c.group !== "advanced").length, 72);
  assert.equal(components.filter((c) => c.group === "advanced").length, 39);
  const counts = Object.fromEntries(
    ["base", "shared", "pdf", "pptx", "html"].map((g) => [
      g,
      components.filter((c) => c.group === g).length,
    ]),
  );
  assert.deepEqual(counts, {
    base: 14,
    shared: 29,
    pdf: 7,
    pptx: 12,
    html: 10,
  });
  assert.equal(
    (
      await request("/templates/style-field", {
        method: "PATCH",
        body: { name: "篡改" },
      })
    ).status,
    409,
  );
  const current = h.store.note(p.id, n.id);
  assert.equal(
    (
      await request(`/projects/${p.id}/notes/${n.id}`, {
        method: "DELETE",
        body: { expectedRevision: current.revision },
      })
    ).status,
    200,
  );
  const trash = await (await request("/trash")).json();
  assert.equal(trash.notes.length, 1);
});
test("durable render jobs recover successful receipts and mark interrupted work without duplicate publication", async () => {
  const note = await h.store.createNote(p.id, {
      title: "任务持久化",
      type: "html",
      content: "<!doctype html><html><body><h1>真实任务记录</h1></body></html>",
    }),
    jobId = id("j"),
    receipt = await h.renderer.render(p.id, note.id, {
      expectedRevision: 1,
      jobId,
    });
  const interrupted = id("j");
  await atomic(path.join(h.dir, "render-jobs", interrupted + ".json"), {
    id: interrupted,
    projectId: p.id,
    noteId: note.id,
    revision: 1,
    status: "running",
    createdAt: new Date().toISOString(),
  });
  const resumed = new Renderer(h.store, h.url);
  await resumed.initJobs();
  const jobs = resumed.listJobs(p.id, note.id);
  assert.equal(jobs.find((j) => j.id === jobId).exportId, receipt.id);
  assert.equal(
    jobs.find((j) => j.id === interrupted).error,
    "SERVICE_RESTARTED",
  );
  assert.equal(jobs.find((j) => j.id === interrupted).status, "failed");
  await h.renderer.initJobs();
  const retry = await request(`/projects/${p.id}/notes/${note.id}/render`, {
    method: "POST",
    body: { expectedRevision: 1, jobId, async: true },
  });
  assert.equal(retry.status, 202);
  assert.equal((await retry.json()).exportId, receipt.id);
  assert.equal(h.store.listExports(p.id, note.id).length, 1);
});
test("sharing endpoints accept only inspected packages and preserve Note authorization", async () => {
  const own = await h.store.createNote(p.id, {
      title: "分享权限",
      type: "pdf",
      content: "# 独立分享\n\n实际规则与配置。",
    }),
    binding = await h.store.createBinding({
      projectId: p.id,
      noteId: own.id,
      scope: "read",
    });
  const scoped = { Authorization: "Bearer " + binding.token },
    pack = await request(`/projects/${p.id}/notes/${own.id}/package`, {
      headers: scoped,
    });
  const status = await (await request("/status", { headers: scoped })).json();
  assert.equal(status.agentContract.writeScope, "read-only");
  const check = await (await request(`/bindings/${binding.id}/test`, { method: "POST" })).json();
  assert.equal(check.verified, false);
  assert.equal(pack.status, 200);
  const bytes = Buffer.from(await pack.arrayBuffer());
  assert.equal(
    (await request(`/projects/${p.id}/package`, { headers: scoped })).status,
    403,
  );
  const headers = {
    Authorization: "Bearer " + h.store.adminToken,
    "Content-Type": "application/zip",
  };
  const inspected = await fetch(h.url + "/api/packages/inspect", {
    method: "POST",
    headers,
    body: bytes,
  });
  assert.equal(inspected.status, 200);
  const summary = await inspected.json();
  assert.equal(
    (
      await fetch(h.url + "/api/packages/import?sha256=" + summary.sha256, {
        method: "POST",
        headers: { ...headers, ...scoped },
        body: bytes,
      })
    ).status,
    403,
  );
  const imported = await fetch(
    h.url + "/api/packages/import?sha256=" + summary.sha256,
    { method: "POST", headers, body: bytes },
  );
  assert.equal(imported.status, 201);
  assert.notEqual((await imported.json()).notes[0].id, own.id);
  const kit = await request("/agent-kit/download");
  assert.equal(kit.status, 200);
  const zip = await JSZip.loadAsync(await kit.arrayBuffer(), { checkCRC32: true });
  assert.ok(await zip.file("vibenotes-author/SKILL.md").async("string"));
  assert.equal(zip.file(/^vibenotes-author\/[a-z-]+\.md$/).length,7);
  const design = await (await request("/skills/vibenotes-design")).json();
  assert.equal(await zip.file("vibenotes-design/SKILL.md").async("string"), design.content);
  assert.ok(zip.file("vibenotes-design/agents/openai.yaml"));
  for (const [name, content] of Object.entries(design.references))
    assert.equal(await zip.file("vibenotes-design/" + name).async("string"), content);
  const config = JSON.parse(await zip.file("connection.example.json").async("string"));
  assert.equal(config.mcpServers.vibenotes.env.VIBENOTES_URL, h.url);
  assert.ok(
    !(await zip.file("connection.example.json").async("string")).includes(
      binding.token,
    ),
  );
});
test("managed workspace creation, isolated switch, full backup import and project copy", async () => {
  const originalId = h.store.workspace.id;
  const copied = await request(`/projects/${p.id}/copy`, {
    method: "POST",
    body: { name: "API 项目副本" },
  });
  assert.equal(copied.status, 201);
  const cp = await copied.json();
  assert.equal(
    h.store.listAssets(cp.id).length,
    h.store.listAssets(p.id).length,
  );
  const w = await (
    await request("/workspaces", {
      method: "POST",
      body: { name: "第二工作空间" },
    })
  ).json();
  assert.equal(
    (
      await request("/workspaces/switch", {
        method: "POST",
        body: { id: w.id },
      })
    ).status,
    200,
  );
  assert.equal(h.store.listProjects().length, 0);
  assert.equal(h.store.workspace.name, "第二工作空间");
  assert.equal(
    (
      await request("/workspaces/switch", {
        method: "POST",
        body: { id: originalId },
      })
    ).status,
    200,
  );
  assert.ok(h.store.listProjects().length >= 2);
  const backup = await (await request("/backup")).arrayBuffer();
  const imported = await fetch(h.url + "/api/workspaces/import", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + h.store.adminToken,
      "Content-Type": "application/octet-stream",
    },
    body: backup,
  });
  assert.equal(imported.status, 201);
  const iw = await imported.json();
  assert.notEqual(iw.id, originalId);
  assert.equal(
    (
      await request("/workspaces/switch", {
        method: "POST",
        body: { id: w.id },
      })
    ).status,
    200,
  );
  await h.store.close();
  const restarted = await createApp({ dataDir: h.dir });
  try {
    assert.equal(restarted.store.workspace.id, w.id);
    assert.equal(restarted.store.workspace.name, "第二工作空间");
    assert.equal(restarted.store.listProjects().length, 0);
    assert.equal(restarted.renderer.jobs.size, 0, "must not restore render jobs from the root workspace");
  } finally {
    await restarted.store.close();
  }
});

test("S08 scoped downloads and page previews work under a hidden workspace root", async (t) => {
  const instance = await harness({ hidden: true });
  t.after(() => instance.close());
  const { store, renderer, url } = instance;
  const project = await store.createProject({ name: "Hidden workspace" });
  const note = await store.createNote(project.id, {
    title: "只读检查",
    type: "vnote",
    content: "## 对照\n\n数据目录不应影响下载。",
  });
  const receipt = await renderer.render(project.id, note.id, {
    expectedRevision: note.revision,
  });
  const base = url + "/api/exports/" + receipt.id;
  assert.equal((await fetch(base + "/file")).status, 401);
  const headers = {
    Authorization: "Bearer " + store.adminToken,
    "Accept-Encoding": "identity",
  };
  // Exercise the packed gallery, component cover and uncached starter.
  for (const route of [
    "/",
    "/api/components/motion-crank/cover",
    "/api/components/text-headings/preview?format=pdf",
    "/api/templates/blank/preview?starter=true",
    "/api/templates/blank/thumbnail?starter=true",
    "/api/templates/blank/artifact?starter=true",
  ]) {
    const response = await fetch(url + route, { headers });
    assert.equal(response.status, 200, route);
    assert.ok((await response.arrayBuffer()).byteLength > 0, route);
  }
  for (const resource of ["file", "preview", "thumbnail", "pages/1", "vnote"]) {
    const response = await fetch(base + "/" + resource, { headers });
    assert.equal(response.status, 200, resource);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (resource === "vnote") assert.equal(bytes.subarray(0, 2).toString(), "PK");
    else if (resource === "file" || resource === "preview")
      assert.match(bytes.toString(), /数据目录不应影响下载/);
    else assert.equal(bytes.readUInt32BE(), 0x89504e47);
  }
});
