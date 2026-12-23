import {
  hasAssetReference,
  portableProvenance,
  transferAssets,
  transferPlan,
} from "./asset-graph.js";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { readEntry } from "./backup.js";
import { templateMetadata } from "./contracts.js";
import {
  id,
  now,
  hash,
  clone,
  atomic,
  readJSON,
  name,
  safeId,
  textField,
  config,
  fail,
  encoded,
  whitelist,
} from "./utils.js";

const LIMIT = 500 * 1024 * 1024,
  MAX_FILES = 10000;
const json = (b) => {
  try {
    return JSON.parse(b.toString("utf8"));
  } catch {
    fail("PACKAGE_INVALID", "分享包 JSON 无效", 422);
  }
};
const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const templateSourceKeys = ["starter", "example", "instructions", "format"];
const fileLimit = 20 * 1024 * 1024;
function legacyPayload(files) {
  const template = files.get("template.json"),
    source = files.get("source-manifest.json");
  if (Boolean(template) === Boolean(source))
    fail("PACKAGE_SCHEMA", "文件不是可识别的 VibeNotes 分享包", 422);
  const meta = json(template || source);
  if (!object(meta)) fail("PACKAGE_SCHEMA", "旧版本清单无效", 422);
  if (source && !Array.isArray(meta.assets))
    fail("PACKAGE_SCHEMA", "旧源码包资产清单无效", 422);
  const type =
    meta.type ||
    { ppt: "pptx", dashboard: "html", pdf: "pdf" }[meta.presentation];
  if (!["pdf", "pptx", "html"].includes(type))
    fail("PACKAGE_SCHEMA", "旧版本文档类型无效", 422);
  const renderConfig = files.has("render.json")
    ? json(files.get("render.json"))
    : meta.renderConfig || {};
  const assets = [];
  for (const [file, data] of files) {
    if (!file.startsWith("assets/")) continue;
    const name = file.slice(7),
      digest = hash(data);
    if (
      source &&
      !meta.assets?.some((a) => a?.name === name && a.sha256 === digest)
    )
      fail("PACKAGE_HASH", "旧源码包资产与清单不一致", 422, { file });
    assets.push({ file, name, sha256: digest, bytes: data.length });
  }
  const rules = { instructions: "INSTRUCTIONS.md", format: "FORMAT.md" };
  if (template) {
    const ext =
      type === "html" && renderConfig.syntax !== "markdown" ? "html" : "md";
    return {
      kind: "template",
      workspaceRules: "",
      assets,
      notes: [],
      template: {
        name: meta.name,
        description: meta.description || "",
        english: meta.english || "",
        purpose: meta.purpose,
        visualStyle: meta.visualStyle,
        type,
        renderConfig,
        sources: {
          ...rules,
          starter: `starter.${ext}`,
          example: `example.${ext}`,
        },
        provenance: { id: meta.id, version: meta.version },
      },
    };
  }
  if (!Array.isArray(meta.assets) || meta.assets.length !== assets.length)
    fail("PACKAGE_HASH", "旧源码包缺少清单中的资产", 422);
  return {
    kind: "note",
    workspaceRules: "",
    assets,
    project: { name: "文档导入", description: "", instructions: "" },
    notes: [
      {
        title: meta.title || "导入文档",
        type,
        renderConfig,
        sources: {
          ...rules,
          content:
            type === "html" && renderConfig.syntax !== "markdown"
              ? "index.html"
              : "content.md",
        },
        provenance: {
          templateId: meta.templateId,
          templateVersion: meta.templateVersion,
          sourceRevision: meta.revision,
        },
      },
    ],
  };
}
const unique = (value, values, asset = false) => {
  value = name(value, asset);
  const taken = new Set(values.map((x) => x.toLocaleLowerCase()));
  if (!taken.has(value.toLocaleLowerCase())) return value;
  const ext = asset ? path.extname(value) : "",
    stem = ext ? value.slice(0, -ext.length) : value;
  for (let i = 2; i < 10002; i++) {
    const suffix = ` (${i})${ext}`;
    let prefix = stem;
    while (Buffer.byteLength(prefix + suffix) > (asset ? 200 : 300))
      prefix = Array.from(prefix).slice(0, -1).join("");
    const candidate = prefix + suffix;
    if (!taken.has(candidate.toLocaleLowerCase()))
      return name(candidate, asset);
  }
  fail("NAME_CONFLICT", "无法分配独立名称", 409);
};
const sourceKeys = ["content", "instructions", "format"];
const adapt = (base, appearance) =>
  appearance
    ? {
        ...base,
        ...appearance,
        ...(base.designVersion ? { mode: "creative" } : {}),
        originalAppearance:
          base.originalAppearance ||
          Object.fromEntries(
            ["accent", "background", "text", "font"]
              .filter((k) => base[k] !== undefined)
              .map((k) => [k, base[k]]),
          ),
      }
    : base;
