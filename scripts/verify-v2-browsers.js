import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, firefox, webkit } from "playwright";
import { readVNote } from "../server/render/vnote.js";
import { hash } from "../server/core/utils.js";

const out = process.env.VNOTE_REPORT || "qa/v2/interop";
await fs.mkdir(out, { recursive: true });
const base = process.env.VNOTE_SAMPLE || "qa/v2/lab";
const archive = await fs.readFile(base + ".vnote");
const { html } = await readVNote(archive);
const file = pathToFileURL(path.resolve(base + ".html")).href;
assert.equal(hash(html), hash(await fs.readFile(base + ".html")));
const engines = { chrome: chromium, chromium, firefox, webkit };
const targets = process.argv.slice(2);
if (!targets.length) targets.push("chrome");
for (const key of targets) {
  const engine = engines[key];
  if (!engine) throw Error("Unknown browser " + key);
  const executablePath =
    key === "chrome"
      ? process.env.CHROMIUM_PATH || "/usr/bin/google-chrome"
      : undefined;
  const browser = await engine.launch({ executablePath, headless: true });
  const report = {
    platform: process.platform,
    engine: key,
    version: browser.version(),
    sha256: hash(archive),
    htmlSha256: hash(html),
    cases: [],
  };
  try {
    for (const width of [1024, 390]) {
      const context = await browser.newContext({
        offline: true,
        viewport: { width, height: 840 },
        serviceWorkers: "block",
      });
      try {
        const page = await context.newPage();
        const errors = [];
        page.setDefaultTimeout(6500);
        page.on("request", (r) => {
          if (/^https?:/i.test(r.url())) errors.push("Request " + r.url());
        });
        page.on("pageerror", (e) => errors.push(e.message));
        for (const variant of ["standalone", "sandbox"]) {
          if (variant === "standalone") await page.goto(file);
          else {
            await page.goto("about:blank");
            await page.setContent(
              '<style>body{margin:0}</style><iframe style="width:100vw;height:100vh;display:block;border:0" sandbox="allow-scripts"></iframe>',
            );
            await page
              .locator("iframe")
              .evaluate((frame, html) => (frame.srcdoc = html), html);
          }
          const doc =
            variant === "standalone" ? page : page.frameLocator("iframe");
          const article = doc.locator(".vn-article");
          await article.waitFor();
          const size = await article.evaluate(async (el) => {
            await el.ownerDocument.fonts.ready;
            return el.ownerDocument.documentElement.scrollWidth;
          });
          assert.ok(size <= width + 2, { size, width });
          const results = [];
          for (const kind of ["vector", "arm"]) {
            const host = doc.locator('[data-vn-scene="' + kind + '"]').first();
            const snapshot = () =>
              host.evaluate((el) => el.sceneController.snapshot());
            const tip = host.locator("[data-object=tip]");
            await tip.scrollIntoViewIfNeeded();
            await host.evaluate((el) => el.scrollIntoView({ block: "center" }));
            await host.evaluate(async (el) => {
              for (let i = 0; i < 90 && !el.sceneController; i++)
                await new Promise(requestAnimationFrame);
            });
            const before = await snapshot();
            const box = await tip.boundingBox();
            const x = box.x + box.width / 2,
              y = box.y + box.height / 2;
            await page.mouse.move(x, y);
            await page.mouse.down();
            await page.mouse.move(x - 31, y + 42, { steps: 8 });
            await page.mouse.up();
            const after = await snapshot();
            assert.notEqual(
              after.y,
              before.y,
              JSON.stringify({ key, width, kind, before, after }),
            );
            const r = (after.angle * Math.PI) / 180;
            const error =
              kind === "vector"
                ? Math.abs(after.magnitude - Math.hypot(after.x, after.y))
                : Math.hypot(
                    after.x - before.length * Math.cos(r),
                    after.y - before.length * Math.sin(r),
                  );
            assert.ok(error < 1e-8);
            if (base.endsWith("works/lab")) {
              const expected =
                kind === "vector"
                  ? after.x ** 2 + after.y ** 2
                  : 19.62 * Math.sin(r);
              assert.ok(Math.abs(after.reading - expected) < 1e-8);
              const id = await host.evaluate((el) => el.closest("figure").id);
              const live = doc.locator(
                '[data-vn-bind="' + id + '"][data-field=reading]',
              );
              assert.equal(await live.textContent(), expected.toFixed(2));
              if (kind === "vector") {
                const trace = await host
                  .locator("[data-curve]")
                  .getAttribute("d");
                // If the circle intersects the x axis in view, its initial sample
                // has radius equal to the updated magnitude.
                if (after.magnitude <= 5)
                  assert.ok(
                    Math.abs(
                      (Number(trace.match(/^M([\d.]+)/)[1]) - 183) / 26 -
                        after.magnitude,
                    ) < 0.001,
                  );
              }
            }
            await host.locator("[data-stage]").press("Home");
            assert.deepEqual(await snapshot(), before);
            results.push({ kind, before, after, error });
          }
          assert.deepEqual(errors, []);
          report.cases.push({ width, variant, results, errors: [...errors] });
        }
      } finally {
        await context.close();
      }
    }
    const filename =
      key + "-" + report.version.replace(/[^.0-9]/g, "") + ".json";
    await fs.writeFile(
      path.join(out, filename),
      JSON.stringify(report, null, 2),
    );
    console.log(filename, report.cases.length, "offline cases passed");
  } finally {
    await browser.close();
  }
}
