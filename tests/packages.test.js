import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { Store } from "../server/core/store.js";
import {
  exportPackage,
  readPackage,
  importPackage,
} from "../server/core/packages.js";
import { atomic, hash, id } from "../server/core/utils.js";
let a, b, p, n;
test.before(async () => {
  a = await new Store(
    await fs.mkdtemp(path.join(os.tmpdir(), "vn-share-a-")),
  ).init();
  b = await new Store(
    await fs.mkdtemp(path.join(os.tmpdir(), "vn-share-b-")),
  ).init();
  p = await a.createProject({
    name: "独立项目",
    instructions: "保留证据和来源",
  });
  const data = await a.uploadAsset(
    p.id,
    "数据 (A).json",
    Buffer.from('{"value":42}'),
  );
  await a.uploadAsset(
    p.id,
    "view.js",
    Buffer.from(`fetch('${data.reference}').then(r=>r.json())`),
  );
  await a.uploadAsset(p.id, "unused.txt", Buffer.from("unreferenced"));
  n = await a.createNote(p.id, {
    title: "可编辑文件",
    type: "html",
    content:
      '<!doctype html><html><body><h1>分享记录</h1><script src="assets/view.js"></script></body></html>',
    renderConfig: {
      font: "serif",
      accent: "#a34534",
      background: "#fffaf1",
      text: "#322820",
    },
    instructions: "仅使用真实来源",
    format: "保持暖色排版",
  });
});
test.after(async () => {
  await a.close();
  await b.close();
});
test("project and single-file sharing roundtrip preserve source, rules, themes and reachable assets without identities or credentials", async () => {
  for (const kind of ["project", "note"]) {
    const pack = await exportPackage(a, kind, p.id, n.id),
      parsed = await readPackage(pack.bytes);
    assert.equal(parsed.payload.assets.length, kind === "project" ? 3 : 2);
    assert.ok(
      ![...parsed.files.keys()].some((f) =>
        /auth-token|binding|server.lock/.test(f),
      ),
    );
    assert.ok(!pack.bytes.includes(Buffer.from(a.adminToken)));
    const result = await importPackage(b, parsed, { sha256: parsed.sha256 });
    const copy = result.notes[0];
    assert.notEqual(copy.id, n.id);
    assert.notEqual(copy.projectId, p.id);
    assert.equal(copy.content, n.content);
    assert.deepEqual(copy.renderConfig, n.renderConfig);
    assert.equal(copy.instructions, n.instructions);
    assert.equal(copy.format, n.format);
    assert.ok(result.project.instructions.includes(a.workspace.rules));
    const frozen = await b.freeze(copy.projectId, copy.id, 1);
    assert.equal(frozen.assets.length, 2);
  }
});
test("import into an existing project renames collisions and rewrites indirect references, leaving original bytes intact", async () => {
  const target = await b.createProject({ name: "合并目标" });
  const original = await b.uploadAsset(
    target.id,
    "数据 (A).json",
    Buffer.from('{"value":99}'),
  );
  await b.uploadAsset(target.id, "view.js", Buffer.from("// existing"));
  const parsed = await readPackage(
    (await exportPackage(a, "note", p.id, n.id)).bytes,
  );
  const result = await importPackage(b, parsed, {
    sha256: parsed.sha256,
    projectId: target.id,
  });
  assert.equal(result.renamedAssets["view.js"], "view (2).js");
  assert.ok(result.notes[0].content.includes("assets/view%20%282%29.js"));
  assert.equal(
    (await b.assetBytes(target.id, original.id)).toString(),
    '{"value":99}',
  );
  const frozen = await b.freeze(target.id, result.notes[0].id, 1);
  assert.equal(frozen.assets.length, 2);
  assert.ok(
    frozen.assets
      .find((a) => a.name === "view (2).js")
      .data.toString()
      .includes("%282%29.json"),
  );
});
test("template imports carry assets across workspaces, remain editable and roundtrip again", async () => {
  const parsed = await readPackage(
    (await exportPackage(a, "template", "style-signal")).bytes,
  );
  const result = await importPackage(b, parsed, { sha256: parsed.sha256 });
  assert.equal(result.template.builtin, false);
  assert.notEqual(result.template.id, "style-signal");
  assert.deepEqual(
    result.template.renderConfig,
    a.template("style-signal").renderConfig,
  );
  const target = await b.createProject({ name: "模板接收" });
  const copy = await b.createNote(target.id, {
    title: "模板样例",
    templateId: result.template.id,
    useExample: true,
  });
  await b.freeze(target.id, copy.id, 1);
  const again = await readPackage(
    (await exportPackage(b, "template", result.template.id)).bytes,
  );
  assert.equal(again.payload.template.example, parsed.payload.template.example);
  const edited = await b.saveTemplate(
    { expectedRevision: 1, name: "自定义风格" },
    result.template.id,
  );
  assert.deepEqual(edited.assets, result.template.assets);
});
test("preceding template and Note source ZIP layouts remain importable and asset variants preserve existing files", async () => {
  const source = new JSZip();
  source.file("content.md", "# 旧版源文件\n\n数据：assets/model.json");
  source.file("INSTRUCTIONS.md", "旧编写规则");
  source.file("FORMAT.md", "旧格式约定");
  source.file("render.json", "{}");
  source.file("assets/model.json", '{"value":10}');
  source.file(
    "source-manifest.json",
    JSON.stringify({
      type: "pdf",
      revision: 4,
      assets: [{ name: "model.json", sha256: hash('{"value":10}') }],
    }),
  );
  const parsed = await readPackage(
    await source.generateAsync({ type: "nodebuffer" }),
  );
  assert.equal(parsed.legacy, true);
  const imported = await importPackage(b, parsed, {
    sha256: parsed.sha256,
    name: "从旧源码包导入",
  });
  assert.equal(
    imported.notes[0].content,
    "# 旧版源文件\n\n数据：assets/model.json",
  );

  const previous = new JSZip();
  previous.file(
    "template.json",
    JSON.stringify({ name: "旧模板", type: "html" }),
  );
  previous.file(
    "example.html",
    '<html><body><script src="assets/control.js"></script></body></html>',
  );
  previous.file("starter.html", "<html><body><h1>待补齐</h1></body></html>");
  previous.file("INSTRUCTIONS.md", "按规则操作");
  previous.file("FORMAT.md", "独立交付");
  previous.file("render.json", "{}");
  previous.file("assets/control.js", "window.dataPath='assets/model.json';");
  previous.file("assets/model.json", '{"value":12}');
  const legacyTemplate = await readPackage(
    await previous.generateAsync({ type: "nodebuffer" }),
  );
  const { template } = await importPackage(b, legacyTemplate, {
    sha256: legacyTemplate.sha256,
  });
  const pid = imported.project.id;
  const baseline = b.listAssets(pid).find((x) => x.name === "model.json");
  const first = await b.createNote(pid, {
    title: "模板第一次使用",
    templateId: template.id,
    useExample: true,
  });
  const reused = await b.createNote(pid, {
    title: "模板第二次使用",
    templateId: template.id,
    useExample: true,
  });
  assert.equal(first.content, reused.content);
  const assets = (await b.freeze(pid, first.id, 1)).assets;
  const script = assets.find((a) => a.name.endsWith(".js"));
  const renamed = assets.find((a) => a.name.endsWith(".json"));
  assert.notEqual(renamed.name, "model.json");
  assert.ok(script.data.toString().includes(renamed.reference));
  assert.equal(
    (await b.assetBytes(pid, baseline.id)).toString(),
    '{"value":10}',
  );
  assert.equal(b.listAssets(pid).length, 3);
});
test("tampered, oversized, traversal and malformed packages fail before any live data is created", async () => {
  const pack = await exportPackage(a, "note", p.id, n.id),
    count = b.listProjects().length;
  const zip = await JSZip.loadAsync(pack.bytes);
  zip.file("notes/1/document.html", "tampered");
  await assert.rejects(() => readPackage(Buffer.alloc(0)));
  await assert.rejects(
    () => zip.generateAsync({ type: "nodebuffer" }).then(readPackage),
    (e) => e.code === "PACKAGE_HASH",
  );
  const traversal = await JSZip.loadAsync(pack.bytes);
  traversal.file("../escape.txt", "bad");
  await assert.rejects(
    () => traversal.generateAsync({ type: "nodebuffer" }).then(readPackage),
    (e) => e.code === "PACKAGE_PATH",
  );
  const parsed = await readPackage(pack.bytes);
  await assert.rejects(
    () => importPackage(b, parsed, { sha256: "0".repeat(64) }),
    (e) => e.code === "PACKAGE_CHANGED",
  );
  assert.equal(b.listProjects().length, count);
});
test("failed asset/note commit rolls back and startup recovery completes an interrupted import", async () => {
  const target = await b.createProject({ name: "事务目标" }),
    before = b.listAssets(target.id);
  const parsed = await readPackage(
      (await exportPackage(a, "note", p.id, n.id)).bytes,
    ),
    rename = fs.rename;
  fs.rename = async (from, to) => {
    if (
      from.includes(".imports") &&
      to.includes(`/projects/${target.id}/notes/`)
    )
      throw new Error("injected failure");
    return rename(from, to);
  };
  try {
    await assert.rejects(() =>
      importPackage(b, parsed, { sha256: parsed.sha256, projectId: target.id }),
    );
  } finally {
    fs.rename = rename;
  }
  assert.deepEqual(b.listAssets(target.id), before);
  assert.equal(b.listNotes(target.id).length, 0);
  const filename = "orphan.txt",
    asset = {
      id: id("a"),
      projectId: target.id,
      name: filename,
      sha256: hash("orphan"),
    };
  await atomic(path.join(b.pdir(target.id), "assets", filename), "orphan");
  await atomic(path.join(b.pdir(target.id), "assets.json"), [asset]);
  await atomic(path.join(b.dir, "operations", id("import") + ".json"), {
    projectId: target.id,
    noteId: id("n"),
    previousAssets: before,
    addedAssets: [asset],
  });
  const dir = b.dir;
  await b.close();
  b = await new Store(dir).init();
  assert.deepEqual(b.listAssets(target.id), before);
  await assert.rejects(() =>
    fs.access(path.join(b.pdir(target.id), "assets", filename)),
  );
  assert.ok(b.recoveryDiagnostics.some((d) => d.code === "IMPORT_RECOVERED"));
});

