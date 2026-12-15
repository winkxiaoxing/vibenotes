// Interactive bridge: the acting model chooses every MCP call over stdin.
// No autonomous task prompt, canned writing workflow or altered client approval setting.
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import readline from "node:readline";
import http from "node:http";
import { spawn } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Store } from "../server/core/store.js";
import { hash } from "../server/core/utils.js";
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vn-model-session-")),
  log = [],
  reviews = [];
let backend,
  client,
  url,
  session = 1;
const start = async () => {
  const probe = http.createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  url = "http://127.0.0.1:" + port;
  backend = spawn(process.execPath, ["server/index.js"], {
    env: {
      ...process.env,
      VIBENOTES_DATA_DIR: dir,
      VIBENOTES_PORT: String(port),
      VIBENOTES_HOST: "127.0.0.1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Service startup timeout")),
      20000,
    );
    let errors = "";
    backend.stderr.on("data", (data) => (errors += data.toString()));
    backend.stdout.on("data", (data) => {
      if (data.toString().includes("VibeNotes http://")) {
        clearTimeout(timer);
        resolve();
      }
    });
    backend.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error("Service exited " + code + ": " + errors.slice(0, 500)));
    });
  });
};
const stop = async () => {
  await client?.close();
  if (backend && backend.exitCode === null) {
    const done = new Promise((resolve) => backend.once("exit", resolve));
    backend.kill("SIGTERM");
    await done;
  }
};
const bootstrap = await new Store(dir).init(),
  adminToken = bootstrap.adminToken;
const project = await bootstrap.createProject({
    name: "当前 Agent 正式 MCP 自测",
    instructions:
      "只依据当前工程 Core/API 实现说明规则校验与分享功能。禁止宣称没有 bug 或独立外部客户端验收通过。保留来源和限制。",
  }),
  note = await bootstrap.createNote(project.id, {
    title: "规则与分享维护说明",
    templateId: "style-field",
    instructions:
      "通过正式 MCP 维护此 Note。简述 expectedContext 与 expectedRevision、异步任务恢复、分享包规则继承。写出代码来源，生成 PDF 并查看。不得修改双规范。",
    format: "Markdown；清晰标题、流程表、限制和来源，最多三页。",
    renderConfig: {
      style: "field",
      accent: "#287e78",
      background: "#ffffff",
      text: "#24354a",
      font: "sans",
      columns: 1,
    },
  }),
  binding = await bootstrap.createBinding({
    projectId: project.id,
    noteId: note.id,
    scope: "write",
    agent: "Current Codex agent (model driven MCP)",
    trigger: "按需维护",
  }),
  specs = {
    instructions: note.instructions,
    format: note.format,
    renderConfig: note.renderConfig,
  };
await bootstrap.close();
await start();
const humanAPI = async (route, body) => {
  const r = await fetch(url + "/api" + route, {
    method: body ? "PATCH" : "GET",
    headers: {
      Authorization: "Bearer " + adminToken,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error("Human fixture API " + r.status);
  return r.json();
};
const connect = async () => {
  client = new Client({ name: "current-model-agent", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve("server/mcp.js")],
      env: {
        ...process.env,
        VIBENOTES_URL: url,
        VIBENOTES_TOKEN: binding.token,
        VIBENOTES_CLIENT_NAME: "Current Codex model-driven self-test",
      },
    }),
  );
};
await connect();
const output = (value) => process.stdout.write(JSON.stringify(value) + "\n");
output({
  ready: true,
  projectId: project.id,
  noteId: note.id,
  session,
  tools: (await client.listTools()).tools.map((t) => t.name),
});
const lines = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});
try {
  for await (const line of lines) {
    let command;
    try {
      command = JSON.parse(line);
    } catch {
      output({ error: "Expected JSON command" });
      continue;
    }
    try {
      if (command.action === "close") break;
      if (command.action === "restart") {
        await stop();
        session++;
        await start();
        await connect();
        output({ restarted: true, session });
        continue;
      }
      if (command.action === "human-rule") {
        const p = await humanAPI("/projects/" + project.id);
        await humanAPI("/projects/" + project.id, {
          expectedRevision: p.revision,
          instructions: command.instructions,
        });
        log.push({
          action: "human-rule",
          session,
          instructions: command.instructions,
        });
        output({ humanRuleChanged: true, projectRevision: p.revision + 1 });
        continue;
      }
      if (command.action === "record-review") {
        const data = await fs.readFile(command.path);
        reviews.push({
          session,
          exportId: command.exportId,
          page: command.page || 1,
          path: command.path,
          sha256: hash(data),
          decision: command.decision,
          observations: command.observations,
        });
        output({ reviewRecorded: true });
        continue;
      }
      const result = await client.callTool({
          name: command.name,
          arguments: command.arguments || {},
        }),
        messages = [];
      for (const c of result.content || []) {
        if (c.type === "image") {
          const filename = `qa/agent/model-session-${session}-preview-${reviews.length + 1}.png`;
          await fs.writeFile(filename, Buffer.from(c.data, "base64"));
          messages.push({
            type: "image",
            path: path.resolve(filename),
            sha256: hash(Buffer.from(c.data, "base64")),
          });
        } else if (c.type === "text")
          messages.push({ type: "text", text: c.text });
      }
      const row = {
        at: new Date().toISOString(),
        session,
        name: command.name,
        arguments: command.arguments || {},
        isError: !!result.isError,
        content: messages,
      };
      log.push(row);
      output(row);
    } catch (error) {
      output({ error: error.message });
      log.push({ session, error: error.message });
    }
  }
} finally {
  const base = `/projects/${project.id}/notes/${note.id}`,
    saved = await humanAPI(base),
    outputs = await humanAPI(base + "/exports"),
    bindingState = (await humanAPI("/bindings")).find(
      (b) => b.id === binding.id,
    );
  await fs.writeFile(
    "qa/agent/model-driven-self-test.json",
    JSON.stringify(
      {
        client:
          "Current Codex agent using an interactive official SDK MCP bridge",
        independentExternalCli: false,
        restart:
          "separate server process restarted with the same data directory",
        sessionCount: session,
        projectId: project.id,
        noteId: note.id,
        revision: saved.revision,
        specificationsUnchanged:
          JSON.stringify(specs) ===
          JSON.stringify({
            instructions: saved.instructions,
            format: saved.format,
            renderConfig: saved.renderConfig,
          }),
        binding: bindingState,
        outputs: outputs.map((e) => ({
          id: e.id,
          revision: e.revision,
          sha256: e.sha256,
          pages: e.pages,
          engine: e.engine?.sourceHash,
          reviewUrl: e.reviewUrl,
          diagnostics: e.diagnostics,
        })),
        reviews,
        log,
      },
      null,
      2,
    ),
  );
  await stop();
  lines.close();
  process.stdin.pause();
  output({
    closed: true,
    revision: saved.revision,
    exports: outputs.length,
    reviews: reviews.length,
  });
}