function sourceRecord(n, prefix, files) {
  const record = {
    title: n.title,
    type: n.type,
    renderConfig: n.renderConfig,
    isExample: n.isExample === true,
    provenance: {
      templateId: n.templateId || null,
      templateVersion: n.templateVersion || null,
      sourceRevision: n.revision,
    },
    sources: {},
  };
  for (const key of sourceKeys) {
    const f =
      prefix +
      (key === "content"
        ? n.type === "html" && n.renderConfig.syntax !== "markdown"
          ? "document.html"
          : "document.md"
        : key === "instructions"
          ? "INSTRUCTIONS.md"
          : "FORMAT.md");
    files.set(f, Buffer.from(n[key]));
    record.sources[key] = f;
  }
  files.set(
    prefix + "render.json",
    Buffer.from(JSON.stringify(n.renderConfig, null, 2)),
  );
  return record;
}
export async function exportPackage(store, kind, key, nid) {
  if (!["template", "project", "note"].includes(kind))
    fail("PACKAGE_KIND", "不支持的分享类型");
  const files = new Map(),
    payload = {
      kind,
      workspaceRules: store.workspace.rules,
      assets: [],
      notes: [],
    };
  let title,
    assets = [];
  const collect = async () => {
    if (kind === "template") {
      const t = store.template(key);
      title = t.name;
      payload.template = {
        name: t.name,
        english: t.english,
        purpose: t.purpose,
        visualStyle: t.visualStyle,
        description: t.description,
        type: t.type,
        renderConfig: t.renderConfig,
        sources: {},
        provenance: { id: t.id, version: t.version },
        targets: t.targets,
        audience: t.audience,
        capabilities: t.capabilities,
        foundation: t.foundation,
        showcase: t.showcase,
      };
      for (const field of ["starter", "example", "instructions", "format"]) {
        const f =
          field === "instructions"
            ? "INSTRUCTIONS.md"
            : field === "format"
              ? "FORMAT.md"
              : field +
                "." +
                (t.type === "html" && t.renderConfig.syntax !== "markdown"
                  ? "html"
                  : "md");
        files.set(f, Buffer.from(t[field]));
        payload.template.sources[field] = f;
      }
      files.set(
        "render.json",
        Buffer.from(JSON.stringify(t.renderConfig, null, 2)),
      );
      assets = await store.templateAssetFiles(key);
    } else {
      const p = store.project(key);
      title = kind === "note" ? store.note(key, nid).title : p.name;
      payload.project = {
        name: p.name,
        description: p.description,
        instructions: p.instructions,
      };
      const notes =
        kind === "note" ? [store.note(key, nid)] : store.listNotes(key);
      for (let i = 0; i < notes.length; i++)
        payload.notes.push(sourceRecord(notes[i], `notes/${i + 1}/`, files));
      let used = new Set();
      if (kind === "note") {
        let text = sourceKeys.map((k) => notes[0][k]).join("\n");
        const candidates = store.listAssets(key);
        for (let pass = 0; pass <= candidates.length; pass++)
          for (const a of candidates)
            if (!used.has(a.id) && hasAssetReference(text, a)) {
              used.add(a.id);
              if (a.source) text += "\n" + a.source.reference;
              if (/^(text\/|application\/json|image\/svg\+xml)/.test(a.mime))
                text +=
                  "\n" + (await store.assetBytes(key, a.id)).toString("utf8");
            }
      }
      for (const a of store.listAssets(key))
        if (kind === "project" || used.has(a.id))
          assets.push({
            name: a.name,
            data: await store.assetBytes(key, a.id),
            provenance: portableProvenance(a),
          });
      payload.deliverables = [];
      for (let i = 0; i < notes.length; i++) {
        const e = [...store.exports.values()]
          .filter(
            (e) => e.noteId === notes[i].id && e.revision === notes[i].revision,
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        if (!e) continue;
        const data = await fs.readFile(path.join(store.dir, e.file));
        if (hash(data) !== e.sha256)
          fail("OUTPUT_CHANGED", "成品被外部修改，停止打包", 409);
        const f = `deliverables/${i + 1}.${e.format}`;
        files.set(f, data);
        payload.deliverables.push({
          file: f,
          title: notes[i].title,
          sha256: e.sha256,
          revision: e.revision,
        });
      }
    }
    for (const a of assets) {
      const f = "assets/" + name(a.name, true);
      files.set(f, a.data);
      payload.assets.push({
        name: a.name,
        file: f,
        sha256: hash(a.data),
        bytes: a.data.length,
        provenance: a.provenance,
      });
    }
  };
  // A stable editable snapshot. Concurrent normal writes wait on the same Core locks.
  await store.serial.run("workspace", () =>
    store.serial.run(kind === "template" ? "templates" : key, collect),
  );
  files.set("RULES.md", Buffer.from(payload.workspaceRules));
  files.set("payload.json", Buffer.from(JSON.stringify(payload, null, 2)));
  files.set(
    "README.txt",
    Buffer.from(
      "VibeNotes independent sharing package v1\n导入：模板库 / 项目 / 文档的「导入分享包」。新 ID、新 revision；不覆盖原件、不携带凭据或 Agent 授权。\n正文、规则、渲染配置、引用资源可继续编辑。deliverables 是原始生成版本的参考成品，导入后请重新校验/生成。\nPDF/HTML 自带离线字体。PPTX 在接收设备使用系统字体；建议安装 Noto CJK。\n",
    ),
  );
  for (const f of [
    "vendor/fonts/LICENSE-Noto-CJK.txt",
    "third_party/anatomy/LICENSE",
  ]) {
    const data = await fs.readFile(f).catch(() => null);
    if (data)
      files.set(
        "licenses/" + path.basename(path.dirname(f)) + "-" + path.basename(f),
        data,
      );
  }
  const zip = new JSZip(),
    manifest = {
      schema: "vibenotes-package",
      version: 1,
      kind,
      title,
      createdAt: now(),
      files: {},
    };
  let size = 0;
  for (const [f, data] of files) {
    size += data.length;
    if (size > LIMIT || files.size > MAX_FILES)
      fail("PACKAGE_SIZE", "分享包超过 500 MiB / 10000 文件", 413);
    manifest.files[f] = hash(data);
    zip.file(f, data, {
      compression: /\.(pdf|pptx|png|jpg|woff2)$/i.test(f) ? "STORE" : "DEFLATE",
    });
  }
  zip.file("vibenotes-package.json", JSON.stringify(manifest, null, 2));
  return {
    title,
    bytes: await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
    }),
  };
}

