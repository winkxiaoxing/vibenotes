// Field geometry is in percent of the type area and points. Fonts and
// fitting are shared with edition.js, the words remain the author's text.
export function studioCovers(box) {
  function compose(background, ink, accent, art, shade, fields) {
    const css = Object.entries(fields)
      .map(
        ([name, [area, rules = ""]]) =>
          `.sheet-${name}{${box(...area)}${rules}}`,
      )
      .join("\n");
    return { background, ink, accent, art, shade, css };
  }
  const full = "inset:0;width:100%;height:100%;object-position:50% 48%";
  return {
    business: compose(
      "#001f15",
      "#f5faed",
      "#064b38",
      full,
      "linear-gradient(180deg,#001c1744,transparent 45%,transparent 66%,#001c16c4 84%,#001c16ea)",
      {
        issue: [
          [0, 0, 100, 4, 10, "mono", 700],
          "border-bottom:.65pt solid #c8edbb;letter-spacing:.12em",
        ],
        flag: [
          [0, 4.2, 78, 19, 127, "grotesk", 700],
          "letter-spacing:-.075em;color:#d9ff79",
        ],
        index: [
          [74, 8, 26, 9, 25, "mono", 400],
          "justify-content:end;color:#cbefcf",
        ],
        title: [[0, 24, 100, 6, 26, "sans", 700], "letter-spacing:-.025em"],
        sub: [[0, 31, 100, 4, 12], "letter-spacing:.11em"],
        description: [
          [0, 81, 66, 17, 13, "sans", 500],
          "border-top:1pt solid #ccff89;line-height:1.62",
        ],
        credit: [
          [70, 81, 30, 17, 9.2, "sans", 500],
          "border-top:1pt solid #ccff89;justify-content:end;text-align:right;line-height:1.75;color:#d6ff9b",
        ],
      },
    ),
    graphic: compose(
      "#392c61",
      "#f4eeff",
      "#533ba0",
      "left:0;top:21%;width:100%;height:58%;object-fit:contain;object-position:center",
      null,
      {
        issue: [
          [0, 0, 100, 3, 10, "mono", 600],
          "letter-spacing:.15em;color:#69eed4",
        ],
        flag: [[0, 4, 79, 16, 124, "grotesk", 700], "letter-spacing:-.075em"],
        index: [
          [74, 6, 26, 10, 23, "mono", 500],
          "justify-content:end;color:#69eed4",
        ],
        title: [
          [0, 82, 73, 6.5, 25, "sans", 700],
          "color:#69eed4;letter-spacing:-.012em",
        ],
        sub: [
          [74, 82, 26, 6.5, 10.3, "sans", 600],
          "justify-content:end;text-align:right",
        ],
        description: [
          [0, 89, 69, 11, 10.8, "sans"],
          "border-top:.55pt solid #ac9aff;line-height:1.56",
        ],
        credit: [
          [73, 89, 27, 11, 9, "mono"],
          "border-top:.55pt solid #ac9aff;justify-content:end;text-align:right;line-height:1.6",
        ],
      },
    ),
    architecture: compose(
      "#e9dfd0",
      "#332a20",
      "#924627",
      full,
      "linear-gradient(0deg,#170f0dd6,transparent 31%,transparent 70%,#f3eade30)",
      {
        issue: [
          [0, 0, 64, 3, 9.5, "mono", 700],
          "letter-spacing:.135em;color:#7d3522",
        ],
        flag: [
          [0, 5.3, 75, 12, 69, "roman", 400],
          "letter-spacing:-.046em;line-height:1",
        ],
        title: [[0, 17.7, 62, 6, 27, "serif", 700], "letter-spacing:.18em"],
        sub: [[0, 24.6, 65, 4, 12, "serif", 500], "letter-spacing:.1em"],
        index: [
          [68, 87, 32, 10, 35, "roman", 400],
          "justify-content:end;text-align:right;color:#fff9ed",
        ],
        description: [
          [0, 82, 66, 11, 12.8, "serif", 500],
          "color:#fff9ed;line-height:1.75",
        ],
        credit: [
          [0, 95, 100, 4, 9.4, "sans", 500],
          "color:#fff9ed;border-top:.65pt solid;letter-spacing:.14em",
        ],
      },
    ),
    product: compose(
      "#153fcb",
      "#f5f9ff",
      "#1b43bd",
      "top:30%;left:6%;width:88%;height:42%;object-fit:contain;filter:drop-shadow(0 5mm 4mm #06176455)",
      "radial-gradient(ellipse at 70% 55%,#8cafea5c,transparent 65%)",
      {
        issue: [
          [0, 0, 100, 5, 10, "grotesk", 700],
          "border-block:1pt solid #b9ccff;letter-spacing:.06em",
        ],
        flag: [[0, 6, 86, 18, 112, "grotesk", 700], "letter-spacing:-.073em"],
        index: [
          [76, 11, 24, 9, 28, "mono"],
          "color:#9ff5ee;justify-content:end",
        ],
        title: [[0, 76, 100, 8, 26, "sans", 700], "letter-spacing:-.035em"],
        sub: [
          [0, 24, 100, 4, 13, "sans", 500],
          "color:#e0ecff;letter-spacing:.09em",
        ],
        description: [
          [0, 85, 68, 15, 12, "sans", 400],
          "border-top:1pt solid #b9ccff;line-height:1.73",
        ],
        credit: [
          [71, 85, 29, 15, 9, "sans", 500],
          "border-top:1pt solid #b9ccff;justify-content:end;text-align:right;line-height:1.55",
        ],
      },
    ),
    engineering: compose(
      "#051a32",
      "#f3fafc",
      "#01526b",
      "top:30%;left:0;width:100%;height:42%;object-fit:contain",
      null,
      {
        issue: [
          [0, 0, 100, 4.6, 10, "mono", 700],
          "border-bottom:1pt solid #67c5ca;color:#99f1f0;letter-spacing:.14em",
        ],
        flag: [
          [0, 5, 100, 20, 109, "mono", 700],
          "letter-spacing:-.07em;color:#99f1f0",
        ],
        title: [[0, 74, 75, 9, 31, "sans", 700], "letter-spacing:.025em"],
        index: [
          [77, 74, 23, 9, 37, "mono", 700],
          "justify-content:end;color:#ff9a4e",
        ],
        sub: [[0, 24, 90, 5, 14, "sans", 500], "letter-spacing:.08em"],
        description: [
          [0, 86, 69, 13, 12, "sans", 400],
          "border-top:.8pt solid #67c5ca;line-height:1.7",
        ],
        credit: [
          [73, 86, 27, 13, 9, "sans"],
          "border-top:.8pt solid #67c5ca;text-align:right;line-height:1.65;color:#99f1f0",
        ],
      },
    ),
  };
}

