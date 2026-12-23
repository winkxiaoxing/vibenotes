import fs from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { fail } from "../core/utils.js";
import { printExhibits } from "./print-exhibits.js";
import { composeJournal } from "./journal-flow.js";

// Letter sheets in physical points. The fonts, images, formulae, table and
// caption nodes were already resolved by the standard Markdown/PDF path.
const css = String.raw`
@page{size:Letter;margin:0}
body{margin:0!important;padding:0!important}
.j-edition{font-family:'Nimbus Roman','Times New Roman','Noto Serif CJK SC',serif;color:var(--ink);width:612pt;--side:70pt;--small:8.9pt;--serif:'Nimbus Roman','Times New Roman','Noto Serif CJK SC',serif;--sans:'Nimbus Sans','Liberation Sans','Noto Sans CJK SC',sans-serif;--line:#b5c3c2;--paper:#fff}
.j-edition.double{--side:36pt;--small:8.35pt}
.j-edition *{box-sizing:border-box}
.j-page{position:relative;background:var(--paper);width:612pt;height:791.5pt;break-after:page;page-break-after:always;padding:46pt var(--side) 41pt}
.j-page:last-of-type{break-after:auto;page-break-after:auto}
.j-head,.j-folio{position:absolute;left:var(--side);right:var(--side);font:8pt/1.2 var(--sans);display:flex;align-items:baseline;gap:12pt;color:#385153}
.j-head{top:21pt;min-height:16pt;border-bottom:.65pt solid var(--ink)}
.j-head strong{font-size:9pt;color:var(--sig);letter-spacing:.035em}
.j-head em{margin-left:auto;font-family:var(--serif);font-size:9pt;white-space:nowrap}
.j-head span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
.j-folio{bottom:16pt;height:16pt;align-items:end;border-top:.5pt solid var(--line);font-variant-numeric:tabular-nums}
.j-folio strong{font-weight:600;margin-left:auto;color:var(--sig);font-size:9pt}
.j-folio i{font-weight:400;font-style:normal;color:#6a7779}
.j-matter{height:100%;position:relative}
.j-strip,.j-col{display:flex;flex-direction:column;align-items:stretch;min-width:0}
.j-strip>*,.j-col>*{flex-shrink:0;max-width:100%;min-width:0}
.j-cols{display:grid;gap:15pt;grid-template-columns:1fr;align-items:start}
.double .j-cols{grid-template-columns:repeat(2, minmax(0,1fr))}
.j-edition :is(p,ol,ul,blockquote,figure,h1,h2,h3,h4,h5,table,pre){margin:0;padding:0;break-inside:avoid}
.j-col,.j-strip{font-size:var(--size);line-height:var(--lead)}
.j-edition :is(.j-col,.j-strip)>p{padding:0 0 .37em;text-align:justify;text-wrap:pretty;letter-spacing:0;overflow-wrap:anywhere;hyphens:manual}
.j-edition .j-title{font:700 25pt/1.04 var(--serif);color:var(--ink);letter-spacing:-.025em;text-wrap:balance;padding:0 0 7pt}
.j-edition.double .j-title{font-size:24pt}
.j-edition .j-strip>.j-byline{font:9pt/1.26 var(--sans);text-align:left;color:#344e50;margin:0 0 7pt;padding-bottom:7pt;border-bottom:.55pt solid var(--line)}
.j-edition .j-strip>.j-byline strong{color:var(--sig)}
.j-edition .j-lead{font-size:.96em;line-height:1.21;padding:0 0 6pt;border-bottom:.6pt solid var(--line);margin-bottom:5pt}
.j-edition h2{font:700 13.2pt/1.14 var(--serif);color:var(--sig);padding:6pt 0 3pt;text-wrap:balance;letter-spacing:-.008em}
.j-edition h3{font:700 10.7pt/1.16 var(--sans);padding:5pt 0 2.6pt}
.j-edition h4,.j-edition h5{font:bold italic 1.02em/1.14 var(--serif);padding:4pt 0 2pt}
.j-edition .j-col>h2:first-child,.j-edition .j-col>h3:first-child{padding-top:0}
.j-edition .j-col>.j-ref{font-size:var(--small);line-height:1.14;padding:0 0 .42em 1.05em;text-indent:-1.05em;text-align:left}
.j-edition .j-col>.j-headline{font:700 8.6pt/1.2 var(--sans);letter-spacing:.045em;padding:1pt 0 3pt}
.j-edition .j-col>.j-fragment{text-align-last:justify;padding-bottom:0}
.j-edition .j-col>.j-continued{text-indent:0}
.j-edition :is(ol,ul){padding:0 0 3pt 14pt}
.j-edition li{padding:0 0 2pt}
.j-edition blockquote{font-size:.94em;border-inline-start:1.1pt solid var(--line);padding:1pt 0 1pt 8pt;margin:2pt 0 5pt}
.j-edition a,.j-edition sup a{color:var(--sig);text-decoration:none;overflow-wrap:anywhere}
.j-edition code{font-family:'Liberation Mono',monospace;font-size:.87em;color:inherit}
.j-edition .katex{font-size:1em}
.j-edition .katex-display{margin:0;line-height:1.2}
.j-edition :is(eqn,.m-formula){display:block;text-align:center;margin:4pt 0 6pt;padding:0;background:none}
.j-edition figure{padding:5pt 0 8pt;margin:0;display:grid;grid-template-columns:minmax(0,1fr);gap:4pt;align-items:center;justify-items:center}
.j-edition figure.pair{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:10pt}
.j-edition .pair figcaption{grid-column:1/-1}
.j-edition .aside-figure{grid-template-columns:58% 1fr;gap:11pt}
.j-edition .aside-figure figcaption{border-inline-start:.6pt solid var(--line);padding-left:8pt}
.j-edition figure img{display:block;width:100%!important;max-width:100%;height:auto;max-height:222pt;object-fit:contain}
.j-edition .j-strip>figure img{max-height:217pt}
.j-edition.double .j-col figure img{max-height:191pt}
.j-edition :is(figcaption,caption,.j-caption){font:var(--small)/1.2 var(--serif);width:100%;text-align:left;color:#223739}
.j-edition :is(figcaption,caption,.j-caption)>strong:first-child{font:700 .93em/1 var(--sans);color:var(--sig)}
.j-edition .j-data{padding:4pt 0 7pt}
.j-edition .j-caption{margin-bottom:4pt}
.j-edition .j-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11pt;align-items:start}
.j-edition .j-data table{table-layout:auto;width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;border-block:.85pt solid var(--ink);color:var(--ink);font-size:var(--small)}
.j-edition .j-data :is(td,th){font-size:inherit;line-height:1.1;padding:2.15pt 3pt;background:transparent;vertical-align:middle;overflow-wrap:normal}
.j-edition .j-data td{border:0;border-bottom:.25pt solid #d7dfdf}
.j-edition .j-data tr:last-child td{border-bottom:0}
.j-edition .j-data th{border:0;border-bottom:.5pt solid #718789;color:#10393c;font-weight:700;background:#f1f5f3}
.j-edition .j-data table[data-compact=true]{table-layout:fixed;font-size:6.6pt}
.j-edition .j-data table[data-compact=true] :is(th,td){padding:2pt .75pt!important;text-align:center!important}
.j-edition .j-data table[data-compact=true] :is(th,td):first-child{width:12%;text-align:left!important}
.j-edition .j-data table[data-compact=true] tr:has(+tr th) td{border-bottom:.5pt solid var(--ink)}
.j-edition .j-data table[data-compact=true] tr:has(td strong) td{font-weight:bold;color:var(--sig)}
.j-edition .j-data .j-pair table{font-size:7.9pt;table-layout:fixed}
.j-edition .j-data .j-pair :is(td,th):nth-child(2){width:22%;text-align:right!important}
.j-edition .j-data .j-pair :is(th,td){padding:1.7pt 2pt}
.j-edition .j-data .j-index table{font-size:7.65pt}
.j-edition .j-data .j-index :is(td,th):first-child{width:22%}
.j-edition .j-data .j-index :is(td,th):nth-child(2){width:17%;text-align:center!important}
.j-edition .j-data tbody tr:has(td strong) td{color:var(--sig)}
.j-edition .j-col>ul:has(+ul),.j-edition .j-col>ol:has(+ol){padding-bottom:0}
.j-edition .j-notes{position:absolute;bottom:0;width:100%;font:8pt/1.19 var(--serif);overflow-wrap:anywhere;color:#344649}
.j-edition .j-notes:not(:empty){padding-top:4pt;border-top:.5pt solid var(--line);margin-top:6pt}
.j-edition .j-notes aside{display:flex;gap:5pt}
.j-edition .j-notes b{font:700 7.7pt/1.2 var(--sans);color:var(--sig)}
.j-edition .j-notes p{padding-bottom:1.5pt}
.j-edition .j-ref a{color:inherit}
.j-edition .j-strip>.j-companion.j-title{font:700 21pt/1.2 'Noto Serif CJK SC',serif;letter-spacing:-.03em}
.j-edition .j-strip>.j-companion.j-byline{font:9pt/1.5 var(--sans);color:var(--sig);border-bottom:1pt solid var(--sig);margin-bottom:4pt}
.j-edition .j-col>.j-companion:is(p,ul,ol){font:10.3pt/1.48 var(--sans);color:var(--ink);padding-bottom:5pt}
.j-edition .j-companion:is(h2,h3){font:700 12.6pt/1.3 'Noto Serif CJK SC',serif;padding:6pt 0 4pt}
.j-edition figure.j-companion>figcaption,.j-edition .j-companion .j-caption{font:9pt/1.4 var(--sans)}
.j-edition .j-companion.j-data{padding:3pt 0 5pt}
.j-edition .j-companion table{font-family:var(--sans);font-size:9.3pt}
.j-edition .j-companion table :is(th,td){padding:2.9pt 3.5pt}
.j-edition .j-companion :is(b,strong){color:var(--sig)}
/* Lettered observations travel with the related experiment. Preserve the
 * aspect ratio and full field of every original published figure. */
.j-reading:not(.double){--side:57pt}
.j-reading.double{--side:33pt}
.j-reading figure[data-plate="overview"] img{max-height:210pt}
.j-reading figure[data-plate="architecture"]{border-block:.5pt solid var(--line);margin:2pt 0 5pt}
.j-reading figure[data-plate="paired-traces"]{grid-template-columns:1fr 1fr 31%;gap:8pt}
.j-reading figure[data-plate="paired-traces"] figcaption{grid-column:3;grid-row:1;border-inline-start:.6pt solid var(--sig);padding-inline-start:7pt}
.j-reading figure[data-plate="protocol"]{grid-template-columns:58% 1fr;gap:12pt}
.j-reading figure[data-plate="protocol"] img{max-height:197pt}
.j-reading figure[data-plate="tallies"]{grid-template-columns:26% 1fr;gap:8pt;border-top:1pt solid var(--sig)}
.j-reading figure[data-plate="tallies"] figcaption{grid-row:1;grid-column:1}
.j-reading figure[data-plate="wide-strip"]{grid-template-columns:74% 1fr;gap:11pt}
.j-reading figure[data-plate="wide-system"] figcaption{columns:2;column-gap:15pt;column-rule:.45pt solid var(--line);padding-top:3pt;border-top:.6pt solid var(--sig)}
.j-reading figure[data-plate="wide-timing"]{grid-template-columns:73% 1fr;gap:10pt}
.j-reading figure[data-plate="wide-timing"] figcaption{grid-row:1;grid-column:1/-1;border-left:2pt solid var(--sig);padding-left:6pt}
.j-reading figure[data-plate="wide-timing"] img{grid-column:1/-1;max-height:117pt}
.j-reading figure[data-plate="distribution"] figcaption{padding-left:7pt;border-inline-start:1.5pt solid var(--sig)}
.j-reading figure[data-plate="catalogue"] figcaption{grid-row:1;padding-bottom:3pt;border-bottom:.65pt solid var(--line)}
.j-reading figure[data-plate="sequences"] img{max-height:205pt}
.j-reading figure[data-plate="benchmark"]{border-top:1.3pt solid var(--sig);margin-top:3pt}
.j-reading figure[data-plate="wide-instructions"]{grid-template-columns:29% 1fr;gap:10pt}
.j-reading figure[data-plate="wide-instructions"] figcaption{grid-column:1;grid-row:1;padding-right:9pt;border-inline-end:.6pt solid var(--sig)}
.j-reading figure[data-plate="paired-tests"] figcaption{grid-row:1;border-top:1pt solid var(--ink);padding-top:4pt}
.j-reading figure[data-plate="fine-tuning"] figcaption{padding:4pt 6pt;background:#eaf2f1}
.j-reading figure[data-plate="wide-curves"]{grid-template-columns:72% 1fr;gap:8pt}
.j-reading figure[data-plate="wide-curves"] figcaption{border-inline-start:1pt solid var(--sig);padding-left:7pt}
.j-reading figure[data-plate="multi-stage"] figcaption{grid-row:1;padding-left:6pt;border-inline-start:2pt solid var(--ink)}
.j-reading figure[data-plate="outcomes"] figcaption{border-top:.6pt solid var(--ink);padding-top:3pt}
.j-reading .j-data table[data-register="1"]{border-block:0}
.j-reading .j-data table[data-register="1"] th{background:var(--ink);color:#fff;font:700 7.5pt/1.2 var(--sans)}
.j-reading .j-data table[data-register="1"] td:first-child{font-weight:700;color:var(--sig);white-space:nowrap}
.j-reading .j-data table[data-register="1"] tr:nth-child(even) td{background:#f2f5f9}
.j-reading .j-data table[data-register="2"] th{background:none;border-bottom:.65pt solid var(--ink)}
.j-reading .j-data table[data-register="2"] :is(th,td){text-align:center!important;border-bottom:0}
.j-reading .j-data table[data-register="2"] :is(th,td):first-child{text-align:left!important;border-right:.45pt solid var(--line)}
.j-reading .j-data table[data-register="2"] strong{color:var(--sig)}
.j-reading .j-data table[data-compact=true]{font-size:7.1pt;line-height:1.22}
.j-reading .j-data table[data-compact=true] tbody th[colspan]{background:#dce6f2;color:var(--ink);border-top:.65pt solid var(--sig)}
.j-reading .j-data table[data-compact=true] tbody tr:has(th[colspan]) th+th{border-left:1pt solid white}
.j-reading .j-data table:is([data-register="A"],[data-register="B"],[data-register="C"]){font:8.25pt/1.15 var(--sans);font-variant-numeric:tabular-nums}
.j-reading:not(.double) .j-data table[data-register="A"] th{background:transparent;color:var(--sig);border-bottom:.6pt solid var(--sig)}
.j-reading:not(.double) .j-data table[data-register="A"] :is(td,th):nth-child(2){text-align:center!important}
.j-reading:not(.double) .j-data table[data-register="A"] :is(td,th):nth-child(3){text-align:left!important;border-left:.45pt solid var(--line);padding-left:6pt}
.j-reading:not(.double) .j-data table[data-register="A"] :is(td,th):nth-child(6){border-right:.55pt solid var(--sig)}
.j-reading:not(.double) .j-data table[data-register="A"] td:last-child{color:var(--sig);font-weight:700}
.j-reading:not(.double) .j-data table[data-register="B"]{border:0}
.j-reading:not(.double) .j-data table[data-register="B"] th{background:var(--sig);color:white}
.j-reading:not(.double) .j-data table[data-register="B"] td:nth-child(4){background:#e1eaf5;font-weight:700}
.j-reading.double .j-data table[data-register="A"] th{background:none;color:var(--sig);border-bottom:.65pt solid var(--ink)}
.j-reading.double .j-data table[data-register="A"] tr:last-child td{border-top:.9pt solid var(--sig);font-weight:bold}
.j-reading.double .j-data table[data-register="B"]{border-block:0}
.j-reading.double .j-data table[data-register="B"] th{background:var(--ink);color:white}
.j-reading.double .j-data table[data-register="B"] td:last-child{font-weight:700;background:#e8f1ee}
.j-reading.double .j-data table[data-register="C"]{border:0}
.j-reading.double .j-data table[data-register="C"] :is(td,th){text-align:center!important;border:1pt solid white;padding:3pt}
.j-reading.double .j-data table[data-register="C"] th,.j-reading.double .j-data table[data-register="C"] td:first-child{background:#dbe9e5;color:#0e3737;font-weight:700}
.j-reading.double .j-data table[data-register="C"] td{background:#f0f6f5}


`;

