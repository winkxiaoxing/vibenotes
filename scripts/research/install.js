// Reconcile only the four IDs recorded by this installer. No deletes, title
// guesses, direct data-directory writes or overwrites of independent edits.
import fs from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { hash, atomic } from "../../server/core/utils.js";
import { engineInfo } from "../../server/render/index.js";
const url = new URL(process.env.VIBENOTES_URL || "http://127.0.0.1:4173");
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  throw Error("仅支持本机项目");
const host = url.origin,
  first = await fetch(host + "/");
const cookie = first.headers.getSetCookie()[0]?.split(";")[0];
await first.text();
if (!cookie) throw Error("无法连接工作台");
async function api(path, method = "GET", body) {
  const r = await fetch(host + "/api" + path, {
    method,
    headers: { cookie, origin: host, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    throw Error(
      method +
        " " +
        path +
        " " +
        r.status +
        " " +
        (await r.text()).slice(0, 540),
    );
  return r.json();
}
const output = "qa/showcase/installed.json",
  checkpoint = "qa/showcase/.install-progress.json";
const load = async (file) =>
  JSON.parse(
    await fs.readFile(file, "utf8").catch((e) => {
      if (e.code !== "ENOENT") throw e;
      return "null";
    }),
  );
const manifest = await load("examples/research-studio/manifest.json");
const templates = await Promise.all(
  manifest.notes.map(({ id }) => api("/templates/" + id)),
);
for (const [i, s] of manifest.notes.entries()) {
  const t = templates[i];
  if (
    !t.sample ||
    t.id !== s.id ||
    t.example !==
      (await fs.readFile("examples/research-studio/" + s.source, "utf8"))
  )
    throw Error("工作台没有加载最新样例 " + s.id);
}
const prior = (await load(checkpoint)) || (await load(output));
const projects = await api("/projects");
let project = projects.find((p) => p.id === prior?.project?.id);
if (!project) {
  if (projects.some((p) => p.name === manifest.name))
    throw Error("同名项目不属于本次安装记录，已保留原项目");
  project = await api("/projects", "POST", {
    name: manifest.name,
    instructions: manifest.instructions,
  });
}
if (project.name !== manifest.name) throw Error("项目名称已变更，保留现有项目");
const root = "/projects/" + project.id,
  link = host + "/?project=" + project.id;
const active = await api(root + "/notes"),
  assets = await api(root + "/assets");
const pending = [];
for (const [i, s] of manifest.notes.entries()) {
  const priorRow =
    project.id === prior?.project?.id
      ? prior.notes.find((n) => n.id === s.id)
      : undefined;
  const t = templates[i];
  if (!priorRow) {
    if (active.some((n) => n.title === s.title))
      throw Error("保留无法确认来源的同名文稿 " + s.title);
    pending.push({ s, t });
    continue;
  }
  const n = await api(root + "/notes/" + priorRow.noteId);
  if (
    n.revision !== priorRow.revision ||
    n.title !== priorRow.title ||
    n.type !== t.type ||
    (priorRow.sourceHash && priorRow.sourceHash !== hash(n.content))
  )
    throw Error("已有独立修订，保留 " + n.title);
  for (const a of t.sampleAssets)
    if (!assets.some((m) => m.name === a.name && m.sha256 === a.sha256))
      throw Error("请先核对原图 " + a.name);
  pending.push({ s, t, n, priorRow });
}
const state = {
  project: { id: project.id, name: project.name, url: link },
  notes: pending.flatMap((p) => (p.priorRow ? [p.priorRow] : [])),
};
const save = (file) =>
  atomic(file, Buffer.from(JSON.stringify(state, null, 2) + "\n"));
await save(checkpoint);
for (const { s, t, n } of pending) {
  let current = n;
  if (!current)
    current = await api(root + "/notes", "POST", {
      title: s.title,
      templateId: s.id,
      useExample: true,
    });
  else {
    const renderConfig = { ...current.renderConfig, ...s.layout };
    const changes = {
      title: s.title,
      content: t.example,
      renderConfig,
      format: t.format,
    };
    if (
      Object.keys(changes).some(
        (k) => !isDeepStrictEqual(current[k], changes[k]),
      )
    ) {
      current = await api(root + "/notes/" + n.id, "PATCH", {
        ...changes,
        expectedRevision: n.revision,
      });
    }
  }
  const row = {
    id: s.id,
    noteId: current.id,
    title: current.title,
    revision: current.revision,
    type: current.type,
    sourceHash: hash(current.content),
  };
  const index = state.notes.findIndex((a) => a.id === s.id);
  if (index < 0) state.notes.push(row);
  else state.notes[index] = row;
  await save(checkpoint);
  const receipt = await api(root + "/notes/" + current.id + "/render", "POST", {
    expectedRevision: current.revision,
  });
  if (
    receipt.pages !== s.pages ||
    receipt.previewStatus !== "ready" ||
    receipt.engine.sourceHash !== engineInfo.sourceHash
  )
    throw Error(
      "工作台成品需要复核 " +
        s.code +
        " " +
        receipt.pages +
        " " +
        receipt.previewStatus,
    );
  Object.assign(row, {
    pages: receipt.pages,
    sha256: receipt.sha256,
    exportId: receipt.id,
    engine: receipt.engine.sourceHash,
    renderMs: receipt.renderMs,
    url: link + "&note=" + current.id + "&export=" + receipt.id,
    motionComponents: receipt.motion?.length ?? 0,
    diagnostics: receipt.diagnostics,
  });
  await save(checkpoint);
  console.log(s.code, row.title, "r" + current.revision, row.pages, row.url);
}
state.activeAssets = (await api(root + "/assets")).length;
await save(output);
await fs.unlink(checkpoint);
