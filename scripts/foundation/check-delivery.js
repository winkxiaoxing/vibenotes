// Read the delivered ZIPs through Core. Republish a single edited poster.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import JSZip from "jszip";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
import { hash } from "../../server/core/utils.js";
import { importPackage, readPackage } from "../../server/core/packages.js";

const base = "qa/foundation/";
const review = base + "review/";
const pack = (file) =>
  fs.readFile(file).then((bytes) => JSZip.loadAsync(bytes));
const index = JSON.parse(
  await fs.readFile(base + "verified/catalog.json", "utf8"),
);
const expected = new Map(index.map((row) => [row.packageSha256, row]));
const all = await pack(base + "VibeNotes-文档模板.zip");
const posters = await pack(review + "新增海报-8套模板.zip");
const delivered = new Set();
for (const file of all.file(/\.zip$/i)) {
  const parsed = await readPackage(await file.async("nodebuffer"));
  const row = expected.get(parsed.sha256);
  assert.ok(row && !delivered.has(row.id), file.name);
  const draft = parsed.payload.template;
  assert.equal(row.bodySha256, hash(draft.example));
  assert.ok(draft.instructions.includes(row.basis));
  assert.ok(draft.starter.trim() && draft.starter !== draft.example);
  delivered.add(row.id);
}
assert.equal(delivered.size, 65);
assert.equal(delivered.size, index.length);

const h = await harness();
const result = { preflight: delivered.size, imported: [], completed: false };
try {
  const project = await h.store.createProject({ name: "离线模板导入核对" });
  let wave;
  for (const file of posters.file(/\.zip$/i)) {
    const parsed = await readPackage(await file.async("nodebuffer"));
    const row = expected.get(parsed.sha256);
    assert.ok(row && !result.imported.includes(row.id), file.name);
    const { template } = await importPackage(h.store, parsed, {
      sha256: parsed.sha256,
    });
    assert.equal(template.builtin, false);
    const doc = await h.store.createNote(project.id, {
      title: row.name,
      templateId: template.id,
      useExample: true,
    });
    assert.equal(hash(doc.content), row.bodySha256);
    assert.deepEqual(doc.renderConfig, h.store.template(row.id).renderConfig);
    assert.ok(doc.instructions.includes(row.basis));
    if (row.id === "poster-wave") wave = doc;
    result.imported.push(row.id);
  }
  assert.equal(result.imported.length, 8);
  assert.ok(wave);
  const page = await (await getBrowser()).newPage();
  page.setDefaultTimeout(10000);
  await page.goto(h.url + "/?view=templates&item=" + wave.templateId);
  await page.getByRole("button", { name: "资料来源", exact: true }).click();
  const sources = page.locator(".vn-template-sources");
  assert.match(await sources.innerText(), /metmuseum\.org\/art\/collection/);
  assert.equal(await sources.locator("a").count(), 0);
  result.importedSourcesAsText = true;
  await page.close();
  const request = async (path, token, method = "GET", body) => {
    const r = await fetch(h.url + path, {
      method,
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
    assert.ok(r.ok, path + " HTTP " + r.status);
    return path.endsWith("/file")
      ? Buffer.from(await r.arrayBuffer())
      : r.json();
  };
  const { href } = await request(
    "/api/agent-links",
    h.store.adminToken,
    "POST",
    {
      projectId: project.id,
      noteId: wave.id,
      scope: "write",
      hours: 1,
    },
  );
  const [path, token] = href.split("#");
  const { note, endpoints } = await request(path, token);
  const newLink = "https://www.metmuseum.org/hubs/open-access";
  const content = note.content
    .replace("扫码看大都会艺术博物馆藏品。", "扫码了解博物馆的开放获取计划。")
    .replace("https://www.metmuseum.org/art/collection/search/45434", newLink);
  const saved = await request(endpoints.note, token, "PATCH", {
    content,
    expectedRevision: note.revision,
    expectedContext: note.context.hash,
  });
  assert.equal(saved.revision, 2);
  const version = {
    expectedRevision: saved.revision,
    expectedContext: saved.context.hash,
  };
  assert.equal(
    (await request(endpoints.note + "/validate", token, "POST", version)).valid,
    true,
  );
  const output = await request(
    endpoints.note + "/render",
    token,
    "POST",
    version,
  );
  assert.equal(output.pages, 1);
  assert.equal(output.revision, saved.revision);
  const pdf = await request("/api/exports/" + output.id + "/file", token);
  assert.equal(hash(pdf), output.sha256);
  const dest = review + "edited-wave";
  await fs.writeFile(dest + ".pdf", pdf);
  const run = promisify(execFile);
  const { stdout } = await run("/usr/bin/pdfinfo", ["-url", dest + ".pdf"]);
  assert.ok(
    stdout.includes(newLink) && !stdout.includes("/collection/search/45434"),
  );
  await run("/usr/bin/pdftoppm", [
    "-singlefile",
    "-scale-to",
    "1800",
    "-png",
    dest + ".pdf",
    dest,
  ]);
  Object.assign(result, {
    completed: true,
    revision: saved.revision,
    pages: output.pages,
    href: newLink,
    sha256: output.sha256,
  });
  await fs.writeFile(
    review + "delivery.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
