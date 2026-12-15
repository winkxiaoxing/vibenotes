import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { hash } from "../server/core/utils.js";

const h = await harness(),
  results = [];
try {
  const project = await h.store.createProject({ name: "字体子集实际产物对照" });
  for (const theme of ["signal", "observatory", "kinetic", "folio"]) {
    const note = await h.store.createNote(project.id, {
      title: "字体对照 · " + theme,
      templateId: "style-" + theme,
      useExample: true,
    });
    const variants = {},
      texts = {};
    let revision = note.revision;
    for (const fonts of ["full", "subset"]) {
      const saved = await h.store.updateNote(project.id, note.id, {
        expectedRevision: revision,
        renderConfig: {
          ...note.renderConfig,
          html: { ...note.renderConfig.html, fonts },
        },
      });
      revision = saved.revision;
      const receipt = await h.renderer.render(project.id, note.id, {
        expectedRevision: revision,
      });
      const bytes = await fs.readFile(h.dir + "/" + receipt.file);
      variants[fonts] = {
        bytes: bytes.length,
        sha256: hash(bytes),
        pages: receipt.pages,
        engine: receipt.engine.sourceHash,
      };
      const page = await (await getBrowser()).newPage();
      try {
        await page.setContent(bytes.toString("utf8"));
        await page.evaluate(async () => {
          await document.fonts.ready;
          await window.__VIBENOTES_READY__;
        });
        texts[fonts] = await page.locator("body").innerText();
      } finally {
        await page.close();
      }
    }
    assert.equal(variants.full.pages, variants.subset.pages);
    assert.equal(
      texts.full,
      texts.subset,
      "font optimization must preserve document text",
    );
    assert.ok(variants.subset.bytes < variants.full.bytes);
    const result = {
      theme,
      ...variants,
      textUnchanged: true,
      textSha256: hash(texts.subset),
      reductionPercent: +(
        100 *
        (1 - variants.subset.bytes / variants.full.bytes)
      ).toFixed(2),
    };
    results.push(result);
    console.log(JSON.stringify(result));
  }
  await fs.mkdir("qa/performance", { recursive: true });
  await fs.writeFile(
    "qa/performance/html-fonts.json",
    JSON.stringify(
      {
        capturedAt: new Date().toISOString(),
        method:
          "Same complete template content and engine; actual offline HTML rendered with full and subset fonts. Visible text and chapter counts must match. Temporary outputs are hashed before removal.",
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await h.close();
}
