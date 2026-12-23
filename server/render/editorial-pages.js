import { patterns } from "./editorial-patterns.js";

// A named plate opts a single page into art direction. The Markdown is
// authoritative. Images remain images, tables keep their headings, and every
// piece of copy stays searchable. A changed block sequence or a long edit
// falls back to regular publishing for that one page.
export async function composeEditorialPages(
  page,
  design,
  edition,
  diagnostics,
) {
  const plans = patterns[edition];
  if (!plans) return;
  const front = Boolean(plans.front);
  const { widthMm, heightMm } = design.layout;
  const fallback = await page.evaluate(
    async ({ plans, widthMm, heightMm, m, front }) => {
      const root =
        "html body main.m-doc-stack article.m-paper.vn-edition[data-folio][data-mature-style]";
      const style = document.createElement("style");
      style.textContent = `
      @page spread { size: ${widthMm}mm ${heightMm}mm; margin:0 }
      ${root} {page:spread!important;display:block!important;background:var(--stock)!important;isolation:isolate}
      ${root}:after {content:none!important}
      ${root} .m-paper-body {position:relative!important;display:block!important;z-index:2}
      ${root} .vn-bleed {display:block!important;position:absolute!important;max-width:none!important;max-height:none!important;
        margin:0!important;padding:0!important;box-sizing:border-box;border:0!important;object-fit:cover;z-index:0}
      ${root} [data-piece] {position:absolute!important;display:flex!important;align-items:center;margin:0!important;
        padding:0!important;text-align:left;box-sizing:border-box;text-indent:0!important;max-width:none!important;max-height:none!important;
        border:none!important;white-space:normal!important;word-break:normal;overflow-wrap:anywhere;text-wrap:pretty;
        background:none!important;box-shadow:none!important;color:var(--letter)!important;
        font:430 11.7pt/1.66 "Noto Sans CJK SC",sans-serif!important;letter-spacing:.006em}
      ${root} [data-piece]>span {display:block;min-width:0;width:100%;color:inherit!important}
      ${root} [data-piece] :is(strong,b,em) {color:inherit!important}
      ${root} [data-piece] strong {font-weight:760!important}
      ${root} [data-piece]:is(h2,h3,p):before, ${root} [data-piece]:is(h2,h3,p):after {content:none!important}
      ${root} img[data-piece] {object-fit:contain;outline:0!important;display:block!important}
      ${root} [data-piece] table {border-collapse:collapse;max-width:100%!important;width:100%!important;margin:0!important;line-height:1.34!important}
      ${root} [data-piece] :is(td,th) {font-size:1em!important;padding:var(--vn-edition-inset,.46em .53em)!important;line-height:1.36!important;
        border:0!important;border-bottom:.52pt solid var(--hair)!important;color:inherit!important;background:none!important}
      ${root} [data-piece] th {font-weight:730!important;background:var(--letter)!important;color:var(--stock)!important}
      ${root} [data-piece] caption {margin:0 0 5pt!important;color:inherit!important;font-size:.91em!important;line-height:1.36!important}
    `;
      if (front) style.textContent += `
        html body main.m-doc-stack:has(article.vn-edition[data-folio]){margin-inline:0!important}
        ${root}[data-mature-style]{position:relative!important;width:${widthMm}mm!important;height:${heightMm-0.32}mm!important;max-width:none!important;
          padding:${m.top+.5}mm ${m.right+.5}mm ${m.bottom+.5}mm ${m.left+.5}mm!important}
        ${root} .m-paper-body{width:100%;height:100%;margin:0!important;padding:0!important;column-count:1!important}
        ${root} [data-piece]:is(h1,.vn-byline,.vn-subtitle):before, ${root} [data-piece]:is(h1,.vn-byline,.vn-subtitle):after{content:none!important}
      `;
      document.head.append(style);
      const failed = [];
      const set = (node, properties) => {
        for (const [prop, val] of Object.entries(properties))
          node.style.setProperty(prop, String(val), "important");
      };
      const place = (node, [x, y, w, h]) =>
        set(node, {
          left: x + "%",
          top: y + "%",
          width: w + "%",
          height: h + "%",
        });
      const expected = (node) =>
        node.matches(".vn-subtitle") ? "subtitle" :
        node.matches(".vn-byline") ? "byline" :
        node.matches(".vn-frontispiece")
          ? "image"
          : node.matches("table") || node.querySelector("table")
            ? "table"
            : node.localName;
      for (const old of document.querySelectorAll(
        front ? "main.m-doc-stack>article" : "main.m-doc-stack>article:not(:first-child)",
      )) {
        const name = front && !old.previousElementSibling ? "front" : old
          .querySelector(".vn-frontispiece[data-vn-node^='folio-']")
          ?.dataset.vnNode.slice(6);
        const plan = plans[name];
        if (!name || !Object.hasOwn(plans, name)) continue;
        const paper = old.cloneNode(true),
          body = paper.querySelector(".m-paper-body");
        if (name === "front") {
          const title = paper.querySelector(".m-paper-title");
          // Move the original nodes intact. Extra metadata must still flow.
          if (title) {
            body.prepend(...title.children);
            title.remove();
          }
        }
        const nodes = [...body.children],
          actual = nodes.map(expected);
        if (
          paper.childElementCount !== 1 ||
          nodes.length !== plan.fields.length ||
          nodes.some(
            (e, i) =>
              actual[i] !== plan.fields[i].kind ||
              (actual[i] === "image" &&
                (e.textContent.trim() ||
                  e.querySelectorAll("img").length !== 1 ||
                  e.querySelector(".vn-tip-point"))) ||
              (actual[i] === "table" &&
                !e.matches("table") &&
                e.querySelectorAll("table").length !== 1),
          )
        ) {
          failed.push([name, actual.join(" ")]);
          continue;
        }
        paper.classList.add("vn-edition");
        paper.dataset.folio = name;
        set(paper, {
          "--stock": plan.stock,
          "--letter": plan.ink,
          "--hair": plan.hair,
        });
        const back = document.createDocumentFragment();
        for (const layer of plan.layers) {
          const mark = document.createElement("div");
          mark.className = "vn-bleed";
          mark.setAttribute("aria-hidden", "true");
          place(mark, layer.box);
          set(mark, layer.css);
          back.append(mark);
        }
        const imgs = [],
          fit = [];
        for (const [i, field] of plan.fields.entries()) {
          const source = nodes[i];
          let box = source;
          if (field.kind === "image") {
            box = source.querySelector("img");
            imgs.push(box);
            if (field.bleed) {
              box.className = "vn-bleed";
              back.insertBefore(box, back.childNodes[field.z] || null);
              source.remove();
            } else source.replaceWith(box);
          } else if (field.kind === "table") {
            box = document.createElement("div");
            source.replaceWith(box);
            box.append(source);
            // Data, headings and units stay in the Markdown table. Only
            // numeric cells in the specified series receive a colour scale.
            if (field.stub) {
              for (const cell of source.querySelectorAll("thead th"))
                set(cell,{background:"transparent",color:"var(--letter)","border-bottom":"1.3pt solid var(--letter)"});
              for (const cell of source.querySelectorAll("tbody tr > :first-child"))
                set(cell,{background:"var(--letter)",color:"var(--stock)","font-weight":"680","border-right":"3pt solid var(--stock)"});
            }
            if (field.bars) {
              const {columns, max, fill} = field.bars;
              for (const row of source.querySelectorAll("tbody tr")) {
                for (const n of columns) {
                  const cell = row.cells[n-1];
                  const raw = cell?.textContent.trim().replace(/%$/, "");
                  if(!raw || !Number.isFinite(+raw) || +raw < 0 || +raw > max) continue;
                  const value = 100 * Number(raw) / max;
                  set(cell,{background:"linear-gradient(to right, "+fill+" "+value+"%, var(--stock) "+value+"%)",
                    "text-align":"right", "font-variant-numeric":"tabular-nums",
                    border:"1.6pt solid var(--stock)"});
                }
              }
            }
            if (field.summaryRow && source.tBodies[0]?.rows.length) {
              for (const cell of source.tBodies[0].rows[source.tBodies[0].rows.length - 1].cells) {
                set(cell,{"border-top":"1.6pt solid var(--letter)","font-weight":"750"});
              }
            }
            if (field.heat) {
              const cells = [...box.querySelectorAll("tbody tr")].flatMap(
                row => field.summaryRow && row === source.tBodies[0].lastElementChild ? [] : [...row.cells].slice(1, 1 + field.heat.columns)
              );
              const values = cells.map(e => Number(e.textContent.trim()));
              const max = Math.max(...values);
              if (max > 0 && values.every(v => Number.isFinite(v) && v >= 0)) {
                for (const [j, cell] of cells.entries()) {
                  if (!cell.textContent.trim()) continue;
                  const stops = field.heat.colors;
                  const [background, color] = stops[Math.round(values[j] / max * (stops.length - 1))];
                  set(cell, {background,color,"text-align":"center","border":"1.4pt solid var(--stock)"});
                }
              }
            }
          } else {
            const s = document.createElement("span");
            s.append(...box.childNodes);
            box.append(s);
          }
          if (box !== source) Object.assign(box.dataset, source.dataset);
          if (!field.bleed) box.dataset.piece = i;
          place(box, field.box);
          set(box, field.css);
          if (field.kind !== "image") fit.push([box, field]);
        }
        paper.prepend(back);
        old.replaceWith(paper);
        await Promise.all(imgs.map((img) => img.decode()));
        void body.offsetHeight;
        await document.fonts.ready;
        for (const [box, field] of fit) {
          const inner = box.firstElementChild;
          const px = (key) => parseFloat(getComputedStyle(box)[key]) || 0;
          const w = box.clientWidth - px("paddingLeft") - px("paddingRight"),
            h = box.clientHeight - px("paddingTop") - px("paddingBottom");
          let size = px("fontSize");
          const min = Math.max(Math.min(size, 12), size * 0.7);
          const fits = () =>
            inner.scrollWidth <= w + 1 && inner.offsetHeight <= h + 1;
          for (let n = 0; n < 22 && !fits() && size > min; n++) {
            size = Math.max(min, size * 0.971);
            set(box, { "font-size": size + "px" });
            if (field.kind === "table")
              set(inner, { "font-size": size + "px" });
          }
          if (!fits()) {
            failed.push([
              name,
              box.dataset.piece,
              Math.round(inner.offsetHeight),
              Math.round(h),
            ]);
            paper.replaceWith(old);
            break;
          }
        }
      }
      return failed;
    },
    { plans, widthMm, heightMm, m:design.layout.marginMm, front },
  );
  for (const actual of fallback)
    diagnostics.push({
      code: "EDITION_REFLOW",
      severity: "info",
      actual,
      message: "该页改用自然排版，保留全部正文与插图。",
    });
  return !fallback.some(([name]) => name === "front");
}
