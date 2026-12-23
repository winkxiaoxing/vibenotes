// Optional, semantic cover compositions. A single, unnumbered frontispiece
// and four ordinary paragraphs (issue, masthead, summary, folio) stay editable.
// Unfamiliar blocks or oversized copy keep the regular flowing cover instead.
import { patterns } from "./editorial-patterns.js";
import { posterEditions } from "./poster-editions.js";
import { posterCode } from "./poster-code.js";
import { composeEditorialPages } from "./editorial-pages.js";
import {
  studioCovers,
  studioInteriors,
  composeCampaign,
} from "./studio-editions.js";
const fonts = {
  sans: '"Noto Sans CJK SC",sans-serif',
  roman: '"Nimbus Roman","Times New Roman","Noto Serif CJK SC",serif',
  serif: '"Noto Serif CJK SC",serif',
  display: 'Impact,"Nimbus Sans Narrow","Liberation Sans Narrow",sans-serif',
  grotesk: '"DejaVu Sans","Noto Sans CJK SC",sans-serif',
  mono: '"Liberation Mono",monospace',
};
const light = "#fff9ed",
  ink = "#122234",
  indigo = "#102c61",
  vermilion = "#b53315";
// Base publication styles intentionally use !important for print parity.
// Only the explicitly selected cover overrides those geometry and type tokens.
const priority = (rules) => rules.replace(/([^;{}]+);/g, "$1!important;");
const editions = {
  ...studioCovers(box),
  ...posterEditions(box),
  grid: {
    background: "#f6f5ee",
    ink: indigo,
    accent: "#1548a0",
    art: "left:0;top:36%;width:100%;height:37%;object-position:center 52%",
    css: `
    .sheet-issue{${box(0, 0, 100, 4, 10, "mono", 700)}border-bottom:1pt solid;letter-spacing:.13em}
    .sheet-flag{${box(0, 6.25, 100, 14, 112, "roman", 400)}letter-spacing:-.052em;line-height:.86}
    .sheet-title{${box(0, 20.5, 100, 6, 26, "serif", 700)}border-top:.55pt solid;padding-top:1.2mm;letter-spacing:-.028em}
    .sheet-sub{${box(0, 27, 100, 4, 11.5)}color:#40566e}
    .sheet-index{${box(0, 43, 27, 22, 26, "roman", 400)}color:#f6f8ff;line-height:1.22;font-style:italic}
    .sheet-description{${box(0, 78, 100, 13, 13, "serif", 400)}border-block:.7pt solid;line-height:1.78}
    .sheet-credit{${box(0, 95, 100, 4, 9.3, "sans", 500)}letter-spacing:.08em}
    `,
  },
  paper: {
    background: "#faa941",
    ink: "#55240f",
    accent: "#973500",
    art: "inset:0;width:100%;height:100%;object-position:center 50%",
    shade:
      "linear-gradient(180deg,#ffdf935a,transparent 31%,transparent 60%,#45140170 78%,#260f06bd)",
    css: `
    .sheet-issue{${box(0, 0, 69, 3, 9.5, "sans", 600)}letter-spacing:.12em}
    .sheet-flag{${box(0, 4.3, 72, 17, 135, "roman", 400)}font-style:italic;letter-spacing:-.067em;line-height:.86}
    .sheet-index{${box(77, 1, 23, 12, 22, "roman")}text-align:right;justify-content:end;border-top:.65pt solid;line-height:1}
    .sheet-title{${box(0, 76, 100, 8, 34, "serif", 700)}letter-spacing:.04em;color:${light};border-bottom:.6pt solid}
    .sheet-sub{${box(75, 14, 25, 7, 11.5, "serif", 600)}justify-content:end;text-align:right;line-height:1.45}
    .sheet-description{${box(0, 85, 74, 14, 11, "serif", 400)}line-height:1.72;color:${light}}
    .sheet-credit{${box(79, 85, 21, 14, 9)}text-align:right;line-height:1.7;justify-content:end;color:${light}}
    `,
  },
  magazine: {
    background: "#093c4a",
    ink: "#fffdf4",
    accent: "#006271",
    art: "inset:0;width:100%;height:100%;object-position:52% center",
    shade:
      "linear-gradient(180deg,#041e2c55,transparent 32%,transparent 58%,#051d23bd 84%,#001620dc)",
    css: `
    .sheet-issue{${box(0, 0, 100, 3.7, 9, "sans", 600)}text-transform:uppercase;letter-spacing:.25em;justify-content:space-between;border-bottom:.6pt solid}
    .sheet-flag{${box(0, 6.2, 100, 16, 126, "roman", 400)}justify-content:center;letter-spacing:-.052em;line-height:.86}
    .sheet-flag span::first-letter{font-style:italic;font-size:1.19em}
    .sheet-sub{${box(0, 22, 100, 4, 11, "serif")}text-align:right;justify-content:end;letter-spacing:.17em}
    .sheet-index{${box(74, 75, 26, 14, 47, "roman", 400)}justify-content:end;text-align:right;font-style:italic}
    .sheet-title{${box(0, 75, 73, 12, 27, "serif", 700)}letter-spacing:.02em}
    .sheet-description{${box(0, 87, 100, 8, 11)}border-top:.6pt solid;line-height:1.52}
    .sheet-credit{${box(0, 96, 100, 4, 9)}letter-spacing:.11em}
    `,
  },
  poster: {
    background: "#f8f7f4",
    ink: "#092379",
    accent: "#0c319a",
    art: "left:4%;top:22.5%;width:92%;height:46%;object-fit:contain;z-index:2;filter:drop-shadow(0 3mm 2.2mm #04153a24)",
    shade:
      "radial-gradient(#07276a19 .16mm,transparent .19mm) 0 0 / 1.22mm 1.22mm",
    css: `
    .sheet-issue{${box(0, 0, 100, 5, 11, "grotesk", 700)}letter-spacing:.08em;border-bottom:1.25pt solid;border-top:4pt solid}
    .sheet-flag{${box(0, 5, 100, 32, 182, "display", 400)}letter-spacing:.012em;text-transform:uppercase}
    .sheet-sub{${box(0, 45, 100, 15, 15, "sans", 700)}justify-content:end;text-align:right;align-items:end;color:${vermilion}}
    .sheet-title{${box(0, 67, 100, 11, 37, "sans", 700)}letter-spacing:-.055em;line-height:1.15;border-bottom:2pt solid}
    .sheet-index{${box(0, 79, 31, 14, 39, "display", 400)}line-height:1;color:${vermilion}}
    .sheet-description{${box(34, 79, 66, 14, 11.5, "sans", 500)}color:${ink};line-height:1.62}
    .sheet-credit{${box(0, 94, 100, 6, 9.5, "sans", 500)}letter-spacing:.12em;border-top:.7pt solid}
    `,
  },
  collage: {
    background: "#f2f1eb",
    ink: "#171f20",
    accent: "#005c64",
    art: "top:23.7%;right:1.7%;width:70%;height:49.5%;object-fit:contain;z-index:2",
    css: `
    .sheet-issue{${box(0, 0, 100, 4, 9.3, "grotesk", 700)}letter-spacing:.1em;border-bottom:2pt solid}
    .sheet-flag{${box(0, 5.2, 100, 13, 88, "grotesk", 700)}letter-spacing:-.065em;line-height:.94}
    .sheet-title{${box(0, 19.5, 34, 15, 31, "sans", 700)}line-height:1.14;align-items:start;letter-spacing:-.025em}
    .sheet-sub{${box(0, 35, 24, 15, 16, "sans", 700)}align-items:start;line-height:1.45;padding-top:3mm;border-top:3pt solid #da5521}
    .sheet-index{${box(0, 53, 22, 18, 25, "grotesk", 700)}color:#005c64;line-height:1.12;align-items:end}
    .sheet-description{${box(0, 79, 100, 12, 12, "sans")}border-top:1pt solid;padding-top:1.4mm;line-height:1.68}
    .sheet-credit{${box(0, 95, 100, 4, 9.5, "sans", 500)}letter-spacing:.09em;padding-left:6.5mm}
    .sheet-credit:before{content:"";width:4mm;height:4mm;background:#da5521;position:absolute;left:0}
    `,
  },
};
// x/y/width/height refer to the live type area, in percent. Artwork alone
// may bleed outside the type area. Point sizes are preferred, never forced.
function box(x, y, width, height, pt, family = "sans", weight = 400) {
  return `left:${x}%;top:${y}%;width:${width}%;height:${height}%;font:${weight} ${pt}pt/1.12 ${fonts[family]};`;
}
function inside(style, accent) {
  const root =
    "html body main.m-doc-stack article.m-paper[data-mature-style]:not(:first-child)";
  const common = `
    & .m-paper-body>h2:first-child {text-wrap:balance;line-height:1.26!important}
    & .m-paper-body>h2:first-child+p {text-wrap:pretty}
    & .m-paper-body .vn-chapter-part {display:inline-block;vertical-align:baseline;text-indent:0;white-space:nowrap}
    & .m-paper-body :is(table,pre) {font-variant-numeric:tabular-nums}
    & .m-paper-body :is(caption,figcaption) {font:500 9.3pt/1.48 ${fonts.sans}!important;text-align:left!important;letter-spacing:.01em}
    & .m-paper-body figure>figcaption {margin-top:4.5pt!important}
    & .m-paper-body>blockquote {break-inside:avoid;border-radius:0!important}
    & .m-paper-body>blockquote p {font-size:10.9pt!important}
    & .m-paper-body p>strong:first-child {color:${accent}!important}
    & .m-paper-body :is(table.m-table,table.vn-structured-table) :is(th,td) {font-variant-numeric:tabular-nums;vertical-align:middle}
  `;
  const styleSheet = {
    ...studioInteriors(fonts),
    grid: `
       & .m-paper-body>h2:first-child {border-bottom:1pt solid #174079!important;padding-bottom:6pt!important}
       & h2 .vn-chapter-part {font:italic 1.48em/.92 ${fonts.roman};padding-right:.5em;letter-spacing:-.025em}
       & .m-paper-body>h3::before {content:"";display:inline-block;background:#174079;width:.42em;height:.42em;margin-right:.44em;vertical-align:.11em}
       & .m-paper-body>h2+p strong:first-child {letter-spacing:.095em}
       & .m-paper-body>pre {border-radius:0!important;border-left:2pt solid #18467b!important;background:#eef2f6!important;color:#122b40!important}
       & .m-paper-body>table:last-of-type tbody tr:last-child td {border-bottom:1pt solid #254c79!important}
       & h2 {font-family:${fonts.sans}!important;font-weight:700!important;color:#123d79!important;letter-spacing:.004em}
       & .m-paper-body table.m-table thead tr th {border-top:1.2pt solid #174079!important;background:#eff3f8!important}
       & .m-paper-body p {font-family:${fonts.serif}!important}
    `,
    paper: `
       & .m-paper-body>h2:first-child {border-bottom:.6pt solid #af7149!important;padding:3pt 0 8pt!important}
       & h2 .vn-chapter-part {font:700 .58em/1.2 ${fonts.serif};vertical-align:.15em;padding-right:.85em;margin-right:.85em;border-right:1pt solid #b06032;letter-spacing:.13em}
       & h3 .vn-chapter-part {font:italic 1.07em/1.15 ${fonts.roman};padding-right:.62em;color:#ad3918}
       & .m-paper-body>h2:first-child+p:first-letter {font-size:2.66em;line-height:.98;float:left;font-weight:700;color:#a03919;padding:.08em .1em 0 0}
       & .m-paper-body>blockquote {padding:8pt 15pt 8pt 29pt!important;position:relative}
       & .m-paper-body>blockquote:before {content:"“";font:46pt/1 ${fonts.roman};position:absolute;left:5pt;top:3pt;color:#b75123}
       & .m-paper-body>blockquote p {font-family:${fonts.serif}!important}
       & .m-paper-body :is(figcaption,caption){color:#7a391f!important}
       & .m-paper-body :is(h2,h3), & .m-paper-title h1 {font-family:${fonts.serif}!important;color:#782a13!important;letter-spacing:.025em}
       & .m-paper-body>p {font-family:${fonts.serif}!important}
       & .m-paper-body>blockquote {border-left:1.8pt solid #bf6138!important;background:#f5eada!important;color:#5f341e!important}
       & .m-table thead th {background:#f2e6d2!important;color:#5b2b15!important}
    `,
    magazine: `
       & .m-paper-body>h2:first-child {font-size:23.2pt!important;letter-spacing:-.01em}
       & h2 .vn-chapter-part {font:600 .46em/1.5 ${fonts.sans};color:#fffcf3;background:#0b4952;vertical-align:.22em;padding:1.7pt 6pt;margin-right:10pt;letter-spacing:.08em}
       & h3 .vn-chapter-part {font:700 .8em/1.23 ${fonts.sans};color:#a33718;vertical-align:.08em;border-bottom:1.5pt solid currentColor;padding-bottom:1.3pt;margin-right:.9em}
       & .m-paper-body>h2:first-child+p {font-family:${fonts.serif}!important;font-weight:600!important}
       & .m-paper-body>figure :is(img,svg) {border:0!important}
       & .m-paper-body>blockquote {background:none!important;border:0!important;border-block:.6pt solid #357881!important;text-align:left;padding:7pt 2pt!important}
       & .m-paper-body>blockquote p {font-family:${fonts.serif}!important;color:#093b42!important;font-weight:600!important}
       & .m-paper-body>h2, & .m-paper-title h1 {font-family:${fonts.serif}!important;color:#063f48!important;letter-spacing:-.02em}
       & .m-paper-body>h3 {color:#005564!important}
       & .m-paper-body blockquote {background:#e5efed!important;border-color:#005564!important}
       & .m-table thead th {background:#0b4852!important;color:#fff!important}
    `,
    poster: `
       & .m-paper-body>h2:first-child {border-bottom:2.5pt solid #102b7b!important;padding:0 0 5pt!important;font-weight:900!important}
       & h2 .vn-chapter-part {font:1.52em/.94 ${fonts.display};color:#c6371b;letter-spacing:.015em;padding-right:.26em}
       & .m-paper-body>h3 {display:flex;align-items:center;gap:7pt;color:#bc321b!important}
       & .m-paper-body>h3::after {content:"";flex:1;height:4.5pt;background:repeating-linear-gradient(-56deg,#d7e0f2 0 2pt,transparent 2pt 5pt)}
       & .m-paper-body .m-metrics>div {border-top:1pt solid #142b78!important;padding:6pt 0!important}
       & .m-paper-body .m-metrics>div:last-child :is(b,strong) {color:#bd2d0d!important}
       & .m-paper-body>blockquote {border-left:3pt solid #c53d21!important}
       & .m-paper-title {border-bottom:2pt solid #102b7b!important}
       & .m-paper-body>h2, & .m-paper-title h1 {letter-spacing:-.035em;color:#0d2879!important}
       & .m-paper-body>h3 {color:#af360f!important}
       & .m-table thead th {background:#102b7b!important;color:#fff!important}
       & .m-paper-body>blockquote {border-color:#d53715!important;background:#fcf1e9!important}
    `,
    collage: `
       & .m-paper-body>h2:first-child {border:0!important;padding-left:0!important}
       & h2 .vn-chapter-part {font:700 .95em/1 ${fonts.grotesk};padding:5pt 6pt 6pt;margin-right:12pt;background:#074f54;color:#fffcf4;box-shadow:3pt 3pt 0 #fb812e}
       & .m-paper-body>h3 {color:#08595d!important}
       & .m-paper-body>h3:before {content:"";display:inline-block;width:.54em;height:.54em;background:#ed731f;border-radius:50%;margin-right:.58em;vertical-align:.07em}
       & .m-paper-body>ol {padding-left:1.9em!important}
       & .m-paper-body>ol li::marker {font:700 10pt ${fonts.mono};color:#a93e0a}
       & .m-paper-body>blockquote {border-color:#eb7225!important;background:#e6efed!important}
       & .m-paper-body>h2, & .m-paper-title h1 {color:#083e44!important;letter-spacing:-.02em}
       & .m-paper-body>h2 {border-left:4pt solid #eb7225!important;padding-left:7pt!important}
       & .m-paper-body>h3 {color:#065d62!important}
       & .m-table thead th {border-color:#086b70!important;background:#e1efeb!important;color:#063e46!important}
    `,
  };
  return (
    `${root}{--m-accent:${accent}}` +
    (common + (styleSheet[style] || "")).replaceAll("&", root)
  );
}
export async function composeEdition(page, design, diagnostics) {
  const key = await page.evaluate(() =>
    document
      .querySelector(
        "article:first-child[data-layout=cover] .vn-frontispiece[data-vn-node^='edition-']",
      )
      ?.dataset.vnNode.slice(8),
  );
  if (Object.hasOwn(patterns, key) && patterns[key].front) {
    if (await composeEditorialPages(page, design, key, diagnostics)) return key;
    return;
  }
  if (!Object.hasOwn(editions, key)) return;
  const { widthMm: w, heightMm: h, marginMm: m } = design.layout;
  const { ink, background, art, shade, css, accent } = editions[key];
  const code = editions[key].qr
    ? posterCode(await page.evaluate(() =>
        document.querySelector("article.m-paper .m-paper-body > p:last-child > a:only-child")?.getAttribute("href"),
      ), editions[key].qr)
    : null;
  const root =
    "html body main.m-doc-stack article.m-paper.vn-edition[data-mature-style]";
  const styles = `
    @page :first{margin:0;background:${background}}
    html body main.m-doc-stack{margin-inline:0!important}
    ${root}[data-mature-style]{width:${w}mm!important;height:${h - 0.32}mm!important;max-width:none!important;
       position:relative!important;isolation:isolate;background:${background}!important;
       padding:${m.top + 0.5}mm ${m.right + 0.5}mm ${m.bottom + 0.5}mm ${m.left + 0.5}mm!important}
    ${root} .sheet-art{display:block;position:absolute;z-index:0;max-width:none!important;max-height:none!important;
       object-fit:cover!important;margin:0!important;border:0!important;padding:0!important;${priority(art + ";")}}
    ${root}:after{content:"";position:absolute;inset:0;background:${shade || "none"};z-index:0;pointer-events:none}
    ${root} .m-paper-body{display:block!important;position:relative;width:100%;height:100%;padding:0!important;margin:0!important;column-count:1!important}
    ${root} .m-paper-body>[data-sheet-field]{box-sizing:border-box;position:absolute!important;display:flex;align-items:center;
       padding:0;margin:0!important;text-indent:0!important;text-align:left;word-break:normal;color:${ink}!important;border:0;background:none;z-index:1}
    ${root} .m-paper-body>[data-sheet-field]>span{flex:none;display:block;max-width:100%;text-wrap:pretty;overflow-wrap:anywhere}
    ${root} .sheet-issue span:has(b){width:100%;display:flex!important;align-items:baseline;justify-content:space-between;gap:1.4em;white-space:nowrap}
    ${root} .sheet-issue span b{font:inherit!important;letter-spacing:inherit!important;color:inherit!important}
    ${root} .sheet-flag span, ${root} .sheet-index span{white-space:nowrap;overflow-wrap:normal}
    ${root} .sheet-index a{font:inherit!important;letter-spacing:inherit!important;color:inherit!important;text-decoration:none!important}
    ${root} .vn-poster-code{display:block;position:absolute;z-index:3;line-height:0;padding:0;margin:0}
    ${root} .vn-poster-code svg{display:block;width:100%!important;height:100%!important;max-height:none!important}
    ${priority(css.replace(/}/g, ";}").replace(/;;/g, ";")).replace(/\.sheet-([a-z]+)/g, root + " .m-paper-body>[data-sheet-field].sheet-$1")}
    ${root}[data-tone=night] .m-paper-body>[data-sheet-field]{color:#fff2d8!important;text-shadow:0 .2mm 2mm #220600a6}
    ${root}[data-tone=night]:after{background:linear-gradient(#260b04a3,transparent 45%,#240b04b8 82%,#130703ef)}
    ${inside(key, accent)}
  `;
  const outcome = await page.evaluate(
    async ({ styles, key, code }) => {
      const original = document.querySelector("article.m-paper");
      const card = original.cloneNode(true);
      const body = card.querySelector(".m-paper-body");
      const hero = body.querySelector(".vn-frontispiece"),
        img = hero.querySelector("img");
      const text = [...body.children].filter((el) => el.localName === "p");
      const title = card.querySelector(".m-paper-title");
      if (
        !img ||
        hero.querySelectorAll("img").length !== 1 ||
        hero.textContent.trim() ||
        body.children.length !== 5 ||
        text.length !== 4 ||
        !title?.querySelector("h1") ||
        title.querySelector(".vn-keywords,.vn-abstract") ||
        title.children.length > 3
      )
        return "structure";
      const fields = [
        ...text,
        title.querySelector("h1"),
        title.querySelector(".vn-subtitle"),
        title.querySelector(".vn-byline"),
      ];
      const names = [
        "issue",
        "flag",
        "description",
        "index",
        "title",
        "sub",
        "credit",
      ];
      const css = document.createElement("style");
      css.textContent = styles;
      document.head.append(css);
      card.classList.add("vn-edition");
      card.dataset.edition = key;
      img.className = "sheet-art";
      img.dataset.vnNode = hero.dataset.vnNode;
      card.prepend(img);
      hero.remove();
      for (const [i, node] of fields.entries()) {
        if (!node) continue;
        const field = names[i];
        node.className = "sheet-" + field;
        node.dataset.sheetField = field;
        const span = document.createElement("span");
        const issue =
          field === "issue" &&
          node.childElementCount === 0 &&
          node.textContent.trim().split(/\s{8,}/);
        if (issue?.length === 2) {
          node.replaceChildren();
          for (const part of issue) {
            const label = document.createElement("b");
            label.textContent = part;
            span.append(label);
          }
        } else if (key === "paper" && field === "credit") {
          const parts = node.textContent.split("　·　");
          node.replaceChildren();
          for (const part of parts) {
            if (span.childNodes.length)
              span.append(document.createElement("br"));
            span.append(part);
          }
        } else span.append(...node.childNodes);
        node.append(span);
        body.append(node);
      }
      title.remove();
      if (code) {
        const link = document.createElement("a");
        link.className = "vn-poster-code";
        link.href = code.href;
        link.setAttribute("aria-label", code.href);
        Object.assign(link.style, { left: code.x + "%", top: code.y + "%",
          width: code.mm + "mm", height: code.mm + "mm" });
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 " + code.side + " " + code.side);
        svg.style.backgroundColor = "#fff";
        const mark = document.createElementNS(svg.namespaceURI, "path");
        mark.setAttribute("d", code.path);
        mark.setAttribute("fill", "#0a0a12");
        svg.append(mark);
        link.append(svg);
        body.append(link);
      }
      original.replaceWith(card);
      await img.decode();
      if (key === "paper" && img.naturalWidth && img.naturalHeight) {
        // Estimate the ink contrast on the top quarter of the supplied photo.
        const sample = document.createElement("canvas");
        sample.width = sample.height = 1;
        const context = sample.getContext("2d");
        context.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          img.naturalHeight * 0.22,
          0,
          0,
          1,
          1,
        );
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
        if (r * 0.21 + g * 0.72 + b * 0.07 < 128) card.dataset.tone = "night";
      }

      await document.fonts.ready;
      const px = (el, key) => parseFloat(getComputedStyle(el)[key]) || 0;
      for (const el of fields.filter(Boolean)) {
        const span = el.firstElementChild;
        const field = el.dataset.sheetField;
        const height =
          el.clientHeight - px(el, "paddingTop") - px(el, "paddingBottom");
        const width =
          el.clientWidth - px(el, "paddingLeft") - px(el, "paddingRight");
        const large = field === "flag" || field === "index";
        let size = px(el, "fontSize");
        const min = large
          ? Math.max(size * 0.39, 17)
          : Math.max(size * 0.6, 11);
        const fit = () =>
          span.scrollWidth <= width + 1 && span.offsetHeight <= height + 1;
        for (let i = 0; !fit() && size > min && i < 45; i++) {
          size = Math.max(min, size * 0.968);
          el.style.setProperty("font-size", size + "px", "important");
        }
        if (!fit()) {
          card.replaceWith(original);
          css.remove();
          return field;
        }
      }
      // Extract only the author's existing short time, date or number.
      // Styled headings with links, formulas or long prefixes keep natural flow.
      for (const heading of document.querySelectorAll(
        "article:not(:first-child) .m-paper-body>:is(h2,h3)",
      )) {
        if (
          heading.childElementCount ||
          heading.parentElement.querySelector("[data-vn-node^=campaign-]")
        )
          continue;
        const parts = /^([^\s]{1,6})　(.+)$/.exec(heading.textContent);
        if (!parts) continue;
        const badge = document.createElement("span");
        badge.className = "vn-chapter-part";
        badge.textContent = parts[1];
        heading.replaceChildren(badge, parts[2]);
      }
      return "ok";
    },
    { styles, key, code },
  );
  if (outcome === "ok") {
    await composeEditorialPages(page, design, key, diagnostics);
    if (key === "poster") {
      for (const id of await composeCampaign(page, design))
        diagnostics.push({
          code: "EDITION_REFLOW",
          severity: "info",
          message: "广告内页改用自然排版。",
          actual: id,
        });
    }
    return key;
  }

  diagnostics.push({
    code: "EDITION_REFLOW",
    severity: "info",
    message: "封面内容超出预设，已切换为自然排版。",
    actual: outcome,
    suggestion: "保留扉页插图、期次、刊名、导语和编号，较长内容移至内页。",
  });
}
