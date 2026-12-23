// Print-only treatments for explicitly declared daily entries. A date is
// normal, editable emphasis in the heading. Reusing the page doesn't require
// any document IDs, extra metadata, scripted text or hard-coded coordinates.
export const worklogLayouts = [
  "log-ledger",
  "log-field",
  "log-lab",
  "log-review",
  "log-contrast",
  "log-results",
  "log-retest",
  "log-scan",
  "log-budget",
  "log-decision",
];
export const articleLayouts = [
  "paper-register",
  "paper-evidence",
  "paper-conclusion",
  "paper-protocol",
  "paper-interval",
  "paper-replication",
];
const root =
  "html body main.m-doc-stack article.m-paper[data-mature-style][data-vn-appearance]";
const diary =
  root + ":is(" + worklogLayouts.map((l) => ".m-layout-" + l).join(",") + ")";
const ledger = root + ".m-layout-log-ledger";
const field = root + ".m-layout-log-field";
const lab = root + ".m-layout-log-lab";
const review = root + ".m-layout-log-review";
const contrast = root + ".m-layout-log-contrast";
const results = root + ".m-layout-log-results";
const retest = root + ".m-layout-log-retest";
const scan = root + ".m-layout-log-scan";
const budget = root + ".m-layout-log-budget";
const decision = root + ".m-layout-log-decision";
export const worklogCSS = `
${diary} .m-paper-title{
  margin:0 0 10pt!important;padding:0 0 8pt!important;
  border:none!important;border-bottom:.85pt solid var(--m-accent)!important;break-after:avoid
}
${diary} .m-paper-title h1{
  margin:0!important;line-height:1.3!important;letter-spacing:-.02em!important;
  padding:0!important;max-width:none!important;text-wrap:pretty!important;font-variant-numeric:tabular-nums
}
${diary} h1>em:first-child{
  display:block;font:600 10.5pt/1.45 "Liberation Mono","Noto Sans CJK SC",sans-serif!important;
  color:var(--m-accent);letter-spacing:.05em;margin:0 0 5pt
}
${diary} .m-paper-body>p>strong:first-child,${diary} blockquote strong{
  color:var(--m-accent);font-variant-numeric:tabular-nums
}
${diary} .m-paper-body>blockquote{
  margin:9pt 0 0!important;padding:7pt 10pt!important;break-inside:avoid;
  background:var(--m-wash)!important;border:0!important;border-inline-start:2.5pt solid var(--m-accent)!important
}
${diary} .m-paper-body>blockquote>p{
  font-size:1em!important;text-indent:0!important;line-height:1.55!important;margin:0!important;color:var(--m-ink)!important
}
${diary} .m-paper-body>blockquote>p+p{margin-top:3pt!important}
${diary} .m-paper-body>p:has(>em:only-child){
  font-size:9.4pt!important;line-height:1.44!important;color:var(--vn-muted)!important;
  border-top:.5pt solid var(--m-rule);padding-top:6pt;text-indent:0
}
${diary} .m-paper-body>p>em:only-child{font-style:normal}
${diary} .m-paper-body>p:last-child{margin-bottom:0!important}
${diary} .m-paper-body>h2,${diary} .m-paper-body>h3{break-after:avoid}
${diary} th,${diary} td{font-variant-numeric:tabular-nums}
${ledger} .m-paper-title{border-top:2.8pt solid var(--m-ink)!important;padding-top:5pt!important}
${ledger} .m-paper-title h1,${field} .m-paper-title h1{font-family:"Noto Serif CJK SC",serif!important}
${ledger} .m-paper-title h1 em:first-child{border-bottom:.5pt solid var(--m-rule);padding-bottom:5pt;margin-bottom:7pt}
${ledger} :is(h2,h3){color:var(--m-accent)!important}
${ledger} .m-paper-body>blockquote{border-inline:0!important;border-block:.7pt solid var(--m-accent)!important;background:transparent!important;padding-inline:0!important}
${field} .m-paper-title{border-left:5pt solid var(--m-accent)!important;padding:4pt 0 8pt 13pt!important}
${field} .m-paper-title h1 em:first-child{color:#a63e24}
${field} .m-paper-body table thead th{background:var(--m-ink)!important;color:var(--m-bg)!important}
${lab} .m-paper-title h1>em:first-child{
   background:var(--m-ink);color:var(--m-bg);border-inline-start:7pt solid var(--m-accent);
   padding:5pt 10pt;margin-bottom:8pt;letter-spacing:.08em
}
${lab} .m-paper-body>h3{color:var(--m-accent)!important}
${lab} .m-paper-body>blockquote{border-top:1pt solid var(--m-ink)!important;border-inline:0!important}
${review} .m-paper-title{border:0!important;border-inline-start:4pt solid var(--m-accent)!important;padding:5pt 0 5pt 12pt!important}
${review} .m-paper-title h1>em:first-child{letter-spacing:.08em}
${review} .m-paper-body>h3{color:var(--m-accent)!important;border-top:.5pt solid var(--m-rule);padding-block-start:6pt}
${review} .m-paper-body>blockquote{border-left:none!important;border-block-start:1.2pt solid var(--m-accent)!important}

/* These are flowing print treatments. A paragraph or a second table added
 * to a draft remains in source order and can continue on the next sheet. */
${contrast} .m-paper-title{border:0!important;padding:0!important}
${contrast} h1>em:first-child{border-top:2pt solid var(--m-accent);padding:5pt 0;margin:0 0 5pt;border-bottom:.6pt solid var(--m-rule)}
${contrast} .m-paper-body>h3{border:0!important;padding:0!important;color:var(--m-ink)!important}
${contrast} .m-paper-body>h3+p{border-inline-start:2pt solid var(--m-accent);padding-left:9pt!important}
${contrast} .m-paper-body>blockquote,
${results} .m-paper-body>blockquote,
${scan} .m-paper-body>blockquote{
 display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:14pt;
 background:transparent!important;border:0!important;padding:0!important
}
${diary} .m-paper-body>blockquote:has(>p:only-child){display:block}
${root}:is(.m-layout-log-results,.m-layout-log-contrast,.m-layout-log-scan) .m-paper-body>blockquote>p{
 border-top:1pt solid var(--m-accent);margin:0!important;padding:4pt 0 0
}
${diary} .m-paper-body .vn-structured-table .vn-colgroup{background:var(--m-wash)!important}
${results} .m-paper-title{background:var(--m-ink);padding:9pt 12pt!important;border:0!important}
${results} .m-paper-title h1,${results} .m-paper-title h1>em:first-child{color:var(--m-bg)!important}
${results} .m-paper-title h1>em:first-child{letter-spacing:.13em}
${results} .m-paper-body>h3{color:var(--m-accent)!important}
${results} .m-paper-body table thead tr th{border-block:1pt solid var(--m-ink)!important;background:transparent!important}
${results} .m-paper-body table tbody tr td:last-child{font-weight:650;color:var(--m-accent)!important}
${retest} .m-paper-title{padding:0 0 5pt!important;border-bottom:2pt solid var(--m-ink)!important}
${retest} .m-paper-title h1>em:first-child{text-align:right;font-size:9.8pt!important}
${retest} .m-paper-body table tbody tr:nth-child(even) td{background:var(--m-wash)!important}
${retest} .m-paper-body>h3{float:left;clear:both;width:23%;padding-right:3%;margin:5pt 0 4pt!important;line-height:1.46!important;color:var(--m-accent)!important}
${retest} .m-paper-body>h3+p{margin-inline-start:26%!important;padding:.5pt 0 0!important;border-top:.6pt solid var(--m-rule)}
${diary} .m-paper-body>blockquote{clear:both}
${scan} .m-paper-title{border-top:3pt solid var(--m-ink)!important;border-bottom:0!important;padding:6pt 0 0!important;text-align:center}
${scan} .m-paper-title h1{text-align:center!important}
${scan} .m-paper-body>h3{color:var(--m-accent)!important}
${scan} .m-paper-body table tbody tr td:first-child{font-weight:640}
${scan} .m-paper-body table tbody tr td:last-child{background:var(--m-wash)!important;font-weight:660}
${budget} .m-paper-title{border:0!important;padding:0!important}
${budget} .m-paper-title h1>em:first-child{border-right:21pt solid var(--m-accent);margin-bottom:9pt;background:var(--m-wash);padding:4pt 9pt}
${budget} .m-paper-body>h3{border:0!important;padding:0!important}
${budget} .m-paper-body>blockquote{background:none!important;border-inline:none!important;border-block:1pt solid var(--m-ink)!important;padding:4pt 0!important}
${budget} .m-paper-body table tbody tr td:first-child{font-weight:650;color:var(--m-accent)!important;background:var(--m-wash)!important}
${budget} .m-paper-body table tbody tr:last-child td{border-bottom:1.2pt solid var(--m-ink)!important}
${decision} .m-paper-title{margin-bottom:8pt!important;border:0!important;display:block;padding:0!important}
${decision} .m-paper-title h1{display:grid;grid-template-columns:29% 1fr;gap:12pt;align-items:center;border-block:1.5pt solid var(--m-ink)!important}
${decision} .m-paper-title h1>em:first-child{font-size:10pt!important;margin:0;padding:8pt 9pt;background:var(--m-accent);color:var(--m-bg)}
${decision} .m-paper-body>h3{border-top:.6pt solid var(--m-rule);padding-top:4pt!important;color:var(--m-accent)!important}
${decision} .m-paper-body table tbody tr td:first-child{background:var(--m-ink)!important;color:var(--m-bg)!important;font-weight:640}
${decision} .m-paper-body table tbody tr td:last-child{background:var(--m-wash)!important}
${decision} .m-paper-body>blockquote{border-inline:0!important;border-top:2pt solid var(--m-accent)!important}

/* Table structure is determined by the argument on the page. Keep the
 * native row / column structure intact for text extraction and editing. */
${ledger} .m-paper-body table tbody tr:last-child td{background:var(--m-wash)!important;border-top:1.4pt double var(--m-ink)!important;font-weight:700}
${contrast} .m-paper-body table thead th{background:var(--m-wash)!important;border-bottom:.8pt solid var(--m-accent)!important}
${contrast} .m-paper-body table tbody td:nth-child(even){border-inline-start:.55pt solid var(--m-rule)!important}
${results} .m-paper-body table tbody td:first-child{font-weight:680;color:var(--m-ink)!important}
${results} .m-paper-body table tbody td:last-child{background:var(--m-wash)!important;border-left:1.4pt solid var(--m-accent)!important}
${results} .m-paper-body table:has(th:nth-child(7):last-child) tbody tr td:nth-child(4){background:var(--m-wash)!important;border-right:.6pt solid var(--m-ink)!important;font-weight:650}
${lab} .m-paper-body table thead tr th{background:transparent!important;border-bottom:1pt solid var(--m-accent)!important}
${lab} .m-paper-body table tbody tr td:first-child{font-weight:700;color:var(--m-accent)!important;border-right:.9pt solid var(--m-accent)!important}
${retest} .m-paper-body table thead tr th{background:var(--m-wash)!important;color:var(--m-ink)!important}
${retest} .m-paper-body table tr td:last-child{font-weight:680}
${retest} .m-paper-body table tbody tr td:first-child{background:var(--m-ink)!important;color:var(--m-bg)!important;border-bottom:.6pt solid var(--m-bg)!important}
${scan} .m-paper-body table thead tr th{border-top:0!important;border-bottom:1.2pt solid var(--m-ink)!important}
${scan} .m-paper-body table tbody td:last-child{border-inline-start:.55pt solid var(--m-rule)!important}
${budget} .m-paper-body table tbody tr td{border-inline:.5pt solid var(--m-rule)!important;font-variant-numeric:tabular-nums}
${budget} .m-paper-body table thead th{background:var(--m-wash)!important}
${decision} .m-paper-body table tbody tr td:last-child{border-left:1.5pt solid var(--m-rule)!important}
${review} .m-paper-body table thead th{border-block:solid var(--m-ink)!important;border-width:1.4pt 0 .65pt!important}
${review} .m-paper-body table tbody tr td{border:none!important;border-bottom:.32pt solid var(--m-rule)!important}

${root}.m-layout-paper-register .m-paper-body>h2:first-child,
${root}.m-layout-paper-replication .m-paper-body>h2:first-child{
 background:var(--m-ink)!important;color:var(--m-bg)!important;padding:7pt 11pt!important;border:0!important
}
${root}.m-layout-paper-replication .m-paper-body>h2:first-child span{
 color:inherit!important
}
${root}.m-layout-paper-register .m-paper-body table:first-of-type tbody tr:nth-child(even) td{
 background:var(--m-wash)!important
}
${root}.m-layout-paper-register .m-paper-body table:last-of-type th{
 background:var(--m-accent)!important;color:var(--m-bg)!important
}
${root}.m-layout-paper-evidence .m-paper-body>h2:first-child{
 border:0!important;border-inline-start:5pt solid var(--m-accent)!important;padding-inline-start:10pt!important
}
${root}.m-layout-paper-evidence .m-paper-body table tr td:last-child{
 font-weight:630;color:var(--m-accent)!important
}
${root}.m-layout-paper-conclusion .m-paper-body>h2:first-child{
 border-top:2.6pt solid var(--m-ink)!important;padding:5pt 0!important
}
${root}.m-layout-paper-conclusion .m-paper-body>h3{color:var(--m-accent)!important}
${root}.m-layout-paper-protocol .m-paper-body>h3{
 padding:2pt 6pt!important;border-inline-start:2.8pt solid var(--m-accent)!important;background:var(--m-wash)!important
}
${root}.m-layout-paper-interval .m-paper-body table tr>td:nth-last-child(-n+2){
 background:var(--m-wash)!important;color:var(--m-accent)!important
}
${root}.m-layout-paper-protocol .m-paper-body table thead tr th{
 background:var(--m-ink)!important;color:var(--m-bg)!important
}
${root}.m-layout-paper-protocol .m-paper-body table tbody tr td:nth-last-child(2){
 border-inline-start:1.4pt solid var(--m-ink)!important
}
${root}.m-layout-paper-protocol .m-paper-body table tbody tr:nth-child(even) td{
 background:var(--m-wash)!important
}
${root}.m-layout-paper-evidence .m-paper-body table tbody td:first-child{font-weight:660;background:var(--m-wash)!important}
${root}.m-layout-paper-evidence .m-paper-body table tbody td:nth-last-child(2){
 border-inline-start:.65pt solid var(--m-rule)!important;font-weight:700
}
${root}.m-layout-paper-conclusion .m-paper-body table tbody tr td:last-child{
 border-inline-start:1pt solid var(--m-ink)!important;font-weight:700
}
${root}.m-layout-paper-conclusion .m-paper-body table thead tr th{
 background:var(--m-wash)!important;color:var(--m-ink)!important
}
${root}.m-layout-paper-conclusion .m-paper-body table tbody tr td:first-child{
 background:var(--m-ink)!important;color:var(--m-bg)!important;font-weight:660;border-bottom:.4pt solid var(--m-bg)!important
}
${root}.m-layout-paper-interval .m-paper-body table tbody td:nth-last-child(3){
 color:var(--m-accent)!important;font-weight:700;border-inline-start:.7pt solid var(--m-rule)!important
}
${root}.m-layout-paper-interval .m-paper-body>h2:first-child{
 border-block:1.2pt solid var(--m-ink)!important;padding:5pt 0!important
}
`;