test("S06 SVG source follows copies and collisions without exporting similarly named files", async () => {
  const { buildVisual } = await import("../server/core/visual-assets.js");
  const { id: pid } = await a.createProject({ name: "插图资产" });
  const code = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><circle cx="60" cy="40" r="40" fill="{{accent}}"/></svg>',
  );
  const src = await a.uploadAsset(pid, "axis.source.txt", code, {
    origin: "agent",
    license: "原创",
  });
  await a.uploadAsset(pid, "axis.source.txt.csv", Buffer.from("private"));
  await a.uploadAsset(pid, "axis.svg.txt", Buffer.from("private"));
  const science = await a.createNote(pid, { type: "vnote", title: "实验" });
  const result = await buildVisual(a, pid, {
    noteId: science.id,
    expectedRevision: 1,
    expectedContext: a.agentContext(pid, science.id).hash,
    sourceId: src.id,
    sourceHash: src.sha256,
    name: "axis.svg",
  });
  await a.updateNote(pid, science.id, {
    expectedRevision: 1,
    content: "![圆](" + result.reference + ")",
  });
  const pack = await exportPackage(a, "note", pid, science.id);
  const parsed = await readPackage(pack.bytes);
  assert.equal(parsed.payload.assets.length, 2);
  assert.ok(!JSON.stringify(parsed.payload).includes(src.id));
  const target = await b.createProject({ name: "导入图" });
  await b.uploadAsset(target.id, "axis.source.txt", Buffer.from("另一个来源"));
  const loaded = await importPackage(b, parsed, {
    sha256: parsed.sha256,
    projectId: target.id,
  });
  const check = async (store, id, sourceName) => {
    const assets = store.listAssets(id);
    const asset = assets.find((v) => v.name === "axis.svg");
    const source = assets.find((v) => v.name === sourceName);
    assert.equal(source.id, asset.source.id);
    assert.equal(asset.source.reference, source.reference);
    assert.equal(source.sha256, src.sha256);
    assert.equal(asset.build.sha256, result.sha256);
    assert.equal(asset.license, "原创");
    assert.equal(asset.origin, "generated");
    await assert.rejects(store.deleteAsset(id, source.id), {
      code: "ASSET_REFERENCED",
    });
  };
  await check(b, target.id, loaded.renamedAssets[src.name]);
  const copy = await a.copyProject(pid, { name: "完整复制" });
  await check(a, copy.id, src.name);
  const cross = await a.createProject({ name: "文档副本" });
  await a.copyNote(pid, science.id, { projectId: cross.id });
  assert.equal(a.listAssets(cross.id).length, 2);
  await check(a, cross.id, src.name);
});

