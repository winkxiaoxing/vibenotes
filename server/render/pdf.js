import { printExhibits } from "./print-exhibits.js";
import { worklogCSS, worklogLayouts, articleLayouts } from "./worklog.js";
import fs from "node:fs/promises";
import { PDFDocument, rgb } from "pdf-lib";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parseHTML } from "linkedom";
import {
  markdown,
  splitPages,
  hint,
  transformBody,
  bodyTitle,
} from "./markdown.js";
import { context, katexCSS, diagram } from "./browser.js";
import { prepareFootnotes, attachFootnotes } from "./footnotes.js";
import {
  publication,
  footnoteDefinitions,
  withFootnoteDefinitions,
} from "./publication.js";
import { escape, fail } from "../core/utils.js";
import { loadDocumentFonts } from "./fonts.js";
import { isFixedPaper, renderFixedPaper } from "./paper-layout.js";
import { metadataMarkup } from "./block-layout.js";
import { attachPageFurniture, pageLabel } from "./page-furniture.js";
import { paperCSS } from "./design.js";
import { fitPaper, inspectPrint } from "./layout-audit.js";
import { balancePaper } from "./page-balance.js";
import { composeEdition } from "./edition.js";
import { publishJournal } from "./journal.js";
import { attachPDFMotion } from "./motion-export.js";

const exec = promisify(execFile);
const token = (
  value,
  input,
  page = '<span class="pageNumber"></span>',
  pages = '<span class="totalPages"></span>',
) =>
  escape(value || "").replace(
    /\{(project|title|page|pages)\}/g,
    (_, key) =>
      ({
        project: escape(input.project.name),
        title: escape(
          input.documentModel?.metadata?.shortTitle || input.note.title,
        ),
        page,
        pages,
      })[key],
  );