export async function readPackage(bytes) {
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > LIMIT)
    fail("PACKAGE_SIZE", "分享包为空或超过 500 MiB", 413);
  let zip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    fail("PACKAGE_INVALID", "需要 VibeNotes ZIP 分享包", 422);
  }
  const entries = Object.values(zip.files).filter((e) => !e.dir);
  let total = 0;
  if (entries.length > MAX_FILES + 1) fail("PACKAGE_SIZE", "文件数量超限", 413);
  for (const e of entries) {
    const f = e.name;
    if (
      (e.unsafeOriginalName || f) !== f ||
      f.includes("\\") ||
      f.startsWith("/") ||
      /[\u0000-\u001f\u007f]/.test(f) ||
      f.split("/").some((x) => !x || x === ".." || x === ".") ||
      (e.unixPermissions & 0o170000) === 0o120000
    )
      fail("PACKAGE_PATH", "分享包含非法路径或符号链接", 422);
    total += e._data?.uncompressedSize || 0;
    if (f.startsWith("assets/") && e._data?.uncompressedSize > fileLimit)
      fail("PACKAGE_SIZE", "单个分享资源超过 20 MiB", 413, { file: f });
    if (total > LIMIT) fail("PACKAGE_SIZE", "分享包解包预算超过 500 MiB", 413);
  }
  const mf = zip.file("vibenotes-package.json");
  const legacy = !mf;
  if (
    mf?._data.uncompressedSize > 4 * 1024 * 1024 ||
    (legacy && !zip.file("template.json") && !zip.file("source-manifest.json"))
  )
    fail("PACKAGE_SCHEMA", "缺少或无效分享清单", 422);
  let manifest = legacy ? null : json(await readEntry(mf));
  if (
    !legacy &&
    (!object(manifest) ||
      manifest.schema !== "vibenotes-package" ||
      manifest.version !== 1 ||
      !["template", "project", "note"].includes(manifest.kind) ||
      !object(manifest.files))
  )
    fail("PACKAGE_SCHEMA", "不支持的分享包版本", 422);
  const files = new Map();
  for (const e of entries)
    if (e !== mf) {
      if (
        !legacy &&
        (!Object.hasOwn(manifest.files, e.name) ||
          !/^[a-f0-9]{64}$/.test(manifest.files[e.name] || ""))
      )
        fail("PACKAGE_HASH", "文件不在哈希清单中", 422);
      const data = await readEntry(e);
      if (!legacy && hash(data) !== manifest.files[e.name])
        fail("PACKAGE_HASH", "分享包文件哈希不一致", 422, { file: e.name });
      files.set(e.name, data);
    }
  if (!legacy && Object.keys(manifest.files).length !== files.size)
    fail("PACKAGE_HASH", "分享包缺少文件", 422);
  if (!legacy && !files.has("payload.json"))
    fail("PACKAGE_SCHEMA", "缺少 payload.json", 422);
  const p = legacy ? legacyPayload(files) : json(files.get("payload.json"));
  if (legacy)
    manifest = {
      version: 0,
      kind: p.kind,
      title: p.template?.name || p.notes[0]?.title,
    };
  if (
    !object(p) ||
    p.kind !== manifest.kind ||
    !Array.isArray(p.assets) ||
    p.assets.length > 1000 ||
    !Array.isArray(p.notes) ||
    p.notes.length > 1000
  )
    fail("PACKAGE_SCHEMA", "分享包结构无效", 422);
  textField(p.workspaceRules);
  const names = new Set();
  for (const a of p.assets) {
    if (!object(a) || name(a.name, true) !== a.name)
      fail("PACKAGE_SCHEMA", "分享包资产名无效", 422);
    if (
      names.has(a.name.toLocaleLowerCase()) ||
      a.file !== "assets/" + a.name ||
      !files.has(a.file) ||
      files.get(a.file).length !== a.bytes ||
      hash(files.get(a.file)) !== a.sha256
    )
      fail("PACKAGE_SCHEMA", "资产清单不一致或重名", 422);
    names.add(a.name.toLocaleLowerCase());
  }
  transferPlan(p.assets);
  const hydrate = (n, keys) => {
    if (!object(n) || !["pdf", "pptx", "html"].includes(n.type))
      fail("PACKAGE_SCHEMA", "文档格式无效", 422);
    config(n.renderConfig);
    for (const key of keys) {
      if (!object(n.sources) || !files.has(n.sources[key]))
        fail("PACKAGE_SCHEMA", "缺少可编辑源码", 422);
      const b = files.get(n.sources[key]),
        s = b.toString("utf8");
      if (!Buffer.from(s).equals(b))
        fail("PACKAGE_SCHEMA", "源码须为 UTF-8", 422);
      n[key] = textField(s);
    }
  };
  if (p.kind === "template") {
    if (!object(p.template) || p.notes.length)
      fail("PACKAGE_SCHEMA", "模板结构无效", 422);
    name(p.template.name);
    hydrate(p.template, templateSourceKeys);
    templateMetadata(p.template);
  } else {
    if (!object(p.project) || (p.kind === "note" && p.notes.length !== 1))
      fail("PACKAGE_SCHEMA", "项目/文档结构无效", 422);
    name(p.project.name);
    textField(p.project.description, 10000);
    textField(p.project.instructions);
    for (const n of p.notes) {
      hydrate(n, sourceKeys);
      name(n.title);
    }
    if (
      new Set(p.notes.map((n) => n.title.toLocaleLowerCase())).size !==
      p.notes.length
    )
      fail("PACKAGE_SCHEMA", "文档标题重复", 422);
  }
  return {
    manifest,
    payload: p,
    files,
    sha256: hash(bytes),
    bytes: total,
    legacy,
  };
}
export function packageSummary(parsed) {
  const p = parsed.payload;
  return {
    sha256: parsed.sha256,
    legacy: parsed.legacy,
    kind: p.kind,
    title: parsed.manifest.title,
    bytes: parsed.bytes,
    assets: p.assets.map((a) => ({ name: a.name, bytes: a.bytes })),
    notes: p.notes.map((n) => ({
      title: n.title,
      type: n.type,
      renderConfig: n.renderConfig,
    })),
    template: p.template
      ? {
          name: p.template.name,
          type: p.template.type,
          renderConfig: p.template.renderConfig,
        }
      : null,
    rules: p.workspaceRules,
    notice:
      "新建独立副本，不导入原授权/凭据；来源规则保留为项目说明。参考成品保留在 ZIP，导入后重新生成。",
  };
}
export function rewriteAssetReferences(text, mapping) {
  if (!mapping.size) return text;
  const refs = new Map();
  for (const [old, next] of mapping) {
    refs.set("assets/" + old, "assets/" + encoded(next));
    refs.set("assets/" + encoded(old), "assets/" + encoded(next));
  }
  const pattern = new RegExp(
    [...refs.keys()]
      .sort((a, b) => b.length - a.length)
      .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|"),
    "g",
  );
  return text.replace(pattern, (match, offset, source) =>
    /[\w.%/-]/u.test(source[offset + match.length] || "")
      ? match
      : refs.get(match),
  );
}
export async function importPackage(store, parsed, options = {}) {
  whitelist(options, ["sha256", "projectId", "name", "appearance"]);
  if (options.sha256 !== parsed.sha256)
    fail("PACKAGE_CHANGED", "请先预检并提交相同分享包 SHA-256", 409);
  const p = clone(parsed.payload);
  if (options.appearance) {
    whitelist(options.appearance, [
      "appearance",
      "accent",
      "background",
      "text",
      "font",
    ]);
    config(options.appearance);
    options = {
      ...options,
      appearance: { ...options.appearance, appearance: "custom" },
    };
  }
  if (options.projectId && p.kind !== "note")
    fail("PACKAGE_TARGET", "仅单文档包可以导入已有项目", 422);
  const stageDir = path.join(store.dir, ".imports", id("i"));
  let stage;
  try {
    stage = await new store.constructor(stageDir, store.templatesDir).init();
    if (p.kind === "template") {
      const t = await stage.saveTemplate({
        ...Object.fromEntries(
          [
            "name",
            "english",
            "description",
            "type",
            "starter",
            "example",
            "instructions",
            "format",
            "renderConfig",
          ].map((k) => [k, p.template[k] ?? ""]),
        ),
        name: options.name || p.template.name,
        purpose: p.template.purpose,
        visualStyle: p.template.visualStyle,
        renderConfig: adapt(p.template.renderConfig, options.appearance),
      });
      const check = await stage.createProject({ name: "资源验证" });
      for (const a of p.assets)
        await stage.uploadAsset(check.id, a.name, parsed.files.get(a.file));
      t.assets = p.assets.map(({ name, sha256, bytes }) => ({
        name,
        sha256,
        bytes,
      }));
      Object.assign(t, templateMetadata(p.template));
      t.provenance = p.template.provenance;
      const td = path.join(stageDir, "custom-templates", t.id);
      for (const a of p.assets)
        await atomic(path.join(td, "assets", a.name), parsed.files.get(a.file));
      await atomic(path.join(td, "template.json"), t);
      await stage.close();
      return await store.serial.run("templates", async () => {
        t.name = unique(
          t.name,
          [...store.templates.values()].map((t) => t.name),
        );
        await atomic(path.join(td, "template.json"), t);
        await fs.mkdir(path.join(store.dir, "custom-templates"), {
          recursive: true,
        });
        await fs.rename(td, path.join(store.dir, "custom-templates", t.id));
        store.templates.set(t.id, t);
        return { kind: p.kind, template: clone(t) };
      });
    }
    const target = options.projectId ? store.project(options.projectId) : null;
    const project = await stage.createProject({
      name:
        options.name && p.kind === "project" ? options.name : p.project.name,
      description: p.project.description,
      instructions: textField(
        p.project.instructions +
          (p.workspaceRules
            ? "\n\n## 来源工作空间规则\n" + p.workspaceRules
            : ""),
      ),
    });
    const commit = async () => {
      if (target) store.project(target.id);
      const existing = target ? store.listAssets(target.id) : [],
        mapping = new Map(),
        usedNames = existing.map((a) => a.name);
      // Rename the whole imported dependency graph whenever names collide. Text assets may change after rewrites.
      for (const a of p.assets) {
        const selected = unique(a.name, usedNames, true);
        usedNames.push(selected);
        if (selected !== a.name) mapping.set(a.name, selected);
      }
      await transferAssets(
        stage,
        project.id,
        p.assets,
        (a) => {
          const data = parsed.files.get(a.file);
          return /\.(css|js|json|txt|svg|md|html)$/i.test(a.name)
            ? Buffer.from(
                rewriteAssetReferences(data.toString("utf8"), mapping),
              )
            : data;
        },
        mapping,
      );
      for (const n of p.notes) {
        const input = {
          title: options.name && p.kind === "note" ? options.name : n.title,
          type: n.type,
          renderConfig: adapt(n.renderConfig, options.appearance),
        };
        for (const k of sourceKeys)
          input[k] = rewriteAssetReferences(n[k], mapping);
        if (target)
          input.instructions = textField(
            input.instructions +
              "\n\n## 导入来源要求\n若与当前工作空间或项目规范冲突，以接收方当前规范为准。\n" +
              p.project.instructions +
              "\n\n### 来源工作空间规则\n" +
              p.workspaceRules,
          );
        if (target)
          input.title = unique(
            input.title,
            store.listNotes(target.id).map((n) => n.title),
          );
        await stage.createNote(project.id, input, {
          templateOrigin: {
            id: n.provenance?.templateId,
            version: n.provenance?.templateVersion,
          },
          isExample: n.isExample === true,
        });
      }
      await stage.close();
      if (!target) {
        project.name = unique(
          project.name,
          store.listProjects().map((p) => p.name),
        );
        await atomic(
          path.join(stage.pdir(project.id), "project.json"),
          project,
        );
        await fs.mkdir(path.join(store.dir, "projects"), { recursive: true });
        await fs.rename(stage.pdir(project.id), store.pdir(project.id));
        store.projects.set(project.id, project);
        store.assets.set(project.id, stage.assets.get(project.id));
        for (const n of stage.notes.values()) store.notes.set(n.id, n);
        return {
          kind: p.kind,
          project: clone(project),
          notes: stage.listNotes(project.id),
          renamedAssets: Object.fromEntries(mapping),
        };
      }
      const n = stage.listNotes(project.id)[0];
      n.projectId = target.id;
      await atomic(path.join(stage.ndir(project.id, n.id), "note.json"), n);
      await atomic(
        path.join(stage.ndir(project.id, n.id), "history", "1.json"),
        n,
      );
      const added = stage
          .listAssets(project.id)
          .map((a) => ({ ...a, projectId: target.id })),
        journal = path.join(store.dir, "operations", id("import") + ".json"),
        operation = {
          projectId: target.id,
          noteId: n.id,
          previousAssets: clone(store.assets.get(target.id) || []),
          addedAssets: added,
        };
      await atomic(journal, operation);
      try {
        for (const a of added)
          await atomic(
            path.join(store.pdir(target.id), "assets", a.name),
            await stage.assetBytes(project.id, a.id),
          );
        await atomic(path.join(store.pdir(target.id), "assets.json"), [
          ...operation.previousAssets,
          ...added,
        ]);
        await fs.mkdir(path.dirname(store.ndir(target.id, n.id)), {
          recursive: true,
        });
        await fs.rename(
          stage.ndir(project.id, n.id),
          store.ndir(target.id, n.id),
        );
      } catch (error) {
        await finishImport(store, operation);
        await fs.rm(journal, { force: true });
        throw error;
      }
      store.assets.set(target.id, [...operation.previousAssets, ...added]);
      store.notes.set(n.id, n);
      await fs.rm(journal, { force: true });
      return {
        kind: p.kind,
        project: target,
        notes: [clone(n)],
        renamedAssets: Object.fromEntries(mapping),
      };
    };
    return await store.serial.run("workspace", () =>
      store.serial.run(target?.id || "imports", commit),
    );
  } finally {
    await stage?.close();
    await fs.rm(stageDir, { recursive: true, force: true });
  }
}
async function finishImport(store, op) {
  safeId(op.projectId, "p");
  safeId(op.noteId, "n");
  if (!Array.isArray(op.previousAssets) || !Array.isArray(op.addedAssets))
    fail("IMPORT_RECOVERY", "导入事务记录无效", 500);
  const committed = await readJSON(
    path.join(store.ndir(op.projectId, op.noteId), "note.json"),
    null,
  );
  for (const a of op.addedAssets) {
    name(a.name, true);
    safeId(a.id, "a");
  }
  if (committed) return;
  await atomic(
    path.join(store.pdir(op.projectId), "assets.json"),
    op.previousAssets,
  );
  for (const a of op.addedAssets)
    if (!op.previousAssets.some((old) => old.name === a.name))
      await fs.rm(path.join(store.pdir(op.projectId), "assets", a.name), {
        force: true,
      });
}
export async function recoverImports(store) {
  for (const entry of await store.entries("operations"))
    if (entry.isFile() && /^import_[a-f0-9]{24}\.json$/.test(entry.name)) {
      const f = path.join(store.dir, "operations", entry.name);
      await finishImport(store, await readJSON(f));
      await fs.rm(f, { force: true });
      store.recoveryDiagnostics.push({
        code: "IMPORT_RECOVERED",
        message: "已恢复中断的文档导入",
      });
    }
  await fs.rm(path.join(store.dir, ".imports"), {
    recursive: true,
    force: true,
  });
}
