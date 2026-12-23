import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { harness } from "../tests/harness.js";
import { hash } from "../server/core/utils.js";
const exec = promisify(execFile),
  h = await harness();
const root = "examples/research-studio",
  output = "qa/full-manuscripts";
const manifest = JSON.parse(await fs.readFile(root + "/manifest.json")),
  provenance = JSON.parse(
    await fs.readFile(root + "/manuscript-provenance.json"),
  );
const results = [];
try {
  const project = await h.store.createProject({ name: "Original manuscripts" });
  for (const spec of manifest.notes.filter((n) => n.sourcePages)) {
    const key = spec.id.split("-")[0],
      content = await fs.readFile(root + "/" + spec.source, "utf8"),
      proof = provenance[key];
    assert.ok(
      content.length > (key === "rdt" ? 100000 : 85000),
      "The full body must not regress to an abridgment",
    );
    assert.ok(
      !content.includes("```paper-page"),
      "Body must be semantic Markdown",
    );
    assert.equal(
      (content.match(/^\*\*Figure \d+\./gm) || []).length,
      key === "rdt" ? 10 : 14,
    );
    assert.equal(
      (content.match(/^\*\*Table \d+\./gm) || []).length +
        (content.match(/^```table$/gm) || []).length,
      key === "rdt" ? 13 : 1,
    );
    assert.equal(proof.references, key === "rdt" ? 113 : 60);
    if (key === "rdt") {
      assert.match(content, /Table 7[\s\S]*?\\checkmark/);
      assert.match(content, /Table 7[\s\S]*?\\times/);
    }
    assert.match(
      content,
      key === "rdt" ? /More Results/ : /Evaluation Details/,
    );
    const note = await h.store.createNote(project.id, {
      title: spec.title,
      templateId: spec.id,
      useExample: true,
    });
    assert.equal(note.content, content);
    const receipt = await h.renderer.render(project.id, note.id, {
      expectedRevision: note.revision,
    });
    assert.equal(receipt.assetHashes.length, spec.assets.length);
    const dir = output + "/" + spec.id;
    await fs.mkdir(dir, { recursive: true });
    const bytes = await fs.readFile(path.join(h.dir, receipt.file));
    assert.equal(hash(bytes), receipt.sha256);
    await fs.writeFile(dir + "/document.pdf", bytes);
    await fs.copyFile(
      path.join(h.dir, path.dirname(receipt.file), "rendered.html"),
      dir + "/rendered.html",
    );
    const { stdout } = await exec(
      "/usr/bin/pdftotext",
      ["-layout", dir + "/document.pdf", "-"],
      { maxBuffer: 20e6 },
    );
    await fs.writeFile(dir + "/text.txt", stdout);
    assert.ok(stdout.length > 70000);
    const pages = stdout.split("\f").slice(0, -1);
    assert.ok(
      pages.every((p) => p.trim().length > 20),
      "No accidental blank physical pages",
    );
    for (const old of await fs.readdir(dir))
      if (/^page-\d+\.png$/.test(old)) await fs.rm(dir + "/" + old);
    await exec(
      "/usr/bin/pdftoppm",
      ["-scale-to", "1000", "-png", dir + "/document.pdf", dir + "/page"],
      { maxBuffer: 2e6 },
    );
    const result = {
      id: spec.id,
      status: "passed",
      pages: receipt.pages,
      sourcePages: spec.sourcePages,
      editableCharacters: content.length,
      figures: proof.figures,
      tables: proof.tables,
      references: proof.references,
      assets: receipt.assetHashes.length,
      sha256: receipt.sha256,
      diagnostics: receipt.diagnostics,
    };
    results.push(result);
    console.log(JSON.stringify(result));
  }
  await fs.writeFile(
    output + "/results.json",
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await h.close();
}
