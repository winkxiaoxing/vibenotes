import {caseById, foundation, caseConfig, standaloneComponentSnippet} from "./foundation-catalog.js";
import {imageInfo} from "./core/visual-assets.js";
import { exampleSnippet } from "./render/expressions.js";
import { registerAuthoring, describe, registry, designReferences } from "./authoring.js";
import {readLayoutGuide} from "./core/layout-guide.js";
import { isArticle } from "./core/contracts.js";
import { prepareInput } from "./render/pipeline.js";
import { libraryTaxonomy } from "../shared/library-taxonomy.js";
import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import JSZip from "jszip";
import { Store } from "./core/store.js";
import { catalogHandler, sendSnapshot, exportSummary, noteSummary, templateSummary } from "./workbench.js";
import { restoreBackup } from "./core/backup.js";
import {
  exportPackage,
  readPackage,
  packageSummary,
  importPackage,
  rewriteAssetReferences,
} from "./core/packages.js";
import { id, readJSON, safeId, textField } from "./core/utils.js";
import { localGuard, authMiddleware, admin, allow } from "./core/auth.js";
import { publicLinkEntry, registerAgentLinks, requireLinkTemplate } from "./agent-links.js";
import {
  AppError,
  fail,
  revision,
  clone,
  hash,
  atomic,
  now,
  encoded,
} from "./core/utils.js";
import {
  Renderer,
  validate,
  capabilities,
  engineInfo,
} from "./render/index.js";
import { renderPDF } from "./render/pdf.js";
import { renderPPTX } from "./render/pptx.js";
import { renderHTML, artifactCSP } from "./render/html.js";
import { missingTextAcross } from "./render/semantics.js";
import { journalReadingOrder } from "./render/journal.js";
import { diagram } from "./render/browser.js";
import { scheduledRender } from "./render/scheduler.js";
import { componentThumbnail } from "./library-thumbnails.js";
import { readComponentCatalog } from "./component-catalog.js";
import {
  builtinAssetVersion,
  libraryDigest,
  loadPreviewPack,
  servePackedPreview,
} from "./library-preview-pack.js";
import { componentCardHTML, motionCoverHeaders } from "./library-cards.js";
import { sendInlineSample } from "./inline-sample.js";
import { sendHtmlVariant } from "./html-transfers.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);
export async function createApp({
  dataDir = process.env.VIBENOTES_DATA_DIR || path.resolve("data"),
  url = "http://127.0.0.1:4173",
} = {}) {
  const store = await new Store(dataDir).init();
  try {
    const renderer = new Renderer(store, url),
      app = express(),
      sessions = new Set(),
      [{
        records: components,
        byId: componentById,
        families: componentFamilies,
      }, caps, previewPack, assetVersion] = await Promise.all([
        readComponentCatalog(), capabilities(), loadPreviewPack(),
        builtinAssetVersion(store.templatesDir),
      ]);
    app.locals.builtinAssetVersion = assetVersion;
    for(const [id,item] of caseById)componentById.set(id,item);
    const registryRoot = path.resolve(dataDir),
      registryFile = path.join(registryRoot, "workspaces.json");
    let workspaceRegistry = await readJSON(registryFile, [
      { id: store.workspace.id, name: store.workspace.name, relative: "." },
    ]);
    const activeFile = path.join(registryRoot, "active-workspace.json");
    for (const workspace of workspaceRegistry) {
      safeId(workspace.id, "w");
      if (
        workspace.relative !== "." &&
        !/^workspaces\/w_[a-f0-9]{24}$/.test(workspace.relative)
      ) {
        await store.close();
        fail("WORKSPACE_REGISTRY_INVALID", "工作空间注册路径无效", 422);
      }
    }
    const active = await readJSON(activeFile, null),
      selected = workspaceRegistry.find(
        (workspace) => workspace.id === active?.id,
      );
    if (selected && selected.relative !== ".") {
      try {
        const restored = await new Store(
          path.join(registryRoot, selected.relative),
        ).init();
        await store.close();
        Object.assign(store, restored);
      } catch (error) {
        await store.close();
        throw error;
      }
    }
    // Recover jobs only after the previously active workspace is restored.
    await renderer.initJobs();
    await atomic(registryFile, workspaceRegistry);
    const api = express.Router();
    const cancelling = (req) =>
      req.method === "POST" &&
      /\/render\/j_[a-f0-9]{24}\/cancel$/.test(req.path);
    const writes = new Set();
    for (const method of ["post", "patch", "delete"]) {
      const register = api[method].bind(api);
      api[method] = (...args) =>
        register(
          ...args.map((handler) =>
            typeof handler !== "function"
              ? handler
              : function (req, res, next) {
                  if (app.locals.backingUp && !cancelling(req))
                    return next(
                      new AppError(
                        "WORKSPACE_BUSY",
                        "工作空间正在备份，请稍后重试",
                        409,
                      ),
                    );
                  const pending = handler(req, res, next);
                  if (!pending?.then) return pending;
                  writes.add(pending);
                  return pending.finally(() => writes.delete(pending));
                },
          ),
        );
    }
    app.disable("x-powered-by");
    app.use(localGuard);
    publicLinkEntry(app);
    const json = express.json({ limit: "7mb" });
    app.use((req, res, next) =>
      req.method === "POST" &&
      (/^\/api\/projects\/[^/]+\/assets$/.test(req.path) ||
        req.path === "/api/vnote/open" ||
        req.path === "/api/vnote/import" ||
        req.path === "/api/workspaces/import" ||
        /^\/api\/packages\/(?:inspect|import)$/.test(req.path))
        ? next()
        : json(req, res, next),
    );
    app.get("/api/health", (req, res) =>
      res.json({ status: "ok", capabilities: caps }),
    );
    app.get("/standards.html", (req, res) => {
      res.set(
        "Content-Security-Policy",
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; frame-ancestors 'self'; form-action 'none'",
      );
      res.sendFile("standards.html", { root: path.resolve("web") });
    });
    app.get("/", (req, res) => {
      const cookie = crypto.randomBytes(32).toString("hex");
      sessions.add(cookie);
      res.cookie("vn_session", cookie, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
      });
      res.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      );
      res.sendFile("index.html", { root: path.resolve("web") });
    });
    app.use(
      "/api",
      authMiddleware(store, sessions),
      (req, res, next) => {
        if (
          app.locals.stopping ||
          app.locals.switching ||
          (app.locals.backingUp && req.method !== "GET" && !cancelling(req))
        )
          return next(
            new AppError(
              "WORKSPACE_BUSY",
              "工作空间正在切换或备份，请稍后重试",
              409,
            ),
          );
        next();
      },
      api,
    );
    registerAgentLinks(api, store);
    api.get("/status", async (req, res) => {
      const b = req.auth.binding;
      if (b && req.headers["x-vibenotes-mcp-client"])
        await store.seenBinding(
          b.id,
          req.headers["x-vibenotes-mcp-client"].slice(0, 100),
        );
      res.json({
        workspace: {
          id: store.workspace.id,
          name: store.workspace.name,
          rules: store.workspace.rules,
          revision: store.workspace.revision,
        },
        capabilities: caps,
        recoveryDiagnostics: req.auth.admin
          ? store.recoveryDiagnostics
          : undefined,
        authorization: b
          ? store.publicBinding(store.bindings.get(b.id))
          : { scope: "human" },
        maintenance:
          "每次维护前读取最新项目、双规范、资产和 revision；更新/校验/生成同时提交 expectedRevision 与 get_note 返回的 context.hash（expectedContext）。大文档使用 wait:false 生成并轮询任务；校验生成后审阅真实成品。",
        agentContract: {
          version: "2.0.0",
          requiredContext: "expectedContext",
          writeScope: b?.scope === "read" ? "read-only" : b?.allowDesign ? "content-and-design" : "content-only",
          renderTimeoutSeconds: 120,
          asyncRender: true,
          persistentJobs: true,
        },
      });
    });
    api.get("/snapshot", (req, res) => {
      admin(req);
      const projects = store.listProjects();
      const snapshot = {
        workspace: {
          ...store.workspace,
          dataDir: store.dir,
          mcpPath: path.resolve("server/mcp.js"),
          nodePath: process.execPath,
        },
        projects,
        notes: store.workspaceNotes(projects),
        assets: Object.fromEntries(
          projects.map((p) => [p.id, store.listAssets(p.id)]),
        ),
        bindings: [...store.bindings.values()].map((b) =>
          store.publicBinding(b),
        ),
        capabilities: caps,
      };
      if (req.query.view === "workbench") {
        const changes = store.changes();
        return sendSnapshot(req, res, {
          ...snapshot,
          templates: [...store.templates.values()].filter(t => !t.builtin),
          changes,
          latestExports: changes.exports.map(({ id }) => exportSummary(store.exports.get(id))),
        });
      }
      res.json({
        ...snapshot,
        templates: [...store.templates.values()],
        samples: [...store.samples.values()],
        components,
        componentFamilies,
        foundation,
        designRegistry: registry,
        libraryTaxonomy,
      });
    });
    api.get("/changes", (req, res) => {
      admin(req);
      const state = store.changes(),
        etag = '"' + state.token + '"';
      res.set("Cache-Control", "private, no-cache").set("ETag", etag);
      if (req.headers["if-none-match"] === etag) return res.status(304).end();
      res.json(state);
    });
    api.get("/workspace", (req, res) =>
      res.json(
        req.auth.admin
          ? {
              ...store.workspace,
              dataDir: store.dir,
              mcpPath: path.resolve("server/mcp.js"),
              nodePath: process.execPath,
            }
          : {
              id: store.workspace.id,
              name: store.workspace.name,
              rules: store.workspace.rules,
              revision: store.workspace.revision,
            },
      ),
    );
    api.patch("/workspace", async (req, res) => {
      admin(req);
      const workspace = await store.updateWorkspace(req.body),
        registered = workspaceRegistry.find((item) => item.id === workspace.id);
      if (registered) {
        registered.name = workspace.name;
        await atomic(registryFile, workspaceRegistry);
      }
      res.json(workspace);
    });
    api.get("/projects", (req, res) => {
      if (req.query.deleted) admin(req);
      res.json(
        store
          .listProjects(!!req.query.deleted)
          .filter((p) => req.auth.admin || p.id === req.auth.binding.projectId),
      );
    });
    api.post("/projects", async (req, res) => {
      admin(req);
      res.status(201).json(await store.createProject(req.body));
    });
    api.post("/projects/:pid/copy", async (req, res) => {
      admin(req);
      res.status(201).json(await store.copyProject(req.params.pid, req.body));
    });
    api.get("/projects/:pid", (req, res) => {
      allow(req, req.params.pid);
      if (req.query.deleted) admin(req);
      res.json({
        ...store.project(req.params.pid, !!req.query.deleted),
        ...(!req.auth.admin
          ? {
              workspaceRules: store.workspace.rules,
              context: store.agentContext(req.params.pid),
            }
          : {}),
      });
    });
    api.patch("/projects/:pid", async (req, res) => {
      admin(req);
      res.json(await store.updateProject(req.params.pid, req.body));
    });
    api.delete("/projects/:pid", async (req, res) => {
      admin(req);
      res.json(await store.updateProject(req.params.pid, req.body, "delete"));
    });
    api.post("/projects/:pid/restore", async (req, res) => {
      admin(req);
      res.json(await store.updateProject(req.params.pid, req.body, "restore"));
    });
    api.get("/projects/:pid/notes", (req, res) => {
      const p = req.params.pid;
      allow(req, p);
      if (req.query.deleted) admin(req);
      res.json(
        store
          .listNotes(p, !!req.query.deleted, req.query.summary === "1" ? noteSummary : undefined)
          .filter(
            (n) =>
              req.auth.admin ||
              !req.auth.binding.noteId ||
              n.id === req.auth.binding.noteId,
          ),
      );
    });
    api.post("/projects/:pid/notes", async (req, res) => {
      allow(req, req.params.pid, null, true);
      if (!req.auth.admin) {
        if (req.auth.binding.noteId)
          fail("SCOPE_DENIED", "Note 授权不能创建项目内其它 Note", 403);
        if (
          ["instructions", "format", "renderConfig"].some((k) => k in req.body)
        )
          fail("SCOPE_DENIED", "Agent 默认不能修改人类规范或配置", 403);
      }
      const { expectedContext, ...body } = req.body;
      if (body.templateId) requireLinkTemplate(req, store, body.templateId);
      const created = req.auth.admin
        ? await store.createNote(req.params.pid, body)
        : await store.serial.run("workspace", async () => {
            store.assertAgentContext(req.params.pid, null, expectedContext);
            return store.createNote(req.params.pid, body);
          });
      res.status(201).json({
        ...created,
        ...(!req.auth.admin
          ? { context: store.agentContext(req.params.pid, created.id) }
          : {}),
      });
    });
    api.get("/projects/:pid/notes/:nid", (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      if (req.query.deleted) admin(req);
      const note = store.note(req.params.pid, req.params.nid, !!req.query.deleted);
      if (req.auth.admin && req.query.view === "workbench") return res.json(note);
      res.json({
        ...note,
        ...describe(note),
        project: store.project(req.params.pid, !!req.query.deleted),
        workspaceRules: store.workspace.rules,
        context: req.query.deleted
          ? undefined
          : store.agentContext(req.params.pid, req.params.nid),
        assets: store.listAssets(req.params.pid),
      });
    });
    api.patch("/projects/:pid/notes/:nid", async (req, res) => {
      allow(req, req.params.pid, req.params.nid, true);
      if (
        !req.auth.admin &&
        Object.keys(req.body).some(
          (k) =>
            !["expectedRevision", "expectedContext", "content"].includes(k),
        )
      )
        fail("SCOPE_DENIED", "Agent 仅允许维护正文", 403);
      const patch = { ...req.body };
      if (!req.auth.admin && patch.expectedContext === undefined)
        store.assertAgentContext(req.params.pid, req.params.nid, undefined);
      const saved = await store.updateNote(
        req.params.pid,
        req.params.nid,
        patch,
      );
      res.json({
        ...saved,
        ...(!req.auth.admin
          ? { context: store.agentContext(req.params.pid, req.params.nid) }
          : {}),
      });
    });
    api.delete("/projects/:pid/notes/:nid", async (req, res) => {
      admin(req);
      res.json(
        await store.updateNote(
          req.params.pid,
          req.params.nid,
          req.body,
          "delete",
        ),
      );
    });
    api.post("/projects/:pid/notes/:nid/restore", async (req, res) => {
      admin(req);
      res.json(
        await store.updateNote(
          req.params.pid,
          req.params.nid,
          req.body,
          "restore",
        ),
      );
    });
    api.post("/projects/:pid/notes/:nid/copy", async (req, res) => {
      admin(req);
      res
        .status(201)
        .json(await store.copyNote(req.params.pid, req.params.nid, req.body));
    });
    api.post("/projects/:pid/notes/:nid/move", async (req, res) => {
      admin(req);
      res.json(await store.moveNote(req.params.pid, req.params.nid, req.body));
    });
    api.post("/projects/:pid/notes/:nid/visit", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      await store.recent(req.params.nid);
      res.json({ ok: true });
    });
    api.get("/projects/:pid/notes/:nid/history", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      res.json(await store.history(req.params.pid, req.params.nid));
    });
    api.get("/projects/:pid/notes/:nid/history/:revision", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      res.json(
        await store.historyAt(
          req.params.pid,
          req.params.nid,
          req.params.revision,
        ),
      );
    });
    api.post("/projects/:pid/notes/:nid/restore-history", async (req, res) => {
      admin(req);
      res.json(
        await store.restoreHistory(req.params.pid, req.params.nid, req.body),
      );
    });
    api.get("/projects/:pid/notes/:nid/source", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      const n = store.note(req.params.pid, req.params.nid),
        ext = n.type === "html" && !isArticle(n) ? "html" : "md";
      res.attachment(n.title + "." + ext);
      res.type(ext === "md" ? "text/markdown" : "text/plain");
      res.send(n.content);
    });
    api.get("/projects/:pid/notes/:nid/source-package", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      const current = store.note(req.params.pid, req.params.nid),
        frozen = await store.freeze(
          req.params.pid,
          req.params.nid,
          current.revision,
        ),
        n = frozen.note,
        zip = new JSZip();
      zip.file(
        n.type === "html" && !isArticle(n) ? "index.html" : "content.md",
        n.content,
      );
      zip.file("INSTRUCTIONS.md", n.instructions);
      zip.file("FORMAT.md", n.format);
      zip.file("render.json", JSON.stringify(n.renderConfig, null, 2));
      const used = new Map();
      let dependencyText = n.content;
      for (let pass = 0; pass <= frozen.assets.length; pass++) {
        let added = false;
        for (const asset of frozen.assets) {
          if (
            used.has(asset.id) ||
            !(
              dependencyText.includes(asset.reference) ||
              dependencyText.includes("assets/" + asset.name)
            )
          )
            continue;
          used.set(asset.id, asset);
          if (/^(text\/|application\/json)/.test(asset.mime))
            dependencyText += "\n" + asset.data.toString("utf8");
          added = true;
        }
        if (!added) break;
      }
      for (const asset of used.values())
        zip.file("assets/" + asset.name, asset.data);
      zip.file(
        "source-manifest.json",
        JSON.stringify(
          {
            noteId: n.id,
            projectId: n.projectId,
            revision: n.revision,
            type: n.type,
            templateId: n.templateId,
            templateVersion: n.templateVersion,
            assets: [...used.values()].map(({ data, ...asset }) => asset),
          },
          null,
          2,
        ),
      );
      res.attachment(n.title + "-source.zip").send(
        await zip.generateAsync({
          type: "nodebuffer",
          compression: "DEFLATE",
        }),
      );
    });
    api.get("/projects/:pid/assets", (req, res) => {
      allow(req, req.params.pid);
      if (req.query.deleted) admin(req);
      res.json(store.listAssets(req.params.pid, !!req.query.deleted));
    });
    api.post(
      "/projects/:pid/assets",
      express.raw({ type: () => true, limit: "20mb" }),
      async (req, res) => {
        allow(req, req.params.pid, null, true);
        if (!req.auth.admin && req.auth.binding.noteId)
          fail("SCOPE_DENIED", "上传需要项目级授权", 403);
        res.status(201).json(
          await store.uploadAsset(req.params.pid, req.query.name, req.body, {
            origin: req.auth.admin ? "upload" : "agent",
            license: textField(req.query.license ?? "", 512),
          }),
        );
      },
    );
    api.get("/projects/:pid/assets/:aid/content", async (req, res) => {
      allow(req, req.params.pid);
      const a = store.asset(req.params.pid, req.params.aid);
      res.set("Content-Security-Policy", "default-src 'none'; sandbox");
      res.type(a.mime);
      if (
        req.query.download ||
        ["text/javascript", "text/css"].includes(a.mime)
      )
        res.attachment(a.name);
      res.send(await store.assetBytes(req.params.pid, a.id));
    });
    api.get("/projects/:pid/assets/:aid/references", async (req, res) => {
      allow(req, req.params.pid);
      const refs = await store.references(req.params.pid, req.params.aid);
      const noteId = req.auth.binding?.noteId;
      if (noteId) refs.notes = refs.notes.filter(n => n.id === noteId);
      res.json(refs);
    });
    api.delete("/projects/:pid/assets/:aid", async (req, res) => {
      admin(req);
      res.json(await store.deleteAsset(req.params.pid, req.params.aid));
    });
    api.post("/projects/:pid/assets/:aid/restore", async (req, res) => {
      admin(req);
      res.json(await store.restoreAsset(req.params.pid, req.params.aid));
    });
    api.get("/templates", (req, res) => {
      const entries = req.query.view === "samples" ? store.samples : store.templates;
      const items = [...entries.values()].filter(t =>
        (req.auth.binding?.channel !== "link" || t.builtin) &&
        (req.query.view !== "custom" || !t.builtin));
      res.json(req.query.summary === "1" ? items.map(templateSummary) : items);
    });
    // Fixed, self-contained editions only. The reader has its own opaque
    // origin and cannot contact the workspace API or fetch external assets.
    api.get("/plates/reader", (req,res)=>{
      admin(req);
      res.set("Content-Security-Policy","sandbox allow-scripts allow-downloads; default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
      res.sendFile(path.resolve("library-previews/plates/index.html"));
    });
    api.get("/plates/archive", (req,res)=>{
      admin(req);
      res.download(path.resolve("library-previews/plates/graphics.zip"),"VibeNotes-SVG.zip");
    });
    api.get("/agent-kit/download", async (req, res) => {
      const zip = new JSZip();
      const guides = [
        "vibenotes-author/SKILL.md",
        ...registry.skills.filter(id => id !== "vibenotes-design")
          .map(id => "vibenotes-author/" + id + ".md"),
        "vibenotes-design/SKILL.md",
        "vibenotes-design/agents/openai.yaml",
        ...designReferences.map(file => "vibenotes-design/references/" + file),
      ];
      const files = await Promise.all(guides.map(file => fs.readFile("agent-skills/" + file)));
      guides.forEach((file, index) => zip.file(file, files[index]));
      zip.file(
        "connection.example.json",
        JSON.stringify(
          {
            mcpServers: {
              vibenotes: {
                command: process.execPath,
                args: [path.resolve("server/mcp.js")],
                env: {
                  VIBENOTES_URL: renderer.url,
                  VIBENOTES_TOKEN: "REPLACE_WITH_SCOPED_TOKEN",
                },
              },
            },
          },
          null,
          2,
        ),
      );
      zip.file(
        "README.txt",
        "将 vibenotes-author 和 vibenotes-design 两个文件夹放到客户端的 skills 目录。将连接配置合并到客户端 MCP 设置，在工作台创建目标授权并填入令牌。保持本地服务运行，调用 get_status 确认目标与权限。\n配置示例不含令牌。不要覆盖其它配置或更改工具审批策略。创建授权、连接验证和跨会话维护方式见工作台 Agent 连接。\n",
      );
      res.attachment("VibeNotes-agent-kit.zip").send(
        await zip.generateAsync({
          type: "nodebuffer",
          compression: "DEFLATE",
        }),
      );
    });
    api.get("/templates/:tid", (req, res) => {
      const t=store.template(req.params.tid);
      res.json({...t,layoutGuide:readLayoutGuide(t.format)});
    });
    api.post("/templates", async (req, res) => {
      admin(req);
      res.status(201).json(await store.saveTemplate(req.body));
    });
    api.patch("/templates/:tid", async (req, res) => {
      admin(req);
      res.json(await store.saveTemplate(req.body, req.params.tid));
    });
    api.get("/templates/:tid/download", async (req, res) => {
      const pack = await exportPackage(store, "template", req.params.tid);
      res.attachment(pack.title + "-template.zip").send(pack.bytes);
    });
    api.get("/projects/:pid/package", async (req, res) => {
      admin(req);
      const pack = await exportPackage(store, "project", req.params.pid);
      res.attachment(pack.title + "-project.zip").send(pack.bytes);
    });
    api.get("/projects/:pid/notes/:nid/package", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      const pack = await exportPackage(
        store,
        "note",
        req.params.pid,
        req.params.nid,
      );
      res.attachment(pack.title + "-note.zip").send(pack.bytes);
    });
    const packageBody = express.raw({ type: () => true, limit: "500mb" });
    api.post("/packages/inspect", packageBody, async (req, res) => {
      admin(req);
      res.json(packageSummary(await readPackage(req.body)));
    });
    api.post("/packages/import", packageBody, async (req, res) => {
      admin(req);
      const options = { sha256: req.query.sha256 };
      for (const key of ["projectId", "name"])
        if (req.query[key] !== undefined) options[key] = req.query[key];
      if (req.query.appearance !== undefined) {
        try {
          options.appearance = JSON.parse(req.query.appearance);
        } catch {
          fail("CONFIG_INVALID", "外观配置须为 JSON");
        }
      }
      res
        .status(201)
        .json(await importPackage(store, await readPackage(req.body), options));
    });
    const componentDiscovery = componentFamilies.map((family) => ({
      ...componentById.get(family.id),
      ...family,
    }));
    api.get("/components", (req, res) =>
      res.json(req.query.view==="foundation"?foundation:req.query.variants === "1" ? components : componentDiscovery),
    );
    api.get("/components/:cid/cover", (req, res) => {
      const component = componentById.get(req.params.cid);
      const asset = component?.motion && component.assets?.[0];
      if (!asset || !/^motion-[a-z][a-z0-9-]*\.svg$/.test(asset))
        fail("NOT_FOUND", "没有代码模型封面", 404);
      motionCoverHeaders(res, component).sendFile(asset, {
        root: path.join(store.templatesDir, "_assets"),
      });
    });
    api.post("/projects/:pid/component-assets", async (req, res) => {
      admin(req);
      await store.templateAssets(req.params.pid);
      res.json(store.listAssets(req.params.pid));
    });
    api.post("/projects/:pid/notes/:nid/component-assets", async (req, res) => {
      allow(req, req.params.pid, req.params.nid, true);
      const component = componentById.get(req.body?.componentId);
      if (!component) fail("NOT_FOUND", "组件不存在", 404);
      const { pid, nid } = req.params;
      const result = await store.serial.run("workspace", () =>
        store.serial.run(pid, async () => {
          const note = store.note(pid, nid),
            format = note.type;
          if (!component.formats.includes(format))
            fail("INVALID_TYPE", "当前文档不支持此组件", 422);
          if (!req.auth.admin)
            store.assertAgentContext(pid, nid, req.body.expectedContext);
          const snippet = exampleSnippet(component, note);
          const files = await store.templateAssetFiles(undefined, snippet);
          const { assets, mapping } = await store.installLibraryAssetsLocked(
            pid,
            files,
          );
          return {
            componentId: component.id,
            assets,
            snippet: rewriteAssetReferences(snippet, mapping),
            context: store.agentContext(pid, nid),
          };
        }),
      );
      res.json(result);
    });
    api.get("/components/:cid", (req, res) => {
      const c = componentById.get(req.params.cid);
      if (!c) fail("NOT_FOUND", "组件不存在", 404);
      res.json(c.foundation ? { ...c, standaloneHtml: standaloneComponentSnippet(c) } : c);
    });
    const builtins = [...store.templates.values()].filter(t => t.builtin);
    const builtinTemplates = new Map(builtins.map(t => [t.id, t]));
    const previews = {};
    // Resolve content addresses once. Only matching shipped previews can
    // opt into long-lived browser caching. Never version a mutable fallback.
    for (const [kind, items] of [["templates", builtins], ["components", componentById.values()]]) {
      for (const item of items) {
        for (const format of item.formats || [item.type]) {
          const digest = libraryDigest(item, format, false, assetVersion);
          const packed = previewPack[digest];
          if (packed) previews[[kind, item.id, format].join("/")] = {
            digest, bytes: packed.preview.bytes, preview: packed.preview.sha256,
            cover: packed.cover.sha256, inside: packed.inside?.sha256,
            animation: packed.animation?.sha256,
          };
        }
      }
    }
    api.get("/workbench/catalog", await catalogHandler({
      templates: builtins, components, componentFamilies, foundation,
      designRegistry: registry, libraryTaxonomy, previews,
    }));
    const libraryJobs = new Map();
    function libraryTarget(kind, key, format, starter) {
      const t =
        kind === "templates" ? builtinTemplates.get(key) ?? store.template(key) : componentById.get(key);
      if (!t) fail("NOT_FOUND", "资源不存在", 404);
      format = format || t.type || t.formats[0];
      if (!(t.formats || [t.type]).includes(format))
        fail("FORMAT_MISMATCH", "样例不支持该格式");
      const published = !starter && (t.builtin || kind === "components")
        && previews[[kind, key, format].join("/")];
      const digest = published?.digest || libraryDigest(t, format, starter, assetVersion);
      return {
        t,
        format,
        digest,
        dir: path.join(store.dir, "library", kind, key, digest),
      };
    }
    const library = async (
      kind,
      key,
      requested,
      starter = false,
      priority = 0,
    ) => {
      const { t, format, digest, dir } = libraryTarget(
          kind,
          key,
          requested,
          starter,
        ),
        metaFile = path.join(dir, "meta.json");
      try {
        return {
          ...JSON.parse(await fs.readFile(metaFile, "utf8")),
          dir,
          digest,
        };
      } catch {}
      const previous = libraryJobs.get(dir);
      if (previous) {
        previous.priority = Math.max(previous.priority, priority);
        return previous.promise;
      }
      const job = { priority };
      job.promise = scheduledRender(
        async () => {
          if (app.locals.stopping) fail("STOPPING", "服务正在停止", 503);
          const assets = [];
          const sourceAssets = await store.templateAssetFiles(
            kind === "templates" ? t.id : undefined,
            kind === "templates"
              ? starter
                ? t.starter
                : t.example
              : t.snippets[format],
          );
          for (const { name: filename, data } of sourceAssets) {
            assets.push({
              id: filename,
              name: filename,
              reference: "assets/" + encoded(filename),
              mime: await store.checkAsset(filename, data),
              data,
              sha256: hash(data),
            });
          }
          for(const asset of assets)if(asset.mime.startsWith("image/")&&(t.foundation||t.showcase))Object.assign(asset,await imageInfo(asset.data,asset.mime));
          let input = {
            project: { name: "Agent System" },
            workspace: { rules: "" },
            note: {
              id: "library-synthetic",
              title: kind==="templates"&&!starter?(t.foundation||t.showcase)?.title??t.name:t.name,
              type: format,
              content:
                kind === "templates"
                  ? starter
                    ? t.starter
                    : t.example
                  : format === "pptx" &&
                      !/<!--\s*layout:|^#{1,2}\s/m.test(t.snippets[format])
                    ? `<!-- layout: ${{ "shared-metrics": "metrics", "shared-comparison": "comparison", "shared-timeline": "timeline", "shared-infographic": "architecture" }[t.id] || "content"} -->\n## ${t.name}\n\n${t.snippets[format]}`
                    : t.snippets[format],
              instructions: "",
              format: "",
              renderConfig:
                kind === "templates"
                  ? t.renderConfig
                  : t.foundation ? caseConfig(t,format) : {
                      style:
                        format === "pptx"
                          ? "clarity"
                          : t.id === "pdf-cover"
                            ? "monograph"
                            : "field",
                      font: t.id === "pdf-cover" ? "serif" : "sans",
                      columns: 1,
                    },
              isExample: !starter,
              revision: 1,
              updatedAt: now(),
            },
            assets,
          };
          const controller = new AbortController(),
            ctx = {
              diagnostics: [],
              used: new Set(),
              diagram,
              signal: controller.signal,
              resources: new Set(),
            };
          await fs.mkdir(dir, { recursive: true });
          let timer, stop;
          const aborted = new Promise((_, reject) => {
            stop = () => {
              reject(controller.signal.reason);
              for (const resource of ctx.resources)
                resource.close().catch(() => {});
            };
            controller.signal.addEventListener("abort", stop, { once: true });
            timer = setTimeout(
              () =>
                controller.abort(
                  new AppError("RENDER_TIMEOUT", "样例渲染超过 120 秒", 422),
                ),
              120000,
            );
          });
          let out;
          try {
            if (kind === "templates"||t.foundation)
              input = await prepareInput(input, ctx.diagnostics);
            out = await Promise.race([
              { pdf: renderPDF, pptx: renderPPTX, html: renderHTML }[format](
                input,
                dir,
                ctx,
              ),
              aborted,
            ]);
          } finally {
            clearTimeout(timer);
            controller.signal.removeEventListener("abort", stop);
            await Promise.allSettled(
              [...ctx.resources].map((resource) => resource.close()),
            );
          }
          if (out.previewMime === "application/pdf") {
            const actual = (
              await exec(
                process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
                ["-raw", out.previewPath, "-"],
                { maxBuffer: 16 * 1024 * 1024, timeout: 10000 },
              )
            ).stdout;
            await fs.writeFile(dir + "/text-plain.txt", actual);
            let missing = missingTextAcross(input.note.content,format,[actual],input.instances);
            if (missing.length) {
              const layout = (
                await exec(
                  process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
                  ["-layout", out.previewPath, "-"],
                  { maxBuffer: 16 * 1024 * 1024, timeout: 10000 },
                )
              ).stdout;
              await fs.writeFile(dir + "/text-layout.txt", layout);
              const variants = [actual, layout];
              missing = missingTextAcross(input.note.content, format, variants, input.instances);
              // Match the Note exporter's physical reading order. A page head
              // or the facing column can interrupt a paragraph in both plain
              // extractions. Use only glyphs from the measured PDF fragments.
              if (missing.length && out.journal?.pages.some(p => p.fragments.length)) {
                const { stdout } = await exec(
                  process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
                  ["-raw", "-bbox", out.previewPath, "-"],
                  { timeout: 10000, maxBuffer: 16 * 1024 * 1024 },
                );
                const continuations = journalReadingOrder(stdout, out.journal);
                await fs.writeFile(dir + "/text-continuations.txt", continuations);
                variants.push(continuations);
                missing = missingTextAcross(input.note.content, format, variants, input.instances);
              }
            }
            if (missing.length)
              fail("CONTENT_MISSING", "实际样例缺少源文本文字", 422, {
                fragments: missing.slice(0, 20),
              });
          }
          if (out.previewMime === "application/pdf")
            await exec(
              process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm",
              [
                "-f",
                "1",
                "-singlefile",
                "-scale-to",
                "900",
                "-png",
                out.previewPath,
                dir + "/thumbnail",
              ],
              { timeout: 20000 },
            );
          const thumbnailCrop =
            kind === "components" &&
            ((format === "pdf" && t.group !== "pdf" && out.pages===1) || format === "html")
              ? await componentThumbnail(dir, format, !!t.foundation, t.collection ? out.thumbnailFrame : undefined)
              : undefined;
          const meta = {
            engine: engineInfo,
            mime: out.mime,
            previewMime: out.previewMime,
            previewStatus: out.previewStatus,
            pages: out.pages,
            thumbnailCrop,
            file: path.basename(out.filePath),
            preview: out.previewPath
              ? path.relative(dir, out.previewPath)
              : null,
            diagnostics: ctx.diagnostics,
            assetHashes: assets
              .filter((a) => ctx.used.has(a.id))
              .map((a) => ({ reference: a.reference, sha256: a.sha256 })),
          };
          await atomic(metaFile, meta);
          return { ...meta, dir, digest };
        },
        () => job.priority,
      );
      libraryJobs.set(dir, job);
      try {
        return await job.promise;
      } finally {
        libraryJobs.delete(dir);
      }
    };
    app.locals.library = library;
    // Rehearsal sheets are precomputed from the very same native export as
    // the download. Never serve a different revision or run Office on a GET.
    api.get(
      ["/templates/:key/rehearsal", "/templates/:key/rehearsal/:page"],
      async (req, res) => {
        const { t, digest } = libraryTarget("templates", req.params.key, "pptx", false);
        const steps = t.builtin && previewPack[digest]?.rehearsal;
        if (!req.params.page) {
          res.set("Cache-Control", "private, no-cache");
          return res.json({
            digest,
            slides: steps ? steps.map(({ transition, steps, actions, sheets }) => ({ transition, steps, actions, sheets })) : [],
          });
        }
        const page = Number(req.params.page);
        if (
          !steps || req.query.digest !== digest ||
          !Number.isInteger(page) || page < 1 || page > steps.length ||
          !(await servePackedPreview(req, res, steps[page - 1], "strip"))
        ) fail("NOT_FOUND", "试放画面已更新，请重新打开模板。", 404);
      },
    );
    api.get(["/:kind/templates-unused"], (req, res) => res.status(404).end());
    api.get(
      [
        "/templates/:key/preview",
        "/templates/:key/thumbnail",
        "/templates/:key/artifact",
        "/components/:key/preview",
        "/components/:key/thumbnail",
        "/components/:key/artifact",
      ],
      async (req, res) => {
        const kind = req.path.split("/")[1],
          which = req.path.split("/").pop(),
          starter = req.query.starter === "true",
          target = libraryTarget(
            kind,
            req.params.key,
            req.query.format,
            starter,
          );
        // Inline fragments use the same verified pixels as the full artifact.
        // Page-layout examples and multi-page samples retain their full sheets.
        const inline =
          kind === "components" &&
          which === "preview" &&
          target.format === "pdf" &&
          req.query.inline === "true";
        const inlineHTML =
          kind === "components" &&
          which === "preview" &&
          target.format === "html" &&
          req.query.inline === "true";
        const setCrop = (crop, pages) => {
          if (!inline) return;
          if (crop && pages === 1)
            res.set(
              "X-VibeNotes-Crop",
              [crop.left, crop.top, crop.width, crop.height].join(","),
            );
          else res.removeHeader("X-VibeNotes-Crop");
        };
        if (which === "preview" && target.format === "html")
          res.set(
            "Content-Security-Policy",
            "sandbox allow-scripts; " + artifactCSP,
          );
        if (which === "artifact")
          res.attachment(req.params.key + "." + target.format);
        if (!starter && (kind === "components" || target.t.builtin)) {
          const packed = previewPack[target.digest];
          const variant =
            which === "thumbnail" && req.query.size === "card"
              ? kind === "templates" && req.query.side === "inside" && packed?.inside ? "inside" : "cover"
              : which === "preview"
                ? req.query.card === "true" &&
                  kind === "components" &&
                  target.format === "html"
                  ? "animation"
                  : "preview"
                : which === "artifact"
                  ? target.format === "pptx"
                    ? "artifact"
                    : "preview"
                  : null;
          if (
            inlineHTML &&
            packed?.preview &&
            (await servePackedPreview(
              req,
              res,
              packed,
              "preview",
              sendInlineSample,
            ))
          )
            return;
          setCrop(packed?.crop, packed?.pages);
          if (variant && (await servePackedPreview(req, res, packed, variant)))
            return;
        }
        // With an absent or superseded pack the URL is mutable, even when
        // a client still has a previous version in its query string.
        res.set("Cache-Control", "private, no-cache");
        const r = await library(
          kind,
          req.params.key,
          target.format,
          starter,
          which === "thumbnail" || req.query.card === "true" ? -1 : 0,
        );
        if (which === "thumbnail")
          return res.type("png").sendFile("thumbnail.png", { root: r.dir });
        if (which === "artifact") {
          res.type(r.mime);
          return res.sendFile(r.file, { root: r.dir });
        }
        if (!r.preview)
          fail("PREVIEW_UNAVAILABLE", "实际产物预览缺少依赖", 422, {
            diagnostics: r.diagnostics,
          });
        if (
          kind === "components" &&
          r.previewMime === "text/html" &&
          req.query.card === "true"
        ) {
          const source = await fs.readFile(path.join(r.dir, r.preview), "utf8");
          const card = componentCardHTML(target.t, source);
          if (card) return res.type("html").send(card);
        }
        if (inlineHTML)
          return sendInlineSample(
            res,
            () => fs.readFile(path.join(r.dir, r.preview), "utf8"),
          );
        setCrop(r.thumbnailCrop, r.pages);
        res.type(r.previewMime).sendFile(r.preview, { root: r.dir });
      },
    );
    api.post("/projects/:pid/notes/:nid/validate", async (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      if (!req.auth.admin)
        store.assertAgentContext(
          req.params.pid,
          req.params.nid,
          req.body.expectedContext,
        );
      res.json(
        await validate(
          await store.freeze(
            req.params.pid,
            req.params.nid,
            req.body.expectedRevision,
            req.auth.admin ? undefined : req.body.expectedContext,
          ),
          { deep: true },
        ),
      );
    });
    api.post("/projects/:pid/notes/:nid/render", async (req, res) => {
      allow(req, req.params.pid, req.params.nid, true);
      if (!req.auth.admin)
        store.assertAgentContext(
          req.params.pid,
          req.params.nid,
          req.body.expectedContext,
        );
      const { async: background, expectedContext, ...body } = req.body;
      if (background !== undefined && typeof background !== "boolean")
        fail("INVALID_FIELD", "async 必须是布尔值");
      if (!req.auth.admin) body.expectedContext = expectedContext;
      if (background) {
        body.jobId ||= id("j");
        const previous = renderer
          .listJobs(req.params.pid, req.params.nid)
          .find((job) => job.id === body.jobId);
        if (previous) {
          if (
            previous.revision !== body.expectedRevision ||
            previous.contextHash !== body.expectedContext
          )
            fail("RENDER_JOB_EXISTS", "该任务标识已绑定其它文档版本", 409);
          return res.status(202).json({
            ...previous,
            jobId: previous.id,
            statusUrl: `/api/projects/${req.params.pid}/notes/${req.params.nid}/render-jobs`,
            pollAfterMs: 500,
          });
        }
        const pending = renderer.render(req.params.pid, req.params.nid, body);
        pending.catch(() => {});
        await renderer.queuedWrites.get(body.jobId);
        const job = renderer
          .listJobs(req.params.pid, req.params.nid)
          .find((job) => job.id === body.jobId);
        if (!job) await pending;
        return res.status(202).json({
          ...job,
          jobId: body.jobId,
          statusUrl: `/api/projects/${req.params.pid}/notes/${req.params.nid}/render-jobs`,
          pollAfterMs: 500,
        });
      }
      res
        .status(201)
        .json(await renderer.render(req.params.pid, req.params.nid, body));
    });
    api.get("/projects/:pid/notes/:nid/render-jobs", (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      res.json(renderer.listJobs(req.params.pid, req.params.nid));
    });
    api.get("/projects/:pid/notes/:nid/render/:jid", (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      const job = renderer
        .listJobs(req.params.pid, req.params.nid)
        .find((j) => j.id === req.params.jid);
      if (!job) fail("NOT_FOUND", "生成任务不存在", 404);
      res.json(job);
    });
    api.post("/projects/:pid/notes/:nid/render/:jid/cancel", (req, res) => {
      allow(req, req.params.pid, req.params.nid, true);
      res.json(renderer.cancel(req.params.pid, req.params.nid, req.params.jid));
    });
    api.get("/projects/:pid/notes/:nid/exports", (req, res) => {
      allow(req, req.params.pid, req.params.nid);
      res.json(
        store
          .listExports(req.params.pid, req.params.nid, req.query.summary === "1" ? exportSummary : undefined)
          .filter(
            (e) => !req.query.revision || e.revision === +req.query.revision,
          ),
      );
    });
    const exportScope = (req, eid) => {
      const e = store.export(eid);
      allow(req, store.notes.get(e.noteId)?.projectId || e.projectId, e.noteId);
      return e;
    };
    registerAuthoring(api, store, exportScope);
    api.get("/exports/:eid/meta", async (req, res) => {
      const e = exportScope(req, req.params.eid);
      try {
        await fs.access(path.join(store.dir, e.file));
      } catch {
        fail("OUTPUT_MISSING", "成品文件丢失", 404);
      }
      res.json({ ...e, reviews: await store.reviews(e.id) });
    });
    api.get("/exports/:eid/package", async (req, res) => {
      const e = exportScope(req, req.params.eid),
        zip = new JSZip();
      zip.file(
        e.format === "html" ? "index.html" : "document." + e.format,
        await fs.readFile(path.join(store.dir, e.file)),
      );
      zip.file(
        "receipt.json",
        JSON.stringify(
          {
            id: e.id,
            revision: e.revision,
            sha256: e.sha256,
            assetHashes: e.assetHashes,
            createdAt: e.createdAt,
          },
          null,
          2,
        ),
      );
      res
        .attachment(
          store.exportTitle(e) + "-artifact.zip",
        )
        .send(
          await zip.generateAsync({
            type: "nodebuffer",
            compression: "DEFLATE",
          }),
        );
    });
    api.get(
      [
        "/exports/:eid/file",
        "/exports/:eid/preview",
        "/exports/:eid/thumbnail",
      ],
      async (req, res) => {
        const e = exportScope(req, req.params.eid),
          which = req.path.split("/").pop(),
          file =
            which === "file"
              ? e.file
              : which === "preview"
                ? e.preview
                : "exports/" + e.id + "/thumbnail.png";
        if (!file)
          fail("PREVIEW_UNAVAILABLE", "缺少实际转换预览", 422, {
            diagnostics: e.diagnostics,
          });
        const mime =
          which === "thumbnail"
            ? "image/png"
            : which === "preview"
              ? e.previewMime
              : e.mime;
        if (mime === "text/html")
          res.set(
            "Content-Security-Policy",
            "sandbox allow-scripts; " + artifactCSP,
          );
        res.type(mime);
        if (which === "file" && req.query.download)
          res.attachment(
            store.exportTitle(e) + "." + e.format,
          );
        const resolved = path.join(store.dir, file);
        if (
          mime === "text/html" &&
          (await sendHtmlVariant(
            req,
            res,
            resolved,
            e,
            which === "preview" && req.query.workspace === "true",
          ))
        )
          return;
        // Workspace parents can start with a dot. Keep Express's normal
        // dotfile and traversal checks on the path below the authorized root.
        res.sendFile(file, { root: store.dir });
      },
    );
    api.get("/exports/:eid/pages/:page", async (req, res) => {
      exportScope(req, req.params.eid);
      const image = await renderer.previewPage(req.params.eid, req.params.page);
      res
        .type("png")
        .sendFile(path.relative(store.dir, image), { root: store.dir });
    });
    api.get("/exports/:eid/reviews", async (req, res) => {
      exportScope(req, req.params.eid);
      res.json(await store.reviews(req.params.eid));
    });
    api.post("/exports/:eid/reviews", async (req, res) => {
      admin(req);
      exportScope(req, req.params.eid);
      res.status(201).json(await store.reviews(req.params.eid, req.body));
    });
    api.get("/bindings", (req, res) => {
      admin(req);
      res.json([...store.bindings.values()].map((b) => store.publicBinding(b)));
    });
    api.post("/bindings", async (req, res) => {
      admin(req);
      res.set("Cache-Control", "private, no-store").status(201).json(await store.createBinding(req.body));
    });
    api.post("/bindings/:bid/revoke", async (req, res) => {
      admin(req);
      res.json(await store.revokeBinding(req.params.bid));
    });
    api.post("/bindings/:bid/test", (req, res) => {
      admin(req);
      const binding = store.bindings.get(req.params.bid);
      if (!binding) fail("NOT_FOUND", "连接不存在", 404);
      const b = store.publicBinding(binding);
      res.json({
        verified: b.status === "verified",
        lastSeenAt: b.lastSeenAt || null,
        client: b.client || null,
        status: b.status,
      });
    });
    api.get("/backup", async (req, res) => {
      admin(req);
      if (app.locals.backingUp) fail("WORKSPACE_BUSY", "已有备份正在生成", 409);
      app.locals.backingUp = true;
      try {
        await Promise.allSettled([...writes]);
        await renderer.tail;
        await store.serial.drain();
        res.attachment("VibeNotes-backup.zip").send(await store.backup());
      } finally {
        app.locals.backingUp = false;
      }
    });

    api.get("/workspaces", (req, res) => {
      admin(req);
      res.json(
        workspaceRegistry.map((w) => ({
          ...w,
          active: store.workspace.id === w.id,
        })),
      );
    });
    api.post("/workspaces", async (req, res) => {
      admin(req);
      const dir = path.join(registryRoot, "workspaces", id("w")),
        nextStore = await new Store(dir).init();
      try {
        await nextStore.updateWorkspace({
          expectedRevision: 1,
          name: req.body.name,
        });
        const item = {
          id: nextStore.workspace.id,
          name: nextStore.workspace.name,
          relative: path.relative(registryRoot, dir),
        };
        workspaceRegistry.push(item);
        await atomic(registryFile, workspaceRegistry);
        res.status(201).json(item);
      } finally {
        await nextStore.close();
      }
    });
    api.post(
      "/workspaces/import",
      express.raw({ type: () => true, limit: "520mb" }),
      async (req, res) => {
        admin(req);
        const dir = path.join(registryRoot, "workspaces", id("w"));
        const w = await restoreBackup(req.body, dir);
        const existing = workspaceRegistry.find((x) => x.id === w.id);
        if (existing) {
          w.id = id("w");
          w.name += " 导入";
          await atomic(path.join(dir, "workspace.json"), w);
        }
        const item = {
          id: w.id,
          name: w.name,
          relative: path.relative(registryRoot, dir),
        };
        workspaceRegistry.push(item);
        await atomic(registryFile, workspaceRegistry);
        res.status(201).json(item);
      },
    );
    api.post("/workspaces/switch", async (req, res) => {
      admin(req);
      safeId(req.body.id, "w");
      const target = workspaceRegistry.find((w) => w.id === req.body.id);
      if (!target) fail("NOT_FOUND", "工作空间不存在", 404);
      if (target.id === store.workspace.id) return res.json({ id: target.id });
      if (renderer.waiting || libraryJobs.size)
        fail("WORKSPACE_BUSY", "请等待正在生成的成品完成", 409);
      app.locals.switching = true;
      try {
        await store.serial.drain();
        const nextStore = await new Store(
          path.join(registryRoot, target.relative),
        ).init();
        try {
          await atomic(activeFile, { id: target.id, updatedAt: now() });
        } catch (error) {
          await nextStore.close();
          throw error;
        }
        await store.close();
        Object.assign(store, nextStore);
        await renderer.initJobs();
        res.json({ id: store.workspace.id, name: store.workspace.name });
      } finally {
        app.locals.switching = false;
      }
    });
    api.get("/trash", (req, res) => {
      admin(req);
      res.json({
        projects: store.listProjects(true).filter((x) => x.deletedAt),
        notes: [...store.notes.values()].filter((x) => x.deletedAt),
        assets: [...store.assets.values()].flat().filter((x) => x.deletedAt),
      });
    });
    api.use((req, res, next) =>
      next(new AppError("NOT_FOUND", "接口不存在", 404)),
    );
    app.use(
      express.static(path.resolve("web"), { index: false, dotfiles: "deny" }),
    );
    app.use((err, req, res, next) => {
      if (res.headersSent) return next(err);
      const status = err.status || 500;
      res.status(status).json({
        error: {
          code: err.code || "INTERNAL_ERROR",
          message: status >= 500 ? "本地服务错误，请检查服务日志" : err.message,
          details: err.details || {},
        },
      });
      if (status >= 500 && !app.locals.stopping) console.error(err);
    });
    return { app, store, renderer, capabilities: caps };
  } catch (error) {
    await store.close();
    throw error;
  }
}
