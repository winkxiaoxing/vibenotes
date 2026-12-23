import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { batch } from "./publish.js";
import { caseById } from "../../server/foundation-catalog.js";
import { hash } from "../../server/core/utils.js";
const run = promisify(execFile),
  base = "qa/foundation/cases",
  filter = process.argv.slice(2),
  work = [];
await fs.mkdir(base, { recursive: true });
for (const c of caseById.values()) {
  const {
    id,
    formats: [format],
  } = c;
  if (
    filter.length &&
    !filter.some((v) => [id, id.slice(5), c.code].includes(v))
  )
    continue;
  work.push([
    id,
    async (h, p) => {
      const source = c.snippets[format],
        out = base + "/" + id;
      const meta = await h.app.locals.library("components", id, format);
      if (meta.previewStatus !== "ready") throw Error("没有正式预览");
      const data = await fs.readFile(meta.dir + "/" + meta.file);
      const cropped = await fs.readFile(meta.dir + "/thumbnail.png");
      const report = {
        id,
        code: c.code,
        format,
        pages: meta.pages,
        digest: meta.digest,
        engine: meta.engine.sourceHash,
        assets: meta.assetHashes,
        sha256: hash(data),
        thumbnail: hash(cropped),
        diagnostics: meta.diagnostics,
      };
      await fs.writeFile(out + ".md", source + "\n");
      await fs.writeFile(out + "." + format, data);
      await fs.writeFile(out + "-cover.png", cropped);
      const crop = meta.thumbnailCrop;
      if (crop) {
        const full = await fs.readFile(meta.dir + "/" + crop.source);
        const { top, left, width, height } = crop;
        const pixels = await sharp(full)
          .extract({ left, top, width, height })
          .removeAlpha()
          .raw()
          .toBuffer();
        const same = pixels.equals(
          await sharp(cropped).removeAlpha().raw().toBuffer(),
        );
        if (!same || hash(full) !== crop.sourceSha256)
          throw Error("封面像素与原图不符");
        report.crop = { ...crop, source: id + "-full.png", pixelsEqual: same };
        await fs.writeFile(out + "-full.png", full);
      }
      if (format === "pdf" && !crop)
        await run("/usr/bin/pdftoppm", [
          "-scale-to",
          "1120",
          "-png",
          out + ".pdf",
          out,
        ]);
      await fs.writeFile(
        out + ".report.json",
        JSON.stringify(report, null, 2) + "\n",
      );
      console.log(
        id,
        meta.pages,
        crop ? crop.width + "×" + crop.height : "full",
        meta.diagnostics.map((d) => d.code).join(" "),
      );
    },
  ]);
}
await batch(work);
