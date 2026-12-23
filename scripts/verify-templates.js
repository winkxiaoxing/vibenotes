import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { harness } from "../tests/harness.js";
import assert from "node:assert/strict";
import { getBrowser } from "../server/render/browser.js";
import { hash } from "../server/core/utils.js";
import { parseHTML } from "linkedom";
import JSZip from "jszip";
const exec = promisify(execFile),
  h = await harness(),
  results = [],
  compatibility = [],
  placements = JSON.parse(
    await fs.readFile("shared/motion-placements.json", "utf8"),
  ),
  motionChecks = [];
await fs.mkdir("qa/templates", { recursive: true });
async function verifyPlacement(template, artifact, dir) {
  assert.equal(
    artifact.pages,
    template.examplePages,
    `${template.id} retains its design page count`,
  );
  if (template.category === "vnote") {
    const page = await (await getBrowser()).newPage();
    try {
      await page.setContent(
        await fs.readFile(path.join(dir, artifact.file), "utf8"),
      );
      if(template.id==="atlas"){
        assert.equal(await page.locator("[data-vn-program]").count(),9);
        await page.locator("[data-vn-program] canvas").first().waitFor();
        return;
      }
      assert.equal(await page.locator("[data-vn-program]").count(),1);
      assert.equal(await page.locator("[data-vn-scene]").count(), 2);
      assert.equal(
        await page
          .locator("[data-vn-scene=vector]")
          .first()
          .evaluate((el) => el.sceneController.snapshot().magnitude),
        5,
      );
    } finally {
      await page.close();
    }
    return;
  }
  if (template.type === "html") {
    const page = await (
      await getBrowser()
    ).newPage({ viewport: { width: 1200, height: 900 } });
    try {
      await page.setContent(
        await fs.readFile(path.join(dir, artifact.file), "utf8"),
      );
      await page.evaluate(() => window.__VIBENOTES_READY__);
      const chapters = await page
        .locator("[data-vn-page]")
        .evaluateAll((all) =>
          all.map((section) => section.textContent.trim().length),
        );
      assert.equal(chapters.length, artifact.pages);
      chapters.forEach((words, i) =>
        assert.ok(
          words >= 80,
          `${template.id}: chapter ${i + 1} needs content`,
        ),
      );
      for (const study of placements[template.id]||[]) {
        const figure = page.locator(
          `[data-vn-page="${study.section}"] [data-motion-component="motion-${study.scene}"]`,
        );
        await figure.locator("svg [data-vn-motion-frame]").waitFor();
        const actual = figure.locator("svg [data-vn-motion-frame]"),
          initial = await actual.innerHTML(),
          range = figure.getByRole("slider");
        await range.fill(await range.getAttribute("max"));
        assert.notEqual(
          await actual.innerHTML(),
          initial,
          `${template.id}: ${study.scene} reacts to input`,
        );
        await figure.getByRole("button", { name: "复位", exact: true }).click();
        assert.equal(
          await figure.locator(".vn-motion").getAttribute("data-time"),
          "0.0",
        );
        await figure.getByRole("button", { name: "播放", exact: true }).click();
        await page.waitForFunction(
          (scene) =>
            Number(
              document.querySelector(
                `[data-motion-component="motion-${scene}"] .vn-motion`,
              )?.dataset.time,
            ) > 0.1,
          study.scene,
        );
        await figure.getByRole("button", { name: "暂停", exact: true }).click();
        const file = path.join(dir, `motion-${study.scene}.png`);
        await figure.screenshot({ path: file });
        motionChecks.push({
          template: template.id,
          scene: study.scene,
          section: study.section,
          format: "html",
          status: "passed",
          evidence: file,
          artifactSha256: hash(
            await fs.readFile(path.join(dir, artifact.file)),
          ),
        });
      }
    } finally {
      await page.close();
    }
    return;
  }
  const { stdout } = await exec("/usr/bin/pdftotext", [
    path.join(dir, artifact.preview),
    "-",
  ]);
  const pages = stdout.split("\f").slice(0, -1);
  assert.equal(pages.length, artifact.pages);
  pages.forEach((page, i) =>
    assert.ok(
      page.trim().length >= 65,
      `${template.id}: page ${i + 1} needs body content`,
    ),
  );
  for (const study of placements[template.id]||[]) {
    const reference = `assets/motion-${study.scene}-${template.id.slice(6)}.svg`,
      digest = hash(await fs.readFile("templates/_" + reference));
    assert.deepEqual(
      artifact.assetHashes?.find((a) => a.reference === reference),
      { reference, sha256: digest },
    );
    if (template.type === "pdf") {
      const rendered = await fs.readFile(
          path.join(dir, "rendered.html"),
          "utf8",
        ),
        { document } = parseHTML(rendered);
      assert.ok(
        document.querySelector(
          '.vn-motion-snapshot[src^="data:image/svg+xml;"]',
        ),
      );
      if (document.querySelector('svg[aria-roledescription="sequence"]')) {
        const page = await (await getBrowser()).newPage();
        try {
          await page.setContent(rendered);
          const labels = await page
            .locator('svg[aria-roledescription="sequence"] text.actor tspan')
            .evaluateAll((nodes) =>
              nodes.map((label) => {
                const box = label.closest("svg").querySelector("rect.actor"),
                  { fill, stroke } = getComputedStyle(label);
                return {
                  label: label.textContent,
                  fill,
                  stroke,
                  box: getComputedStyle(box).fill,
                };
              }),
            );
          assert.ok(labels.length > 0);
          assert.ok(
            labels.every(
              ({ label, fill, stroke, box }) =>
                label && fill !== box && stroke === "none",
            ),
            "sequence participant labels must be legible in the printed diagram",
          );
        } finally {
          await page.close();
        }
      }
    } else {
      const zip = await JSZip.loadAsync(
          await fs.readFile(path.join(dir, artifact.file)),
        ),
        slides = await Promise.all(
          Object.values(zip.files)
            .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f.name))
            .map((f) => f.async("string")),
        );
      assert.ok(
        slides.some(
          (xml) => xml.includes(study.section) && xml.includes("<p:pic>"),
        ),
        `${template.id}: section “${study.section}” must retain its actual ${study.scene} image`,
      );
    }
    motionChecks.push({
      template: template.id,
      scene: study.scene,
      section: study.section,
      format: template.type,
      status: "passed",
      evidence: path.join(dir, artifact.file),
      assetSha256: digest,
    });
  }
}
try {
  for (const t of [...h.store.templates.values()].filter((t) => t.builtin)) {
    const legacy = t.category === "legacy",
      records = legacy ? compatibility : results;
    for (const starter of [false, true]) {
      const kind = starter ? "starter" : "example";
      try {
        const r = await h.app.locals.library(
            "templates",
            t.id,
            t.type,
            starter,
          ),
          dest = path.join("qa/templates", t.id, kind);
        assert.equal(r.previewStatus, "ready");
        if (!legacy) {
          await fs.mkdir(dest, { recursive: true });
          await fs.cp(r.dir, dest, { recursive: true });
          if (!starter) await verifyPlacement(t, r, dest);
        }
        records.push({
          id: t.id,
          kind,
          type: t.type,
          status: "passed",
          pages: r.pages,
          referencePages: !starter ? t.examplePages : undefined,
          previewStatus: r.previewStatus,
          artifactSha256: legacy
            ? hash(await fs.readFile(path.join(r.dir, r.file)))
            : undefined,
          engine: legacy ? r.engine.sourceHash : undefined,
          diagnostics: r.diagnostics,
        });
        console.log(t.id, kind, r.pages, r.previewStatus);
      } catch (e) {
        records.push({
          id: t.id,
          kind,
          type: t.type,
          status: "failed",
          error: e.message,
          code: e.code,
          details: e.details,
        });
        console.log("FAIL", t.id, kind, e.message);
      }
    }
    if (legacy) continue;
    const p = await h.store.createProject({ name: "长内容 " + t.id });
    const n = await h.store.createNote(p.id, {
      title: "长内容检验",
      templateId: t.id,
    });
    const content =
      t.type === "html"
        ? t.category === "vnote"
          ? t.example + "\n\n" + "可滚动的长文与讲解。\n\n".repeat(100)
          : t.example
        : t.type === "pdf"
          ? "# 长内容排版\n\n" +
            Array.from(
              { length: 100 },
              (_, i) =>
                `## ${i + 1} 实验记录\n\n基于真实来源核对证据；本输入是明确的合成压力测试。The following sentence verifies mixed scripts and pagination.\n\n`,
            ).join("") +
            "\n| 编号 | 测试项 | 状态 |\n|---|---|---|\n" +
            Array.from(
              { length: 100 },
              (_, i) => `| ${i} | 长表重复表头 | 待核验 |`,
            ).join("\n")
          : "# 长内容汇报\n\n---\n\n## 长内容续页\n\n" +
            Array.from(
              { length: 50 },
              (_, i) => `- 条目 ${i}：容量检查应保留所有内容与可读字号。`,
            ).join("\n");
    const updated = await h.store.updateNote(p.id, n.id, {
      expectedRevision: 1,
      content,
    });
    try {
      const e = await h.renderer.render(p.id, n.id, {
        expectedRevision: updated.revision,
      });
      results.push({
        id: t.id,
        kind: "long",
        status: "passed",
        pages: e.pages,
        diagnostics: e.diagnostics,
      });
    } catch (e) {
      results.push({
        id: t.id,
        kind: "long",
        status: "failed",
        code: e.code,
        error: e.message,
      });
    }
    if (t.type !== "html") {
      const invalid = await h.store.updateNote(p.id, n.id, {
        expectedRevision: 2,
        content: "# 缺失资源\n\n![missing](assets/absent.png)",
      });
      try {
        await h.renderer.render(p.id, n.id, {
          expectedRevision: invalid.revision,
        });
        results.push({
          id: t.id,
          kind: "abnormal",
          status: "failed",
          error: "Missing asset unexpectedly accepted",
        });
      } catch (e) {
        results.push({
          id: t.id,
          kind: "abnormal",
          status: e.code === "VALIDATION_FAILED" ? "passed" : "failed",
          diagnostic: e.code,
        });
      }
    } else {
      const invalid = await h.store.updateNote(p.id, n.id, {
        expectedRevision: 2,
        content:
          '<html><body><script>throw new Error("abnormal test")</script></body></html>',
      });
      try {
        await h.renderer.render(p.id, n.id, {
          expectedRevision: invalid.revision,
        });
        results.push({ id: t.id, kind: "abnormal", status: "failed" });
      } catch (e) {
        results.push({
          id: t.id,
          kind: "abnormal",
          status: (
            t.category === "vnote"
              ? e.code === "VALIDATION_FAILED" &&
                e.details.diagnostics.some(
                  (d) => d.code === "CONTENT_STYLE_DENIED",
                )
              : e.code === "HTML_SCRIPT_ERROR"
          )
            ? "passed"
            : "failed",
          diagnostic: e.code,
        });
      }
    }
  }
} finally {
  await fs.writeFile(
    "qa/templates/results.json",
    JSON.stringify(results, null, 2),
  );
  await fs.writeFile(
    "qa/templates/motion-placements.json",
    JSON.stringify(motionChecks, null, 2),
  );
  await fs.writeFile(
    "qa/templates/compatibility.json",
    JSON.stringify(compatibility, null, 2),
  );
  await h.close();
}
const failed = [...results, ...compatibility].filter(
  (r) => r.status !== "passed",
);
console.log(
  JSON.stringify({
    cases: results.length,
    compatibility: compatibility.length,
    failed,
  }),
);
if (failed.length) process.exitCode = 1;
