import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
import { engineInfo } from "../../server/render/index.js";
import { exportPackage, readPackage } from "../../server/core/packages.js";
import {
  builtinAssetVersion,
  libraryDigest,
} from "../../server/library-preview-pack.js";
import { hash } from "../../server/core/utils.js";

const run = promisify(execFile),
  output = "qa/showcase";
const { name, instructions, notes } = JSON.parse(
  await fs.readFile("examples/research-studio/manifest.json"),
);
const selection = process.argv
  .slice(2)
  .flatMap((x) => x.replace(/^--only=/, "").split(","));
const plan = selection.length
  ? notes.filter((x) => selection.includes(x.code) || selection.includes(x.id))
  : notes;
if (!plan.length) throw Error("请指定 R01 至 R04 的编号或样例 ID");
const h = await harness({ hidden: true }),
  entries = [];
const json = (name, data) =>
  fs.writeFile(name, JSON.stringify(data, null, 2) + "\n");
try {
  const project = await h.store.createProject({ name, instructions });
  const assets = await builtinAssetVersion(h.store.templatesDir);
  for (const spec of plan) {
    const { id, title, code } = spec;
    try {
      const n = await h.store.createNote(project.id, {
        title,
        templateId: id,
        useExample: true,
      });
      const receipt = await h.renderer.render(project.id, n.id, {
        expectedRevision: n.revision,
      });
      const dir = path.join(h.dir, "exports", receipt.id),
        out = path.join(output, id);
      await fs.mkdir(out, { recursive: true });
      const save = async (file, to = file) =>
        fs.copyFile(path.join(dir, file), path.join(out, to));
      await save("document." + n.type);
      const result = {
        id,
        title,
        code,
        template: n.templateId,
        preview: receipt.previewStatus,
        pages: receipt.pages,
        type: n.type,
        sha256: receipt.sha256,
        sourceHash: hash(n.content),
        digest: libraryDigest(h.store.template(id), n.type, false, assets),
        engine: engineInfo.sourceHash,
        diagnostics: receipt.diagnostics,
      };
      if (n.type === "html") {
        const page = await (
          await getBrowser()
        ).newPage({
          viewport: { width: 1360, height: 888 },
          reducedMotion: "reduce",
        });
        try {
          await page.setContent(
            await fs.readFile(out + "/document.html", "utf8"),
          );
          await page.evaluate(() => document.fonts.ready);
          await page.screenshot({ path: out + "/cover.png" });
          await page.screenshot({ path: out + "/desktop.png", fullPage: true });
          if (await page.locator("[data-deploy]").count()) {
            await page.locator("[data-deploy='remote']").click();
            await page.locator("[data-rate='20']").click();
            await page.locator("[data-model='scratch']").click();
            result.interaction = await page.evaluate(() =>
              ["#latency", "#interval", "#rates"].map((id) =>
                document.querySelector(id)?.textContent.trim().slice(0, 220),
              ),
            );
            if (
              !result.interaction[0]?.includes("86") ||
              !result.interaction[1]?.includes("800")
            )
              throw Error("部署时延交互异常");
          }
          await page.setViewportSize({ width: 390, height: 844 });
          result.mobileWidth = await page.evaluate(
            () => document.documentElement.scrollWidth,
          );
          await page.screenshot({ path: out + "/mobile.png", fullPage: true });
          await page.setViewportSize({ width: 1360, height: 888 });
          await page.pdf({
            path: out + "/print.pdf",
            printBackground: true,
            preferCSSPageSize: true,
          });
          await run("/usr/bin/pdftoppm", [
            "-png",
            "-scale-to",
            "800",
            out + "/print.pdf",
            out + "/section",
          ]);
          const sheets = (await fs.readdir(out))
            .filter((f) => /^section-\d+\.png$/.test(f))
            .sort()
            .map((f) => out + "/" + f);
          await run("montage", [
            ...sheets,
            "-tile",
            "2x",
            "-geometry",
            "512x366+4+4",
            "-background",
            "#d0d7d6",
            out + "/contact.png",
          ]);
        } finally {
          await page.close();
        }
      } else {
        await save("layout.json");
        if (n.type === "pdf") {
          await save("footnotes.json");
          const { pages } = JSON.parse(await fs.readFile(out + "/layout.json"));
          result.minFill = Math.min(...pages.flatMap((x) => x.fill));
          result.maxPlate = Math.max(
            ...pages.flatMap((x) => x.floats.map((m) => m.area)),
          );
          result.overflow = pages
            .filter((x) => x.overflow.length)
            .map((x) => [x.page, x.overflow]);
        } else {
          await save("preview/document.pdf", "slides.pdf");
          result.previewHash = hash(await fs.readFile(out + "/slides.pdf"));
        }
        for (const old of await fs.readdir(out))
          if (/^page-\d+\.png$/.test(old)) await fs.unlink(out + "/" + old);
        await run("/usr/bin/pdftoppm", [
          "-png",
          "-scale-to",
          "1090",
          out + (n.type === "pdf" ? "/document.pdf" : "/slides.pdf"),
          out + "/page",
        ]);
        const rasters = (await fs.readdir(out))
          .filter((f) => /^page-\d+\.png$/.test(f))
          .sort()
          .map((f) => out + "/" + f);
        await run("montage", [
          ...rasters,
          "-tile",
          n.type === "pdf" ? "5x" : "2x",
          "-geometry",
          n.type === "pdf" ? "234x306+4+4" : "512x288+4+4",
          "-background",
          "#d0d7d6",
          out + "/contact.png",
        ]);
        if (n.type === "pdf" && rasters.length > 1) {
          const spread = await Promise.all(
            rasters
              .slice(0, 2)
              .map((f) => sharp(f).resize({ height: 630 }).png().toBuffer()),
          );
          const { width } = await sharp(spread[0]).metadata();
          await sharp({
            create: {
              width: 2 * width + 6,
              height: 630,
              channels: 3,
              background: "#ccd5d5",
            },
          })
            .composite(
              spread.map((input, k) => ({
                input,
                top: 0,
                left: (width + 6) * k,
              })),
            )
            .png()
            .toFile(out + "/cover.png");
        } else await fs.copyFile(rasters[0], out + "/cover.png");
      }
      result.thumbnail = hash(await fs.readFile(out + "/cover.png"));
      await json(out + "/report.json", result);
      entries.push(result);
      console.log(
        code,
        receipt.pages,
        "pages",
        result.minFill,
        result.maxPlate,
        JSON.stringify(result.overflow || result.interaction || []).slice(
          0,
          480,
        ),
      );
    } catch (e) {
      console.error(
        code,
        e.code,
        e.message?.slice(0, 600),
        JSON.stringify(e.details)?.slice(0, 810),
        e.stack?.slice(0, 380),
      );
      process.exitCode = 1;
    }
  }
  if (entries.length === notes.length) {
    const pack = await exportPackage(h.store, "project", project.id);
    const verified = await readPackage(pack.bytes);
    if (verified.payload.notes.length !== notes.length)
      throw Error("样例项目数量与清单不同");
    await fs.writeFile(output + "/research-studio.zip", pack.bytes);
    await json(output + "/verified.json", {
      project: name,
      sha256: hash(pack.bytes),
      notes: entries,
    });
  }
} finally {
  await h.close();
  if (process.env.VN_RETAIN_PROOF === "1") console.log("proof", h.dir);
  else await fs.rm(h.dir, { recursive: true, force: true });
}