test("S06 dynamic builds remain editable after a Note import renames the source, model and data", async () => {
  const { buildVisual, previewAsset } =
    await import("../server/core/visual-assets.js");
  const { id: pid } = await a.createProject({ name: "可重建模型" });
  const note = await a.createNote(pid, { type: "vnote", title: "三维关节" });
  const mesh = Buffer.from("v 0 0 0\nv 1 0 0\nv 0 1 1\nf 1 2 3");
  const obj = await a.uploadAsset(pid, "joint.obj", mesh);
  const code = Buffer.from(
    JSON.stringify({
      component: "asset-scene",
      data: { kind: "arm", length: 2, model: obj.reference },
    }),
  );
  const source = await a.uploadAsset(pid, "joint.txt", code);
  const options = {
    noteId: note.id,
    expectedRevision: note.revision,
    expectedContext: a.agentContext(pid, note.id).hash,
    sourceId: source.id,
    sourceHash: source.sha256,
    name: "joint.json",
    kind: "component",
  };
  await assert.rejects(
    buildVisual(a, pid, { ...options, sourceHash: "f".repeat(64) }),
    { code: "ASSET_CHANGED" },
  );
  assert.equal(a.listAssets(pid).length, 2);
  const output = await buildVisual(a, pid, options);
  await a.updateNote(pid, note.id, {
    expectedRevision: note.revision,
    content: [
      "# 三维关节",
      "",
      "\x60\x60\x60component",
      JSON.stringify(output.declaration),
      "\x60\x60\x60",
    ].join("\n"),
  });
  const pack = await exportPackage(a, "note", pid, note.id);
  const parsed = await readPackage(pack.bytes);
  assert.equal(parsed.payload.assets.length, 3);
  const target = await b.createProject({ name: "端点对照" });
  await b.uploadAsset(
    target.id,
    obj.name,
    Buffer.from(mesh.toString().replace("1 0 0", "2 0 0")),
  );
  await b.uploadAsset(target.id, source.name, Buffer.from("unrelated"));
  await b.uploadAsset(target.id, output.name, Buffer.from("{}"));
  const { notes, renamedAssets: names } = await importPackage(b, parsed, {
    projectId: target.id,
    sha256: parsed.sha256,
  });
  const imported = b.note(target.id, notes[0].id);
  const list = b.listAssets(target.id);
  const get = (name) => list.find((r) => r.name === names[name]);
  const src = get(source.name),
    model = get(obj.name),
    data = get(output.name);
  assert.ok(src && model && data);
  assert.ok(imported.content.includes(data.reference));
  assert.equal(data.source.reference, src.reference);
  assert.equal(data.source.sha256, src.sha256);
  assert.equal(data.build.sha256, data.sha256);
  assert.ok((await previewAsset(b, target.id, data.id)).length > 1000);
  const rebuilt = await buildVisual(b, target.id, {
    ...options,
    noteId: imported.id,
    expectedRevision: imported.revision,
    expectedContext: b.agentContext(target.id, imported.id).hash,
    sourceId: src.id,
    sourceHash: src.sha256,
    name: "joint-rebuilt.json",
    previousId: data.id,
  });
  assert.equal(rebuilt.revision, 2);
  assert.equal(rebuilt.sha256, data.sha256);
  assert.equal(
    JSON.parse(await b.assetBytes(target.id, rebuilt.id)).model,
    model.reference,
  );
  await assert.rejects(b.deleteAsset(target.id, model.id), {
    code: "ASSET_REFERENCED",
  });
});
