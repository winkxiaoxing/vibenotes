import { PDFDocument, PDFName, rgb } from "pdf-lib";
import { loadDocumentFonts } from "./fonts.js";
import { katexCSS } from "./browser.js";
import { fail } from "../core/utils.js";
const MM = 72 / 25.4,
  PX = 96 / 25.4;

// Measure and typeset with identical page width, fonts, line boxes and inset.
// In particular, a browser viewport is NOT the printable width of a footnote.
async function sheet(context, state, input) {
  const page = await context.newPage(),
    v = input.design?.tokens?.semantic;
  const { width, left, right } = state;
  await page.setViewportSize({ width: Math.ceil(width * PX), height: 1200 });
  await page.emulateMedia({ media: "print" });
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
    @page{margin:0}*{box-sizing:border-box}
    html,body{margin:0;padding:0;color:${input.note.renderConfig.text || "#25354a"}}
    section{width:${width - left - right - 0.6}mm;margin-left:${left}mm;border-top:${v?.["note.rule"] ?? 0.5}pt solid ${input.design?.tokens?.color.rule || "#b8c3c6"};
      padding:4pt 0 1pt;font:${v?.["note.size"] ?? 8.5}pt/${v?.["note.lineHeight"] ?? 1.4} "Noto Sans CJK SC",sans-serif;overflow-wrap:anywhere}
    aside{display:grid;grid-template-columns:3.5em minmax(0,1fr);gap:.5em}
    aside+aside{margin-top:${v?.["note.gap"] ?? 3}pt}b{font-weight:500;text-align:right;white-space:nowrap}
    p,pre,ul,ol,blockquote{margin:0}pre{white-space:pre-wrap}a{color:inherit}
    img,svg{max-width:100%}.footnote-backref{display:none}
    </style><body><section></section></body></html>`);
  await page.addStyleTag({ content: await katexCSS() });
  await page.evaluate((notes) => {
    const container = document.querySelector("section");
    for (const note of notes) {
      const item = document.createElement("aside");
      item.innerHTML =
        "<b>[" + note.number + "]</b><div>" + note.html + "</div>";
      container.append(item);
    }
  }, state.notes);
  await loadDocumentFonts(page, {
    text: await page.evaluate(
      () => document.body.textContent + " 续[]0123456789",
    ),
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map((img) => img.decode().catch(() => {})),
    );
  });
  return page;
}
export async function prepareFootnotes(
  page,
  input,
  { defaultChrome, hasChrome, paperBox },
) {
  const notes = await page.evaluate(() => {
    const notes = [];
    for (const section of document.querySelectorAll(".footnotes")) {
      const targets = [];
      for (const li of section.querySelectorAll("li.footnote-item")) {
        li.querySelectorAll(".footnote-backref").forEach((a) => a.remove());
        notes.push({
          id: li.id,
          number: Number(li.getAttribute("value")) || notes.length + 1,
          html: li.innerHTML,
        });
        const anchor = document.createElement("span");
        anchor.id = li.id;
        anchor.style.cssText = "position:absolute;width:1px;height:1px";
        // A positioned sibling after a column-spanning figure can open an
        // empty fragment in Chromium. Keep the temporary named destination
        // with its first callout. attachFootnotes retargets it in the PDF.
        const ref = document.querySelector('a[href="#' + CSS.escape(li.id) + '"]');
        if (ref) ref.before(anchor);
        else targets.push(anchor);
      }
      section.replaceWith(...targets);
    }
    document.querySelectorAll(".footnotes-sep").forEach((el) => el.remove());
    return notes;
  });
  if (!notes.length) return null;
  const nodes =
    input.documentModel?.nodes.filter((n) => n.kind === "footnote") || [];
  for (const [i, n] of notes.entries()) {
    n.line = nodes[i]?.line;
    n.nodeId = nodes[i]?.id;
  }
  const letter = paperBox?.size === "Letter";
  const width = paperBox?.widthMm ?? (letter ? 215.9 : 210),
    height = paperBox?.heightMm ?? (letter ? 279.4 : 297);
  const pad = letter
    ? (input.note.renderConfig.publicationStyle === "iclr" ? 108 : 36) / MM
    : 19;
  const top = paperBox?.top ?? (defaultChrome ? 0 : hasChrome ? 14 : 0);
  const bottomBase =
    paperBox?.bottom ?? (defaultChrome ? 10 : hasChrome ? 14 : 0);
  const state = {
    notes,
    width,
    height,
    top,
    left: paperBox?.left ?? pad,
    right: paperBox?.right ?? pad,
    bottomBase,
  };
  const measure = await sheet(page.context(), state, input);
  try {
    const px = await measure
      .locator("section")
      .evaluate((el) => el.getBoundingClientRect().height);
    const max = Math.min(
      input.design?.tokens?.semantic["paper.note.maxHeight"] ?? 60,
      (height - top - bottomBase) * 0.4,
    );
    state.reserve = Math.min(Math.floor(max), Math.ceil(px / PX + 2));
  } finally {
    await measure.close();
  }
  const minHeight = paperBox
    ? 0
    : (defaultChrome ? 984 : hasChrome ? 922.28 : 1018.2857) -
      (state.reserve * PX) / 1.1023622047;
  await page.addStyleTag({
    content: `@page{size:${width}mm ${height}mm;margin:${top}mm ${paperBox?.right ?? 0}mm ${bottomBase + state.reserve}mm ${paperBox?.left ?? 0}mm}
    html body .m-doc-stack article.m-paper[data-mature-style]{min-height:${minHeight}px!important}`,
  });
  return state;
}

// The renderer can split only at grapheme boundaries outside mathematical and
// image atoms. Range cloning keeps emphasis, links and other inline structure.
function paginateNotes({ notes, reserved, continuation, bodyPages }) {
  const section = document.querySelector("section"),
    items = [...section.children];
  section.replaceChildren();
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  function split(body, budget) {
    const boundaries = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        for (const { index, segment } of segmenter.segment(node.data))
          boundaries.push([
            node,
            index + segment.length,
            /[\s，。、；]/.test(segment),
          ]);
      } else if (
        node.matches?.(".katex,.katex-display,svg,img,br,math,table")
      ) {
        boundaries.push([
          node.parentNode,
          [...node.parentNode.childNodes].indexOf(node) + 1,
          true,
        ]);
      } else node.childNodes.forEach(walk);
    };
    const original = body.cloneNode(true);
    walk(original);
    const range = document.createRange();
    function prefix(n) {
      range.selectNodeContents(original);
      range.setEnd(boundaries[n - 1][0], boundaries[n - 1][1]);
      body.replaceChildren(range.cloneContents());
    }
    let low = 0,
      high = boundaries.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      prefix(mid);
      if (section.getBoundingClientRect().height <= budget) low = mid;
      else high = mid - 1;
    }
    if (!low) return null;
    for (let i = low; i >= Math.max(1, low - 18); i--)
      if (boundaries[i - 1][2]) {
        low = i;
        break;
      }
    prefix(low);
    range.selectNodeContents(original);
    range.setStart(boundaries[low - 1][0], boundaries[low - 1][1]);
    const tail = original.cloneNode(false);
    tail.append(range.cloneContents());
    return tail;
  }
  const pages = [];
  let page = 1,
    fragments = [];
  function flush() {
    if (fragments.length)
      pages.push({
        page,
        html: section.outerHTML,
        fragments,
        height: section.getBoundingClientRect().height,
      });
    section.replaceChildren();
    fragments = [];
    page++;
  }
  for (const [i, note] of notes.entries()) {
    while (page < note.page) flush();
    let item = items[i],
      continued = false;
    while (item) {
      const budget = page <= bodyPages ? reserved : continuation;
      section.append(item);
      if (section.getBoundingClientRect().height <= budget) {
        fragments.push({ id: note.id, continued });
        break;
      }
      const next = item.cloneNode(true);
      const tail = split(item.lastElementChild, budget);
      if (!tail) {
        item.remove();
        if (!fragments.length) return { error: note, page };
        item = next;
        flush();
        continue;
      }
      fragments.push({ id: note.id, continued });
      flush();
      if (!tail.textContent.trim() && !tail.querySelector("img,svg,math"))
        break;
      next.firstElementChild.textContent = "[" + note.number + " 续]";
      next.lastElementChild.replaceWith(tail);
      continued = true;
      item = next;
      if (pages.length > 512) return { error: note, page };
    }
  }
  flush();
  return { pages };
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
    refs = new Map(state.notes.map((n) => [n.id, []]));
  for (const [index, p] of doc.getPages().entries()) {
    const annots = p.node.Annots();
    for (let i = 0; i < (annots?.size() || 0); i++) {
      const annotation = annots.lookup(i),
        dest = annotation.lookup(PDFName.of("Dest"));
      if (dest instanceof PDFName)
        refs.get(dest.decodeText())?.push({ page: index + 1, annotation });
    }
  }
  for (const n of state.notes) {
    n.page = refs.get(n.id)[0]?.page;
    if (!n.page)
      fail("FOOTNOTE_REFERENCE_MISSING", "实际 PDF 未找到脚注引用链接", 422, {
        line: n.line,
        nodeId: n.nodeId,
        actual: n.id,
        suggestion: "检查脚注语法及正文引用",
      });
  }
  state.notes.sort((a, b) => a.page - b.page || a.number - b.number);
  const footer = await sheet(browserContext, state, input);
  try {
    state.bodyPages = doc.getPageCount();
    const full =
      state.height - Math.max(10, state.top) - Math.max(10, state.bottomBase);
    const result = await footer.evaluate(paginateNotes, {
      notes: state.notes,
      reserved: (state.reserve - 1.6) * PX,
      continuation: (full - 1.6) * PX,
      bodyPages: state.bodyPages,
    });
    if (result.error)
      fail(
        "FOOTNOTE_CAPACITY",
        "单个不可拆分的公式、表格或图片超出脚注区",
        422,
        {
          nodeId: result.error.nodeId,
          line: result.error.line,
          page: result.page,
          actual: state.reserve,
          suggestion: "将该对象移到正文或调大脚注区上限",
        },
      );
    const { pages } = result;
    // The final continuation can use a whole text area. A small bottom
    // strip on an otherwise blank page would force unnecessary extra pages.
    const sheetHeight =
      pages.at(-1).page > state.bodyPages ? full : state.reserve;
    await footer.addStyleTag({
      content: `@page{size:${state.width}mm ${sheetHeight}mm;margin:0}
      main{height:${sheetHeight - 0.65}mm;display:flex;align-items:flex-end;break-after:page}
      main.continuation{align-items:flex-start}main:last-child{break-after:auto}section{flex-shrink:0}`,
    });
    await footer.evaluate(
      async ({ pages, bodyPages }) => {
        document.body.innerHTML = pages
          .map(
            (p) =>
              (p.page > bodyPages ? '<main class="continuation">' : "<main>") +
              p.html +
              "</main>",
          )
          .join("");
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((img) => img.decode().catch(() => {})),
        );
      },
      { pages, bodyPages: state.bodyPages },
    );
    const strips = await PDFDocument.load(
      await footer.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        omitBackground: true,
      }),
    );
    if (strips.getPageCount() !== pages.length)
      fail("FOOTNOTE_PAGINATION", "脚注打印与测量页数不同，已停止发布", 422, {
        expected: pages.length,
        actual: strips.getPageCount(),
        rule: "S04-R05",
      });
    const embedded = await doc.embedPages(strips.getPages());
    const base = doc.getPage(0).getSize();
    for (const [index, p] of pages.entries()) {
      while (doc.getPageCount() < p.page)
        doc.addPage([base.width, base.height]);
      const page = doc.getPage(p.page - 1),
        extra = p.page > state.bodyPages;
      const y =
        (extra ? Math.max(10, state.bottomBase) : state.bottomBase) * MM;
      const bg = input.design?.tokens?.color.background;
      if (extra && bg)
        page.drawRectangle({
          x: 0,
          y: 0,
          ...base,
          color: rgb(
            ...[1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255),
          ),
        });
      page.drawPage(embedded[index], {
        x: 0,
        y,
        width: page.getWidth(),
        height: sheetHeight * MM,
      });
      for (const { id, continued } of p.fragments)
        if (!continued)
          for (const ref of refs.get(id))
            ref.annotation.set(
              PDFName.of("Dest"),
              doc.context.obj([
                page.ref,
                PDFName.of("XYZ"),
                0,
                y + (extra ? sheetHeight : state.reserve) * MM,
                0,
              ]),
            );
    }
    state.placements = pages.map(({ html, ...p }) => p);
    diagnostics.push({
      code: "FOOTNOTES_PLACED",
      severity: "info",
      rule: "S04-R05",
      message: "已按引用页和实测行高排版可选文字脚注",
      actual: {
        notes: state.notes.length,
        reserveMm: state.reserve,
        pages: state.placements,
      },
    });
    return await doc.save();
  } finally {
    await footer.close();
  }
}
