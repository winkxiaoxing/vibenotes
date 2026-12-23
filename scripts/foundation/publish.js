// Real Notes only. Use the same Core, frozen inputs, Chromium and Office path as the UI.
import fs from "node:fs/promises";
import sharp from "sharp";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { harness } from "../../tests/harness.js";
import { hash } from "../../server/core/utils.js";
import { getBrowser } from "../../server/render/browser.js";
import { engineInfo } from "../../server/render/index.js";
import { libraryDigest } from "../../server/library-preview-pack.js";
import { exportPackage } from "../../server/core/packages.js";
const run = promisify(execFile);
const base = "qa/foundation";
export async function publish(
  h,
  p,
  folder,
  id,
  request,
  { pages = true, pack = false } = {},
) {
  const out = path.join(base, folder);
  await fs.mkdir(out, { recursive: true });
  const n = await h.store.createNote(p.id, {
    title: id,
    useExample: true,
    ...request,
  });
  const receipt = await h.renderer.render(p.id, n.id, {
    expectedRevision: n.revision,
  });
  const dir = path.join(h.dir, "exports", receipt.id);
  const snapshot = JSON.parse(await fs.readFile(dir + "/input.json"));
  const write = (suffix, value) => fs.writeFile(out + "/" + id + suffix, value);
  // Remove superseded page rasters only for this publication (e.g. after a reflow).
  for (const file of await fs.readdir(out))
    if (
      file.startsWith(id + "-") &&
      /^\d+\.png$/.test(file.slice(id.length + 1))
    )
      await fs.unlink(path.join(out, file));
  const save = async (source, suffix) =>
    write(suffix, await fs.readFile(dir + "/" + source));
  const result = {
    id,
    type: n.type,
    template: n.templateId,
    version: n.templateVersion,
    sourceHash: hash(n.content),
    assets: snapshot.assets.map(({ name, sha256 }) => ({ name, sha256 })),
    renderConfig: n.renderConfig,
    theme: snapshot.design.theme?.id,
    layout: snapshot.design.layout,
    pages: receipt.pages,
    sha256: receipt.sha256,
    preview: receipt.previewStatus,
    diagnostics: receipt.diagnostics,
  };
  await save("document." + n.type, "." + n.type);
  if (n.type === "pptx") await save("preview/document.pdf", "-preview.pdf");
  if (n.type !== "html") {
    await save("layout.json", ".layout.json");
    if (pages)
      await run("/usr/bin/pdftoppm", [
        "-png",
        "-scale-to",
        "1320",
        out + "/" + id + (n.type === "pptx" ? "-preview" : "") + ".pdf",
        out + "/" + id,
      ]);
  } else {
    const page = await (
      await getBrowser()
    ).newPage({ viewport: pack ? { width: 1152, height: 648 } : { width:1160, height:860 } });
    try {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setContent(await fs.readFile(dir + "/document.html", "utf8"));
      await page.evaluate(() => document.fonts.ready);
      // Capture lazy-mounted scenes in their actual reader state.
      for (const scene of await page
        .locator("[data-vn-scene],[data-vn-program]")
        .all()) {
        await scene.scrollIntoViewIfNeeded();
        await scene.evaluate(async (el) => {
          for (
            let i = 0;
            i < 8 &&
            (!el.sceneController ||
              (el.hasAttribute("data-vn-program") &&
                !el.querySelector("canvas")));
            i++
          )
            await new Promise(requestAnimationFrame);
        });
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({
        fullPage: true,
        path: out + "/" + id + "-1.png",
      });
      // Use the first real artboard from a pictorial edition. Keep the
      // intact reader screenshot and exact region for provenance.
      const hasCover = await page.locator("header[data-edition-cover]").count();
      if (pack && (hasCover || h.store.template(n.templateId)?.showcase)) {
        const frame = await page
          .locator(
            hasCover
              ? "header[data-edition-cover]"
              : "[data-vn-program] [data-frame]",
          )
          .first()
          .boundingBox();
        if (frame?.width && frame.height) {
          const rect = {
            left: Math.ceil(frame.x),
            top: Math.ceil(frame.y),
            width: Math.floor(frame.x + frame.width) - Math.ceil(frame.x),
            height: Math.floor(frame.y + frame.height) - Math.ceil(frame.y),
          };
          const original = await fs.readFile(out + "/" + id + "-1.png");
          await write(
            "-cover.png",
            await sharp(original).extract(rect).png().toBuffer(),
          );
          result.crop = {
            ...rect,
            source: id + "-1.png",
            sourceSha256: hash(original),
          };
        }
      }
      if (pack) {
        // Record an actual reading viewport, not a mock second cover.
        await page.evaluate(async () => {
          const anchors = document.querySelectorAll(
            "[data-vn-page], [data-vn-scene], [data-vn-program]",
          );
          const anchor =
            document.querySelector("[data-edition-body]") ||
            document.querySelectorAll("[data-vn-page]")[1] ||
            anchors[1] ||
            anchors[0];
          const top = anchor
            ? anchor.getBoundingClientRect().top + scrollY - (anchor.matches("[data-edition-body],[data-vn-page]") ? 0 : 55)
            : innerHeight * 0.8;
          scrollTo({ top, behavior: "instant" });
          await Promise.all(
            [...document.images].map((i) => i.decode().catch(() => {})),
          );
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        });
        const inside = await page.screenshot();
        result.inside = hash(inside);
        await write("-inside.png", inside);
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      }
      if (pages) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
        );
        result.mobileWidth = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        await page.screenshot({
          fullPage: true,
          path: out + "/" + id + "-mobile.png",
        });
      }
    } finally {
      await page.close();
    }
  }
  if (pack) {
    const t = h.store.template(n.templateId);
    if (t.example !== n.content) throw Error("模板样例与实际出版内容不符");
    result.engine = engineInfo.sourceHash;
    result.digest = libraryDigest(
      t,
      n.type,
      false,
      h.app.locals.builtinAssetVersion,
    );
    if (n.type === "html") {
      if (!result.crop) await save("thumbnail.png", "-cover.png");
    } else
      await run("/usr/bin/pdftoppm", [
        "-f",
        "1",
        "-singlefile",
        "-scale-to",
        "900",
        "-png",
        out + "/" + id + (n.type === "pptx" ? "-preview" : "") + ".pdf",
        out + "/" + id + "-cover",
      ]);
    result.thumbnail = hash(await fs.readFile(out + "/" + id + "-cover.png"));
    if (n.type === "pptx")
      result.previewHash = hash(
        await fs.readFile(out + "/" + id + "-preview.pdf"),
      );
    const archive = await exportPackage(h.store, "template", n.templateId);
    await write("-template.zip", archive.bytes);
    result.packageHash = hash(archive.bytes);
  }
  await write(".report.json", JSON.stringify(result, null, 2) + "\n");
  console.log(
    id,
    receipt.pages,
    receipt.previewStatus,
    receipt.diagnostics
      .filter((d) => d.severity !== "info")
      .map((d) => d.code + ":" + (d.line || ""))
      .join(","),
  );
  return { result, dir, n };
}
export async function batch(work) {
  const h = await harness();
  try {
    const p = await h.store.createProject({ name: "开放技术文库" });
    for (const [id, fn] of work)
      try {
        await fn(h, p);
      } catch (error) {
        console.error(
          id,
          error.code,
          error.message,
          JSON.stringify(error.details)?.slice(0, 1350),
          error.stack?.slice(0, 480),
        );
        process.exitCode = 1;
      }
  } finally {
    await h.close();
    await fs.rm(h.dir, { recursive: true, force: true });
  }
}
