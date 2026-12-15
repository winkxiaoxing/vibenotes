import { authoringImport } from "./core/authoring-import.js";
import { importPackage } from "./core/packages.js";
import { schemas } from "./authoring-schemas.js";
import { exampleDeclaration } from "./render/expressions.js";
import fs from "node:fs/promises";
import path from "node:path";
import express from "express";
import { admin, allow } from "./core/auth.js";
import { isArticle, skillsFor, outputs } from "./core/contracts.js";
import { buildVisual, previewAsset } from "./core/visual-assets.js";
import { fail, hash, readJSON, name, safeId } from "./core/utils.js";
import { resolveDesign, themes, layouts } from "./render/design.js";
import { componentManifests } from "./render/content.js";
import { buildVNote, readVNote } from "./render/vnote.js";
import { interactionCheck } from "./render/interaction-check.js";

const skills = [
  "document-design",
  "writing",
  "presentation",
  "illustration",
  "data-visualization",
  "interaction",
  "visual-review",
];
const definitions = componentManifests.map(
  ({ schema, parameters, ...manifest }) => manifest,
);
export const registry = {
  version: "2.0.0",
  themes,
  layouts,
  skills,
  components: definitions,
  schemas: Object.keys(schemas),
};

export function describe(note) {
  return {
    design: resolveDesign(note.renderConfig, note.type),
    skills: skillsFor(note),
    targets: outputs(note),
  };
}

async function publication(store, eid) {
  const receipt = store.export(eid);
  if (!receipt.vnote) fail("VNOTE_ABSENT", "该版本没有 VNOTE 成品", 404);
  const dir = path.join(store.dir, "exports", safeId(eid, "e"));
  const bytes = await fs.readFile(path.join(dir, "document.vnote"));
  if (hash(bytes) !== receipt.vnote.sha256)
    fail("OUTPUT_CHANGED", "成品已被外部修改", 409);
  return { bytes, dir, receipt };
}

async function authoringBundle(dir, bytes) {
  const { html, cover, manifest } = await readVNote(bytes);
  const snapshot = await readJSON(path.join(dir, "input.json"));
  if (snapshot.note.id !== manifest.id || !isArticle(snapshot.note))
    fail("VNOTE_MISMATCH", "创作快照与成品不匹配", 409);
  const input = { ...snapshot, assets: [] };
  for (const a of [...snapshot.assets, ...snapshot.sources]) {
    const data = await fs.readFile(
      path.join(dir, "_assets", name(a.name, true)),
    );
    if (hash(data) !== a.sha256) fail("ASSET_CHANGED", "冻结资产已变更", 409);
    input.assets.push({ ...a, data });
  }
  input.documentModel = {
    ...input.documentModel,
    assets: input.assets.map((a) => a.reference),
  };
  const result = await buildVNote({
    input,
    html,
    cover,
    packageKind: "authoring",
  });
  await readVNote(result);
  return result;
}

export function registerAuthoring(api, store, exportScope) {
  api.get("/design", (_req, res) => res.json(registry));
  api.get("/design/schemas/:id", (req, res) => {
    if (!Object.hasOwn(schemas, req.params.id))
      fail("SCHEMA_MISSING", "未注册的契约", 404);
    res.json(schemas[req.params.id]);
  });
  api.get("/skills/:id", async (req, res) => {
    const { id } = req.params;
    if (!skills.includes(id)) fail("SKILL_MISSING", "未注册的创作指南", 404);
    res.json({
      id,
      content: await fs.readFile(
        new URL(
          "../agent-skills/vibenotes-author/" + id + ".md",
          import.meta.url,
        ),
        "utf8",
      ),
    });
  });
  api.get("/expressions/:id", (req, res) => {
    const manifest = componentManifests.find(
      (m) => m.id === req.params.id || m.examples.includes(req.params.id),
    );
    if (!manifest) fail("COMPONENT_MISSING", "未注册的组件或示例", 404);
    res.json({
      ...manifest,
      exampleDeclaration: exampleDeclaration(req.params.id),
    });
  });
  const base = "/projects/:pid";
  const notePath = base + "/notes/:nid";
  api.get(notePath + "/design", (req, res) => {
    const { pid, nid } = req.params;
    allow(req, pid, nid);
    const note = store.note(pid, nid);
    res.json({ ...describe(note), context: store.agentContext(pid, nid) });
  });
  api.get(notePath + "/template-plan/:tid", async (req, res) => {
    const { pid, nid, tid } = req.params;
    allow(req, pid, nid);
    res.json(await store.templatePlan(pid, nid, tid));
  });
  api.post(notePath + "/apply-template", async (req, res) => {
    admin(req);
    res.json(
      await store.applyTemplate(req.params.pid, req.params.nid, req.body),
    );
  });
  api.post(base + "/assets/build", async (req, res) => {
    const { pid } = req.params;
    allow(req, pid, req.body.noteId, true);
    if (!req.auth.admin && req.auth.binding.noteId)
      fail("SCOPE_DENIED", "构建共享资产需要项目级写权限", 403);
    res.status(201).json(await buildVisual(store, pid, req.body));
  });
  api.get(base + "/assets/:aid/preview", async (req, res) => {
    const { pid, aid } = req.params;
    allow(req, pid);
    res.type("image/png").send(await previewAsset(store, pid, aid));
  });
  api.post(
    "/vnote/open",
    express.raw({ type: () => true, limit: "96mb" }),
    async (req, res) => {
      admin(req);
      const { manifest, html, cover } = await readVNote(req.body);
      res.set("Cache-Control", "no-store");
      res.json({
        manifest,
        sha256: hash(req.body),
        html,
        cover: cover.toString("base64"),
      });
    },
  );
  api.post(
    "/vnote/import",
    express.raw({ type: () => true, limit: "96mb" }),
    async (req, res) => {
      admin(req);
      const { sha256, projectId, name: title } = req.query;
      const parsed = await authoringImport(req.body, sha256);
      res.status(201).json(
        await importPackage(store, parsed, {
          sha256,
          name: name(title || parsed.manifest.title),
          ...(projectId ? { projectId } : {}),
        }),
      );
    },
  );
  api.get("/exports/:eid/vnote", async (req, res) => {
    const { eid } = req.params;
    const e = exportScope(req, eid);
    const author = req.query.kind === "authoring";
    if (author) admin(req);
    const { bytes, dir } = await publication(store, eid);
    const title = store.note(e.projectId, e.noteId, true).title;
    res
      .attachment(title + (author ? "-authoring" : "") + ".vnote")
      .type("application/vnd.vibenotes.document+zip")
      .send(author ? await authoringBundle(dir, bytes) : bytes);
  });
  api.post("/exports/:eid/interaction-test", async (req, res) => {
    const { eid } = req.params;
    exportScope(req, eid);
    const { bytes, receipt } = await publication(store, eid);
    const { html } = await readVNote(bytes);
    const result = await interactionCheck(html);
    res.json({
      exportId: eid,
      revision: receipt.revision,
      sha256: receipt.vnote.sha256,
      ...result,
    });
  });
}
