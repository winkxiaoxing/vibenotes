import {
  hasAssetReference,
  portableProvenance,
  transferAssets,
} from "./asset-graph.js";
import {withLayoutGuide} from "./layout-guide.js";
import { researchSamples, sampleArt } from "./research-samples.js";
import { imageInfo } from "./visual-assets.js";
import {
  inheritConfig,
  designDefaults,
  effectiveFormat,
  isArticle,
  templateContract,
  templateMetadata,
  templateDelta,
} from "./contracts.js";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import JSZip from "jszip";
import { inspectAsset } from "./asset-types.js";
import {
  templateFacets,
  templatePurposes,
  templateStyles,
} from "../../shared/library-taxonomy.js";
import { recoverImports, rewriteAssetReferences } from "./packages.js";
import {
  id,
  now,
  hash,
  clone,
  atomic,
  readJSON,
  name,
  safeId,
  revision,
  whitelist,
  textField,
  config,
  Serial,
  encoded,
  fail,
} from "./utils.js";

export class Store {
  constructor(dir, templatesDir = path.resolve("templates")) {
    this.dir = path.resolve(dir);
    this.templatesDir = templatesDir;
    this.serial = new Serial();
    this.projects = new Map();
    this.notes = new Map();
    this.assets = new Map();
    this.bindings = new Map();
    this.exports = new Map();
    this.templates = new Map();
    this.archivedTemplates = new Map();
    this.recoveryDiagnostics = [];
    this.templateRecoveryRequired = new Set();
  }
  pdir(pid) {
    return path.join(this.dir, "projects", safeId(pid, "p"));
  }
  ndir(pid, nid) {
    return path.join(this.pdir(pid), "notes", safeId(nid, "n"));
  }
  async init() {
    await fs.mkdir(this.dir, { recursive: true });
    if ((await fs.lstat(this.dir)).isSymbolicLink())
      fail("PATH_DENIED", "工作区不允许符号链接");
    this.lock = path.join(this.dir, "server.lock");
    try {
      this.lockHandle = await fs.open(this.lock, "wx", 0o600);
      await this.lockHandle.writeFile(
        JSON.stringify({ pid: process.pid, createdAt: now() }),
      );
    } catch (e) {
      if (e.code === "EEXIST")
        fail(
          "WORKSPACE_LOCKED",
          "此工作区已有服务锁；确认原服务已停止后再清理锁",
          409,
        );
      throw e;
    }
    try {
      this.workspace = await readJSON(path.join(this.dir, "workspace.json"), {
        id: id("w"),
        name: "Local Workspace",
        rules: "依据真实事实和来源维护文档；不泄露凭据；遵守授权和版本校验。",
        schemaVersion: 1,
        revision: 1,
        createdAt: now(),
        recent: [],
      });
      await atomic(path.join(this.dir, "workspace.json"), this.workspace);
      this.adminToken =
        process.env.VIBENOTES_API_TOKEN ||
        (await fs
          .readFile(path.join(this.dir, "auth-token"), "utf8")
          .catch(() => crypto.randomBytes(32).toString("hex")));
      await atomic(path.join(this.dir, "auth-token"), this.adminToken);
      await fs.chmod(path.join(this.dir, "auth-token"), 0o600);
      const readBuiltins = async (root, target) => {
        const entries = await fs.readdir(root, { withFileTypes: true }).catch((err) => {
          if (target === this.archivedTemplates && err.code === "ENOENT") return [];
          throw err;
        });
        const folders = entries.filter(entry => entry.isDirectory() && !entry.name.startsWith("_"));
        const read = async entry => {
          const d = path.join(root, entry.name);
          const t = await readJSON(path.join(d, "template.json"));
          if (t.category === "vnote") return;
          const ext = t.type === "html" ? "html" : "md";
          const [starter, example, instructions, format, renderConfig] = await Promise.all([
            fs.readFile(path.join(d, "starter." + ext), "utf8"),
            fs.readFile(path.join(d, "example." + ext), "utf8"),
            fs.readFile(path.join(d, "INSTRUCTIONS.md"), "utf8"),
            fs.readFile(path.join(d, "FORMAT.md"), "utf8"),
            readJSON(path.join(d, "render.json")),
          ]);
          return { ...t, ...templateFacets(t), starter, example, instructions, format,
            renderConfig: config(renderConfig) };
        };
        // Bound file descriptors and preserve directory order for equal ranks.
        for (let i = 0; i < folders.length; i += 6) {
          const batch = await Promise.all(folders.slice(i, i + 6).map(read));
          for (const item of batch) if (item) target.set(item.id, item);
        }
      };
      await readBuiltins(this.templatesDir, this.templates);
      for (const t of this.templates.values()) t.format = withLayoutGuide(t);
      await readBuiltins(path.join(this.templatesDir, "_archive"), this.archivedTemplates);
      for (const [id, t] of this.archivedTemplates)
        this.archivedTemplates.set(id, templateContract(t));
      await this.loadFolder(
        "custom-templates",
        this.templates,
        "template.json",
      );
      this.templates = new Map(
        [...this.templates]
          .sort(([, a], [, b]) => (a.order ?? 99999) - (b.order ?? 99999))
          .map(([id, t]) => [
            id,
            templateContract({ ...t, ...templateFacets(t) }),
          ]),
      );
      this.samples = await researchSamples(new Map([...this.archivedTemplates, ...this.templates]));
      await this.recoverMoves();
      await this.recoverAssets();
      await this.recoverTemplateChanges();
      await recoverImports(this);
      for (const e of await this.entries("projects"))
        if (e.isDirectory() && /^p_[a-f0-9]{24}$/.test(e.name)) {
          const p = await readJSON(
            path.join(this.dir, "projects", e.name, "project.json"),
            null,
          );
          if (!p) {
            this.recoveryDiagnostics.push({
              code: "UNCOMMITTED_PROJECT",
              id: e.name,
              message: "跳过未提交的项目目录",
            });
            continue;
          }
          this.projects.set(p.id, p);
          this.assets.set(
            p.id,
            await readJSON(path.join(this.pdir(p.id), "assets.json"), []),
          );
          for (const n of await this.entries("projects/" + p.id + "/notes"))
            if (n.isDirectory() && /^n_[a-f0-9]{24}$/.test(n.name)) {
              const note = await readJSON(
                path.join(this.ndir(p.id, n.name), "note.json"),
                null,
              );
              if (!note) {
                this.recoveryDiagnostics.push({
                  code: "UNCOMMITTED_NOTE",
                  id: n.name,
                  message: "跳过未提交的文档目录；未把失败历史当作正文",
                });
                continue;
              }
              this.notes.set(note.id, note);
              await atomic(
                path.join(
                  this.ndir(p.id, n.name),
                  "history",
                  note.revision + ".json",
                ),
                note,
              );
            }
        }
      await this.loadFolder("bindings", this.bindings, "binding.json");
      await this.loadFolder("exports", this.exports, "export.json");
      return this;
    } catch (e) {
      await this.close();
      throw e;
    }
  }
  async entries(rel) {
    return fs
      .readdir(path.join(this.dir, rel), { withFileTypes: true })
      .catch((e) => {
        if (e.code === "ENOENT") return [];
        throw e;
      });
  }
  async loadFolder(rel, map, file) {
    for (const e of await this.entries(rel))
      if (e.isDirectory()) {
        const item = await readJSON(
          path.join(this.dir, rel, e.name, file),
          null,
        );
        if (!item) {
          this.recoveryDiagnostics.push({
            code: "UNCOMMITTED_DIRECTORY",
            resource: rel,
            id: e.name,
            message: "跳过未提交的索引目录",
          });
          continue;
        }
        map.set(item.id, item);
      }
  }
  async close() {
    if (this.lockHandle) {
      await this.lockHandle.close();
      this.lockHandle = null;
      await fs.rm(this.lock, { force: true });
    }
  }
  async recoverMoves() {
    for (const entry of await this.entries("operations")) {
      if (!entry.isFile() || !/^move_[a-f0-9]{24}\.json$/.test(entry.name))
        continue;
      const file = path.join(this.dir, "operations", entry.name),
        operation = await readJSON(file);
      safeId(operation.from, "p");
      safeId(operation.to, "p");
      safeId(operation.noteId, "n");
      const from = this.ndir(operation.from, operation.noteId),
        to = this.ndir(operation.to, operation.noteId),
        original = await fs.access(from).then(
          () => true,
          () => false,
        ),
        moved = await fs.access(to).then(
          () => true,
          () => false,
        );
      if (original && moved)
        fail(
          "MOVE_RECOVERY_CONFLICT",
          "移动恢复发现两份目录；保留两份数据，需检查操作日志",
          409,
        );
      if (moved) {
        const note = await readJSON(path.join(to, "note.json"));
        if (note.projectId !== operation.to) {
          await fs.mkdir(path.dirname(from), { recursive: true });
          await fs.rename(to, from);
        }
      } else if (!original)
        fail(
          "MOVE_RECOVERY_MISSING",
          "移动恢复未找到文档目录；保留操作日志",
          409,
        );
      await fs.rm(file);
    }
  }
  async recoverAssets() {
    for (const entry of await this.entries("operations")) {
      if (!entry.isFile() || !/^asset_[a-f0-9]{24}\.json$/.test(entry.name))
        continue;
      const file = path.join(this.dir, "operations", entry.name),
        operation = await readJSON(file);
      safeId(operation.projectId, "p");
      safeId(operation.assetId, "a");
      name(operation.name, true);
      const assets = await readJSON(
          path.join(this.pdir(operation.projectId), "assets.json"),
        ),
        asset = assets.find((asset) => asset.id === operation.assetId);
      if (!asset || asset.name !== operation.name)
        fail("ASSET_RECOVERY_INVALID", "资产操作日志与索引不一致", 409);
      const live = path.join(
          this.pdir(operation.projectId),
          "assets",
          asset.name,
        ),
        trash = path.join(
          this.pdir(operation.projectId),
          "trash",
          "assets",
          asset.id,
          asset.name,
        ),
        expected = asset.deletedAt ? trash : live,
        other = asset.deletedAt ? live : trash;
      if (
        !(await fs.access(expected).then(
          () => true,
          () => false,
        ))
      ) {
        const bytes = await fs.readFile(other);
        if (hash(bytes) !== asset.sha256)
          fail(
            "ASSET_RECOVERY_INVALID",
            "资产恢复字节不匹配，保留日志与文件",
            409,
          );
        await fs.mkdir(path.dirname(expected), { recursive: true });
        if (
          asset.deletedAt &&
          assets.some(
            (candidate) =>
              candidate.id !== asset.id &&
              !candidate.deletedAt &&
              candidate.name === asset.name,
          )
        )
          await atomic(expected, bytes);
        else await fs.rename(other, expected);
      }
      await fs.rm(file);
      this.recoveryDiagnostics.push({
        code: "ASSET_RECOVERED",
        id: asset.id,
        message: "已依据原子索引恢复资产所在目录",
      });
    }
  }
  async transitionAsset(pid, asset, list) {
    const live = path.join(this.pdir(pid), "assets", asset.name),
      trash = path.join(
        this.pdir(pid),
        "trash",
        "assets",
        asset.id,
        asset.name,
      ),
      from = asset.deletedAt ? trash : live,
      to = asset.deletedAt ? live : trash,
      journal = path.join(this.dir, "operations", id("asset") + ".json");
    await fs.mkdir(path.dirname(to), { recursive: true });
    await atomic(journal, {
      projectId: pid,
      assetId: asset.id,
      name: asset.name,
      createdAt: now(),
    });
    let renamed = false;
    try {
      await fs.rename(from, to);
      renamed = true;
      try {
        await atomic(path.join(this.pdir(pid), "assets.json"), list);
      } catch (error) {
        if (error.committed) this.assets.set(pid, list);
        throw error;
      }
      this.assets.set(pid, list);
      await fs.rm(journal);
    } catch (error) {
      if (
        renamed &&
        Boolean(this.asset(pid, asset.id, true).deletedAt) ===
          Boolean(asset.deletedAt)
      )
        await fs.rename(to, from);
      await fs.rm(journal, { force: true });
      throw error;
    }
  }
  project(pid, deleted = false) {
    safeId(pid, "p");
    if (this.templateRecoveryRequired.has(pid))
      fail(
        "TEMPLATE_RECOVERY_REQUIRED",
        "模板资源恢复尚未完成，请重启服务后重试",
        409,
      );
    const p = this.projects.get(pid);
    if (!p || (!deleted && p.deletedAt)) fail("NOT_FOUND", "项目不存在", 404);
    return clone(p);
  }
  note(pid, nid, deleted = false) {
    this.project(pid, deleted);
    safeId(nid, "n");
    const n = this.notes.get(nid);
    if (!n || n.projectId !== pid || (!deleted && n.deletedAt))
      fail("NOT_FOUND", "文档不存在", 404);
    return clone(n);
  }
  listProjects(deleted = false) {
    return [...this.projects.values()]
      .filter((p) => deleted || !p.deletedAt)
      .sort(
        (a, b) =>
          String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
          a.id.localeCompare(b.id),
      )
      .map(clone);
  }
  listNotes(pid, deleted = false, projectNote = clone) {
    this.project(pid, deleted);
    return [...this.notes.values()]
      .filter((n) => n.projectId === pid && (deleted || !n.deletedAt))
      .sort(
        (a, b) =>
          String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
          a.id.localeCompare(b.id),
      )
      .map(projectNote);
  }
  uniqueNote(pid, title, except) {
    // A title check must not clone or sort the project's entire manuscripts.
    this.project(pid);
    const key = title.toLocaleLowerCase();
    for (const n of this.notes.values())
      if (n.projectId === pid && !n.deletedAt && n.id !== except &&
          n.title.toLocaleLowerCase() === key)
        fail("NAME_CONFLICT", "同名项目或文档已存在", 409);
  }
  workspaceNotes(projects) {
    const grouped = new Map(projects.map(p => [p.id, []]));
    for (const n of this.notes.values())
      if (!n.deletedAt) grouped.get(n.projectId)?.push(n);
    return [...grouped.values()].flatMap(group => group.sort((a, b) =>
      String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
        a.id.localeCompare(b.id)).map(clone));
  }
  changes() {
    const projects = [...this.projects.values()].map(
        ({ id, revision, deletedAt }) => ({ id, revision, deletedAt }),
      ),
      notes = [...this.notes.values()].map(
        ({ id, projectId, revision, deletedAt }) => ({
          id,
          projectId,
          revision,
          deletedAt,
        }),
      ),
      bindings = [...this.bindings.values()].map((binding) =>
        this.publicBinding(binding),
      ),
      assets = [...this.assets].map(([pid, entries]) => [
        pid,
        entries.map(({ id, sha256, deletedAt }) => ({ id, sha256, deletedAt })),
      ]),
      templateToken = hash(
        JSON.stringify(
          [...this.templates.values()].map(({ id, version, revision }) => ({
            id,
            version,
            revision,
          })),
        ),
      ),
      latest = new Map();
    for (const entry of this.exports.values()) {
      const previous = latest.get(entry.noteId);
      if (!previous || entry.createdAt > previous.createdAt)
        latest.set(entry.noteId, {
          id: entry.id,
          noteId: entry.noteId,
          projectId: entry.projectId,
          createdAt: entry.createdAt,
          revision: entry.revision,
        });
    }
    const state = {
      workspace: {
        id: this.workspace.id,
        revision: this.workspace.revision,
        name: this.workspace.name,
        recent: this.workspace.recent,
      },
      projects,
      notes,
      bindings,
      exports: [...latest.values()],
      templateToken,
      projectToken: hash(JSON.stringify(projects)),
      assetTokens: Object.fromEntries(assets.map(([pid, items]) => [pid, hash(JSON.stringify(items))])),
    };
    state.assetToken = hash(JSON.stringify(state.assetTokens));
    return { ...state, token: hash(JSON.stringify(state)) };
  }
  unique(items, value, except) {
    if (
      items.some(
        (x) =>
          x.id !== except &&
          !x.deletedAt &&
          (x.name || x.title).toLocaleLowerCase() === value.toLocaleLowerCase(),
      )
    )
      fail("NAME_CONFLICT", "同名项目或文档已存在", 409);
  }
  async updateWorkspace(patch) {
    return this.serial.run("workspace", async () => {
      whitelist(patch, ["expectedRevision", "name", "rules"]);
      revision(this.workspace, patch.expectedRevision);
      const w = clone(this.workspace);
      if (patch.name !== undefined) w.name = name(patch.name);
      if (patch.rules !== undefined) w.rules = textField(patch.rules);
      w.revision++;
      w.updatedAt = now();
      await atomic(path.join(this.dir, "workspace.json"), w);
      this.workspace = w;
      return clone(w);
    });
  }
  async recent(nid) {
    return this.serial.run("workspace", async () => {
      const w = clone(this.workspace);
      w.recent = [nid, ...w.recent.filter((x) => x !== nid)].slice(0, 100);
      await atomic(path.join(this.dir, "workspace.json"), w);
      this.workspace = w;
    });
  }
  async createProject(input) {
    return this.serial.run("workspace", async () => {
      whitelist(input, ["name", "description", "instructions"]);
      const value = name(input.name);
      this.unique(this.listProjects(), value);
      const p = {
        id: id("p"),
        name: value,
        description: textField(input.description || "", 10000),
        instructions: textField(input.instructions || ""),
        revision: 1,
        createdAt: now(),
        updatedAt: now(),
      };
      await atomic(path.join(this.pdir(p.id), "project.json"), p);
      this.projects.set(p.id, p);
      this.assets.set(p.id, []);
      return clone(p);
    });
  }
  async updateProject(pid, patch, operation) {
    return this.serial.run("workspace", () =>
      this.serial.run(pid, async () => {
        whitelist(patch, [
          "expectedRevision",
          "name",
          "description",
          "instructions",
        ]);
        const p = this.project(pid, true);
        revision(p, patch.expectedRevision);
        if (patch.name !== undefined) p.name = name(patch.name);
        if (patch.description !== undefined)
          p.description = textField(patch.description, 10000);
        if (patch.instructions !== undefined)
          p.instructions = textField(patch.instructions);
        if (operation === "delete") p.deletedAt = now();
        if (operation === "restore") delete p.deletedAt;
        if (!p.deletedAt) this.unique(this.listProjects(), p.name, p.id);
        p.revision++;
        p.updatedAt = now();
        await atomic(path.join(this.pdir(pid), "project.json"), p);
        this.projects.set(pid, p);
        return clone(p);
      }),
    );
  }
  template(tid) {
    if (
      typeof tid !== "string" ||
      !/^(?:[a-z][a-z0-9-]{0,80}|t_[a-f0-9]{24})$/.test(tid)
    )
      fail("INVALID_ID", "模板标识无效");
    const t = this.templates.get(tid) ?? this.samples.get(tid) ?? this.archivedTemplates.get(tid);
    if (!t) fail("TEMPLATE_NOT_FOUND", "模板不存在", 404);
    return clone(t);
  }
  async saveTemplate(input, tid) {
    return this.serial.run("templates", async () => {
      whitelist(input, [
        "name",
        "english",
        "description",
        "type",
        "starter",
        "example",
        "instructions",
        "format",
        "renderConfig",
        "expectedRevision",
        "sourceTemplateId",
        "purpose",
        "visualStyle",
      ]);
      let old = tid ? this.template(tid) : null;
      if (old?.builtin) fail("BUILTIN_IMMUTABLE", "请复制内置模板后修改", 409);
      if (old) revision(old, input.expectedRevision);
      const origin =
        !old && input.sourceTemplateId
          ? this.template(input.sourceTemplateId)
          : null;
      const { purpose, visualStyle } = templateFacets(old || origin || input);
      const t = {
        ...old,
        ...templateFacets({
          type: input.type || old?.type || origin?.type || "pdf",
          purpose: input.purpose ?? purpose,
          visualStyle: input.visualStyle ?? visualStyle,
        }),
        id: old?.id || id("t"),
        name: name(input.name || old?.name),
        english: textField(input.english ?? old?.english ?? "", 500),
        description: textField(
          input.description ?? old?.description ?? "",
          10000,
        ),
        type: input.type || old?.type || origin?.type || "pdf",
        builtin: false,
        category: "custom",
        revision: (old?.revision || 0) + 1,
        version: String((old?.revision || 0) + 1),
        exampleIsSynthetic: true,
      };
      if (
        typeof t.purpose !== "string" || typeof t.visualStyle !== "string" ||
        !Object.hasOwn(templatePurposes, t.purpose) ||
        !Object.hasOwn(templateStyles, t.visualStyle)
      )
        fail("INVALID_TEMPLATE_FACET", "模板用途或视觉风格无效");
      if (!["pdf", "pptx", "html"].includes(t.type))
        fail("INVALID_TYPE", "仅支持 PDF/PPTX/HTML");
      if (t.visualStyle === "posters" && t.type !== "pdf")
        fail("INVALID_TYPE", "海报分组仅支持 PDF 模板。", 422);
      if (t.visualStyle === "pptx" && t.type !== "pptx")
        fail("INVALID_TYPE", "PPTX 分组仅支持演示文稿模板。", 422);
      for (const k of ["starter", "example", "instructions", "format"])
        t[k] = textField(input[k] ?? old?.[k] ?? origin?.[k] ?? "");
      const baseConfig =
        old?.renderConfig ??
        origin?.renderConfig ??
        designDefaults(input.renderConfig ?? {}, t.type);
      t.renderConfig = inheritConfig(baseConfig, input.renderConfig);
      if (!old && isArticle(t))
        fail("TEMPLATE_INCOMPATIBLE", "当前仅提供 PDF、PPTX 和原生 HTML 模板。", 422);
      if ((old || origin) && isArticle(old || origin) !== isArticle(t))
        fail("SYNTAX_CHANGE", "切换正文语言请另建模板", 422);
      if (!t.starter.trim())
        t.starter =
          t.type === "html" && !isArticle(t)
            ? "<main><h1>标题</h1></main>"
            : "# 标题\n\n";
      if (!t.example.trim()) t.example = t.starter;
      if (origin && origin.type === t.type) Object.assign(t, templateMetadata(origin));
      Object.assign(t, templateContract(t));
      if (!old && input.sourceTemplateId) {
        const assets = await this.templateAssetFiles(input.sourceTemplateId);
        t.assets = assets.map((a) => ({
          name: a.name,
          sha256: hash(a.data),
          bytes: a.data.length,
        }));
        for (const a of assets)
          await atomic(
            path.join(this.dir, "custom-templates", t.id, "assets", a.name),
            a.data,
          );
      }
      await atomic(
        path.join(this.dir, "custom-templates", t.id, "template.json"),
        t,
      );
      this.templates.set(t.id, t);
      return clone(t);
    });
  }
  async templateAssetFiles(tid, source) {
    const t = tid ? this.template(tid) : null,
      sample = this.samples.get(tid);
    let text =
      source ??
      (t && !t.assets
        ? [t.starter, t.example, t.instructions, t.format].join("\n")
        : undefined);
    if (text !== undefined && !text.includes("assets/")) return [];
    const root = sample ? sampleArt : t?.assets
        ? path.join(this.dir, "custom-templates", t.id, "assets")
        : path.join(this.templatesDir, "_assets"),
      files = sample ? sample.sampleAssets.map(a => a.name) : t?.assets
        ? t.assets.map((a) => a.name)
        : await fs.readdir(root).catch(() => []),
      records = new Map((sample?.sampleAssets || t?.assets || []).map(a => [a.name, a])),
      result = new Map();
    let added = true;
    while (added) {
      added = false;
      for (const filename of files) {
        const f = name(filename, true);
        if (
          result.has(f) ||
          (text !== undefined &&
            !hasAssetReference(text, {
              name: f,
              reference: "assets/" + encoded(f),
            }))
        )
          continue;
        const file = path.join(root, f);
        if (!(await fs.lstat(file)).isFile())
          fail("PATH_DENIED", "非法模板资产路径", 422, { asset: f });
        const data = await fs.readFile(file);
        if (records.has(f) && hash(data) !== records.get(f).sha256)
          fail("ASSET_CHANGED", "模板资源校验失败", 409, { asset: f });
        result.set(f, { name: f, data });
        added = true;
        if (text !== undefined && /\.(?:js|css|csv|json|txt)$/i.test(f))
          text += "\n" + data.toString("utf8");
      }
    }
    return [...result.values()];
  }
  async templateAssets(pid, tid) {
    for (const { name: f, data } of await this.templateAssetFiles(tid)) {
      const existing = this.listAssets(pid).find((a) => a.name === f);
      if (existing) {
        if (existing.sha256 !== hash(data))
          fail("TEMPLATE_ASSET_CONFLICT", "模板资产与已有资产同名：" + f, 409);
        continue;
      }
      await this.uploadAsset(pid, f, data);
    }
  }
  async createNote(pid, input, { templateOrigin, isExample } = {}) {
    whitelist(input, [
      "title",
      "type",
      "templateId",
      "useExample",
      "content",
      "instructions",
      "format",
      "renderConfig",
    ]);
    this.project(pid);
    const requested = input.type === "vnote";
    const t = input.templateId ? this.template(input.templateId) : null,
      type = requested ? "html" : input.type || t?.type || "pdf";
    if (requested && t && !isArticle(t))
      fail("TEMPLATE_INCOMPATIBLE", "VNOTE 需 Markdown 交互模板", 422);
    if (!["pdf", "pptx", "html"].includes(type) || (t && t.type !== type))
      fail("INVALID_TYPE", "仅支持固定的 PDF/PPTX/HTML 类型，模板类型必须匹配");
    // Existing Markdown authoring clients no longer depend on a sample template.
    if (requested && !t) {
      if (input.useExample)
        fail("TEMPLATE_INCOMPATIBLE", "当前仅提供 PDF、PPTX 和 HTML 示例。", 422);
      input = { ...input, renderConfig: { syntax: "markdown", ...input.renderConfig } };
    }
    return this.serial.run(pid, async () => {
      const title = name(input.title);
      this.uniqueNote(pid, title);
      const n = {
        id: id("n"),
        projectId: pid,
        title,
        type,
        templateId: templateOrigin?.id || t?.id || null,
        templateVersion: templateOrigin?.version || t?.version || null,
        content: textField(
          input.content ??
            (input.useExample ? t?.example : t?.starter) ??
            (type === "html" && !requested
              ? '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>' +
                title +
                "</title><body><main><h1>" +
                title +
                "</h1></main></body></html>"
              : "# " + title + "\n\n"),
        ),
        instructions: textField(
          input.instructions ?? t?.instructions ?? "依据真实事实和来源编写。",
        ),
        format: textField(
          input.format ??
            t?.format ??
            "遵循当前文档类型和组件支持范围；验证实际成品。",
        ),
        renderConfig: t
          ? inheritConfig(t.renderConfig, input.renderConfig)
          : config(
              templateOrigin ||
                (!input.renderConfig?.overrides &&
                  !input.renderConfig?.syntax &&
                  (Object.keys(input.renderConfig ?? {}).length ||
                    type === "html"))
                ? (input.renderConfig ?? {})
                : inheritConfig(
                    designDefaults(
                      input.renderConfig?.syntax
                        ? { syntax: input.renderConfig.syntax }
                        : {},
                      type,
                    ),
                    input.renderConfig,
                  ),
            ),
        isExample: isExample ?? input.useExample === true,
        revision: 1,
        createdAt: now(),
        updatedAt: now(),
      };
      if (t && isArticle(t) !== isArticle(n))
        fail("SYNTAX_CHANGE", "模板与正文语言不匹配", 422);
      if (requested && !isArticle(n))
        fail("TEMPLATE_INCOMPATIBLE", "VNOTE 需 Markdown 交互模板", 422);
      if (t || input.useExample) {
        const source = [n.content, n.instructions, n.format].join("\n"),
          files = await this.templateAssetFiles(t?.id, source);
        const { mapping } = await this.installLibraryAssetsLocked(pid, files);
        for (const key of ["content", "instructions", "format"])
          n[key] = rewriteAssetReferences(n[key], mapping);
      }
      n.format = effectiveFormat(n);
      await this.commit(n);
      return clone(n);
    });
  }
  async commit(n) {
    const d = this.ndir(n.projectId, n.id);
    await atomic(path.join(d, "history", n.revision + ".json"), n);
    try {
      await atomic(path.join(d, "note.json"), n);
    } catch (e) {
      if (e.committed)
        this.notes.set(n.id, await readJSON(path.join(d, "note.json")));
      throw e;
    }
    this.notes.set(n.id, clone(n));
  }
  async templatePlan(pid, nid, tid) {
    return this.serial.run("templates", () =>
      this.serial.run(
        pid,
        async () => (await this.planTemplateLocked(pid, nid, tid)).plan,
      ),
    );
  }
  async planTemplateLocked(pid, nid, tid) {
    const note = this.note(pid, nid),
      template = this.template(tid),
      initial = templateDelta(note, template),
      files = await this.templateAssetFiles(
        tid,
        [initial.to.format, JSON.stringify(initial.to.renderConfig)].join("\n"),
      ),
      assets = this.planLibraryAssetsLocked(pid, files),
      assetChanges = [];
    for (const file of assets.files) {
      if (file.existing) await this.assetBytes(pid, file.existing.id);
      else {
        await this.checkAsset(file.chosen, file.data);
        const target = path.join(this.pdir(pid), "assets", file.chosen);
        if (
          await fs.lstat(target).then(
            () => true,
            (e) => {
              if (e.code === "ENOENT") return false;
              throw e;
            },
          )
        )
          fail("ASSET_NAME_CONFLICT", "模板资源目标存在未登记文件", 409, {
            asset: file.chosen,
          });
      }
      assetChanges.push({
        source: "assets/" + encoded(file.name),
        target: "assets/" + encoded(file.chosen),
        action: file.existing
          ? "reuse"
          : file.name === file.chosen
            ? "add"
            : "rename",
        sha256: hash(file.data),
        bytes: file.data.length,
      });
    }
    const mapped = {
      ...template,
      format: rewriteAssetReferences(template.format, assets.mapping),
      renderConfig: JSON.parse(
        rewriteAssetReferences(
          JSON.stringify(template.renderConfig),
          assets.mapping,
        ),
      ),
    };
    return {
      plan: templateDelta(note, mapped, {
        assetChanges,
        renamedAssets: Object.fromEntries(assets.mapping),
      }),
      assets,
    };
  }
  async applyTemplate(pid, nid, { expectedRevision, templateId, digest }) {
    return this.serial.run("templates", () =>
      this.serial.run(pid, async () => {
        const n = this.note(pid, nid);
        revision(n, expectedRevision);
        const { plan, assets } = await this.planTemplateLocked(
          pid,
          nid,
          templateId,
        );
        if (digest !== plan.digest)
          fail("TEMPLATE_CONFLICT", "模板或文档已变化，请重新查看差异", 409);
        const operation = {
            projectId: pid,
            noteId: nid,
            revision: n.revision + 1,
            previousAssets: this.listAssets(pid, true),
            added: assets.files
              .filter((file) => !file.existing)
              .map((file) => file.chosen),
          },
          journal = path.join(this.dir, "operations", id("template") + ".json");
        try {
          await atomic(journal, operation);
        } catch (error) {
          try {
            await fs.rm(journal, { force: true });
          } catch {
            this.templateRecoveryRequired.add(pid);
          }
          throw error;
        }
        Object.assign(n, plan.to, {
          revision: n.revision + 1,
          updatedAt: now(),
        });
        try {
          for (const file of assets.files)
            if (!file.existing)
              await this.uploadAssetLocked(pid, file.chosen, file.data);
          await this.commit(n);
        } catch (error) {
          try {
            await this.recoverTemplateChange(operation);
            await fs.rm(journal, { force: true });
          } catch (rollback) {
            this.templateRecoveryRequired.add(pid);
            fail(
              "TEMPLATE_ROLLBACK_FAILED",
              "模板变更未完成清理；重启服务将重试恢复",
              500,
              {
                cause: error.code || error.message,
                recovery: rollback.code || rollback.message,
              },
            );
          }
          throw error;
        }
        await fs.rm(journal, { force: true });
        return clone(n);
      }),
    );
  }
  async recoverTemplateChange(operation) {
    const { projectId: pid, noteId: nid } = operation,
      current = await readJSON(
        path.join(this.ndir(pid, nid), "note.json"),
        null,
      );
    // A durable Note commit owns the resources even if a later fsync/cleanup failed.
    if (current && current.revision >= operation.revision) {
      this.templateRecoveryRequired.delete(pid);
      return;
    }
    await atomic(
      path.join(this.pdir(pid), "assets.json"),
      operation.previousAssets,
    );
    this.assets.set(pid, operation.previousAssets);
    for (const filename of operation.added)
      await fs.rm(path.join(this.pdir(pid), "assets", name(filename, true)), {
        force: true,
      });
    await fs.rm(
      path.join(this.ndir(pid, nid), "history", operation.revision + ".json"),
      {
        force: true,
      },
    );
  }
  async recoverTemplateChanges() {
    for (const entry of await this.entries("operations")) {
      if (!entry.isFile() || !/^template_[a-f0-9]{24}\.json$/.test(entry.name))
        continue;
      const file = path.join(this.dir, "operations", entry.name),
        operation = await readJSON(file);
      await this.recoverTemplateChange(operation);
      await fs.rm(file, { force: true });
      this.templateRecoveryRequired.delete(operation.projectId);
    }
  }
  async updateNote(pid, nid, patch, op, origin) {
    const update = () =>
      this.serial.run(pid, async () => {
        whitelist(patch, [
          "expectedRevision",
          "expectedContext",
          "title",
          "content",
          "instructions",
          "format",
          "renderConfig",
        ]);
        const n = this.note(pid, nid, op === "restore");
        revision(n, patch.expectedRevision);
        if (patch.expectedContext !== undefined)
          this.assertAgentContext(pid, nid, patch.expectedContext);
        if (patch.title !== undefined) n.title = name(patch.title);
        for (const k of ["content", "instructions", "format"])
          if (patch[k] !== undefined) n[k] = textField(patch[k]);
        if (patch.renderConfig !== undefined)
          n.renderConfig = config(patch.renderConfig);
        if (origin)
          Object.assign(n, {
            templateId: origin.templateId,
            templateVersion: origin.templateVersion,
          });
        if (
          !origin &&
          patch.renderConfig !== undefined &&
          isArticle(n) !== isArticle(this.note(pid, nid))
        )
          fail("SYNTAX_CHANGE", "请新建对应语言的文档并复制正文", 422);
        if (
          !origin &&
          (patch.renderConfig !== undefined || patch.format !== undefined)
        ) {
          if (
            this.notes.get(nid).renderConfig.designVersion &&
            !n.renderConfig.designVersion
          )
            fail("DESIGN_DOWNGRADE", "请通过历史版本恢复旧设计契约", 422);
          n.format = effectiveFormat(n);
        }
        if (op === "delete") n.deletedAt = now();
        if (op === "restore") delete n.deletedAt;
        if (!n.deletedAt && (patch.title !== undefined || op === "restore"))
          this.uniqueNote(pid, n.title, n.id);
        n.revision++;
        n.updatedAt = now();
        await this.commit(n);
        return clone(n);
      });
    return patch.expectedContext !== undefined
      ? this.serial.run("workspace", update)
      : update();
  }
  agentContext(pid, nid) {
    const project = this.project(pid),
      note = nid ? this.note(pid, nid) : null;
    const revisions = {
      workspaceRevision: this.workspace.revision,
      projectRevision: project.revision,
      ...(note ? { noteRevision: note.revision } : {}),
    };
    return {
      ...revisions,
      hash: hash(
        JSON.stringify({
          workspaceId: this.workspace.id,
          workspaceRules: this.workspace.rules,
          projectId: pid,
          projectInstructions: project.instructions,
          projectDescription: project.description,
          noteId: nid || null,
          ...revisions,
          ...(note
            ? {
                instructions: note.instructions,
                format: note.format,
                renderConfig: note.renderConfig,
              }
            : {}),
        }),
      ),
    };
  }
  assertAgentContext(pid, nid, expected) {
    if (typeof expected !== "string" || !/^[a-f0-9]{64}$/.test(expected))
      fail(
        "RULES_CONTEXT_REQUIRED",
        "请先读取最新项目/文档，取得 context.hash 后提交 expectedContext",
        409,
        {
          suggestion: nid
            ? "调用 get_note 并阅读当前项目说明、INSTRUCTIONS.md、FORMAT.md 和工作空间规则"
            : "调用 get_project 并阅读最新项目与工作空间规则",
        },
      );
    const context = this.agentContext(pid, nid);
    if (context.hash !== expected)
      fail(
        "RULES_CONTEXT_CONFLICT",
        "工作空间规则、项目说明或文档版本已更新，请重新读取后合并",
        409,
        {
          ...Object.fromEntries(
            Object.entries(context).filter(([key]) => key !== "hash"),
          ),
          suggestion: nid
            ? "重新调用 get_note，不要盲目重试旧正文"
            : "重新调用 get_project",
        },
      );
  }
  async copyAssets(pid, target, source) {
    const files = source
      ? (
          await this.freeze(pid, source.id, source.revision, undefined, {
            includeGuidance: true,
          })
        ).assets
      : this.listAssets(pid);
    const entries = files.map((a) => ({
      ...a,
      provenance: portableProvenance(a),
    }));
    return transferAssets(
      this,
      target,
      entries,
      (a) => a.data ?? this.assetBytes(pid, a.id),
    );
  }
  async copyNote(pid, nid, input) {
    whitelist(input, ["title", "projectId"]);
    const source = this.note(pid, nid),
      target = input.projectId || pid;
    if (target !== pid) await this.copyAssets(pid, target, source);
    const n = await this.createNote(
      target,
      {
        title: input.title || source.title + " 副本",
        type: source.type,
        content: source.content,
        instructions: source.instructions,
        format: source.format,
        renderConfig: source.renderConfig,
      },
      {
        templateOrigin: {
          id: source.templateId,
          version: source.templateVersion,
        },
      },
    );
    return n;
  }
  async copyProject(pid, input) {
    whitelist(input, ["name"]);
    const source = this.project(pid);
    const target = await this.createProject({
      name: input.name || source.name + " 副本",
      description: source.description,
      instructions: source.instructions,
    });
    try {
      await this.copyAssets(pid, target.id);
      for (const n of this.listNotes(pid))
        await this.createNote(
          target.id,
          {
            title: n.title,
            type: n.type,
            content: n.content,
            instructions: n.instructions,
            format: n.format,
            renderConfig: n.renderConfig,
          },
          { templateOrigin: { id: n.templateId, version: n.templateVersion } },
        );
      return target;
    } catch (e) {
      await this.updateProject(
        target.id,
        { expectedRevision: target.revision },
        "delete",
      );
      throw e;
    }
  }
  async moveNote(pid, nid, input) {
    whitelist(input, ["expectedRevision", "projectId"]);
    const source = this.note(pid, nid);
    revision(source, input.expectedRevision);
    if (input.projectId === pid) return source;
    if (this.listAssets(pid).some((a) => this.uses(source, a)))
      fail(
        "MOVE_ASSET_DEPENDENCY",
        "文档引用项目资产，需先复制资产并更新引用",
        409,
      );
    return this.serial.run("move", async () => {
      const target = this.project(input.projectId);
      this.uniqueNote(target.id, source.title);
      return this.serial.run(pid, () =>
        this.serial.run(target.id, async () => {
          const current = this.note(pid, nid);
          revision(current, input.expectedRevision);
          if (this.listAssets(pid).some((asset) => this.uses(current, asset)))
            fail(
              "MOVE_ASSET_DEPENDENCY",
              "移动前检测到新的资产引用，请先处理资产归属",
              409,
            );
          this.uniqueNote(target.id, current.title);
          const newDir = this.ndir(target.id, nid);
          await fs.mkdir(path.dirname(newDir), { recursive: true });
          const journal = path.join(
            this.dir,
            "operations",
            id("move") + ".json",
          );
          await atomic(journal, {
            from: pid,
            to: target.id,
            noteId: nid,
            expectedRevision: current.revision,
            createdAt: now(),
          });
          let renamed = false;
          try {
            await fs.rename(this.ndir(pid, nid), newDir);
            renamed = true;
            current.projectId = target.id;
            current.revision++;
            current.updatedAt = now();
            await this.commit(current);
            await fs.rm(journal);
            return clone(current);
          } catch (error) {
            if (renamed && this.notes.get(nid)?.projectId !== target.id) {
              await fs.rename(newDir, this.ndir(pid, nid));
            }
            await fs.rm(journal, { force: true });
            throw error;
          }
        }),
      );
    });
  }
  async history(pid, nid) {
    const n = this.note(pid, nid, true);
    const files = await fs.readdir(path.join(this.ndir(pid, nid), "history"));
    const items = [];
    for (const f of files.filter(
      (x) => /^\d+\.json$/.test(x) && parseInt(x) <= n.revision,
    )) {
      const h = await readJSON(path.join(this.ndir(pid, nid), "history", f));
      items.push({
        revision: h.revision,
        title: h.title,
        updatedAt: h.updatedAt,
        contentLength: h.content.length,
      });
    }
    return items.sort((a, b) => b.revision - a.revision);
  }
  async historyAt(pid, nid, r) {
    const n = this.note(pid, nid, true);
    if (!Number.isInteger(+r) || +r < 1 || +r > n.revision)
      fail("NOT_FOUND", "历史版本不存在", 404);
    try {
      return await readJSON(
        path.join(this.ndir(pid, nid), "history", r + ".json"),
      );
    } catch (e) {
      if (e.code === "ENOENT") fail("NOT_FOUND", "历史版本不存在", 404);
      throw e;
    }
  }
  async restoreHistory(pid, nid, input) {
    const h = await this.historyAt(pid, nid, input.revision);
    return this.updateNote(
      pid,
      nid,
      {
        expectedRevision: input.expectedRevision,
        content: h.content,
        instructions: h.instructions,
        format: h.format,
        renderConfig: h.renderConfig,
      },
      undefined,
      h,
    );
  }
  listAssets(pid, deleted = false) {
    this.project(pid, deleted);
    return clone(
      (this.assets.get(pid) || []).filter((a) => deleted || !a.deletedAt),
    );
  }
  asset(pid, aid, deleted = false) {
    safeId(aid, "a");
    const a = this.listAssets(pid, deleted).find((x) => x.id === aid);
    if (!a) fail("NOT_FOUND", "资产不存在", 404);
    return a;
  }
  async assetBytes(pid, aid) {
    const a = this.asset(pid, aid);
    const p = path.join(this.pdir(pid), "assets", a.name);
    const st = await fs.lstat(p);
    if (st.isSymbolicLink() || !st.isFile())
      fail("PATH_DENIED", "非法资产路径");
    const bytes = await fs.readFile(p);
    if (hash(bytes) !== a.sha256)
      fail("ASSET_CHANGED", "资产被服务外修改，请恢复原文件", 409);
    return bytes;
  }
  checkAsset(filename, bytes) {
    return inspectAsset(filename, bytes);
  }
  async uploadAsset(pid, filename, bytes, metadata = {}) {
    return this.serial.run(pid, () =>
      this.uploadAssetLocked(pid, filename, bytes, metadata),
    );
  }
  async uploadAssetLocked(pid, filename, bytes, metadata = {}) {
    this.project(pid);
    filename = name(filename, true);
    if (
      this.listAssets(pid).some(
        (a) => a.name.toLowerCase() === filename.toLowerCase(),
      )
    )
      fail("ASSET_NAME_CONFLICT", "同名资产已存在", 409);
    const mime = await this.checkAsset(filename, bytes),
      a = {
        id: id("a"),
        projectId: pid,
        name: filename,
        mime,
        size: bytes.length,
        sha256: hash(bytes),
        reference: "assets/" + encoded(filename),
        revision: 1,
        origin: "upload",
        ...metadata,
        ...(mime.startsWith("image/") ? await imageInfo(bytes, mime) : {}),
        createdAt: now(),
        updatedAt: now(),
      };
    const items = this.listAssets(pid, true);
    items.push(a);
    await atomic(path.join(this.pdir(pid), "assets", filename), bytes);
    await atomic(path.join(this.pdir(pid), "assets.json"), items);
    this.assets.set(pid, items);
    return a;
  }
  planLibraryAssetsLocked(pid, files) {
    const items = new Map(
      this.listAssets(pid).map((a) => [a.name.toLowerCase(), a]),
    );
    const mapping = new Map(),
      reserved = new Set(files.map((f) => f.name.toLowerCase()));
    const pickName = (filename, bytes, renamed = false) => {
      const extension = path.extname(filename),
        stem = path.basename(filename, extension),
        digest = hash(bytes);
      for (let i = renamed ? 1 : 0; i < 10001; i++) {
        let chosen = filename;
        if (i) {
          const suffix = `-${digest.slice(0, 10)}${i > 1 ? "-" + i : ""}${extension}`;
          let prefix = stem;
          while (Buffer.byteLength(prefix + suffix) > 200)
            prefix = Array.from(prefix).slice(0, -1).join("");
          chosen = prefix + suffix;
        }
        const key = chosen.toLowerCase(),
          existing = items.get(key);
        if (i && reserved.has(key)) continue;
        if (!existing || existing.sha256 === digest) {
          reserved.add(key);
          return existing?.name || chosen;
        }
      }
      fail("ASSET_NAME_CONFLICT", "无法给组件资产分配独立名称", 409);
    };
    const isText = (file) => /\.(?:js|css|csv|json|txt)$/i.test(file.name);
    const planned = files.map((file) => {
      const filename = name(file.name, true);
      // Compare dependent text after its reference map is known. Its original
      // bytes may differ from bytes already installed for these dependencies.
      const chosen =
        isText(file) && file.data.includes("assets/")
          ? items.get(filename.toLowerCase())?.name || filename
          : pickName(filename, file.data);
      if (chosen !== file.name) mapping.set(file.name, chosen);
      return { ...file, chosen };
    });
    const bytesFor = (file) =>
      isText(file)
        ? Buffer.from(
            rewriteAssetReferences(file.data.toString("utf8"), mapping),
          )
        : file.data;
    // A text asset may depend on another renamed asset. Reserve new names before any filesystem writes.
    let changed = true;
    while (changed) {
      changed = false;
      for (const file of planned) {
        const existing = items.get(file.chosen.toLowerCase());
        if (!existing) continue;
        const bytes = bytesFor(file);
        if (existing.sha256 === hash(bytes)) continue;
        file.chosen = pickName(file.name, bytes, true);
        mapping.set(file.name, file.chosen);
        changed = true;
      }
    }
    return {
      mapping,
      files: planned.map((file) => ({
        name: file.name,
        chosen: file.chosen,
        data: bytesFor(file),
        existing: items.get(file.chosen.toLowerCase()),
      })),
    };
  }
  async installLibraryAssetsLocked(pid, files) {
    const plan = this.planLibraryAssetsLocked(pid, files),
      assets = [];
    for (const file of plan.files) {
      const asset =
        file.existing ||
        (await this.uploadAssetLocked(pid, file.chosen, file.data));
      assets.push(asset);
    }
    return { assets, mapping: plan.mapping };
  }
  uses(source, a) {
    return [source.content, source.instructions, source.format].some(
      (s) => typeof s === "string" && hasAssetReference(s, a),
    );
  }
  async references(pid, aid) {
    const assets = this.listAssets(pid),
      target = this.asset(pid, aid),
      texts = new Map();
    if (assets.length > 1000)
      fail("ASSET_REFERENCE_LIMIT", "资产过多，不能证明删除安全", 409);
    let size = 0;
    for (const a of assets)
      if (/^(text\/|application\/json)/.test(a.mime)) {
        size += a.size;
        if (size > 64 * 1024 * 1024)
          fail("ASSET_REFERENCE_LIMIT", "依赖分析超过容量", 409);
        texts.set(a.id, (await this.assetBytes(pid, a.id)).toString("utf8"));
      }
    const reaches = (a, seen = new Set()) => {
      if (a.id === aid) return true;
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      const text = texts.get(a.id) || "";
      return assets.some(
        (b) =>
          (a.source?.id === b.id || hasAssetReference(text, b)) &&
          reaches(b, seen),
      );
    };
    return {
      notes: this.listNotes(pid)
        .filter((n) => assets.some((a) => this.uses(n, a) && reaches(a)))
        .map((n) => ({
          id: n.id,
          title: n.title,
          viaAssets: assets
            .filter((a) => a.id !== aid && this.uses(n, a) && reaches(a))
            .map((a) => a.reference),
        })),
      derived: assets
        .filter((a) => a.source?.id === aid)
        .map((a) => a.reference),
      asset: target,
    };
  }
  async deleteAsset(pid, aid) {
    return this.serial.run(pid, async () => {
      const a = this.asset(pid, aid),
        refs = await this.references(pid, aid);
      if (refs.notes.length || refs.derived.length)
        fail("ASSET_REFERENCED", "资产仍被文档或衍生资产引用", 409, {
          derived: refs.derived,
          notes: refs.notes,
        });
      const list = this.listAssets(pid, true);
      list.find((x) => x.id === aid).deletedAt = now();
      await this.transitionAsset(pid, a, list);
      return { deleted: true };
    });
  }
  async restoreAsset(pid, aid) {
    return this.serial.run(pid, async () => {
      const a = this.asset(pid, aid, true);
      if (!a.deletedAt) return a;
      if (
        this.listAssets(pid).some(
          (x) => x.name.toLowerCase() === a.name.toLowerCase(),
        )
      )
        fail("ASSET_NAME_CONFLICT", "存在同名资产", 409);
      const list = this.listAssets(pid, true);
      delete list.find((x) => x.id === aid).deletedAt;
      await this.transitionAsset(pid, a, list);
      return this.asset(pid, aid);
    });
  }
  async freeze(pid, nid, r, expectedContext, { includeGuidance = false } = {}) {
    return this.serial.run(pid, async () => {
      const note = this.note(pid, nid);
      revision(note, r);
      if (expectedContext !== undefined)
        this.assertAgentContext(pid, nid, expectedContext);
      const project = this.project(pid),
        workspace = clone(this.workspace);
      const assets = [],
        candidates = this.listAssets(pid),
        used = new Set();
      let dependencyText = includeGuidance
        ? [note.content, note.instructions, note.format].join("\n")
        : note.content;
      let size = 0;
      for (let pass = 0; pass <= candidates.length; pass++) {
        let added = false;
        for (const a of candidates) {
          if (used.has(a.id) || !hasAssetReference(dependencyText, a)) continue;
          const data = await this.assetBytes(pid, a.id);
          size += data.length;
          if (size > 128 * 1024 * 1024)
            fail("RENDER_BUDGET", "渲染实际依赖资产超过 128 MiB", 413);
          assets.push({ ...a, data });
          if (a.source?.reference) dependencyText += "\n" + a.source.reference;
          used.add(a.id);
          if (/^(text\/|application\/json)/.test(a.mime))
            dependencyText += "\n" + data.toString("utf8");
          added = true;
        }
        if (!added) break;
      }
      return {
        note,
        project,
        workspace,
        assets,
      };
    });
  }
  listExports(pid, nid, projectExport = clone) {
    this.note(pid, nid, true);
    return [...this.exports.values()]
      .filter((e) => e.noteId === nid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(projectExport);
  }
  export(eid) {
    safeId(eid, "e");
    const e = this.exports.get(eid);
    if (!e) fail("NOT_FOUND", "成品不存在", 404);
    return clone(e);
  }
  exportTitle(receipt) {
    // A move preserves the note ID and the frozen receipt's original project.
    const note = this.notes.get(receipt.noteId);
    if (!note) fail("NOT_FOUND", "文档不存在", 404);
    return note.title;
  }
  async recordExport(receipt) {
    await atomic(
      path.join(this.dir, "exports", receipt.id, "export.json"),
      receipt,
    );
    this.exports.set(receipt.id, receipt);
    return clone(receipt);
  }
  async reviews(eid, input) {
    this.export(eid);
    return this.serial.run(eid, async () => {
      const file = path.join(this.dir, "exports", eid, "reviews.json"),
        events = await readJSON(file, []);
      if (input) {
        whitelist(input, ["decision", "comment"]);
        if (!["accepted", "needs_changes"].includes(input.decision))
          fail("REVIEW_INVALID", "审阅决定无效");
        events.push({
          id: id("r"),
          exportId: eid,
          revision: this.export(eid).revision,
          decision: input.decision,
          comment: textField(input.comment || "", 10000),
          createdAt: now(),
        });
        await atomic(file, events);
      }
      return events;
    });
  }
  publicBinding(b) {
    const { tokenHash, ...safe } = b;
    if (b.channel === "link" && b.status !== "revoked" && !(Date.parse(b.expiresAt) > Date.now())) {
      safe.status = "expired";
      safe.reason = "Agent 链接已过期，请重新复制";
      return clone(safe);
    }
    const project = this.projects.get(b.projectId),
      note = b.noteId && this.notes.get(b.noteId);
    if (
      b.status !== "revoked" &&
      (!project ||
        project.deletedAt ||
        (b.noteId &&
          (!note || note.deletedAt || note.projectId !== b.projectId)))
    ) {
      safe.status = "unavailable";
      safe.reason = "授权目标已归档或移动；请检查目标并重新授权";
    }
    return clone(safe);
  }
  async createBinding(input, { linkHours } = {}) {
    whitelist(input, [
      "projectId",
      "noteId",
      "scope",
      "agent",
      "trigger",
      "allowDesign",
    ]);
    if (
      input.allowDesign !== undefined &&
      (typeof input.allowDesign !== "boolean" ||
        (input.allowDesign && input.scope !== "write"))
    )
      fail("SCOPE_INVALID", "只有写入授权可以开启文档级设计调整", 422);
    this.project(input.projectId);
    if (input.noteId) this.note(input.projectId, input.noteId);
    if (!["read", "write"].includes(input.scope))
      fail("SCOPE_INVALID", "权限范围无效");
    if (linkHours !== undefined && ![1, 24, 168].includes(linkHours))
      fail("SCOPE_INVALID", "链接有效期必须为 1 小时、24 小时或 7 天", 422);
    const token = (linkHours ? "vn1_" : "") + crypto.randomBytes(32).toString("hex"),
      b = {
        id: id("b"),
        projectId: input.projectId,
        noteId: input.noteId || null,
        scope: input.scope,
        allowDesign: input.allowDesign === true,
        agent: input.agent || "External Agent",
        trigger: input.trigger || "按需维护",
        createdAt: now(),
        ...(linkHours ? {
          channel: "link",
          expiresAt: new Date(Date.now() + linkHours * 3600000).toISOString(),
        } : {}),
        tokenHash: hash(token),
        status: "pending",
      };
    await this.saveBinding(b);
    return { ...this.publicBinding(b), token };
  }
  async saveBinding(b) {
    await atomic(path.join(this.dir, "bindings", b.id, "binding.json"), b);
    this.bindings.set(b.id, b);
  }
  async revokeBinding(bid) {
    return this.serial.run(bid, async () => {
      const b = clone(this.bindings.get(bid));
      if (!b) fail("NOT_FOUND", "连接不存在", 404);
      b.status = "revoked";
      b.revokedAt = now();
      await this.saveBinding(b);
      return this.publicBinding(b);
    });
  }
  async seenBinding(bid, client) {
    return this.serial.run(bid, async () => {
      const b = clone(this.bindings.get(bid));
      if (b && b.status !== "revoked") {
        b.status = "verified";
        b.lastSeenAt = now();
        b.client = client;
        await this.saveBinding(b);
      }
    });
  }
  async backup() {
    return this.serial.run("backup", async () => {
      const zip = new JSZip(),
        hashes = {};
      let budget = 0,
        files = 0;
      const walk = async (rel = "") => {
        for (const e of await this.entries(rel)) {
          const history = rel.match(
            /^projects\/p_[a-f0-9]{24}\/notes\/(n_[a-f0-9]{24})\/history$/,
          );
          if (
            history &&
            /^\d+\.json$/.test(e.name) &&
            parseInt(e.name) > this.notes.get(history[1]).revision
          )
            continue;
          if (
            (rel === "exports" &&
              e.isDirectory() &&
              !this.exports.has(e.name)) ||
            (rel === "projects" &&
              e.isDirectory() &&
              !this.projects.has(e.name)) ||
            (rel.endsWith("/notes") &&
              e.isDirectory() &&
              !this.notes.has(e.name)) ||
            (rel.startsWith("exports/") && e.name === "pages")
          )
            continue;
          if (
            [
              "auth-token",
              "server.lock",
              "bindings",
              ".DS_Store",
              "workspaces",
              "workspaces.json",
              "active-workspace.json",
              "library",
              "operations",
              ".imports",
            ].includes(e.name) ||
            e.name.endsWith(".tmp")
          )
            continue;
          const r = path.posix.join(rel, e.name);
          if (e.isSymbolicLink()) fail("BACKUP_PATH", "备份遇到符号链接");
          if (e.isDirectory()) await walk(r);
          else {
            const data = await fs.readFile(path.join(this.dir, r));
            budget += data.length;
            files++;
            if (budget > 500 * 1024 * 1024 || files > 10000)
              fail(
                "BACKUP_SIZE",
                "备份内容超过 500 MiB 或 10000 文件预算；请使用停机目录迁移",
                413,
              );
            const assetPath = r.match(
                /^projects\/(p_[a-f0-9]{24})\/assets\/(.+)$/,
              ),
              exportPath = r.match(
                /^exports\/(e_[a-f0-9]{24})\/document\.(?:pdf|pptx|html)$/,
              );
            if (assetPath) {
              const asset = (this.assets.get(assetPath[1]) || []).find(
                (asset) => asset.name === assetPath[2] && !asset.deletedAt,
              );
              if (asset && hash(data) !== asset.sha256)
                fail(
                  "ASSET_CHANGED",
                  "资产被服务外修改，不能制作可验证备份",
                  409,
                  { asset: asset.reference },
                );
            }
            if (
              exportPath &&
              this.exports.get(exportPath[1])?.sha256 !== hash(data)
            )
              fail(
                "OUTPUT_CHANGED",
                "实际成品已被服务外修改，不能制作可验证备份",
                409,
                { exportId: exportPath[1] },
              );
            zip.file(r, data);
            hashes[r] = hash(data);
          }
        }
      };
      await walk();
      zip.file(
        "backup-manifest.json",
        JSON.stringify({
          schemaVersion: 1,
          workspaceId: this.workspace.id,
          createdAt: now(),
          files: hashes,
          excludes: [
            "auth-token",
            "bindings",
            "server.lock",
            "workspaces",
            "workspaces.json",
            "active-workspace.json",
            "library",
          ],
        }),
      );
      return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    });
  }
}
