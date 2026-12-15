import fs from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { md } from "./markdown.js";
import { context } from "./browser.js";
import { escape, fail, whitelist } from "../core/utils.js";

const fonts = {
  roman: ["Nimbus Roman, Times New Roman, serif", 400, "normal"],
  bold: ["Nimbus Roman, Times New Roman, serif", 700, "normal"],
  italic: ["Nimbus Roman, Times New Roman, serif", 400, "italic"],
  "bold-italic": ["Nimbus Roman, Times New Roman, serif", 700, "italic"],
  mono: ["Nimbus Mono PS, Liberation Mono, monospace", 400, "normal"],
  sans: ["Nimbus Sans, Liberation Sans, sans-serif", 400, "normal"],
};
const within = (value, min, max) =>
  Number.isFinite(value) && min <= value && value <= max;
const validSize = (size) =>
  Array.isArray(size) &&
  size.length === 2 &&
  size.every((value) => within(value, 280, 1500));

export function isFixedPaper(source) {
  return /^\s*```paper-page[ \t]*\r?\n/.test(source);
}

export function paperPages(source, assets) {
  const tokens = md.parse(source, {});
  if (!tokens.length || tokens.length > 120)
    fail(
      "PAPER_LAYOUT_INVALID",
      "精确版式需要 1 至 120 个 paper-page 页块",
      422,
    );
  let size;
  const images =
    assets &&
    new Map(
      assets.flatMap((asset) => [
        [asset.reference, asset],
        ["assets/" + asset.name, asset],
      ]),
    );
  return tokens.map((token, index) => {
    const invalid = (message) =>
      fail("PAPER_LAYOUT_INVALID", message, 422, {
        page: index + 1,
        line: (token.map?.[0] || 0) + 1,
      });
    if (token.type !== "fence" || token.info.trim() !== "paper-page")
      invalid("精确版式正文只接受 paper-page 页块");
    let page;
    try {
      page = JSON.parse(token.content);
    } catch {
      invalid("paper-page JSON 格式错误");
    }
    whitelist(page, ["size", "text", "artwork"]);
    if (!validSize(page.size)) invalid("纸张尺寸须为 280 至 1500 pt");
    const [width, height] = page.size;
    if (size && (width !== size[0] || height !== size[1]))
      invalid("同一精确版式文档的纸张尺寸必须一致");
    size = page.size;
    if (
      !Array.isArray(page.text) ||
      !page.text.length ||
      page.text.length > 2600
    )
      invalid("每页需要 1 至 2600 个可编辑文本段");
    for (const run of page.text) {
      if (!Array.isArray(run) || run.length < 6 || run.length > 7)
        invalid("文本段需要文字、横坐标、基线、字号、字形和颜色");
      const [text, x, y, fontSize, font, color, offsets] = run;
      if (
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 1000 ||
        /[\u0000-\u001f]/.test(text) ||
        !within(x, -1, width) ||
        !within(y, 1, height) ||
        !within(fontSize, 2, 120) ||
        !Object.hasOwn(fonts, font) ||
        !/^#[\da-f]{6}$/i.test(color)
      )
        invalid("文字、坐标、字号、字形或颜色无效");
      if (
        offsets !== undefined &&
        (!Array.isArray(offsets) ||
          offsets.length > 1000 ||
          offsets.some((value) => !within(value, -1, width)))
      )
        invalid("字距定位超出纸面");
    }
    if (!Array.isArray(page.artwork) || page.artwork.length > 72)
      invalid("每页至多允许 72 个图版");
    for (const panel of page.artwork) {
      if (!Array.isArray(panel) || panel.length !== 5)
        invalid("图版需要项目图片路径、位置和大小");
      const [reference, x, y, w, h] = panel;
      if (
        typeof reference !== "string" ||
        !/^assets\/[^\s"'<>\\]+\.(?:png|jpg|jpeg|webp)$/i.test(reference) ||
        !within(x, 0, width) ||
        !within(y, 0, height) ||
        !within(w, 0.1, width - x + 0.01) ||
        !within(h, 0.1, height - y + 0.01)
      )
        invalid("图版路径或坐标无效");
      if (
        images &&
        !/^image\/(png|jpeg|webp)$/.test(images.get(reference)?.mime || "")
      )
        fail("ASSET_MISSING", "找不到精确版式图版：" + reference, 422, {
          page: index + 1,
          asset: reference,
        });
    }
    return page;
  });
}

export async function renderFixedPaper(input, outDir, ctx) {
  const pages = paperPages(input.note.content, input.assets);
  const [width, height] = pages[0].size;
  const assetByReference = new Map(
    input.assets.flatMap((asset) => [
      [asset.reference, asset],
      ["assets/" + asset.name, asset],
    ]),
  );
  const pageMarkup = pages.map(({ text, artwork }, index) => {
    const figures = artwork.map(([reference, x, y, w, h]) => {
      const asset = assetByReference.get(reference);
      ctx.used.add(asset.id);
      return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" href="data:${asset.mime};base64,${asset.data.toString("base64")}"/>`;
    });
    const runs = text.map(([value, x, y, size, face, color, offsets]) => {
      const [family, weight, style] = fonts[face],
        positions =
          offsets?.length === Array.from(value).length ? offsets.join(" ") : x;
      return `<text x="${positions}" y="${y}" fill="${color}" font-size="${size}" font-family="${family}" font-weight="${weight}" font-style="${style}" xml:space="preserve">${escape(value)}</text>`;
    });
    return `<section aria-label="Page ${index + 1}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${figures.join("")}${runs.join("")}</svg></section>`;
  });
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(input.note.title)}</title><style>
@page{size:${width}pt ${height}pt;margin:0}body{margin:0}section{width:${width}pt;height:${height}pt;break-after:page}section:last-child{break-after:auto}svg{display:block;width:100%;height:100%}text{white-space:pre;font-kerning:none;font-variant-ligatures:none}
</style></head><body>${pageMarkup.join("")}</body></html>`;
  const browser = await context(ctx);
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const filePath = outDir + "/document.pdf";
    const bytes = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
    });
    const doc = await PDFDocument.load(bytes);
    if (doc.getPageCount() !== pages.length)
      fail("PAPER_PAGE_COUNT", "精确版式的实际输出页数与源码不一致", 422);
    await fs.writeFile(filePath, bytes);
    await fs.writeFile(outDir + "/rendered.html", html);
    return {
      filePath,
      previewPath: filePath,
      pages: pages.length,
      mime: "application/pdf",
      previewMime: "application/pdf",
      previewStatus: "ready",
      extension: "pdf",
    };
  } finally {
    await browser.close();
  }
}
