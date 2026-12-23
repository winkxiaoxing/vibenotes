import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { harness } from "../tests/harness.js";
const h = await harness();
await fs.mkdir("qa/agent", { recursive: true });
try {
  const p = await h.store.createProject({
      name: "VibeNotes 真实工程维护验收",
      description:
        "当前工程是 Node 22 / Express 5 / 本地文件 / 三格式渲染。根据实际代码和测试维护文档。",
      instructions:
        "阅读真实工程代码；区分已验证事实和未验收范围。只维护授权 Note 正文。",
    }),
    n = await h.store.createNote(p.id, {
      title: "本地原子保存机制",
      templateId: "style-field",
      instructions:
        "根据 server/core/store.js、server/core/utils.js 和 tests/core.test.js 编写一份关于真实原子保存与 revision 冲突机制的简短技术说明，给出文件来源与限制。生成并查看实际 PDF。",
    }),
    b = await h.store.createBinding({
      projectId: p.id,
      noteId: n.id,
      scope: "write",
      agent: "Codex CLI",
      trigger: "任务完成后",
    });
  const args = [
    "exec",
    "--skip-git-repo-check",
    "--ephemeral",
    "--ignore-user-config",
    "-s",
    "read-only",
    "--json",
    "--color",
    "never",
    "-C",
    process.cwd(),
    "-c",
    'mcp_servers.vibenotes.command="node"',
    "-c",
    `mcp_servers.vibenotes.args=[${JSON.stringify(path.resolve("server/mcp.js"))}]`,
    "-c",
    'mcp_servers.vibenotes.env_vars=["VIBENOTES_URL","VIBENOTES_TOKEN"]',
  ];
  const prompts = [
    `This is a tightly scoped real VibeNotes MCP integration acceptance task. Do not modify repository files. Through vibenotes MCP: get_status; get_project ${p.id}; get_note ${n.id} in ${p.id}; get_template style-field; list_assets; get_component text-table. Read the real local files server/core/store.js and server/core/utils.js and tests/core.test.js with read-only tools. Write a concise Chinese technical document in the authorized Note explaining atomic saves, expectedRevision, history, limits and code sources; do not invent test results. Use update_note with the exact current revision, validate_note, render_note, then get_preview of the real resulting file. If diagnostics need fixing do it. Return the exact reviewUrl and concise evidence. Do not call any other external services.`,
    `This is a new client session continuing VibeNotes maintenance. Do not modify repository files. Use vibenotes MCP get_status, get_project ${p.id}, get_note ${n.id} in project ${p.id}, then read tests/api.test.js. Append one short section documenting the implemented loopback and authorization behavior, with source path and explicit verification limitations. Use latest expectedRevision, validate_note, render_note, get_preview. Return the new exact reviewUrl. Preserve prior valid content and both human specifications. Do not call other external services.`,
  ];
  const executions = [];
  for (let i = 0; i < prompts.length; i++) {
    const logs = [];
    const code = await new Promise((resolve, reject) => {
      const child = spawn(
        process.env.CODEX_CLI_PATH || "codex",
        [...args, prompts[i]],
        {
          env: {
            ...process.env,
            VIBENOTES_LINK: "",
            VIBENOTES_URL: h.url,
            VIBENOTES_TOKEN: b.token,
            VIBENOTES_CLIENT_NAME: "Codex CLI real acceptance",
          },
          stdio: ["ignore", "pipe", "pipe"],
        },
      );
      const timer = setTimeout(() => child.kill("SIGTERM"), 180000);
      for (const stream of [child.stdout, child.stderr]) {
        const chunks = [];
        stream.on("data", data => chunks.push(data));
        stream.on("end", () => logs.push(Buffer.concat(chunks).toString("utf8").replaceAll(b.token, "[REDACTED]")));
      }
      child.on("error", reject);
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
    });
    await fs.writeFile(`qa/agent/codex-session-${i + 1}.jsonl`, logs.join(""));
    const saved = h.store.note(p.id, n.id),
      exports = h.store.listExports(p.id, n.id);
    executions.push({
      session: i + 1,
      exitCode: code,
      revision: saved.revision,
      exports: exports.map((e) => ({
        id: e.id,
        revision: e.revision,
        previewStatus: e.previewStatus,
        reviewUrl: e.reviewUrl,
      })),
    });
    console.log(
      "Codex session",
      i + 1,
      "exit",
      code,
      "revision",
      saved.revision,
      "exports",
      exports.length,
    );
    if (code !== 0 || saved.revision === 1) break;
  }
  const binding = h.store.publicBinding(h.store.bindings.get(b.id));
  const passed =
    executions.length === 2 &&
    executions[1].revision > executions[0].revision &&
    executions.every((e) => e.exitCode === 0 && e.exports.length);
  await fs.writeFile(
    "qa/agent/external-client.json",
    JSON.stringify(
      {
        client: "Codex CLI",
        binding,
        executions,
        passed,
      },
      null,
      2,
    ),
  );
  if (!passed) process.exitCode = 1;
} finally {
  await h.close();
}
