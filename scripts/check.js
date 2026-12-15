import fs from "node:fs/promises";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readComponentCatalog } from "../server/component-catalog.js";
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
    (await fs.readFile("web/app.js", "utf8")) +
    "\n" +
    (await fs.readFile("web/covers.js", "utf8")) +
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
    "DesignTokens",
    "ThemeSpec",
    "LayoutSpec",
    "TemplateSpec",
    "ComponentManifest",
    "ComponentInstance",
    "InteractiveScene",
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
let professional = 0,
  labs = 0,
  legacy = 0;
const studies = JSON.parse(
  await fs.readFile("shared/motion-placements.json", "utf8"),
);
for (const d of await fs.readdir("templates")) {
  if (d.startsWith("_")) continue;
  const t = JSON.parse(
    await fs.readFile(`templates/${d}/template.json`, "utf8"),
  );
  if (t.category === "vnote") {
    assert.equal(d, "lab");
    assert.equal(t.type, "html");
    labs++;
  } else if (t.category === "legacy") legacy++;
  else {
    professional++;
    assert.equal(
      studies[d]?.length,
      t.motionExamples?.length,
      `Component placements for ${d}`,
    );
    const source = await fs.readFile(
      `templates/${d}/example.${t.type === "html" && t.category !== "vnote" ? "html" : "md"}`,
      "utf8",
    );
    for (const placement of studies[d]) {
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
    `starter.${t.type === "html" && t.category !== "vnote" ? "html" : "md"}`,
    `example.${t.type === "html" && t.category !== "vnote" ? "html" : "md"}`,
  ])
    await fs.access(`templates/${d}/${f}`);
}
assert.equal(professional, 11);
assert.equal(labs, 1);
assert.equal(legacy, 9);
const pkg = JSON.parse(await fs.readFile("package.json", "utf8"));
for (const [k, v] of Object.entries({
  ...pkg.dependencies,
  ...pkg.devDependencies,
}))
  assert.match(v, /^\d+\.\d+\.\d+/, k + " must be pinned");
console.log(
  "Syntax, frozen baseline SHA256, 18 expression families, 111 compatible examples, 11 professional, 9 compatible and 1 lab templates, 13 public schemas and exact dependency versions passed.",
);
