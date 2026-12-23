// Import every released ZIP into an isolated store, compare the editable
// sources and generate an uncached library preview from the imported copy.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../../../tests/harness.js";
import { hash } from "../../../server/core/utils.js";
import { readLayoutGuide } from "../../../server/core/layout-guide.js";
import { importPackage, readPackage } from "../../../server/core/packages.js";
import { issues } from "./reading-list.js";

const qa = "qa/foundation/";

const h = await harness({ hidden: true });
const report = [],
  errors = [];
try {
  const p = await h.store.createProject({ name: "学术模板离线导入校验" });
  assert.equal(issues.length, 20);
  // Test reference-heavy articles first. They require reading order across columns.
  const order = [...issues].sort(
    ([a], [b]) =>
      Number(b.startsWith("paper-")) - Number(a.startsWith("paper-")),
  );
  for (const [id] of order) {
    try {
      const source = h.store.template(id);
      const bytes = await fs.readFile(
        qa + "verified/" + id + "-template.zip",
      );
      const input = await readPackage(bytes);
      const { template: copy } = await importPackage(h.store, input, {
        sha256: input.sha256,
      });
      assert.ok(!copy.builtin && copy.id !== source.id);
      for (const key of [
        "example",
        "starter",
        "instructions",
        "renderConfig",
        "visualStyle",
        "purpose",
        "type",
      ]) {
        assert.deepEqual(copy[key], source[key], id + " " + key);
      }
      assert.deepEqual(
        readLayoutGuide(copy.format),
        readLayoutGuide(source.format),
        id,
      );
      const n = await h.store.createNote(p.id, {
        title: "校验 " + id,
        templateId: copy.id,
        useExample: true,
      });
      assert.equal(n.content, source.example, id + " content");
      assert.deepEqual(n.renderConfig, source.renderConfig);
      const files = await h.store.templateAssetFiles(copy.id, copy.example);
      const local = h.store.listAssets(p.id);
      for (const f of files) {
        assert.ok(
          local.some((a) => a.name === f.name && a.sha256 === hash(f.data)),
          id + " missing " + f.name,
        );
      }
      const result = await h.app.locals.library(
        "templates",
        copy.id,
        source.type,
        false,
      );
      assert.equal(result.previewStatus, "ready");
      assert.equal(result.pages, source.examplePages);
      assert.ok(!result.diagnostics.some((d) => d.severity === "error"));
      const continuations = await fs
        .readFile(result.dir + "/text-continuations.txt", "utf8")
        .catch(() => "");
      if (id === "paper-rdt" || id === "paper-pi")
        assert.ok(continuations.length > 500);
      report.push({
        id,
        pages: result.pages,
        assets: files.length,
        sha256: hash(bytes),
        source: hash(n.content),
        continuations: continuations.length,
        status: "passed",
      });
      console.log(id, result.pages, files.length, continuations.length);
    } catch (e) {
      console.error(
        id,
        e.code,
        e.message.slice(0, 210),
        JSON.stringify(e.details || {}).slice(0, 180),
      );
      errors.push(id);
    }
  }
} finally {
  await h.close();
}
assert.deepEqual(errors, []);
assert.equal(report.length, 20);
await fs.writeFile(
  qa + "academic/imports.json",
  JSON.stringify(report, null, 2) + "\n",
);
