import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { templateFacets } from "../shared/library-taxonomy.js";
import { apple, audioModel, rotunda } from "../shared/publication-data.js";
import { fineEndpoint } from "../scripts/foundation/academic/evidence.js";
import { posterCode } from "../server/render/poster-code.js";
import { posterPrints } from "../server/render/poster-editions.js";

test("all published editions identify public sources or actual project inputs, with a separate working draft", async () => {
  const ids = (await fs.readdir("templates", { withFileTypes: true })).filter(
    (d) => d.isDirectory() && !d.name.startsWith("_"),
  );
  const counts = { pdf: 0, pptx: 0, html: 0 },
    posters = new Set();
  for (const { name: id } of ids) {
    const read = (f) => fs.readFile("templates/" + id + "/" + f, "utf8");
    const t = JSON.parse(await read("template.json")),
      ext = t.type === "html" ? "html" : "md";
    assert.equal(t.exampleIsSynthetic, false, id);
    counts[t.type]++;
    const basis = (await read("INSTRUCTIONS.md")).split("## 样例依据");
    assert.equal(basis.length, 2, id);
    const [example, starter] = await Promise.all([
      read("example." + ext),
      read("starter." + ext),
    ]);
    assert.ok(starter.trim().length > 0, id);
    assert.notEqual(starter, example, id);
    assert.doesNotMatch(
      example,
      /试点客户|虚构公司|演练数据|lorem ipsum|example\.com/i,
      id,
    );
    const links = [...basis[1].matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(
      (m) => m[1],
    );
    for (const url of links) {
      const u = new URL(url);
      assert.ok(!u.username && !u.password && u.hostname.includes("."), id);
    }
    if (!links.length) {
      const paths = [
        ...basis[1].matchAll(
          /(?:scripts|web|shared|templates)\/[\w.-]+(?:\/[\w.-]+)*/g,
        ),
      ].map((m) => m[0]);
      assert.ok(paths.length, id);
      for (const path of paths) await fs.access(path);
    }
    if (templateFacets(t).visualStyle === "posters") {
      assert.equal(t.examplePages, 1);
      const url = example.match(/\]\((https:\/\/[^)]+)\)/)?.[1];
      assert.ok(links.includes(url), id);
      assert.ok(posterPrints[id.replace("poster-", "")]?.qr, id);
      posters.add(url);
    }
  }
  const fullCatalog = ids.some(({ name }) => name === "paper-rdt");
  assert.deepEqual(counts, fullCatalog ? { pdf: 33, pptx: 22, html: 10 } : { pdf: 30, pptx: 21, html: 9 });
  assert.equal(posters.size, 16);
});

test("poster QR fallback rejects missing, oversized or credential-bearing addresses", () => {
  for (const href of [
    undefined,
    "https://",
    "https://person@example.org/",
    "https://example.org/" + "x".repeat(250),
    "data:text/plain,example",
  ])
    assert.equal(posterCode(href, [10, 12]), null);
  assert.ok(
    posterCode("https://www.metmuseum.org/art/collection/search/45434", [0, 0]),
  );
});

test("public data keep the reported units and fiscal totals", () => {
  assert.deepEqual(
    apple.map((r) => [
      r.year,
      r.product + r.service,
      r.productGross + r.serviceGross,
    ]),
    [
      [2022, 394328, 170782],
      [2023, 383285, 169148],
      [2024, 391035, 180683],
    ],
  );
  assert.equal(((audioModel.frames * 1000) / 48000).toFixed(3), "2.667");
  assert.equal(rotunda.tiers * rotunda.segments, 140);
});

test("local FineWeb source audit keeps a common evaluation step", async (t) => {
  const source = await fs.readFile("docs/release/fineweb.json", "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (source === null) return t.skip("Local FineWeb audit was not supplied");
  const readback = JSON.parse(source);
  assert.equal(readback.length, 8);
  for (const [task, file, ...values] of fineEndpoint) {
    const row = readback.find((r) => r.file === file + ".json");
    assert.equal(row.task, task);
    assert.deepEqual(row.actual, values);
    assert.ok(
      row.steps.length === 3 &&
        row.steps.every((n) => Math.abs(n - 350.224384) < 1e-6),
    );
  }
});
