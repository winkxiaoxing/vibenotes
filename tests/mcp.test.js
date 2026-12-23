import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { harness } from "./harness.js";
let h, p, n, b, client;
const text = (r) => JSON.parse(r.content.find((c) => c.type === "text").text);
test.before(async () => {
  h = await harness();
  p = await h.store.createProject({ name: "MCP 协议验收" });
  n = await h.store.createNote(p.id, { title: "MCP 文档", type: "pdf" });
  b = await h.store.createBinding({
    projectId: p.id,
    noteId: n.id,
    scope: "write",
    agent: "Official SDK integration test",
  });
  client = new Client({ name: "vibenotes-protocol-test", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve("server/mcp.js")],
      env: {
        ...process.env,
        VIBENOTES_URL: h.url,
        VIBENOTES_TOKEN: b.token,
        VIBENOTES_CLIENT_NAME: "SDK protocol test (not external Agent)",
      },
    }),
  );
});
test.after(async () => {
  await client?.close();
  await h?.close();
});
test("official SDK stdio catalog, real source production, exact-version preview, review and permissions", async () => {
  const tools = await client.listTools();
  assert.equal(tools.tools.length, 33);
  for(const name of ["design_resolve","design_properties","design_patch","describe_expression","build_svg","build_expression_asset","interaction_test","preview_asset","read_guide","authoring_catalog"])assert.ok(tools.tools.some(t=>t.name===name));
  assert.equal(
    tools.tools.find((tool) => tool.name === "cancel_render").annotations
      .readOnlyHint,
    false,
  );
  assert.equal(
    tools.tools.find((t) => t.name === "get_note").annotations.readOnlyHint,
    true,
  );
  const status = text(
    await client.callTool({ name: "get_status", arguments: {} }),
  );
  assert.equal(status.authorization.status, "verified");
  let current = text(
    await client.callTool({
      name: "get_note",
      arguments: { projectId: p.id, noteId: n.id },
    }),
  );
  assert.equal(current.revision, 1);
  assert.ok(current.instructions);
  assert.ok(current.format);
  const missing = await client.callTool({
    name: "update_note",
    arguments: {
      projectId: p.id,
      noteId: n.id,
      expectedRevision: 1,
      content: "missing context",
    },
  });
  assert.equal(text(missing).error.code, "INVALID_TOOL_ARGUMENTS");
  const unknown = await client.callTool({
    name: "update_note",
    arguments: {
      projectId: p.id,
      noteId: n.id,
      expectedRevision: 1,
      expectedContext: current.context.hash,
      content: "unknown field",
      format: "must not be silently discarded",
    },
  });
  assert.equal(text(unknown).error.code, "INVALID_TOOL_ARGUMENTS");
  await h.store.updateProject(p.id, {
    expectedRevision: 1,
    instructions: "保留来源，并区分协议测试和真实 Agent 操作",
  });
  const staleRules = await client.callTool({
    name: "update_note",
    arguments: {
      projectId: p.id,
      noteId: n.id,
      expectedRevision: 1,
      expectedContext: current.context.hash,
      content: "旧规则草稿",
    },
  });
  assert.equal(text(staleRules).error.code, "RULES_CONTEXT_CONFLICT");
  assert.equal(h.store.note(p.id, n.id).revision, 1);
  current = text(
    await client.callTool({
      name: "get_note",
      arguments: { projectId: p.id, noteId: n.id },
    }),
  );
  const updated = text(
    await client.callTool({
      name: "update_note",
      arguments: {
        projectId: p.id,
        noteId: n.id,
        expectedRevision: 1,
        expectedContext: current.context.hash,
        content:
          "# MCP 实际产物\n\n来自官方 SDK stdio 集成测试；不是外部 Agent 验收。",
      },
    }),
  );
  assert.equal(updated.revision, 2);
  const conflict = await client.callTool({
    name: "update_note",
    arguments: {
      projectId: p.id,
      noteId: n.id,
      expectedRevision: 1,
      expectedContext: current.context.hash,
      content: "旧版本覆盖",
    },
  });
  assert.equal(conflict.isError, true);
  assert.equal(text(conflict).error.code, "REVISION_CONFLICT");
  const validated = text(
    await client.callTool({
      name: "validate_note",
      arguments: {
        projectId: p.id,
        noteId: n.id,
        expectedRevision: 2,
        expectedContext: updated.context.hash,
      },
    }),
  );
  assert.equal(validated.valid, true);
  const e = text(
    await client.callTool({
      name: "render_note",
      arguments: {
        projectId: p.id,
        noteId: n.id,
        expectedRevision: 2,
        expectedContext: updated.context.hash,
      },
    }),
  );
  assert.equal(e.revision, 2);
  assert.equal(e.previewStatus, "ready");
  const jobs = text(
    await client.callTool({
      name: "list_render_jobs",
      arguments: { projectId: p.id, noteId: n.id },
    }),
  );
  assert.ok(jobs.some((job) => job.exportId === e.id && job.status === "done"));
  const started = text(
    await client.callTool({
      name: "render_note",
      arguments: {
        projectId: p.id,
        noteId: n.id,
        expectedRevision: 2,
        expectedContext: updated.context.hash,
        wait: false,
      },
    }),
  );
  assert.match(started.jobId, /^j_[a-f0-9]{24}$/);
  const repeated = text(
    await client.callTool({
      name: "render_note",
      arguments: {
        projectId: p.id,
        noteId: n.id,
        expectedRevision: 2,
        expectedContext: updated.context.hash,
        wait: false,
        jobId: started.jobId,
      },
    }),
  );
  assert.equal(repeated.jobId, started.jobId);
  let completed;
  for (let i = 0; i < 300; i++) {
    completed = text(
      await client.callTool({
        name: "list_render_jobs",
        arguments: { projectId: p.id, noteId: n.id },
      }),
    ).find((job) => job.id === started.jobId);
    if (["done", "failed", "cancelled"].includes(completed.status)) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.equal(completed.status, "done");
  assert.ok(completed.exportId);
  assert.equal(
    h.store.listExports(p.id, n.id).length,
    2,
    "repeated async job requests must not duplicate outputs",
  );
  assert.ok(e.reviewUrl.includes("export=" + e.id));
  const preview = await client.callTool({
    name: "get_preview",
    arguments: { exportId: e.id, page: 1 },
  });
  assert.ok(
    preview.content.some(
      (c) =>
        c.type === "image" &&
        c.mimeType === "image/png" &&
        Buffer.from(c.data, "base64").subarray(1, 4).toString() === "PNG",
    ),
  );
  await h.store.reviews(e.id, {
    decision: "accepted",
    comment: "真实成品协议测试",
  });
  const exported = text(
    await client.callTool({
      name: "get_export",
      arguments: { exportId: e.id },
    }),
  );
  assert.equal(exported.reviews[0].revision, 2);
  const other = await h.store.createProject({ name: "MCP 隔离项目" });
  const denied = await client.callTool({
    name: "get_project",
    arguments: { projectId: other.id },
  });
  assert.equal(denied.isError, true);
  assert.equal(text(denied).error.code, "SCOPE_DENIED");
  await h.store.revokeBinding(b.id);
  const revoked = await client.callTool({
    name: "get_note",
    arguments: { projectId: p.id, noteId: n.id },
  });
  assert.equal(text(revoked).error.code, "UNAUTHORIZED");
});