export async function publishJournal(page, dir, input, ctx) {
  const c = input.note.renderConfig;
  await page.emulateMedia({ media: "print" });
  await page.addStyleTag({ content: css });
  const proof = await page.evaluate(composeJournal, {
    double: c.publicationStyle === "robotics",
    ink: c.text || "#172526",
    accent: c.accent || "#244f50",
    title: input.note.title,
    chrome: c.chrome || {},
  });
  if (proof.error) fail("JOURNAL_FIT", proof.error, 422, proof);
  const bytes = await page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: false,
  });
  const count = (await PDFDocument.load(bytes)).getPageCount();
  if (count !== proof.pages.length)
    fail("JOURNAL_BREAK", "印刷页与编排页数不同", 422, {
      count,
      planned: proof.pages.length,
    });
  proof.exhibits = await printExhibits(page);
  const file = dir + "/document.pdf";
  await Promise.all([
    fs.writeFile(file, bytes),
    fs.writeFile(dir + "/layout.json", JSON.stringify(proof, null, 2)),
    fs.writeFile(dir + "/rendered.html", await page.content()),
    fs.writeFile(
      dir + "/footnotes.json",
      JSON.stringify(
        {
          notes: proof.notes,
          bodyPages: count,
          placements: proof.pages
            .map((p) => ({ page: p.page, fragments: p.footnotes }))
            .filter((p) => p.fragments.length),
        },
        null,
        2,
      ),
    ),
  ]);
  ctx.diagnostics.push({
    code: "JOURNAL_FLOW",
    severity: "info",
    message: `按栏宽和脚注实际高度编排 ${count} 页，保留 ${proof.notes.length} 条脚注。`,
  });
  return {
    filePath: file,
    previewPath: file,
    mime: "application/pdf",
    previewMime: "application/pdf",
    extension: "pdf",
    previewStatus: "ready",
    pages: count,
    textClip: { width: 612, top: 42, height: 713 },
    journal: proof,
  };
}

