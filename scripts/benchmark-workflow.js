import fs from "node:fs/promises";
import os from "node:os";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import assert from "node:assert/strict";

// Timing boundaries match the pre-change capture. Only aggregate bytes and
// page timings leave the disposable workspace.
function summarize(stats) {
  const { bootRequests, apiRequests, resources, ...timings } = stats;
  const bytes = (rows) => rows.reduce((sum, [, n]) => sum + n, 0);
  const preview = resources.filter(([url]) =>
    url.endsWith("/templates/paper-pi/preview"),
  );
  return {
    ...timings,
    bootApiBytes: bytes(bootRequests),
    bootApiRequests: bootRequests.length,
    nonThumbnailApiBytesThroughBinding: bytes(
      apiRequests.filter(([url]) => !url.endsWith("/thumbnail")),
    ),
    paperPiPreviewBytes: bytes(preview),
    paperPiPreviewRequests: preview.length,
  };
}

const h = await harness();
let stats = {
    node: process.version,
    cpu: os.cpus()[0].model,
    date: new Date().toISOString(),
  },
  errors = [];
try {
  const browser = await getBrowser();
  stats.chrome = browser.version();
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => {
    errors.push(String(e));
    console.error(e);
  });
  const records = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((e) => /\/api\//.test(e.name))
        .map((e) => [
          new URL(e.name).pathname,
          e.encodedBodySize,
          Math.round(e.duration),
        ]),
    );
  const time = async (key, fn) => {
    let t = performance.now();
    await fn();
    stats[key] = Math.round(performance.now() - t);
  };
  await time("readyMs", async () => {
    await page.goto(h.url);
    await page.waitForFunction(
      () => document.documentElement.dataset.ready === "true",
    );
  });
  await page.evaluate(() => poll());
  stats.bootRequests = await records();
  await time("createProjectMs", () =>
    page.evaluate(async () => {
      newProject();
      document.querySelector("#pname").value = "本机测量";
      await createProject();
    }),
  );
  await time("createNoteMs", () =>
    page.evaluate(async () => {
      openNew(projects[0].id, "daily");
      document.querySelector("#newTitle").value = "日志";
      await createNote();
    }),
  );
  await time("bindMs", () =>
    page.evaluate(async () => {
      openConnect("note", notes[0].id);
      await vnAuthorizeAgent();
      closeModal();
    }),
  );
  stats.apiRequests = await records();
  await time("renderMs", async () => {
    await page.evaluate(async () => {
      await renderDocument(notes[0].id);
    });
    await page.waitForSelector(".vn-artifact canvas[data-ready=true]");
  });
  for (const kind of ["templates", "components"]) {
    await time(kind + "Ms", async () => {
      await page.evaluate((k) => go(k), kind);
      await page.waitForFunction(() => {
        let imgs = [...document.querySelectorAll(".vn-lib-image img")].filter(
          (i) =>
            i.getBoundingClientRect().top < innerHeight &&
            i.getBoundingClientRect().bottom > 0,
        );
        return (
          imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth)
        );
      });
    });
    stats[kind + "Images"] = await page.locator(".vn-lib-image img").count();
    for (let rep of [1, 2]) {
      await time(kind + "DetailMs" + rep, async () => {
        await page
          .locator(".vn-lib-image")
          .first()
          .evaluate((b) => b.click());
        await page.waitForSelector(".vn-lib-detail canvas[data-ready=true]");
      });
      await page.evaluate(() => VNLibrary.back());
    }
  }
  stats.diskRenderInvoked = (await fs.readdir(h.dir)).includes("library");
  stats.errors = errors;
  stats.resources = await records();
  assert.deepEqual(errors, []);
  const report = JSON.stringify(summarize(stats), null, 2);
  if (process.argv[2]) await fs.writeFile(process.argv[2], report + "\n");
  console.log(report);
} finally {
  await h.close();
}
