import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";
import { getBrowser, closeBrowser } from "../server/render/browser.js";
import { escape, hash } from "../server/core/utils.js";
const exec = promisify(execFile),
  review = [];
await fs.mkdir("qa/review", { recursive: true });
try {
  for (const tid of (await fs.readdir("qa/templates")).filter((x) =>
    x.startsWith("style-"),
  )) {
    const dir = path.join("qa/templates", tid, "example"),
      meta = JSON.parse(await fs.readFile(dir + "/meta.json", "utf8")),
      dest = "qa/review/" + tid;
    await fs.mkdir(dest, { recursive: true });
    for (const file of await fs.readdir(dest))
      if (/^page-\d+\.png$/.test(file)) await fs.rm(path.join(dest, file));
    let pages = [];
    if (meta.previewMime === "application/pdf") {
      await exec(
        process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm",
        [
          "-scale-to",
          "1100",
          "-png",
          path.resolve(dir, meta.preview),
          path.resolve(dest, "page"),
        ],
        { timeout: 60000, maxBuffer: 1024 * 1024 },
      );
      pages = (await fs.readdir(dest))
        .filter((x) => /^page-\d+\.png$/.test(x))
        .sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0])
        .map((x) => dest + "/" + x);
    } else {
      const browser = await getBrowser(),
        page = await browser.newPage({
          viewport: { width: 1200, height: 900 },
        });
      try {
        await page.setContent(await fs.readFile(dir + "/" + meta.file, "utf8"));
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.resolve(window.__VIBENOTES_READY__);
        });
        const total = await page.locator("[data-vn-page]").count();
        for (let i = 0; i < Math.max(total, 1); i++) {
          await page.evaluate((i) => {
            window.postMessage(
              { type: "vibenotes-preview", mode: "pages", page: i },
              "*",
            );
          }, i);
          await page.waitForFunction(
            (i) =>
              [...document.querySelectorAll("[data-vn-page]")].every(
                (e, j) => e.hidden === (i !== j),
              ),
            i,
          );
          const file = dest + "/page-" + (i + 1) + ".png";
          await page.screenshot({ path: file, fullPage: true });
          pages.push(file);
        }
      } finally {
        await page.close();
      }
    }
    const tileW = 420,
      tileH = meta.mime?.includes("presentation") ? 290 : 650,
      cols = 3,
      rows = Math.ceil(pages.length / cols),
      composite = [];
    for (let i = 0; i < pages.length; i++) {
      const thumb = await sharp(pages[i])
        .resize({
          width: tileW - 16,
          height: tileH - 45,
          fit: "contain",
          background: "#eef1f4",
        })
        .png()
        .toBuffer();
      composite.push({
        input: thumb,
        left: (i % cols) * tileW + 8,
        top: Math.floor(i / cols) * tileH + 34,
      });
      const label = Buffer.from(
        `<svg width="360" height="30"><text x="10" y="21" font-size="14" font-family="Noto Sans CJK SC,sans-serif" fill="#26394d">${escape(tid)} / ${i + 1}</text></svg>`,
      );
      composite.push({
        input: label,
        left: (i % cols) * tileW,
        top: Math.floor(i / cols) * tileH,
      });
    }
    await sharp({
      create: {
        width: tileW * cols,
        height: tileH * rows,
        channels: 3,
        background: "#eef1f4",
      },
    })
      .composite(composite)
      .png()
      .toFile(dest + "/contact.png");
    review.push({
      id: tid,
      pages: pages.length,
      files: pages,
      contact: dest + "/contact.png",
      artifactSha256: hash(await fs.readFile(dir + "/" + meta.file)),
    });
    console.log(tid, pages.length, "actual pages/chapters rasterized");
  }
} finally {
  await closeBrowser();
  await fs.writeFile("qa/review/index.json", JSON.stringify(review, null, 2));
}
