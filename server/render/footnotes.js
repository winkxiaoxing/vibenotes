import { PDFDocument, PDFName } from "pdf-lib";
import { loadDocumentFonts } from "./fonts.js";
import { katexCSS } from "./browser.js";
import { fail } from "../core/utils.js";
const MM = 72 / 25.4;
// Chromium provides text, shaping and fonts; PDF-lib only places its vector footer pages.
export async function prepareFootnotes(
  page,
  input,
  { defaultChrome, hasChrome, paperBox },
) {
  const state = await page.evaluate((margin) => {
    const notes = [...document.querySelectorAll("li.footnote-item")].map(
      (li) => ({
        id: li.id,
        number: Number(li.id.match(/fn(\d+)$/)?.[1] || 1),
        html: li.innerHTML,
      }),
    );
    if (!notes.length) return { notes: [], height: 0 };
    for (const section of document.querySelectorAll(".footnotes")) {
      const anchors = [...section.querySelectorAll("li.footnote-item")].map(
        (li) => {
          const span = document.createElement("span");
          span.id = li.id;
          // A trailing inline box would create a complete line after a full
          // page, occasionally turning the footnote target into a blank page.
          span.style.cssText = "position:absolute;width:1px;height:1px";
          return span;
        },
      );
      section.replaceWith(...anchors);
    }
    document.querySelectorAll(".footnotes-sep").forEach((el) => el.remove());
    const box = document.createElement("section");
    box.style.cssText = `position:absolute;top:0;left:-3000px;box-sizing:border-box;width:794px;padding:7px ${margin ? margin + "mm" : "72px"} 3px;font:${margin ? "9pt" : "10px"}/1.45 "Noto Sans CJK SC",sans-serif`;
    box.innerHTML =
      '<ol style="margin:0;padding-left:16px">' +
      notes.map((n) => "<li>" + n.html + "</li>").join("") +
      "</ol>";
    box.querySelectorAll(".footnote-backref").forEach((a) => a.remove());
    document.body.append(box);
    const height = box.getBoundingClientRect().height;
    box.remove();
    return { notes, height };
  }, paperBox?.left);
  if (!state.notes.length) return null;
  const reserve = Math.ceil((state.height * 25.4) / 96 + 3);
  if (reserve > 65)
    fail("FOOTNOTE_CAPACITY", "脚注总量超过单页脚注安全区", 422, {
      suggestion: "缩短脚注或将长注释转为附录；正文不会被裁切",
    });
  const bottomBase =
      paperBox?.bottom ?? (defaultChrome ? 10 : hasChrome ? 14 : 0),
    bottom = bottomBase + reserve,
    top = paperBox?.top ?? (defaultChrome ? 0 : hasChrome ? 14 : 0),
    minHeight = paperBox
      ? 0
      : (defaultChrome ? 984 : hasChrome ? 922.28 : 1018.2857) -
        (reserve * 96) / 25.4 / 1.1023622047;
  await page.addStyleTag({
    content: `@page{size:${paperBox?.size || "A4"};margin:${top}mm ${paperBox?.right ?? 0}mm ${bottom}mm ${paperBox?.left ?? 0}mm}html body .m-doc-stack article.m-paper[data-mature-style]{min-height:${minHeight}px!important}`,
  });
  return {
    ...state,
    reserve,
    bottomBase,
  };
}
export async function attachFootnotes(
  bytes,
  state,
  browserContext,
  input,
  diagnostics,
) {
  if (!state) return bytes;
  const doc = await PDFDocument.load(bytes),
    byId = new Map(state.notes.map((n) => [n.id, n]));
  let placed = 0;
  for (const page of doc.getPages()) {
    const annots = doc.context.lookup(page.node.get(PDFName.of("Annots")));
    if (!annots) continue;
    const refs = [];
    for (let j = 0; j < annots.size(); j++) {
      const annotation = doc.context.lookup(annots.get(j)),
        destination = annotation.get(PDFName.of("Dest"));
      if (destination instanceof PDFName) {
        const name = destination.decodeText();
        if (byId.has(name)) refs.push({ id: name, annotation });
      }
    }
    if (!refs.length) continue;
    const notes = [...new Set(refs.map((r) => r.id))].map((id) => byId.get(id)),
      color = input.note.renderConfig.text || "#25354a",
      background = input.note.renderConfig.background || "#ffffff";
    const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>@page{margin:0}html,body{margin:0;padding:0;background:${background};color:${color}}section{box-sizing:border-box;margin-inline:${input.design?.layout?.marginMm?.left ?? 19}mm;padding:7px 0 3px;font:${input.design?.tokens ? "9pt" : "10px"}/1.45 'Noto Sans CJK SC',sans-serif;border-top:1px solid #b8c3c6}ol{margin:0;padding-left:16px}li{padding:2px 0}p{margin:0}a{color:${color}}.footnote-backref{display:none}</style><body><section><ol>${notes.map((n) => `<li value="${n.number}">${n.html}</li>`).join("")}</ol></section></body></html>`;
    const footer = await browserContext.newPage();
    try {
      await footer.setContent(html);
      await loadDocumentFonts(footer);
      await footer.addStyleTag({ content: await katexCSS() });
      await footer.evaluate(() => document.fonts.ready);
      const height = await footer
        .locator("section")
        .evaluate((el) => el.getBoundingClientRect().height);
      const mm = Math.ceil((height * 25.4) / 96 + 1);
      if (mm > state.reserve)
        fail("FOOTNOTE_CAPACITY", "脚注超出预留安全区", 422);
      const pdf = await footer.pdf({
          width: "210mm",
          height: mm + "mm",
          margin: { top: 0, bottom: 0, left: 0, right: 0 },
          printBackground: true,
        }),
        [embedded] = await doc.embedPdf(pdf),
        y = state.bottomBase * MM;
      page.drawPage(embedded, {
        x: 0,
        y,
        width: page.getWidth(),
        height: mm * MM,
      });
      for (const ref of refs)
        ref.annotation.set(
          PDFName.of("Dest"),
          doc.context.obj([page.ref, PDFName.of("XYZ"), 0, y + mm * MM, 0]),
        );
      placed += notes.length;
    } finally {
      await footer.close();
    }
  }
  if (!placed)
    fail("FOOTNOTE_REFERENCE_MISSING", "实际 PDF 未找到脚注引用链接", 422, {
      suggestion: "检查脚注语法及正文引用",
    });
  diagnostics.push({
    code: "FOOTNOTES_PLACED",
    severity: "info",
    message: `已按实际 PDF 引用页放置 ${placed} 条可选择文字脚注；所有正文页预留一致的脚注安全区`,
  });
  return doc.save();
}
