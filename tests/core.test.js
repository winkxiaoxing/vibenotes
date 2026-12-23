import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Store } from "../server/core/store.js";
import { restoreBackup } from "../server/core/backup.js";
import JSZip from "jszip";
import { hash } from "../server/core/utils.js";
const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-core-"));
let store;
test.before(async () => {
  store = await new Store(dir).init();
});
test.after(async () => {
  await store.close();
});
test("empty workspace, published templates, 11 archived IDs and independent specifications", async () => {
  assert.equal(store.listProjects().length, 0);
  const expectedCounts = store.templates.has("paper-rdt") ? [33, 22, 10] : [30, 21, 9];
  assert.deepEqual(["pdf", "pptx", "html"].map(type =>
    [...store.templates.values()].filter(t => t.type === type && t.builtin).length
  ), expectedCounts);
  assert.equal(store.templates.size, expectedCounts.reduce((total, count) => total + count, 0));
  assert.equal(store.archivedTemplates.size, 11);
  for (const id of store.archivedTemplates.keys()) {
    assert.ok(!store.templates.has(id));
    assert.equal(store.template(id).id, id);
  }
  const p = await store.createProject({
    name: "测试项目",
    description: "证据测试",
    instructions: "真实事实",
  });
  const n = await store.createNote(p.id, {
    title: "研究记录",
    templateId: "style-field",
  });
  assert.equal(n.content, store.template("style-field").starter);
  assert.equal(n.isExample, false);
  const updated = await store.updateNote(p.id, n.id, {
    expectedRevision: 1,
    instructions: "独立要求",
  });
  assert.equal(updated.revision, 2);
  assert.notEqual(
    updated.instructions,
    store.template("style-field").instructions,
  );
});
test("concurrent optimistic writes commit once, history restore creates new revision", async () => {
  const p = await store.createProject({ name: "并发项目" }),
    n = await store.createNote(p.id, { title: "并发文档", type: "pdf" });
  const result = await Promise.allSettled(
    Array.from({ length: 8 }, (_, i) =>
      store.updateNote(p.id, n.id, { expectedRevision: 1, content: "# " + i }),
    ),
  );
  assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(
    result.filter((r) => r.reason?.code === "REVISION_CONFLICT").length,
    7,
  );
  assert.equal((await store.history(p.id, n.id)).length, 2);
  const old = await store.historyAt(p.id, n.id, 1),
    restored = await store.restoreHistory(p.id, n.id, {
      expectedRevision: 2,
      revision: 1,
    });
  assert.equal(restored.revision, 3);
  assert.equal(restored.content, old.content);
});
test("Chinese, spaces and parentheses asset paths, indirect dependency protection and recovery", async () => {
  const p = await store.createProject({ name: "共享资产项目" });
  const a = await store.uploadAsset(
    p.id,
    "测试 数据 (A).json",
    Buffer.from('{"value":3}'),
  );
  assert.match(a.reference, /%20/);
  assert.ok(!a.reference.includes("%2520"));
  await assert.rejects(
    () => store.uploadAsset(p.id, a.name, Buffer.from("{}")),
    (e) => e.code === "ASSET_NAME_CONFLICT",
  );
  const css = await store.uploadAsset(
    p.id,
    "data.js",
    Buffer.from(`fetch('${a.reference}')`),
  );
  const n = await store.createNote(p.id, {
    title: "数据视图",
    type: "html",
    content: `<html><body><script src="${css.reference}"></script></body></html>`,
  });
  assert.equal((await store.references(p.id, a.id)).notes.length, 1);
  const unused = await store.uploadAsset(
    p.id,
    "unused.txt",
    Buffer.from("unused asset"),
  );
  const frozen = await store.freeze(p.id, n.id, 1);
  assert.ok(frozen.assets.some((asset) => asset.id === a.id));
  assert.ok(frozen.assets.some((asset) => asset.id === css.id));
  assert.ok(!frozen.assets.some((asset) => asset.id === unused.id));
  await assert.rejects(
    () => store.deleteAsset(p.id, a.id),
    (e) => e.code === "ASSET_REFERENCED",
  );
  await store.updateNote(p.id, n.id, {
    expectedRevision: 1,
    content: "<html><body>无依赖</body></html>",
  });
  await store.deleteAsset(p.id, a.id);
  assert.equal(store.listAssets(p.id).length, 2);
  await store.restoreAsset(p.id, a.id);
  assert.equal((await store.assetBytes(p.id, a.id)).toString(), '{"value":3}');
});
test("cross-project move keeps history and backup, rolls back a failed commit and recovers an interrupted move", async () => {
  const from = await store.createProject({ name: "移动来源" }),
    to = await store.createProject({ name: "移动目标" }),
    note = await store.createNote(from.id, {
      title: "完整移动",
      templateId: "style-field",
      content: "# 可追溯移动",
    });
  const rename = fs.rename;
  fs.rename = async (source, destination) => {
    if (destination === path.join(store.ndir(to.id, note.id), "note.json"))
      throw Object.assign(new Error("injected move commit failure"), {
        code: "EACCES",
      });
    return rename(source, destination);
  };
  try {
    await assert.rejects(() =>
      store.moveNote(from.id, note.id, {
        projectId: to.id,
        expectedRevision: 1,
      }),
    );
  } finally {
    fs.rename = rename;
  }
  assert.equal(store.note(from.id, note.id).revision, 1);
  await fs.access(path.join(store.ndir(from.id, note.id), "note.json"));
  const moved = await store.moveNote(from.id, note.id, {
    projectId: to.id,
    expectedRevision: 1,
  });
  const binding = await store.createBinding({
    projectId: to.id,
    noteId: note.id,
    scope: "read",
  });
  assert.equal(
    store.publicBinding(store.bindings.get(binding.id)).status,
    "pending",
  );
  assert.equal(moved.revision, 2);
  assert.equal(
    (await store.historyAt(to.id, note.id, 1)).content,
    note.content,
  );
  const backup = await store.backup(),
    destination = await fs.mkdtemp(
      path.join(os.tmpdir(), "vibenotes-move-restore-"),
    );
  await restoreBackup(backup, destination);
  const copied = await store.copyNote(to.id, note.id, {
    title: "模板来源保留",
  });
  assert.equal(copied.templateId, note.templateId);
  const interrupted = await store.createNote(from.id, {
    title: "断点恢复",
    type: "pdf",
  });
  const journal = path.join(
    store.dir,
    "operations",
    "move_111111111111111111111111.json",
  );
  await fs.writeFile(
    journal,
    JSON.stringify({ from: from.id, to: to.id, noteId: interrupted.id }),
  );
  await fs.rename(
    store.ndir(from.id, interrupted.id),
    store.ndir(to.id, interrupted.id),
  );
  await store.recoverMoves();
  await fs.access(path.join(store.ndir(from.id, interrupted.id), "note.json"));
  await assert.rejects(() => fs.access(journal));
  await store.updateNote(to.id, note.id, { expectedRevision: 2 }, "delete");
  assert.equal(
    store.publicBinding(store.bindings.get(binding.id)).status,
    "unavailable",
  );
});
test("concurrent binding verification cannot undo a revocation persisted to disk", async () => {
  const project = await store.createProject({ name: "连接撤销并发" }),
    binding = await store.createBinding({
      projectId: project.id,
      scope: "write",
    });
  await Promise.all([
    store.seenBinding(binding.id, "test-client"),
    store.revokeBinding(binding.id),
    store.seenBinding(binding.id, "late-client"),
  ]);
  assert.equal(store.bindings.get(binding.id).status, "revoked");
  const disk = JSON.parse(
    await fs.readFile(
      path.join(store.dir, "bindings", binding.id, "binding.json"),
      "utf8",
    ),
  );
  assert.equal(disk.status, "revoked");
});
test("malicious paths, SVG, signatures, illegal types and immutable fields rejected", async () => {
  const p = await store.createProject({ name: "安全项目" });
  for (const filename of [
    "../x.svg",
    "%252e%252e.svg",
    "CON.txt",
    ".secret",
    "x/y.txt",
  ])
    await assert.rejects(() =>
      store.uploadAsset(p.id, filename, Buffer.from("text")),
    );
  await assert.rejects(
    () =>
      store.uploadAsset(
        p.id,
        "evil.svg",
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        ),
      ),
    (e) => e.code === "SVG_UNSAFE",
  );
  await assert.rejects(
    () => store.uploadAsset(p.id, "fake.png", Buffer.from("plain text")),
    (e) => e.code === "ASSET_SIGNATURE",
  );
  await assert.rejects(
    () => store.createNote(p.id, { title: "非法", type: "mmd" }),
    (e) => e.code === "INVALID_TYPE",
  );
  const n = await store.createNote(p.id, { title: "不可变", type: "pdf" });
  await assert.rejects(
    () => store.updateNote(p.id, n.id, { expectedRevision: 1, type: "html" }),
    (e) => e.code === "UNKNOWN_FIELD",
  );
});
test("asset delete/restore index failures roll back bytes; interrupted transitions recover from the durable index", async () => {
  const project = await store.createProject({ name: "资产转换故障恢复" }),
    asset = await store.uploadAsset(
      project.id,
      "recover.txt",
      Buffer.from("recoverable bytes"),
    ),
    rename = fs.rename,
    index = path.join(store.pdir(project.id), "assets.json");
  fs.rename = async (from, to) => {
    if (to === index)
      throw Object.assign(new Error("injected asset index failure"), {
        code: "EACCES",
      });
    return rename(from, to);
  };
  try {
    await assert.rejects(() => store.deleteAsset(project.id, asset.id));
  } finally {
    fs.rename = rename;
  }
  assert.equal(
    (await store.assetBytes(project.id, asset.id)).toString(),
    "recoverable bytes",
  );
  await store.deleteAsset(project.id, asset.id);
  fs.rename = async (from, to) => {
    if (to === index)
      throw Object.assign(new Error("injected asset restore failure"), {
        code: "EACCES",
      });
    return rename(from, to);
  };
  try {
    await assert.rejects(() => store.restoreAsset(project.id, asset.id));
  } finally {
    fs.rename = rename;
  }
  assert.ok(store.asset(project.id, asset.id, true).deletedAt);
  await store.restoreAsset(project.id, asset.id);
  const trash = path.join(
      store.pdir(project.id),
      "trash",
      "assets",
      asset.id,
      asset.name,
    ),
    journal = path.join(
      store.dir,
      "operations",
      "asset_111111111111111111111111.json",
    );
  await fs.mkdir(path.dirname(trash), { recursive: true });
  await fs.writeFile(
    journal,
    JSON.stringify({
      projectId: project.id,
      assetId: asset.id,
      name: asset.name,
    }),
  );
  await fs.rename(
    path.join(store.pdir(project.id), "assets", asset.name),
    trash,
  );
  await store.recoverAssets();
  assert.equal(
    (await store.assetBytes(project.id, asset.id)).toString(),
    "recoverable bytes",
  );
});
test("archive, duplicate names, restore and restart persist real source, history and assets", async () => {
  const p = await store.createProject({ name: "恢复项目" }),
    n = await store.createNote(p.id, { title: "持久文档", type: "pptx" });
  await store.updateNote(p.id, n.id, {
    expectedRevision: 1,
    content: "# 持久内容",
  });
  await store.updateNote(p.id, n.id, { expectedRevision: 2 }, "delete");
  assert.equal(store.listNotes(p.id).length, 0);
  const r = await store.updateNote(
    p.id,
    n.id,
    { expectedRevision: 3 },
    "restore",
  );
  assert.equal(r.revision, 4);
  await store.close();
  store = await new Store(dir).init();
  assert.equal(store.note(p.id, n.id).content, "# 持久内容");
  assert.equal((await store.history(p.id, n.id)).length, 4);
  assert.ok((await store.backup()).length > 100);
  await assert.rejects(
    () => new Store(dir).init(),
    (e) => e.code === "WORKSPACE_LOCKED",
  );
});
test("backup restores to a new workspace and rejects tampered payloads", async () => {
  const bytes = await store.backup(),
    dest = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-restore-"));
  await restoreBackup(bytes, dest);
  const restored = await new Store(dest).init();
  try {
    assert.equal(restored.listProjects().length, store.listProjects().length);
    assert.equal(restored.adminToken === store.adminToken, false);
  } finally {
    await restored.close();
  }
  const zip = await JSZip.loadAsync(bytes);
  zip.file("workspace.json", '{"schemaVersion":1,"name":"tampered"}');
  const tampered = await zip.generateAsync({ type: "nodebuffer" });
  await assert.rejects(() => restoreBackup(tampered, dest + "-tampered"));
  const crafted = await JSZip.loadAsync(bytes),
    manifest = JSON.parse(
      await crafted.file("backup-manifest.json").async("string"),
    ),
    unsafeTemplate =
      "custom-templates/t_111111111111111111111111/template.json",
    payload = JSON.stringify({ id: "../outside", type: "pdf", builtin: false });
  crafted.file(unsafeTemplate, payload);
  manifest.files[unsafeTemplate] = hash(payload);
  crafted.file("backup-manifest.json", JSON.stringify(manifest));
  const craftedBytes = await crafted.generateAsync({ type: "nodebuffer" });
  await assert.rejects(
    () => restoreBackup(craftedBytes, dest + "-unsafe"),
    (error) => error.code === "INVALID_ID",
  );
  const corruptCRC = Buffer.from(bytes),
    central = corruptCRC.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  corruptCRC.writeUInt32LE(
    (corruptCRC.readUInt32LE(central + 16) ^ 1) >>> 0,
    central + 16,
  );
  await assert.rejects(
    () => restoreBackup(corruptCRC, dest + "-crc"),
    (error) => error.code === "BACKUP_INVALID",
  );
  const overBudget = Buffer.from(bytes);
  overBudget.writeUInt32LE(600 * 1024 * 1024, central + 24);
  await assert.rejects(
    () => restoreBackup(overBudget, dest + "-budget"),
    (error) => error.code === "BACKUP_SIZE",
  );
});
test("a failed atomic note replacement preserves committed data and hides uncommitted history", async () => {
  const p = await store.createProject({ name: "故障注入" }),
    n = await store.createNote(p.id, { title: "原子写入", type: "pdf" }),
    original = fs.rename;
  fs.rename = async (from, to) => {
    if (to.endsWith("note.json")) {
      const e = new Error("injected write failure");
      e.code = "EACCES";
      throw e;
    }
    return original(from, to);
  };
  try {
    await assert.rejects(() =>
      store.updateNote(p.id, n.id, {
        expectedRevision: 1,
        content: "不可提交",
      }),
    );
  } finally {
    fs.rename = original;
  }
  assert.equal(store.note(p.id, n.id).revision, 1);
  assert.equal((await store.history(p.id, n.id)).length, 1);
  const after = await store.updateNote(p.id, n.id, {
    expectedRevision: 1,
    content: "恢复写入",
  });
  assert.equal(after.revision, 2);
  assert.equal(after.content, "恢复写入");
});
test("failed initial writes leave recoverable uncommitted directories and do not prevent restart", async () => {
  const project = await store.createProject({ name: "初次提交失败恢复" }),
    before = store.listNotes(project.id).length,
    rename = fs.rename;
  fs.rename = async (from, to) => {
    if (to.endsWith("note.json"))
      throw Object.assign(new Error("injected first commit failure"), {
        code: "EACCES",
      });
    return rename(from, to);
  };
  try {
    await assert.rejects(() =>
      store.createNote(project.id, { title: "不可提交", type: "pdf" }),
    );
  } finally {
    fs.rename = rename;
  }
  await store.close();
  store = await new Store(dir).init();
  assert.equal(store.listNotes(project.id).length, before);
  assert.ok(
    store.recoveryDiagnostics.some(
      (diagnostic) => diagnostic.code === "UNCOMMITTED_NOTE",
    ),
  );
});
