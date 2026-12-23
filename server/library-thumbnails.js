import fs from "node:fs/promises";
import sharp from "sharp";
import { context } from "./render/browser.js";
import { loadDocumentFonts } from "./render/fonts.js";
import { hash } from "./core/utils.js";

export const thumbnailVersion = hash(
  await fs.readFile(new URL(import.meta.url)),
);

// Gallery cards show the component at a useful scale. The pixels always come
// from the actual PDF page or HTML screenshot; detail keeps the full artifact.
export async function componentThumbnail(dir, format = "pdf", fullBleed = false, frame) {
  const browserContext = format === "pdf"&&!fullBleed ? await context() : null;
  try {
    let bounds;
    if (browserContext) {
      const page = await browserContext.newPage();
      await page.setContent(await fs.readFile(dir + "/rendered.html", "utf8"));
      await loadDocumentFonts(page);
      bounds = await page.evaluate(() => {
        const paper = document.querySelector(".m-paper"),
          body = paper?.querySelector(".m-paper-body");
        if (!body) return null;
        const boxes = [body, paper.querySelector(".m-paper-title h1")]
            .filter(Boolean)
            .map((element) => element.getBoundingClientRect()),
          frame = paper.getBoundingClientRect();
        return {
          width: frame.width,
          left: Math.min(...boxes.map((box) => box.left)) - frame.left,
          top: Math.min(...boxes.map((box) => box.top)) - frame.top,
          right: Math.max(...boxes.map((box) => box.right)) - frame.left,
          bottom: Math.max(...boxes.map((box) => box.bottom)) - frame.top,
        };
      });
      if (!bounds || bounds.width <= 0) return null;
    }
    const source = await fs.readFile(dir + "/thumbnail.png"),
      metadata = await sharp(source).metadata(),
      scale = bounds ? metadata.width / bounds.width : 1,
      left = bounds ? Math.max(0, Math.floor(bounds.left * scale) - 10) : 0,
      top = bounds ? Math.max(0, Math.floor(bounds.top * scale) - 10) : 0,
      right = bounds
        ? Math.min(metadata.width, Math.ceil(bounds.right * scale) + 10)
        : metadata.width,
      bottom = bounds
        ? Math.min(metadata.height - 20, Math.ceil(bounds.bottom * scale) + 10)
        : metadata.height;
    if (right <= left || bottom <= top) return null;
    const region = frame || { left, top, width: right - left, height: bottom - top };
    // Remove only uniform outer whitespace. This makes a one-line semantic
    // example readable while retaining the literal pixels and complete ink.
    const { data, info } = await sharp(source)
      .extract(region)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const background = [...data.subarray(0, 3)];
    let minX = info.width,
      minY = info.height,
      maxX = -1,
      maxY = -1;
    for (let y = 0; y < info.height; y++)
      for (let x = 0; x < info.width; x++) {
        const offset = (y * info.width + x) * info.channels;
        if (
          background.some((color, c) => Math.abs(data[offset + c] - color) > 6)
        ) {
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    if (!frame && maxX >= minX && maxY >= minY) {
      const x = Math.max(0, minX - 12),
        y = Math.max(0, minY - 12);
      region.left += x;
      region.top += y;
      region.width = Math.min(info.width, maxX + 13) - x;
      region.height = Math.min(info.height, maxY + 13) - y;
    }
    const cropped = await sharp(source).extract(region).png().toBuffer();
    await fs.writeFile(dir + "/thumbnail-full.png", source);
    await fs.writeFile(dir + "/thumbnail.png", cropped);
    return {
      ...region,
      source: "thumbnail-full.png",
      sourceSha256: hash(source),
    };
  } finally {
    await browserContext?.close();
  }
}
