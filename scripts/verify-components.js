import fs from "node:fs/promises";
import { fork } from "node:child_process";
import path from "node:path";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import assert from "node:assert/strict";
import sharp from "sharp";
import { hash } from "../server/core/utils.js";
import { parseHTML } from "linkedom";
const catalog = JSON.parse(await fs.readFile("shared/components.json", "utf8")),
  selection = process.argv[2],
  selected = selection?.slice("--only=".length).split(",");
if (
  process.argv.length > 3 ||
  (selection &&
    (!selection.startsWith("--only=") ||
      selected.some((id) => !catalog.some((component) => component.id === id))))
)
  throw new Error(
    "Usage: npm run test:components [-- --only=component-id,...]",
  );
// Optional, bounded parallelism for cold library builds. Each child owns
// its own temporary Store, renderer queue and Chromium instance.
const jobs = Number(process.env.VIBENOTES_VERIFY_JOBS || 1);
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 4)
  throw Error("VIBENOTES_VERIFY_JOBS must be between 1 and 4");
const childRun = process.send && process.env.VIBENOTES_VERIFY_CHILD === "1";
if (jobs > 1 && !selection) {
  const parts = Array.from({ length: jobs }, () => []);
  catalog.forEach((c, i) => parts[i % jobs].push(c.id));
  const batches = await Promise.all(
    parts.map(
      (ids) =>
        new Promise((resolve, reject) => {
          const worker = fork(
            new URL(import.meta.url),
            ["--only=" + ids.join(",")],
            {
              env: { ...process.env, VIBENOTES_VERIFY_CHILD: "1" },
            },
          );
          let rows;
          worker.once("message", (value) => {
            rows = value;
          });
          worker.once("error", reject);
          worker.once("exit", (code) => {
            if (!Array.isArray(rows))
              return reject(Error("Missing verification results"));
            if (code) process.exitCode = 1;
            resolve(rows);
          });
        }),
    ),
  );
  const byKey = new Map(batches.flat().map((r) => [r.id + "/" + r.format, r]));
  const rows = catalog.flatMap((c) =>
    c.formats.map((f) => byKey.get(c.id + "/" + f)),
  );
  assert.ok(
    rows.every(Boolean) && rows.length === byKey.size,
    "Incomplete format matrix",
  );
  await fs.writeFile(
    "qa/components/results.json",
    JSON.stringify(rows, null, 2),
  );
  console.log(
    JSON.stringify({
      components: catalog.length,
      formats: rows.length,
      failed: rows.filter((r) => r.status !== "passed"),
    }),
  );
  process.exit(process.exitCode ?? 0);
}
const h = await harness(),
  results = [],
  components = selected
    ? catalog.filter((component) => selected.includes(component.id))
    : catalog;