export function studioInteriors(font) {
  return {
    business: `
      & .m-paper-body>h2 {color:#063f32!important;letter-spacing:-.035em;border-bottom:1pt solid #063f32!important;padding-bottom:7pt!important}
      & h2 .vn-chapter-part {color:#cfff80;background:#063f32;padding:4pt 6pt;font:700 .85em/1 ${font.mono};margin-right:.62em}
      & .m-paper-body>h2+p {font-weight:520!important}
      & .m-paper-body table thead tr th {background:#003d31!important;color:#f1fbe4!important}
      & .m-paper-body table tbody tr:last-child td {background:#e6efd8!important;color:#124131!important;font-weight:700!important}
      & .m-paper-body>blockquote {border:0!important;border-top:1.25pt solid #196048!important;background:#edf5e8!important}
    `,
    graphic: `
      & .m-paper-body>h2 {font-weight:900!important;color:#221343!important;letter-spacing:-.045em}
      & h2 .vn-chapter-part {background:#69eed4;font:700 .9em/1 ${font.grotesk};padding:5pt 7pt;margin-right:11pt;box-shadow:2pt 2pt 0 #503b96}
      & .m-paper-body>h3 {color:#392c61!important}
      & .m-paper-body>h3::before {content:"";width:.65em;height:.65em;margin-right:.46em;display:inline-block;background:#ac9aff;border-radius:50%}
      & .m-paper-body table thead tr th {background:#392c61!important;color:#f4eeff!important}
      & .m-paper-body>blockquote {background:#eee9ff!important;border-color:#503b96!important}
    `,
    architecture: `
      & .m-paper-body>h2 {font:600 22pt/1.4 ${font.serif}!important;color:#332c25!important;padding:3pt 0 8pt!important;border-bottom:.55pt solid #796454!important}
      & h2 .vn-chapter-part {font:500 .7em/1 ${font.mono};color:#9b331b;margin-right:1.15em;letter-spacing:.045em}
      & .m-paper-body>h3 {font:700 14pt/1.35 ${font.serif}!important;color:#443328!important;letter-spacing:.07em}
      & .m-paper-body :is(figcaption,caption){color:#684129!important}
      & .m-paper-body>blockquote {border:0!important;border-block:.55pt solid #ab8976!important;padding:6pt 0!important;background:none!important}
      & .m-paper-body>blockquote p {font-size:10.3pt!important;color:#6f5642!important}
    `,
    product: `
      & .m-paper-body>h2 {color:#0e2b72!important;letter-spacing:-.035em}
      & h2 .vn-chapter-part {background:#153fcb;color:#fff;font:700 .7em/1.32 ${font.mono};padding:.28em .34em;border-radius:50%;margin-right:.72em;vertical-align:.08em}
      & .m-paper-body table thead tr th {background:#1237ab!important;color:#fff!important}
      & .m-paper-body>blockquote {background:#e6ecff!important;border-color:#1e4cd6!important}
      & .m-paper-body>h3 {color:#1745bc!important}
      & .m-paper-body>figure img {outline:.6pt solid #becce7}
    `,
    engineering: `
      & .m-paper-body>h2 {color:#052039!important;letter-spacing:-.018em;padding:4pt 0 7pt!important;border-bottom:1.1pt solid #0f495c!important}
      & h2 .vn-chapter-part {color:#095d71;font:700 1.06em/1 ${font.mono};padding-right:.34em;margin-right:.43em;border-right:2pt solid #f07933}
      & .m-paper-body>h3 {color:#064a67!important}
      & .m-paper-body table thead tr th {background:#0b2b40!important;color:#c1fcfa!important}
      & .m-paper-body>blockquote {border-left:2pt solid #e76523!important;background:#e2eef1!important}
    `,
  };
}

