import fs from "node:fs/promises";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readComponentCatalog } from "../server/component-catalog.js";
import {
  templateFacets,
  templateStyles,
  purposesByStyle,
} from "../shared/library-taxonomy.js";
import { registry } from "../server/authoring.js";
const source = await fs.readFile("reference/index.html"),
  expected = (await fs.readFile("reference/SHA256SUMS", "utf8")).split(" ")[0];
assert.equal(
  crypto.createHash("sha256").update(source).digest("hex"),
  expected,
);
new vm.Script(
  (await fs.readFile("web/reference-ui.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/preview-selection.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/pdf-preview.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/standards.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/app.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/covers.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/template-gallery.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/slide-rehearsal.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/library.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/sharing.js", "utf8")),
);
const walk = async (dir) => {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) await walk(dir + "/" + e.name);
    else if (e.name.endsWith(".js"))
      execFileSync(process.execPath, ["--check", dir + "/" + e.name], {
        stdio: "pipe",
      });
  }
};
for (const dir of ["server", "scripts", "tests"]) await walk(dir);
execFileSync(process.execPath, ["--check", "web/app.js"]);
execFileSync(process.execPath, ["--check", "web/agent-entry.js"]);
const { records: components, families } = await readComponentCatalog();
assert.equal(components.filter((c) => c.group !== "advanced").length, 72);
assert.equal(components.filter((c) => c.group === "advanced").length, 39);
assert.equal(new Set(components.map((c) => c.id)).size, components.length);
assert.equal(families.length, 18);
assert.equal(
  families.filter((family) => family.group === "advanced").length,
  8,
);
assert.equal(registry.version, "2.0.0");
assert.deepEqual(
  new Set(registry.schemas),
  new Set([
    "DocumentModel",
    "DocumentDeclaration",
    "Dataset",
    "DatasetBinding",
    "LayoutHint",
    "DesignOverrides",
    "DesignTokens",
    "ThemeSpec",
    "LayoutSpec",
    "TemplateSpec",
    "ComponentManifest",
    "ComponentInstance",
    "InteractiveScene",
    "GraphicComposition",
    "AssetRef",
    "AssetProvenance",
    "VNoteManifest",
    "VNoteDocument",
    "ValidationReport",
  ]),
);
const covered = new Set(registry.components.flatMap((c) => c.examples));
for (const { id } of components)
  assert.ok(covered.has(id), "Unregistered sample " + id);
const media = { pdf: 0, pptx: 0, html: 0 };
const templateIds = new Set(await fs.readdir("templates"));
const restricted = ["paper-rdt", "paper-pi", "study-robot", "research-briefing", "research-board"];
const publicCatalog = restricted.every((id) => !templateIds.has(id));
if (!publicCatalog) assert.ok(restricted.every((id) => templateIds.has(id)));
const fields = new Map(Object.keys(templateStyles).map((id) => [id, []]));
const studies = JSON.parse(
  await fs.readFile("shared/motion-placements.json", "utf8"),
);
for (const d of templateIds) {
  if (d.startsWith("_")) continue;
  const t = JSON.parse(
    await fs.readFile(`templates/${d}/template.json`, "utf8"),
  );
  assert.equal(t.id, d);
  assert.ok(
    Object.hasOwn(media, t.type) && t.category !== "vnote" && !t.sample,
  );
  const { purpose, visualStyle } = templateFacets(t);
  assert.ok(purposesByStyle[visualStyle]?.includes(purpose), d);
  fields.get(visualStyle).push({ type: t.type, purpose });
  media[t.type]++;
  if (t.category !== "legacy") {
    assert.equal(
      studies[d]?.length ?? 0,
      t.motionExamples?.length ?? 0,
      `Component placements for ${d}`,
    );
    const source = await fs.readFile(
      `templates/${d}/example.${t.type === "html" ? "html" : "md"}`,
      "utf8",
    );
    for (const placement of studies[d] || []) {
      assert.ok(
        source.includes(
          t.type === "html"
            ? `data-motion-component="motion-${placement.scene}"`
            : `assets/motion-${placement.scene}-${d.slice(6)}.svg`,
        ),
        `Missing actual scene ${placement.scene} in ${d}`,
      );
    }
  }
  for (const f of [
    "INSTRUCTIONS.md",
    "FORMAT.md",
    "render.json",
    `starter.${t.type === "html" ? "html" : "md"}`,
    `example.${t.type === "html" ? "html" : "md"}`,
  ])
    await fs.access(`templates/${d}/${f}`);
}
assert.deepEqual(media, publicCatalog ? { pdf: 30, pptx: 21, html: 9 } : { pdf: 33, pptx: 22, html: 10 });
assert.deepEqual(Object.values(templateStyles), [
  "学术",
  "PPTX",
  "海报",
  "商业商务",
  "广告创意",
  "平面设计",
  "建筑空间",
  "产品设计",
  "工程技术",
  "艺术创作",
]);
for (const [id, group] of fields) {
  assert.deepEqual(
    new Set(group.map((t) => t.purpose)),
    new Set(purposesByStyle[id]),
    id,
  );
  if (id === "grid") {
    assert.equal(group.length, publicCatalog ? 15 : 20);
    for (const [key,type] of Object.entries({daily:"pdf",role:"pptx",annual:"pptx",research:"pdf",defense:"pptx",exhibit:"pdf",outreach:"html"})) {
      const uses=group.filter(t=>t.purpose===key);
      assert.ok(uses.length >= (publicCatalog ? 1 : 2) && uses.every(t => t.type === type), key);
    }
  } else if (id === "pptx") {
    assert.equal(group.length,8);
    assert.ok(group.every(t=>t.type==="pptx"));
  } else if (id === "posters") {
    assert.equal(group.length,16);
    assert.ok(group.every(t=>t.type==="pdf"));
  } else
    assert.deepEqual(
      group.map((t) => t.type).sort(),
      ["html", "pdf", "pptx"],
      id,
    );
}
assert.equal(registry.components.length, 25);
assert.equal(Object.keys(registry.foundation).length, 12);
for (const [id, family] of Object.entries(registry.foundation)) {
  assert.ok(registry.components.some((c) => c.id === id));
  assert.ok(family.examples.length >= 2, "Missing cases for " + family.code);
}
const pkg = JSON.parse(await fs.readFile("package.json", "utf8"));
for (const [k, v] of Object.entries({
  ...pkg.dependencies,
  ...pkg.devDependencies,
}))
  assert.match(v, /^\d+\.\d+\.\d+/, k + " must be pinned");
console.log(
  "Syntax, frozen baseline SHA256, 18 expression families, 111 compatible examples, " +
    (media.pdf + media.pptx + media.html) + " templates across 10 fields, " +
    registry.schemas.length +
    " public schemas and exact dependency versions passed.",
);