function printChrome(input, part) {
  const ch = input.note.renderConfig.chrome || {},
    c = ch[part] || {},
    number = part === "footer" && ch.pageNumbers?.enabled;
  if (input.design?.tokens) {
    const { left, right } = input.design.layout.marginMm;
    const side =
      "overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0";
    const color = input.design.tokens.color.muted;
    return `<div style="box-sizing:border-box;width:100%;display:flex;align-items:center;gap:10pt;padding:0 ${right}mm 0 ${left}mm;color:${color};font:9pt/1.35 'Noto Sans CJK SC',sans-serif"><span style="${side};flex:1">${c.enabled ? token(c.left, input) : ""}</span><span style="${side};flex:1;text-align:right">${c.enabled ? token(c.right, input) : ""}</span>${number ? '<span style="white-space:nowrap"><span class="pageNumber"></span> / <span class="totalPages"></span></span>' : ""}</div>`;
  }
  return `<div style="font:9px 'Noto Sans CJK SC',sans-serif;display:flex;width:100%;padding:0 7%;color:#566578;justify-content:space-between;gap:15px"><span>${c.enabled ? token(c.left, input) : ""}</span><span>${c.enabled ? token(c.right, input) : ""}${number ? '　<span class="pageNumber"></span> / <span class="totalPages"></span>' : ""}</span></div>`;
}
export async function renderPDF(input, outDir, ctx) {
  if (isFixedPaper(input.note.content))
    return renderFixedPaper(input, outDir, ctx);
  ctx.diagram = (source) =>
    diagram(source, {
      ...ctx,
      design: input.note.renderConfig,
      tokens: input.design?.tokens,
    });
  const c = input.note.renderConfig,
    design = input.design?.tokens ? input.design : null,
    v = design?.tokens.semantic,
    autoCover =
      v?.["paper.cover.enabled"] &&
      !["book-cover", "cover"].includes(hint(input.note.content)),
    cover =
      autoCover || ["book-cover", "cover"].includes(hint(input.note.content)),
    hasCover =
      design &&
      c.themeId === "style-monograph" &&
      c.appearance !== "custom" &&
      hint(input.note.content) === "book-cover",
    manuscript = ["iclr", "robotics"].includes(c.publicationStyle),
    paperBox = manuscript
      ? { size: "Letter", top: 17, bottom: 15 }
      : design
        ? {
            size: design.layout.size,
            widthMm: design.layout.widthMm,
            heightMm: design.layout.heightMm,
            ...design.layout.marginMm,
          }
        : null,
    parts = splitPages(input.note.content, "pdf"),
    css = await fs.readFile("shared/design.css", "utf8"),
    mathCSS = await katexCSS(),
    definitions = footnoteDefinitions(input.note.content),
    articles = [],
    headings = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i],
      layout = hint(p.source) || "article";
    ctx.startLine = p.line;
    let html = await markdown(
      withFootnoteDefinitions(p.source, definitions),
      input,
      ctx,
    );
    const { title, body, plain, sourceId } = bodyTitle(html);
    html =
      layout === "toc"
        ? design
          ? '<nav class="vn-inline-toc"></nav>'
          : '<div class="vn-auto-toc"></div>'
        : transformBody(body, layout);
    if (layout !== "toc" && title)
      headings.push({ text: plain, page: i + 1, level: "h1" });
    const { document } = parseHTML("<html><body>" + html + "</body></html>");
    for (const h of document.querySelectorAll("h2,h3"))
      headings.push({
        text: h.textContent,
        id: h.id,
        page: i + 1,
        level: h.localName,
      });
    const style = c.style || "default",
      bg =
        layout === "book-cover" &&
        style === "monograph" &&
        c.appearance !== "custom"
          ? "#173b34"
          : c.background || "#ffffff",
      ink =
        layout === "book-cover" &&
        style === "monograph" &&
        c.appearance !== "custom"
          ? "#eef5e9"
          : c.text || "#25354a",
      accent =
        layout === "book-cover" &&
        style === "monograph" &&
        c.appearance !== "custom"
          ? "#e0c78d"
          : c.accent || "#315d8c",
      columns =
        layout === "research" ||
        layout === "two-column" ||
        ((manuscript ? c.publicationStyle === "robotics" : c.columns === 2) &&
          !["research-wide", "book-cover", "cover", "toc", ...articleLayouts].includes(layout));
    if (design) {
      const metadata = input.documentModel?.metadata || {};
      const attrs = `data-vn-appearance="${c.appearance || "original"}" data-mature-style="${style}" style="--m-bg:${bg};--m-ink:${ink};--m-accent:${accent};--m-rule:${design.tokens.color.rule};--m-wash:${design.tokens.color.wash}"`;
      const titleText =
        title || (!i && layout !== "toc" ? escape(input.note.title) : "");
      const h1 = titleText
        ? `<h1${sourceId ? ' data-vn-node="' + escape(sourceId) + '"' : ""}>${titleText}</h1>`
        : "";
      if (!i && autoCover) {
        articles.push(
          `<article class="paper m-paper vn-cover" data-layout="cover" ${attrs}><div class="m-paper-title">${h1 || "<h1>" + escape(input.note.title) + "</h1>"}${metadataMarkup(metadata, { cover: true })}</div></article>`,
        );
      }
      const titleBlock =
        !i && autoCover
          ? ""
          : h1
            ? `<div class="m-paper-title">${h1}${!i ? metadataMarkup(metadata) : ""}</div>`
            : "";
      if (!i && autoCover)
        html =
          metadataMarkup({
            abstract: metadata.abstract,
            keywords: metadata.keywords,
          }) + html;
      if (
        !i &&
        v["nav.toc.enabled"] &&
        input.documentModel.nodes.some(
          (n) => n.kind === "heading" && n.role !== "title",
        ) &&
        !input.documentModel.nodes.some((n) => n.kind === "toc") &&
        !parts.some((p) => hint(p.source) === "toc")
      ) {
        html = '<nav class="vn-inline-toc"></nav>' + html;
      }
      if (titleBlock || html.trim() || !autoCover)
        articles.push(
          `<article class="paper m-paper m-layout-${layout}" data-layout="${layout}" ${attrs}>${titleBlock}<div class="m-paper-body ${columns ? "m-columns" : ""}">${html}</div></article>`,
        );
      continue;
    }
    articles.push(
      `<article class="paper m-paper m-layout-${layout}" data-layout="${layout}" data-vn-publication="${c.publicationStyle || ""}" data-vn-publication-first="${i === 0}" data-vn-appearance="${c.appearance || "original"}" data-mature-style="${style}" style="--m-bg:${bg}${c.appearance === "custom" ? "!important" : ""};--m-ink:${ink}${c.appearance === "custom" ? "!important" : ""};--m-accent:${accent}${c.appearance === "custom" ? "!important" : ""};--m-rule:color-mix(in srgb,${ink} 18%,transparent);--m-wash:color-mix(in srgb,${accent} 10%,${bg});font-family:${c.font === "serif" ? "Georgia, Noto Serif CJK SC, serif" : "Noto Sans CJK SC, sans-serif"}"><div class="paper-brand m-brand"><span>${escape(input.project.name.toUpperCase())} / ${style === "paper" ? "RESEARCH ARTICLE" : "DOCUMENT SERIES"}</span><span>${escape(style.toUpperCase())}</span></div><div class="m-paper-title"><div class="m-paper-kicker">${escape({ field: "FIELDNOTES / ENGINEERING LOG", monograph: "MONOGRAPH / TECHNICAL EDITION", paper: "PAPER / SCIENTIFIC STUDY", balance: "BALANCE / DECISION BRIEF" }[style] || "VIBENOTES / DOCUMENT")}</div>${title ? "<h1>" + title + "</h1>" : ""}<div class="m-paper-meta">${input.note.isExample ? "DESIGN SAMPLE　/　合成示例" : escape(input.note.title) + "　/　" + input.note.updatedAt.slice(0, 10)}</div></div><div class="m-paper-body ${columns ? "m-columns" : ""}">${html}</div><div class="paper-foot m-foot"><span>${escape(input.note.title)} · ${style.toUpperCase()}</span><span>${i + 1} / ${parts.length}</span></div></article>`,
    );
  }
  const defaultChrome = !c.chrome && !manuscript,
    chrome = c.chrome || {
      header: { enabled: false },
      footer: {
        enabled: !manuscript,
        left: "{title} · " + (c.style || "VibeNotes").toUpperCase(),
        right: "",
      },
      pageNumbers: { enabled: true },
      showOnFirstPage: true,
    },
    chromeInput = {
      ...input,
      note: { ...input.note, renderConfig: { ...c, chrome } },
    },
    hasChrome =
      chrome.header?.enabled ||
      chrome.footer?.enabled ||
      chrome.pageNumbers?.enabled;
  // Preserve the reference's 720px logical canvas. Chromium handles physical pagination and repeated table heads.
  const printCSS = `@page{size:A4;margin:${defaultChrome ? "0 0 10mm" : hasChrome ? "14mm 0" : "0"}}html,body{overflow:visible!important;max-width:none!important;height:auto!important;background:white!important;margin:0!important;padding:0!important}body{font-family:'Noto Sans CJK SC',sans-serif}.m-doc-stack{zoom:1.1023622047}html body .m-doc-stack article.m-paper[data-mature-style]{box-shadow:none!important;margin:0!important;border-bottom:0!important;break-after:page;page-break-after:always;min-height:${defaultChrome ? "984" : "922.28"}px!important;display:block!important;width:720px!important;max-width:720px!important;overflow:visible!important;position:relative}.m-paper:last-child{break-after:auto}.m-paper .m-foot{display:none!important}.m-paper-body{display:block!important}.m-paper-body.m-columns{column-count:2;column-gap:24px;column-fill:balance}.m-columns>figure,.m-columns>table{break-inside:avoid}.m-table{width:100%;border-collapse:collapse;table-layout:auto;font-size:12px}thead{display:table-header-group}tfoot{display:table-footer-group}tr{break-inside:avoid}h1,h2,h3,h4{break-after:avoid}p,li{orphans:3;widows:3}pre{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;background:#edf1f4;padding:14px;border-radius:4px;font:11px/1.6 monospace}p,li,td,th{overflow-wrap:anywhere}figure{margin:12px 0;break-inside:avoid}figure svg{width:100%;height:auto;max-height:250px}svg{stroke:initial;fill:initial;stroke-width:initial;stroke-linecap:initial;stroke-linejoin:initial;flex-shrink:initial}svg text{font-family:'Noto Sans CJK SC',sans-serif!important}img{max-width:100%;max-height:650px;object-fit:contain}.katex-display{overflow:visible;max-width:100%;font-size:1em;break-inside:avoid}.katex{font-size:1.1em}.footnotes{font-size:10px;border-top:1px solid var(--m-rule);margin-top:20px;padding-top:10px}.footnotes li p{font-size:10px!important}.m-chart svg{max-height:193px!important;width:100%!important}.m-paper-body svg{width:100%;height:auto}.m-paper .m-brand{display:flex;justify-content:space-between}.m-paper .m-paper-title{break-inside:avoid}.m-paper h1{widows:2}.m-paper .m-foot{display:flex;justify-content:space-between}.m-paper .m-metrics,.m-compare,.m-timeline{break-inside:avoid}a{color:var(--m-accent)}.m-paper-body table td,.m-paper-body table th{word-break:normal}.m-layout-book-cover .m-paper-body{min-height:420px}`;
  const tableCSS = `.m-table :is(th,td){font-variant-numeric:tabular-nums;line-height:1.55}.m-table [data-vn-align=right]{text-align:right!important}.m-table [data-vn-align=center]{text-align:center!important}.m-table [data-vn-align=left]{text-align:left!important}.m-table caption{text-align:left;caption-side:top;font-size:11px;color:var(--m-accent);margin-bottom:7px}.m-table a{overflow-wrap:anywhere}.m-columns>.m-table{break-inside:auto}`;
  const manuscriptCSS = manuscript
    ? `
@page{size:Letter;margin:${paperBox.top}mm 0 ${paperBox.bottom}mm}.m-doc-stack{zoom:1}
html body .m-doc-stack article.m-paper[data-mature-style]{box-sizing:border-box;width:612pt!important;max-width:612pt!important;min-height:0!important;padding:0 48pt!important;border:0!important;background:#fff!important;--m-ink:#111;--m-use:10pt;font-family:"Nimbus Roman", "Times New Roman", "Noto Serif CJK SC",serif!important}
html body .m-doc-stack article.m-paper[data-mature-style][data-vn-publication=iclr]{padding-inline:108pt!important;--m-use:10pt}
html body .m-doc-stack article.m-paper[data-mature-style][data-vn-publication=robotics]{padding-inline:36pt!important;--m-use:10pt}
.m-paper .m-paper-kicker,.m-paper .m-paper-meta,.m-paper .m-brand{display:none!important}
.m-paper .m-paper-title{border-bottom:0!important;padding:0!important;margin:0 0 10pt!important}
.m-paper .m-paper-title h1{font:700 19pt/1.16 "Nimbus Roman", "Times New Roman",serif!important;letter-spacing:0!important;color:var(--m-ink)!important;margin:0!important}
.m-paper[data-vn-publication=iclr] .m-paper-title h1{font-variant:small-caps!important}
.m-paper[data-vn-publication=robotics] .m-paper-title h1{text-align:center;font-size:21pt!important}
.m-paper[data-vn-publication=iclr] .m-paper-title h1{font-size:17pt!important;font-weight:400!important}
.m-paper-body{font-size:var(--m-use);line-height:1.2;color:var(--m-ink)}
.m-paper-body.m-columns{column-gap:12pt;column-rule:none!important}
.m-paper-body>p:has(>img[title="wide"]:only-child),.m-paper-body>figure:has(>img[title="wide"]){column-span:all;margin:9pt 0!important}
.m-paper-body>p:has(>img[title="wide"]:only-child)>img,.m-paper-body>figure>img[title="wide"]{width:100%;height:auto;max-height:300pt}
.m-paper .m-paper-body :is(p,li){color:var(--m-ink)!important;font-size:var(--m-use)!important;line-height:1.12!important;margin:0 0 3pt!important;overflow-wrap:normal;hyphens:auto}
.m-paper .m-paper-body>p{text-align:justify}
.m-paper .m-paper-body>p:first-child:has(>strong:first-child){column-span:all;text-align:center;margin-bottom:9pt!important}
.m-paper[data-vn-publication=robotics] .m-paper-body>p:first-child{column-span:all;text-align:center!important;margin-bottom:12pt!important}
.m-paper[data-vn-publication=iclr] .m-paper-body>h2#Abstract{text-align:center;font-variant:small-caps;font-size:11pt!important}
.m-paper[data-vn-publication=iclr] .m-paper-body>h2#Abstract+p{margin-inline:36pt!important}
.m-paper-body>figure:has(>img[title="wide"]){column-span:all}
.m-paper-body>figure:has(>img[title="wide"])>img{max-height:260pt!important}
.m-paper-body>figure:has(>img+img){display:flex;gap:2%;flex-wrap:wrap;align-items:center}
.m-paper-body>figure:has(>img+img)>figcaption{flex-basis:100%}
.m-paper-body>figure>figcaption{text-align:justify}
.m-paper .m-paper-body .vn-structured-table[data-compact=true]{table-layout:fixed;width:100%;font-size:6pt!important}
.m-paper .m-paper-body .vn-structured-table[data-compact=true] :is(th,td){font-size:6pt!important;line-height:1.12!important;padding:2pt .6pt!important;text-align:center!important;overflow-wrap:anywhere!important}
.m-paper .m-paper-body .vn-structured-table[data-compact=true] :is(th,td):first-child{width:12%;text-align:left!important}
.m-paper .m-paper-body :is(h2,h3,h4){color:var(--m-ink)!important;border:0!important;padding:0!important;margin:8pt 0 3pt!important;font:700 11pt/1.18 "Nimbus Roman", "Times New Roman",serif!important}
.m-paper .m-paper-body h2{font-size:11.5pt!important;margin-top:10pt!important;letter-spacing:.01em}
.m-paper .m-paper-body h3{font-size:10.5pt!important;color:var(--m-ink)!important}
.m-paper .m-paper-body h4{font-size:10pt!important;font-style:italic!important}
.m-paper .m-paper-body :is(td,th,figcaption,caption){font-size:8.8pt!important;line-height:1.16!important}
.m-paper .m-paper-body .m-table :is(td,th){padding:2.5pt 3pt!important}
.m-paper .m-paper-body blockquote{margin:3pt 0 7pt!important;padding:0!important;background:none!important;border:0!important;color:var(--m-ink)!important}
.m-paper .m-paper-body .m-formula{margin:3pt 0!important;padding:3pt 0!important;background:none!important}
`
    : "";
  let html = `<!doctype html><html lang="${manuscript ? "en" : input.documentModel?.metadata.language || "zh-CN"}"><head><meta charset="utf-8"><title>${escape(input.note.title)}</title><style>${css}\n${mathCSS}\n${printCSS}\n${tableCSS}\n${manuscriptCSS}\n${paperCSS(design, { cover: hasCover })}${design && parts.some(p => [...worklogLayouts, ...articleLayouts].includes(hint(p.source))) ? worklogCSS : ""}</style></head><body><main class="m-doc-stack">${articles.join("")}</main></body></html>`;
  const published = publication(html, c, input.documentModel, v);
  html = published.html;
  headings.splice(0, headings.length, ...published.headings);
  const browserContext = await context(ctx);
  try {
    const page = await browserContext.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await loadDocumentFonts(page, {
      serif:
        c.font === "serif" ||
        manuscript || (cover && input.note.content.includes("edition-")) ||
        design?.tokens.typography.headingRole === "serif" ||
        parts.some(p => ["log-ledger","log-field"].includes(hint(p.source))),
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].map((i) => i.decode().catch(() => {})),
      );
      // Fit playback controls into the snapshot's existing footprint. A blank
      // controls strip added below a dense article can otherwise create a
      // continuation page containing only chrome.
      for (const image of document.querySelectorAll(".vn-export-motion>img")) {
        const width = image.offsetWidth,
          height = image.offsetHeight,
          strip = (22 * 96) / 72;
        if (height > strip + 90) {
          image.style.width = (width * (height - strip)) / height + "px";
          image.style.height = height - strip + "px";
        }
      }
    });
    if (manuscript && c.paperFlow === "journal") {
      return await publishJournal(page, outDir, input, ctx);
    }
    const edition = design && cover && input.note.content.includes("edition-")
      ? await composeEdition(page, design, ctx.diagnostics)
      : undefined;
    const overflow = design
      ? []
      : await page.evaluate(() =>
          [...document.querySelectorAll(".m-paper-body>*")]
            .filter(
              (e) => e.scrollWidth > e.clientWidth + 3 && e.clientWidth > 0,
            )
            .map((e) => ({ text: e.textContent.slice(0, 80), tag: e.tagName })),
        );
    if (overflow.length)
      fail("CONTENT_WIDTH", "部分元素超出排版宽度；未登记成功成品", 422, {
        code: "CONTENT_WIDTH",
        severity: "error",
        message: "部分元素可能超出排版宽度",
        details: overflow,
        suggestion: "检查宽表或长公式的实际 PDF 页面",
      });
    const pdfFile = outDir + "/document.pdf",
      options = {
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: !!hasChrome && !design,
        headerTemplate: printChrome(chromeInput, "header"),
        footerTemplate: printChrome(chromeInput, "footer"),
      };
    const footnotes = await prepareFootnotes(page, input, {
      defaultChrome,
      hasChrome,
      paperBox,
    });
    const balance=design&&c.paperFlow==="balanced"
      ?await balancePaper(page,design,footnotes?.reserve||0):undefined;
    if (design)
      await fitPaper(page, design, footnotes?.reserve || 0, ctx.diagnostics);
    let bytes =
      !design || articles.some((x) => x.includes("vn-auto-toc"))
        ? await page.pdf(options)
        : null;
    if (articles.some((x) => x.includes("vn-auto-toc"))) {
      await fs.writeFile(pdfFile, bytes);
      let physical = [];
      try {
        physical = (
          await exec(
            process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
            ["-raw", pdfFile, "-"],
            { maxBuffer: 16 * 1024 * 1024, signal: ctx.signal },
          )
        ).stdout.split("\f");
      } catch {}
      const clean = (s) => s.replace(/\s/g, "");
      const toc =
        '<table class="m-table"><thead><tr><th>章节</th><th>标题</th><th>页</th></tr></thead><tbody>' +
        headings
          .map((h, i) => {
            const index = physical.findIndex((p) =>
              clean(p).includes(clean(h.text)),
            );
            return `<tr><td>${String(i + 1).padStart(2, "0")}</td><td>${escape(h.text)}</td><td>${index >= 0 ? index + 1 : h.page}</td></tr>`;
          })
          .join("") +
        "</tbody></table>";
      await page.evaluate(
        (toc) =>
          document
            .querySelectorAll(".vn-auto-toc")
            .forEach((el) => (el.innerHTML = toc)),
        toc,
      );
      // Keep input/debug HTML compact; the PDF already contains embedded glyph subsets.
      if (!design) bytes = await page.pdf(options);
    }
    let proof;
    if (design) {
      proof = await inspectPrint(
        page,
        options,
        design,
        footnotes?.reserve || 0,
        ctx.diagnostics,
      );
      if (
        v["nav.toc.pageNumber"] &&
        (await page.locator(".vn-toc-page").count())
      ) {
        const positions = new Map(
          proof.nodes.map((n) => [n.nodeId, n.start?.page]),
        );
        const labels = Object.fromEntries(
          headings.map((h, i) => {
            const p = positions.get(h.nodeId || h.id);
            const numbers = c.chrome.pageNumbers;
            return [
              h.id,
              p
                ? pageLabel(
                    {
                      ...numbers,
                      format:
                        numbers.format === "fraction"
                          ? "arabic"
                          : numbers.format,
                    },
                    p,
                    proof.pages.length,
                    i + 1,
                  )
                : "",
            ];
          }),
        );
        await page.evaluate((labels) => {
          for (const el of document.querySelectorAll(".vn-toc-page")) {
            el.textContent =
              labels[el.parentElement.getAttribute("href").slice(1)] || "";
          }
        }, labels);
      }
      bytes = await page.pdf(options);
      if ((await PDFDocument.load(bytes)).getPageCount() !== proof.pages.length)
        fail("LAYOUT_UNSTABLE", "印刷测量与成品页数不一致", 422, {
          rule: "S04-R07",
          suggestion: "检查过长目录、公式和图片",
        });
      if (balance) proof.balance=balance;
      if (c.paperFlow === "balanced") proof.exhibits = await printExhibits(page);
      await fs.writeFile(
        outDir + "/layout.json",
        JSON.stringify(proof, null, 2),
      );
      ctx.diagnostics.push({
        code: "LAYOUT_MEASURED",
        severity: "info",
        rule: "S04-R07",
        message: "已测量印刷页与正文块边界",
        actual: {
          pages: proof.pages.length,
          blocks: proof.nodes.length,
          occupancy: proof.pages.map((p) => p.occupancy),
        },
      });
    }
    if (!design && hasChrome && chrome.showOnFirstPage === false) {
      const plain = await page.pdf({
          ...options,
          pageRanges: "1",
          headerTemplate: "<div></div>",
          footerTemplate: "<div></div>",
        }),
        decorated = await PDFDocument.load(bytes),
        first = await PDFDocument.load(plain),
        [replacement] = await decorated.copyPages(first, [0]);
      decorated.removePage(0);
      decorated.insertPage(0, replacement);
      bytes = await decorated.save();
      ctx.diagnostics.push({
        code: "PDF_FIRST_PAGE",
        severity: "info",
        message: "首页装饰通过同尺寸页面合并隐藏；未作 PDF/UA 认证",
      });
    }
    if (
      (defaultChrome || hasCover) &&
      c.style === "monograph" &&
      hint(parts[0].source) === "book-cover"
    ) {
      const cover = await PDFDocument.load(bytes),
        page = cover.getPage(0);
      page.drawRectangle({
        x: 0,
        y: 0,
        width: page.getWidth(),
        // Printing reserves footnote space on every physical page. Continue
        // the cover through that entire safe zone before placing any notes.
        height:
          (((design ? paperBox.bottom : 10) + (footnotes?.reserve || 0)) * 72) /
          25.4,
        color: rgb(0x17 / 255, 0x3b / 255, 0x34 / 255),
      });
      bytes = await cover.save();
      ctx.diagnostics.push({
        code: "BOOK_COVER_CHROME",
        severity: "info",
        message:
          "书封默认延续深绿至裁切边，封面不显示正文页脚；显式页装饰配置优先",
      });
    }
    bytes = await attachFootnotes(
      bytes,
      footnotes,
      browserContext,
      input,
      ctx.diagnostics,
    );
    if (design) {
      const count = (await PDFDocument.load(bytes)).getPageCount();
      while (proof.pages.length < count) {
        const { width, height } = proof.pages[0];
        proof.pages.push({
          page: proof.pages.length + 1,
          width,
          height,
          role: "footnote-continuation",
          occupancy: null,
          contentBottom: 0,
        });
      }
      if (footnotes) {
        for (const strip of footnotes.placements)
          proof.pages[strip.page - 1].footnotes = strip.fragments;
        await fs.writeFile(
          outDir + "/layout.json",
          JSON.stringify(proof, null, 2),
        );
      }
      bytes = await attachPageFurniture(
        bytes,
        browserContext,
        input,
        proof,
        headings,
        cover,
        ctx.diagnostics,
        edition,
      );
    }
    if (footnotes)
      await fs.writeFile(
        outDir + "/footnotes.json",
        JSON.stringify(footnotes, null, 2),
      );
    const placements = await page.evaluate(
      (motions) =>
        motions.map((motion) => {
          const image = document.querySelector(
            `[data-vn-motion="${motion.id}"] img`,
          );
          const rect = image.getBoundingClientRect();
          return {
            ...motion,
            width: rect.width * 0.75,
            height: rect.height * 0.75,
          };
        }),
      ctx.motions || [],
    );
    const animated = await attachPDFMotion(bytes, placements, outDir, ctx);
    bytes = animated.bytes;
    await fs.writeFile(pdfFile, bytes);
    await fs.writeFile(outDir + "/rendered.html", html);
    const doc = await PDFDocument.load(bytes);
    if (!doc.getPageCount()) fail("PDF_EMPTY", "PDF 没有页面", 422);
    return {
      filePath: pdfFile,
      previewPath: pdfFile,
      mime: "application/pdf",
      previewMime: "application/pdf",
      previewStatus: "ready",
      extension: "pdf",
      pages: doc.getPageCount(),
      motion: animated.motion,
      textClip:
        footnotes || design
          ? {
              width: doc.getPage(0).getWidth(),
              top: ((paperBox?.top || 0) * 72) / 25.4,
              height:
                doc.getPage(0).getHeight() -
                (((paperBox?.top || 0) +
                  (footnotes?.bottomBase ?? paperBox?.bottom ?? 0) +
                  (footnotes?.reserve || 0)) *
                  72) /
                  25.4,
            }
          : undefined,
      noteClip: footnotes
        ? {
            bodyPages: footnotes.bodyPages,
            width: doc.getPage(0).getWidth(),
            height: (footnotes.reserve * 72) / 25.4,
            top:
              doc.getPage(0).getHeight() -
              ((footnotes.bottomBase + footnotes.reserve) * 72) / 25.4,
          }
        : undefined,
      textColumns:
        c.publicationStyle === "robotics"
          ? [
              {
                x: 36,
                width: 264,
                height:
                  doc.getPage(0).getHeight() -
                  ((footnotes
                    ? footnotes.bottomBase + footnotes.reserve
                    : paperBox.bottom) *
                    72) /
                    25.4,
              },
              {
                x: 312,
                width: 264,
                height:
                  doc.getPage(0).getHeight() -
                  ((footnotes
                    ? footnotes.bottomBase + footnotes.reserve
                    : paperBox.bottom) *
                    72) /
                    25.4,
              },
            ]
          : undefined,
    };
  } finally {
    await browserContext.close();
  }
}