// A page turn can insert a running head, a figure, or both between two parts
// of the same paragraph. Rejoin those parts using *only* PDF glyphs within
// the measured text rectangles. Never substitute the Markdown or DOM text.
export function journalReadingOrder(bbox, proof) {
  const fragments = new Map();
  const pages = bbox.split(/<page\s+/).slice(1);
  proof.pages.forEach(({ fragments: boxes }, i) => {
    if (!boxes.length) return;
    const words = Array.from(
      (pages[i] || "").matchAll(
        /<word xMin="([^"]+)" yMin="([^"]+)" xMax="([^"]+)" yMax="([^"]+)">([^<]*)<\/word>/g,
      ),
      (m) => ({
        x: (+m[1] + +m[3]) / 2,
        y: (+m[2] + +m[4]) / 2,
        text: m[5]
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replaceAll("&apos;", "'")
          .replaceAll("&quot;", '"')
          .replaceAll("&amp;", "&"),
      }),
    );
    for (const b of boxes) {
      const text = words
        .filter(
          (p) =>
            p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h,
        )
        .sort((p, q) => (Math.abs(p.y - q.y) < 3.6 ? p.x - q.x : p.y - q.y))
        .map((p) => p.text)
        .join(" ");
      fragments.set(b.order, (fragments.get(b.order) || "") + " " + text);
    }
  });
  return [...fragments.values()].join("\n");
}