export async function composeCampaign(page, design) {
  const { widthMm: w, heightMm: h } = design.layout;
  return page.evaluate(
    async ({ w, h }) => {
      const style = document.createElement("style");
      const root =
        "html body main.m-doc-stack article.m-paper.vn-edition[data-campaign][data-mature-style]";
      style.textContent = `
      @page campaign {size:${w}mm ${h}mm;margin:0}
      ${root}{page:campaign!important;display:block!important;background:#f7eaad!important}
      ${root} .m-paper-body {position:relative!important;isolation:isolate}
      ${root} .m-paper-body>[data-field] {font:600 13pt/1.55 "Noto Sans CJK SC",sans-serif!important;display:flex!important;align-items:center;position:absolute!important;inset:auto;left:0;color:#12357b!important;
        margin:0!important;padding:0!important;border:0!important;box-sizing:border-box;letter-spacing:.005em;text-indent:0!important;text-align:left!important;width:100%;background:none!important}
      ${root} .m-paper-body>[data-field=issue]{top:0;height:5%;border-bottom:1pt solid currentColor!important;letter-spacing:.19em;font-size:10.5pt!important}
      ${root} .m-paper-body>[data-field=flag]{top:5%;left:0;height:44%;font:700 250pt/.92 "DejaVu Sans",sans-serif!important;letter-spacing:-.08em}
      ${root} .m-paper-body>[data-field=heading]{top:68%;height:11%;font:900 37pt/1.2 "Noto Sans CJK SC",sans-serif!important;letter-spacing:-.04em}
      ${root} .m-paper-body>[data-field=copy]{top:79%;height:13%;font-size:14pt!important;width:83%!important;letter-spacing:.02em}
      ${root} .m-paper-body>[data-field=action]{top:94%;height:6%;border-top:2pt solid currentColor!important;font-size:13pt!important}
      ${root} [data-field] span {display:block;max-width:100%}
      ${root} .campaign-image{position:absolute!important;top:28%;left:1%;width:98%!important;height:40%!important;object-fit:contain!important;z-index:2;max-height:none!important}
      ${root}[data-campaign=tide] {background:#123746!important}
      ${root}[data-campaign=tide] .campaign-image {inset:0;z-index:-2;width:100%!important;height:100%!important;object-fit:cover!important}
      ${root}[data-campaign=tide]::after{z-index:-1;background:linear-gradient(#031d33a6,transparent 34%,transparent 51%,#061d27ab 72%,#03161ee8)!important}
      ${root}[data-campaign=tide] .m-paper-body>[data-field]{color:#fff8e7!important}
      ${root}[data-campaign=tide] .m-paper-body>[data-field=flag]{font:italic 183pt/1 "Nimbus Roman",serif!important;top:4%;height:30%;letter-spacing:-.055em}
      ${root}[data-campaign=tide] .m-paper-body>[data-field=heading]{font:600 32pt/1.2 "Noto Serif CJK SC",serif!important}
      ${root}[data-campaign=tide] .m-paper-body>[data-field=copy]{font-size:12.5pt!important;font-weight:450!important;width:88%!important}
    `;
      document.head.append(style);
      await document.fonts.ready;
      const skipped = [];
      for (const orig of document.querySelectorAll(
        "article:not(:first-child)",
      )) {
        const paper = orig.cloneNode(true),
          body = paper.querySelector(".m-paper-body");
        const art = body.querySelector(
          ".vn-frontispiece[data-vn-node^=campaign-]",
        );
        if (!art) continue;
        const layout = art.dataset.vnNode.slice(9);
        const image = art.querySelector("img"),
          title = body.querySelector("h2"),
          copy = [...body.querySelectorAll(":scope>p")];
        if (
          !["ink", "tide"].includes(layout) ||
          !image ||
          art.textContent.trim() ||
          body.childElementCount !== 6 ||
          !title ||
          copy.length !== 4 ||
          paper.childElementCount !== 1
        ) {
          skipped.push(layout);
          continue;
        }
        paper.classList.add("vn-edition");
        paper.dataset.campaign = layout;
        image.className = "campaign-image";
        image.dataset.vnNode = art.dataset.vnNode;
        if (layout === "ink") body.append(image);
        else paper.prepend(image);
        art.remove();
        const fields = [title, ...copy];
        for (const [i, node] of fields.entries()) {
          node.dataset.field = ["heading", "issue", "flag", "copy", "action"][
            i
          ];
          const span = document.createElement("span");
          span.append(...node.childNodes);
          node.append(span);
        }
        orig.replaceWith(paper);
        await image.decode();
        await document.fonts.ready;
        let fits = true;
        for (const node of fields) {
          const span = node.firstElementChild;
          const start = parseFloat(getComputedStyle(node).fontSize);
          let size = start;
          const okay = () =>
            span.offsetHeight <= node.clientHeight + 1 &&
            span.scrollWidth <= node.clientWidth + 1;
          for (
            let i = 0;
            !okay() && size > Math.max(12, start * 0.56) && i < 25;
            i++
          ) {
            size *= 0.96;
            node.style.setProperty("font-size", size + "px", "important");
          }
          if (!okay()) {
            fits = false;
            break;
          }
        }
        if (!fits) {
          paper.replaceWith(orig);
          skipped.push(layout);
        }
      }
      return skipped;
    },
    { w, h },
  );
}