await fs.mkdir("qa/components", { recursive: true });
try {
  for (const c of components) {
    for (const format of c.formats) {
      try {
        const r = await h.app.locals.library("components", c.id, format),
          dest = path.join("qa/components", c.id, format);
        await fs.mkdir(dest, { recursive: true });
        await fs.cp(r.dir, dest, { recursive: true });
        if (["diagram-gantt", "diagram-mind"].includes(c.id)) {
          if (format === "pdf") {
            const { document } = parseHTML(
              await fs.readFile(path.join(dest, "rendered.html"), "utf8"),
            );
            assert.ok(
              c.id === "diagram-gantt"
                ? document.querySelectorAll("svg rect.task").length >= 5 &&
                    document.querySelector("svg rect.milestone")
                : document.querySelectorAll("svg .mindmap-node").length >= 9,
              "diagram must contain actual task bars/milestone or a real mindmap hierarchy",
            );
          } else if (format === "pptx") {
            const layout = JSON.parse(
              await fs.readFile(path.join(dest, "layout.json"), "utf8"),
            );
            assert.equal(
              r.pages,
              1,
              "a component preview must not introduce an empty cover",
            );
            assert.ok(
              layout.objects.some((object) => object.kind === "diagram"),
            );
          } else {
            const page = await (await getBrowser()).newPage();
            try {
              await page.setContent(
                await fs.readFile(path.join(dest, r.file), "utf8"),
              );
              await page.evaluate(() => window.__VIBENOTES_READY__);
              assert.ok(
                c.id === "diagram-gantt"
                  ? (await page.locator("svg rect.task").count()) >= 5 &&
                      (await page.locator("svg rect.milestone").count()) === 1
                  : (await page.locator("svg .mindmap-node").count()) >= 9,
              );
            } finally {
              await page.close();
            }
          }
        }
        if ((format === "pdf" && c.group !== "pdf") || format === "html") {
          assert.ok(
            r.thumbnailCrop,
            "component gallery must show the real content region",
          );
          const { source, sourceSha256, ...region } = r.thumbnailCrop,
            full = await fs.readFile(path.join(dest, source));
          assert.equal(hash(full), sourceSha256);
          const expected = await sharp(full)
              .extract(region)
              .removeAlpha()
              .raw()
              .toBuffer(),
            actual = await sharp(path.join(dest, "thumbnail.png"))
              .removeAlpha()
              .raw()
              .toBuffer();
          assert.deepEqual(
            actual,
            expected,
            "component card pixels must be an exact crop of the real artifact",
          );
        } else if (format === "pdf") {
          // Page-specific capabilities such as footnotes and page chrome must
          // keep the entire physical page visible rather than crop it away.
          assert.equal(r.thumbnailCrop, undefined);
          const image = await sharp(
            path.join(dest, "thumbnail.png"),
          ).metadata();
          assert.ok(Math.abs(image.height / image.width - Math.SQRT2) < 0.02);
        }
        let interaction;
        if (format === "html" && c.id === "chart-line") {
          const page = await (await getBrowser()).newPage();
          try {
            await page.setContent(
              await fs.readFile(path.join(r.dir, r.file), "utf8"),
            );
            await page.evaluate(() => window.__VIBENOTES_READY__);
            const labels = await page
              .locator("#chart svg text")
              .allTextContents();
            for (const label of ["320", "210", "并发数"])
              assert.ok(
                labels.includes(label),
                `Missing chart label: ${label}`,
              );
          } finally {
            await page.close();
          }
        }
        if (format === "html" && c.motion) {
          const page = await (await getBrowser()).newPage();
          try {
            await page.setContent(
              await fs.readFile(path.join(r.dir, r.file), "utf8"),
            );
            await page.evaluate(() => window.__VIBENOTES_READY__);
            assert.equal(await page.locator("section#study").count(), 1);
            assert.equal(await page.locator("section#study aside").count(), 1);
            await page.evaluate(() => {
              study.pause();
              study.seek(1.6);
            });
            const before = await page.locator(".vn-motion svg").innerHTML(),
              slider = page.locator(".vn-motion-controls input"),
              max = await slider.getAttribute("max");
            await slider.fill(max);
            await slider.dispatchEvent("input");
            assert.notEqual(
              await page.locator(".vn-motion svg").innerHTML(),
              before,
            );
            await page
              .getByRole("button", { name: "复位", exact: true })
              .click();
            assert.equal(
              await page.locator(".vn-motion").getAttribute("data-time"),
              "0.0",
            );
            await page.screenshot({ path: path.join(dest, "interaction.png") });
            await page.setViewportSize({ width: 420, height: 800 });
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
            );
            interaction =
              "passed: parameter affects real geometry/model, reset and mobile layout";
          } finally {
            await page.close();
          }
        }
        if (format === "html" && c.group === "html") {
          const browser = await getBrowser(),
            page = await browser.newPage();
          try {
            await page.setContent(
              await fs.readFile(path.join(r.dir, r.file), "utf8"),
            );
            if (["html-controls", "html-simulation"].includes(c.id)) {
              const before = await page.locator("#over").textContent();
              await page.locator("#zeta").fill("0.85");
              await page.locator("#zeta").dispatchEvent("input");
              assert.notEqual(
                await page.locator("#over").textContent(),
                before,
              );
            } else if (["html-filter", "html-table"].includes(c.id)) {
              await page.locator("#loadSelect").selectOption("20");
              assert.equal(await page.locator("#filterRows tr").count(), 2);
            } else if (c.id === "html-model") {
              const before = await page.locator("#modelScene").innerHTML();
              await page.locator("#az").fill("90");
              await page.locator("#az").dispatchEvent("input");
              assert.notEqual(
                await page.locator("#modelScene").innerHTML(),
                before,
              );
            } else if (["html-animation", "html-replay"].includes(c.id)) {
              await page.locator("#replay").fill("4");
              await page.locator("#replay").dispatchEvent("input");
              assert.equal(
                await page.locator("#eventname").textContent(),
                "反馈",
              );
            } else if (c.id === "html-publication") {
              await page.locator("summary").first().click();
              assert.ok(
                (await page.locator("details").first().getAttribute("open")) !==
                  null,
              );
            } else if (c.id === "html-responsive") {
              await page.setViewportSize({ width: 420, height: 800 });
              assert.ok(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
              );
            } else if (c.id === "html-page") {
              await page.locator("#next").click();
              assert.equal(
                await page.locator("#pagenum").textContent(),
                "2 / 3",
              );
            }
            interaction = "passed";
          } finally {
            await page.close();
          }
        }
        results.push({
          id: c.id,
          format,
          status: "passed",
          pages: r.pages,
          digest: r.digest,
          hashes: Object.fromEntries(
            await Promise.all(
              [
                ...new Set(["meta.json", "thumbnail.png", r.file, r.preview]),
              ].map(async (file) => [
                file,
                hash(await fs.readFile(path.join(dest, file))),
              ]),
            ),
          ),
          previewStatus: r.previewStatus,
          diagnostics: r.diagnostics,
          interaction,
        });
      } catch (e) {
        results.push({
          id: c.id,
          format,
          status: "failed",
          code: e.code,
          error: e.message,
          details: e.details,
        });
      }
    }
    console.log(
      c.id,
      results
        .filter((r) => r.id === c.id)
        .map((r) => r.format + ":" + r.status)
        .join(" "),
    );
  }
} finally {
  if (childRun) process.send(results);
  else
    await fs.writeFile(
      selected
        ? "qa/components/results-targeted.json"
        : "qa/components/results.json",
      JSON.stringify(results, null, 2),
    );
  await h.close();
}
const failed = results.filter((r) => r.status !== "passed");
console.log(
  JSON.stringify({
    components: components.length,
    formats: results.length,
    failed,
  }),
);
if (failed.length) process.exitCode = 1;
