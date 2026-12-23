import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { foundation, caseById } from "../server/foundation-catalog.js";
import {
  componentManifests,
  exampleDeclaration,
} from "../server/render/expressions.js";
import {
  compositionMarkup,
  compositionRuntime,
  validateComposition,
} from "../server/render/composition.js";
import { drawingEngine } from "../server/render/drawing.js";
import {
  buildVNote,
  readVNote,
  compositionPolicy,
  vnotePolicy,
} from "../server/render/vnote.js";
import { readLayoutGuide } from "../server/core/layout-guide.js";
import { authoringImport } from "../server/core/authoring-import.js";
import { hash } from "../server/core/utils.js";
import { schemas } from "../server/authoring-schemas.js";

test("Public families, presets, independent cases and previous IDs coexist", async () => {
  const initial = JSON.parse(await fs.readFile("docs/foundation/before.json"));
  assert.equal(foundation.length, 12);
  assert.equal(new Set(foundation.map((f) => f.group)).size, 6);
  assert.equal(
    componentManifests
      .filter((m) => m.kind === "motion")
      .flatMap((m) => m.presets).length,
    35,
  );
  assert.deepEqual(
    new Set(componentManifests.flatMap((m) => m.examples)),
    new Set(initial.components.map((c) => c.id)),
  );
  assert.equal(caseById.size, 56);
  for (const f of foundation) {
    const m = componentManifests.find((m) => m.id === f.id);
    assert.ok(m && f.cases.length >= 2);
    assert.deepEqual(Object.keys(f.media).sort(), [
      "html",
      "pdf",
      "pptx",
      "vnote",
    ]);
    for (const c of f.cases) {
      const d = exampleDeclaration(c.id);
      assert.equal(d.component, m.id);
      assert.ok(m.variants.includes(d.variant), c.id);
      assert.ok(
        m.presets.some((p) => p.id === d.preset),
        c.id,
      );
      if (d.variant === "composition") validateComposition(d.data);
    }
  }
  assert.equal(schemas.GraphicComposition.properties.layers.maxItems, 10);
});
test("Only bounded programs with a visible initial frame can be published", () => {
  const data = exampleDeclaration("case-contours").data;
  const invalid = [
    { layers: [{ type: "curve", x: ["u", "+"], y: [1] }] },
    { layers: [{ type: "curve", x: ["unregistered"], y: [1] }] },
    { layers: [{ type: "field", count: 1800, steps: 60 }] },
    { layers: [{ type: "text", text: "A", opacity: 0 }] },
    { state: { time: 90 } },
    {
      cues: [
        { at: 4, title: "A" },
        { at: 3, title: "B" },
      ],
    },
    { density: 4 },
  ];
  for (const patch of invalid)
    assert.throws(() => validateComposition({ ...data, ...patch }), {
      code: "SCENE_INVALID",
    });
  const markup = () =>
    compositionMarkup(data, { interactive: false, colors: {} });
  assert.equal(markup(), markup());
  assert.match(markup(), /^<svg/);
  assert.doesNotMatch(markup(), /<script|<canvas/);
});
test("Bisection retains the selected half at each cue, even at the endpoints", () => {
  const d = exampleDeclaration("case-bisect").data,
    e = drawingEngine();
  for (const value of [1, 11, 16]) {
    let previous = 0;
    for (const [level, cue] of d.cues.entries()) {
      const { ops } = e.frame(d, { ...e.initial(d), time: cue.at, value });
      const dots = ops.filter((op) => op[0] === "d" && op[3] === 13);
      assert.equal(dots.length - previous, 16 >> level);
      previous = dots.length;
      const original = ops.filter((op) => op[0] === "d" && op[3] === 9)[
        value - 1
      ];
      assert.ok(
        dots
          .slice(-(16 >> level))
          .some((op) => Math.abs(op[1] - original[1]) < 1e-7),
      );
    }
  }
});
test("Previous offline publications remain readable and source survives the authoring round trip", async () => {
  const load = (name) => fs.readFile("qa/" + name + ".vnote");
  // Keep this compatibility check independent of the current gallery selection.
  // Exercise the program runtime alongside a real previous scene document.
  const prior = await load("v2/works/lab");
  const old = await readVNote(prior);
  const plate = compositionMarkup(exampleDeclaration("case-contours").data, {
    interactive: true,
    colors: {},
  });
  const withProgram = await buildVNote({
    input: { note: { id: "offline", title: "场景与动态画面" } },
    html: old.html
      .replace(vnotePolicy, compositionPolicy)
      .replace(
        "</body>",
        () => plate + "<script>" + compositionRuntime + "</script></body>",
      ),
    cover: old.cover,
  });
  for (const [data, version] of [
    [await load("v2/compatibility/runtime-1.0.0"), "1.0.0"],
    [prior, "1.0.1"],
    [withProgram, "1.1.0"],
  ]) {
    const { manifest, html } = await readVNote(data);
    assert.equal(manifest.runtimeVersion, version);
    assert.ok(html.includes("data-vn-scene"));
    assert.equal(
      manifest.capabilities.includes("composition"),
      version === "1.1.0",
    );
  }
  const bytes = await load("v2/works/lab-authoring");
  const restored = await authoringImport(bytes, hash(bytes));
  assert.equal(
    restored.payload.notes[0].content,
    await fs.readFile("qa/v2/works/lab.md", "utf8"),
  );
});

test("Imported samples retain their authoring contract, artwork and editable source", async (t) => {
  const { Store } = await import("../server/core/store.js");
  const { readPackage, importPackage } =
    await import("../server/core/packages.js");
  const root = await fs.mkdtemp("/tmp/vn-edition-read-");
  const store = await new Store(root).init();
  t.after(async () => {
    await store.close();
    await fs.rm(root, { recursive: true, force: true });
  });
  const p = await store.createProject({ name: "出版副本" });
  for (const [id, assetCount] of [
    ["style-clarity", 7],
    ["study-sound", 1],
    ["poster-crane", 1],
    ["deck-stage", 4],
  ]) {
    const template = store.template(id);
    const data = await fs.readFile("qa/foundation/verified/" + id + "-template.zip");
    const pkg = await readPackage(data);
    const { template: copy } = await importPackage(store, pkg, {
      sha256: pkg.sha256,
    });
    assert.equal(copy.builtin, false);
    assert.notEqual(copy.id, id);
    for (const k of [
      "example",
      "starter",
      "instructions",
      "audience",
      "showcase",
      "capabilities",
      "targets",
    ])
      assert.deepEqual(copy[k], template[k], id + " " + k);
    const n = await store.createNote(p.id, {
      title: "复用 " + id,
      templateId: copy.id,
      useExample: true,
    });
    assert.equal(n.content, template.example);
    assert.deepEqual(n.renderConfig, template.renderConfig);
    const current = await store.templateAssetFiles(copy.id);
    assert.equal(current.length, assetCount);
    assert.equal(copy.visualStyle, template.visualStyle);
    assert.equal(copy.purpose, template.purpose);
    const guide = readLayoutGuide(template.format);
    assert.equal(guide.target, template.type);
    assert.deepEqual(readLayoutGuide(copy.format), guide);
    assert.deepEqual(readLayoutGuide(n.format), guide);
    for (const a of current)
      assert.ok(
        store
          .listAssets(p.id)
          .some((b) => b.name === a.name && b.sha256 === hash(a.data)),
      );
  }
});
