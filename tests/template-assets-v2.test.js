import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Store } from "../server/core/store.js";
import { atomic, encoded, hash, id } from "../server/core/utils.js";

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vn-template-assets-")),
    store = await new Store(dir).init(),
    project = await store.createProject({ name: "模板资源" }),
    note = await store.createNote(project.id, {
      title: "已有内容",
      content: "# 原文\n\n保留 assets/data.json 的原始内容。",
      instructions: "保留当前任务说明。",
    });
  t.after(async () => {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  async function template(files, format = "参考 assets/view.txt") {
    const value = await store.saveTemplate({
      name: "含资源的专业模板",
      type: "pdf",
      starter: "# 新正文\n\nassets/example.json",
      example: "# 示例\n\nassets/example.json",
      instructions: "新任务说明仅引用 assets/task.json",
      format,
    });
    value.assets = [];
    for (const [filename, source] of Object.entries(files)) {
      const data = Buffer.from(source);
      await atomic(
        path.join(dir, "custom-templates", value.id, "assets", filename),
        data,
      );
      value.assets.push({
        name: filename,
        sha256: hash(data),
        bytes: data.length,
      });
    }
    await atomic(
      path.join(dir, "custom-templates", value.id, "template.json"),
      value,
    );
    store.templates.set(value.id, value);
    return value;
  }
  return { dir, store, project, note, template };
}

test("template adoption installs only new guidance dependencies, remaps collisions and preserves old content/history", async (t) => {
  const { store, project: p, note: n, template } = await fixture(t),
    original = await store.uploadAsset(
      p.id,
      "data.json",
      Buffer.from('{"value":99}'),
    ),
    oldView = await store.uploadAsset(
      p.id,
      "view.txt",
      Buffer.from("original view"),
    ),
    target = await template({
      "view.txt": "Read assets/data.json",
      "data.json": '{"value":42}',
      "example.json": '{"example":true}',
      "task.json": '{"task":true}',
    }),
    before = await store.templatePlan(p.id, n.id, target.id);
  assert.equal(before.assetChanges.length, 2);
  assert.ok(before.assetChanges.every((a) => a.action === "rename"));
  const changed = await store.applyTemplate(p.id, n.id, {
    expectedRevision: n.revision,
    templateId: target.id,
    digest: before.digest,
  });
  assert.equal(changed.content, n.content);
  assert.equal(changed.instructions, n.instructions);
  assert.equal(changed.revision, n.revision + 1);
  assert.match(
    changed.format,
    new RegExp(encoded(before.renamedAssets["view.txt"])),
  );
  assert.deepEqual(
    store
      .listAssets(p.id)
      .map((a) => a.name)
      .sort(),
    ["data.json", "view.txt", ...Object.values(before.renamedAssets)].sort(),
  );
  assert.equal(
    (await store.assetBytes(p.id, original.id)).toString(),
    '{"value":99}',
  );
  assert.equal(
    (await store.assetBytes(p.id, oldView.id)).toString(),
    "original view",
  );
  const view = store
    .listAssets(p.id)
    .find((a) => a.name === before.renamedAssets["view.txt"]);
  assert.equal(
    (await store.assetBytes(p.id, view.id)).toString(),
    "Read assets/" + encoded(before.renamedAssets["data.json"]),
  );
  assert.deepEqual(await store.historyAt(p.id, n.id, 1), n);
  const restored = await store.restoreHistory(p.id, n.id, {
    expectedRevision: changed.revision,
    revision: n.revision,
  });
  assert.equal(restored.content, n.content);
  assert.equal(restored.format, n.format);
  assert.equal(store.listAssets(p.id).length, 4);
});

test("template asset preview reuses verified identical bytes and ignores filename prefixes", async (t) => {
  const { store, project: p, note: n, template } = await fixture(t),
    bytes = Buffer.from('{"value":42}'),
    existing = await store.uploadAsset(p.id, "数据 A.json", bytes),
    target = await template(
      {
        "数据 A.json": bytes.toString(),
        "数据 A.jsonx": "{}",
      },
      "使用 assets/" + encoded("数据 A.json"),
    ),
    plan = await store.templatePlan(p.id, n.id, target.id);
  assert.deepEqual(plan.assetChanges, [
    {
      source: existing.reference,
      target: existing.reference,
      action: "reuse",
      sha256: hash(bytes),
      bytes: bytes.length,
    },
  ]);
  await store.applyTemplate(p.id, n.id, {
    expectedRevision: 1,
    templateId: target.id,
    digest: plan.digest,
  });
  assert.equal(store.listAssets(p.id).length, 1);
});

test("resource changes invalidate the template digest before any Note or asset writes", async (t) => {
  const { store, project: p, note: n, template } = await fixture(t),
    target = await template(
      { "data.json": '{"value":42}' },
      "使用 assets/data.json",
    ),
    plan = await store.templatePlan(p.id, n.id, target.id);
  await store.uploadAsset(p.id, "data.json", Buffer.from('{"value":99}'));
  await assert.rejects(
    store.applyTemplate(p.id, n.id, {
      expectedRevision: 1,
      templateId: target.id,
      digest: plan.digest,
    }),
    { code: "TEMPLATE_CONFLICT" },
  );
  assert.deepEqual(store.note(p.id, n.id), n);
  assert.equal(store.listAssets(p.id).length, 1);
  const next = await store.templatePlan(p.id, n.id, target.id);
  assert.notEqual(next.digest, plan.digest);
  await store.saveTemplate(
    { expectedRevision: 1, format: "改为普通规范" },
    target.id,
  );
  await assert.rejects(
    store.applyTemplate(p.id, n.id, {
      expectedRevision: 1,
      templateId: target.id,
      digest: next.digest,
    }),
    { code: "TEMPLATE_CONFLICT" },
  );
});

for (const phase of ["asset", "note"]) {
  test(`failed ${phase} commit removes new resources and future history without changing existing assets`, async (t) => {
    const { dir, store, project: p, note: n, template } = await fixture(t),
      original = await store.uploadAsset(
        p.id,
        "data.json",
        Buffer.from('{"value":99}'),
      ),
      beforeAssets = store.listAssets(p.id, true),
      target = await template(
        { "data.json": '{"value":42}' },
        "使用 assets/data.json",
      ),
      plan = await store.templatePlan(p.id, n.id, target.id),
      install = store.uploadAssetLocked.bind(store),
      commit = store.commit.bind(store);
    if (phase === "asset")
      store.uploadAssetLocked = async (...args) => {
        await install(...args);
        throw new Error("injected asset failure");
      };
    else
      store.commit = async (next) => {
        await atomic(
          path.join(store.ndir(p.id, n.id), "history", next.revision + ".json"),
          next,
        );
        throw new Error("injected note failure");
      };
    await assert.rejects(
      store.applyTemplate(p.id, n.id, {
        expectedRevision: 1,
        templateId: target.id,
        digest: plan.digest,
      }),
      /injected/,
    );
    store.uploadAssetLocked = install;
    store.commit = commit;
    assert.deepEqual(store.note(p.id, n.id), n);
    assert.deepEqual(store.listAssets(p.id, true), beforeAssets);
    assert.deepEqual(
      JSON.parse(await fs.readFile(path.join(store.pdir(p.id), "assets.json"))),
      beforeAssets,
    );
    assert.deepEqual(await fs.readdir(path.join(store.pdir(p.id), "assets")), [
      original.name,
    ]);
    assert.deepEqual(
      await fs.readdir(path.join(store.ndir(p.id, n.id), "history")),
      ["1.json"],
    );
    assert.deepEqual(await fs.readdir(path.join(dir, "operations")), []);
    assert.equal(
      (await store.templatePlan(p.id, n.id, target.id)).digest,
      plan.digest,
    );
  });
}

test("startup recovers interrupted template resource installation", async (t) => {
  const { dir, store, project: p, note: n } = await fixture(t),
    previousAssets = store.listAssets(p.id, true);
  await store.uploadAsset(p.id, "interrupted.json", Buffer.from("{}"));
  await atomic(path.join(store.ndir(p.id, n.id), "history", "2.json"), {
    ...n,
    revision: 2,
  });
  await atomic(path.join(dir, "operations", id("template") + ".json"), {
    projectId: p.id,
    noteId: n.id,
    revision: 2,
    previousAssets,
    added: ["interrupted.json"],
  });
  await store.close();
  const reopened = await new Store(dir).init();
  assert.deepEqual(reopened.note(p.id, n.id), n);
  assert.deepEqual(reopened.listAssets(p.id, true), previousAssets);
  await assert.rejects(
    fs.access(path.join(store.pdir(p.id), "assets", "interrupted.json")),
    { code: "ENOENT" },
  );
  await assert.rejects(
    fs.access(path.join(store.ndir(p.id, n.id), "history", "2.json")),
    { code: "ENOENT" },
  );
  await reopened.close();
});

test("a failed rollback retains its recovery journal and can be retried", async (t) => {
  const { dir, store, project: p, note: n, template } = await fixture(t),
    target = await template({ "data.json": "{}" }, "使用 assets/data.json"),
    plan = await store.templatePlan(p.id, n.id, target.id),
    commit = store.commit.bind(store),
    recover = store.recoverTemplateChange.bind(store);
  store.commit = async () => {
    throw new Error("injected commit failure");
  };
  store.recoverTemplateChange = async () => {
    throw new Error("injected rollback failure");
  };
  await assert.rejects(
    store.applyTemplate(p.id, n.id, {
      expectedRevision: 1,
      templateId: target.id,
      digest: plan.digest,
    }),
    { code: "TEMPLATE_ROLLBACK_FAILED" },
  );
  assert.equal((await fs.readdir(path.join(dir, "operations"))).length, 1);
  await assert.rejects(
    store.uploadAsset(p.id, "later.json", Buffer.from("{}")),
    {
      code: "TEMPLATE_RECOVERY_REQUIRED",
    },
  );
  store.commit = commit;
  store.recoverTemplateChange = recover;
  await store.recoverTemplateChanges();
  assert.deepEqual(store.note(p.id, n.id), n);
  assert.deepEqual(store.listAssets(p.id), []);
  assert.deepEqual(await fs.readdir(path.join(dir, "operations")), []);
});

test("a durable Note commit keeps its resources when completion reports an error", async (t) => {
  const { store, project: p, note: n, template } = await fixture(t),
    target = await template({ "data.json": "{}" }, "使用 assets/data.json"),
    plan = await store.templatePlan(p.id, n.id, target.id),
    commit = store.commit.bind(store);
  store.commit = async (next) => {
    await commit(next);
    throw new Error("injected post-commit failure");
  };
  await assert.rejects(
    store.applyTemplate(p.id, n.id, {
      expectedRevision: 1,
      templateId: target.id,
      digest: plan.digest,
    }),
    /post-commit/,
  );
  assert.equal(store.note(p.id, n.id).revision, 2);
  assert.equal(store.listAssets(p.id).length, 1);
  const asset = store.listAssets(p.id)[0];
  assert.equal((await store.assetBytes(p.id, asset.id)).toString(), "{}");
});
