// Verify both paths used by a reader. First inspect the published deck,
// then reimport the portable template and render a new, independent draft.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { harness } from "../../../tests/harness.js";
import { hash } from "../../../server/core/utils.js";
import { readLayoutGuide } from "../../../server/core/layout-guide.js";
import { importPackage, readPackage } from "../../../server/core/packages.js";
import { folioLayouts, folioMasters } from "../../../shared/folio-layouts.js";
import {
  templateFacets,
  purposesByStyle,
} from "../../../shared/library-taxonomy.js";
import { auditCharts } from "../academic/check-charts.js";
import { auditText } from "../academic/check-type.js";
import lettering from "../../../vendor/lettering/manifest.json" with { type: "json" };

const root = "qa/foundation/";
const out = root + "folios";
await fs.mkdir(out, { recursive: true });

async function inspect(prefix, preview, layout, guide) {
  const pptx = await fs.readFile(prefix + ".pptx");
  const deck = await JSZip.loadAsync(pptx, { checkCRC32: true });
  const { slides, roles, effects } = JSON.parse(await fs.readFile(layout));
  const seq = guide.pages.map((p) => p.layout);
  assert.equal(slides, 10);
  assert.deepEqual(
    roles.map((r) => r.layout),
    seq,
  );
  assert.equal(effects.length, 10);
  const chartStats = await auditCharts(deck, prefix);
  assert.equal(chartStats.charts, 2);
  const textStats = await auditText(preview, deck, slides);
  const { hand } = folioMasters[guide.master];
  if (hand) {
    const face = lettering.find((f) => f.family === hand);
    const font = deck.file("ppt/fonts/" + face.file);
    assert.ok(font, hand + " is missing");
    assert.equal(hash(await font.async("nodebuffer")), face.sha256);
  }
  let tables = 0,
    photos = 0,
    steps = 0;
  for (const [i, p] of guide.pages.entries()) {
    const xml = await deck
      .file("ppt/slides/slide" + (i + 1) + ".xml")
      .async("string");
    const n = (pattern) => Array.from(xml.matchAll(pattern)).length;
    const where = prefix + " p." + (i + 1) + " " + p.layout;
    assert.ok(n(/<a:t>/g) > 1, where + " editable text");
    assert.equal(
      n(/<a:tbl>/g),
      p.evidence === "table" ? 1 : 0,
      where + " native table",
    );
    assert.equal(
      n(/<c:chart /g),
      p.evidence === "chart" ? 1 : 0,
      where + " native chart",
    );
    assert.ok(n(/<p:pic>/g) >= p.images, where + " photos");
    assert.equal(
      effects[i].transition,
      p.motion.split("+")[0],
      where + " transition",
    );
    assert.ok(effects[i].objects.length > 0, where + " native motion");
    assert.ok(
      deck.file("ppt/notesSlides/notesSlide" + (i + 1) + ".xml"),
      where + " notes",
    );
    photos += n(/<p:pic>/g);
    tables += n(/<a:tbl>/g);
    steps += effects[i].steps;
  }
  assert.ok(tables >= 1);
  return {
    slides,
    layouts: seq,
    tables,
    photos,
    steps,
    ...chartStats,
    ...textStats,
    sha256: hash(pptx),
  };
}
const h = await harness({ hidden: true });
const records = [],
  fail = [],
  used = new Set(),
  images = new Set();
try {
  const p = await h.store.createProject({
    name: "PPTX 样例和新建工作稿的离线校验",
  });
  const originals = [...h.store.templates.values()].filter(
    (t) => t.builtin && templateFacets(t).visualStyle === "pptx",
  );
  assert.equal(originals.length, 8);
  const facets = originals.map((t) => templateFacets(t).purpose);
  for (const purpose of purposesByStyle.pptx)
    assert.equal(facets.filter((f) => f === purpose).length, 2, purpose);
  for (const original of originals) {
    const id = original.id;
    try {
      assert.equal(original.type, "pptx");
      const prefix = root + "verified/" + id;
      const bytes = await fs.readFile(prefix + "-template.zip");
      const pkg = await readPackage(bytes);
      const { template: copy } = await importPackage(h.store, pkg, {
        sha256: pkg.sha256,
      });
      assert.ok(!copy.builtin && copy.id !== id);
      for (const key of [
        "example",
        "starter",
        "type",
        "instructions",
        "visualStyle",
        "purpose",
        "renderConfig",
        "capabilities",
      ])
        assert.deepEqual(copy[key], original[key], id + " " + key);
      const guide = readLayoutGuide(copy.format);
      assert.deepEqual(guide, readLayoutGuide(original.format));
      assert.equal(guide.pages.length, 10);
      for (const page of guide.pages) {
        assert.equal(page.role, folioLayouts[page.layout].role);
        assert.ok(!used.has(page.layout), page.layout);
        used.add(page.layout);
      }
      const report = JSON.parse(await fs.readFile(prefix + ".report.json"));
      const checkReport = (info) => {
        assert.equal(info.pages, 10);
        const issues = info.diagnostics.filter(
          (d) =>
            d.severity === "error" || /OVERFLOW|REFLOW|FALLBACK/.test(d.code),
        );
        assert.deepEqual(issues, []);
      };
      checkReport(report);
      const example = await inspect(
        prefix,
        prefix + "-preview.pdf",
        prefix + ".layout.json",
        guide,
      );
      const note = await h.store.createNote(p.id, {
        templateId: copy.id,
        title: original.name + "  工作稿",
      });
      assert.equal(note.content, original.starter);
      assert.notEqual(note.content, original.example);
      assert.deepEqual(note.renderConfig, original.renderConfig);
      const files = await h.store.templateAssetFiles(copy.id, note.content);
      assert.equal(files.length, 4);
      const assets = h.store.listAssets(p.id);
      for (const file of files) {
        const digest = hash(file.data);
        assert.ok(
          assets.some((a) => a.sha256 === digest && a.name === file.name),
        );
        assert.ok(
          report.assets.some(
            (a) => a.sha256 === digest && a.name === file.name,
          ),
        );
        images.add(digest);
      }
      const receipt = await h.renderer.render(p.id, note.id, {
        expectedRevision: note.revision,
      });
      assert.equal(receipt.previewStatus, "ready");
      checkReport(receipt);
      const dir = path.join(h.dir, "exports", receipt.id);
      const draft = await inspect(
        path.join(dir, "document"),
        path.join(dir, "preview/document.pdf"),
        path.join(dir, "layout.json"),
        guide,
      );
      assert.deepEqual(draft.layouts, example.layouts);
      assert.notEqual(draft.sha256, example.sha256);
      records.push({
        id,
        master: guide.master,
        package: hash(bytes),
        assets: files.length,
        example,
        draft,
      });
      console.log(
        id,
        example.slides,
        draft.slides,
        example.charts,
        example.tables,
        "passed",
      );
    } catch (e) {
      console.error(
        id,
        e.code,
        e.message.slice(0, 380),
        e.details?.page,
        e.stack?.split("\n").find((l) => l.includes("folios/check.js")),
      );
      fail.push(id);
    }
  }
} finally {
  await h.close();
}
assert.deepEqual(fail, []);
assert.equal(images.size, 32);
assert.equal(used.size, 80);
await fs.writeFile(
  out + "/checks.json",
  JSON.stringify(records, null, 2) + "\n",
);
