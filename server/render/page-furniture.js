// S04. Page labels depend on the final physical page count, including continuation pages.
import { PDFDocument } from "pdf-lib";
import { escape, fail } from "../core/utils.js";
import { loadDocumentFonts } from "./fonts.js";
function roman(n) {
  let out = "";
  for (const [value, label] of [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ]) {
    while (n >= value) {
      out += label;
      n -= value;
    }
  }
  return out;
}
export function pageLabel(numbers, page, total, chapter = 1) {
  const start = numbers?.start ?? 1,
    n = page + start - 1;
  switch (numbers?.format) {
    case "arabic":
      return String(n);
    case "roman":
      return roman(n).toLowerCase();
    case "Roman":
      return roman(n);
    case "chapter":
      return chapter + "–" + n;
    default:
      return n + " / " + (total + start - 1);
  }
}
export function edgeText(
  input,
  part,
  page,
  total,
  chapter = "",
  chapterNumber = 1,
) {
  const { chrome } = input.note.renderConfig,
    edge = chrome[part],
    numbers = chrome.pageNumbers;
  const meta = input.documentModel?.metadata || {},
    author = meta.author;
  const data = {
    title: meta.shortTitle || input.note.title,
    project: input.project.name,
    chapter,
    section: chapter,
    page: pageLabel(
      {
        ...numbers,
        format: numbers.format === "fraction" ? "arabic" : numbers.format,
      },
      page,
      total,
      chapterNumber,
    ),
    pages: total,
    author: Array.isArray(author) ? author.join("、") : author,
    date: meta.date,
    version: meta.version,
  };
  return ["left", "center", "right"].map((side) => {
    let value = edge.enabled
      ? (edge[side] || "").replace(
          /\{(title|project|chapter|section|page|pages|date|version|author)\}/g,
          (_, key) => data[key] ?? "",
        )
      : "";
    if (
      numbers.enabled &&
      numbers.position === part + "-" + side &&
      (!edge.enabled || !edge[side]?.includes("{page}"))
    ) {
      value = [value, pageLabel(numbers, page, total, chapterNumber)]
        .filter(Boolean)
        .join("　");
    }
    return value;
  });
}
export function pageHeadings(proof, headings, total) {
  const map = new Map(
    (proof?.nodes ?? []).map((n) => [n.nodeId, n.start?.page]),
  );
  const list = headings
    .filter((h) => h.level === "h2")
    .map((h, i) => ({
      page: map.get(h.nodeId || h.id),
      title: h.text,
      index: i + 1,
    }));
  let current = { title: "", index: 1 };
  return Array.from({ length: total }, (_, i) => {
    const active = list.filter((h) => h.page === i + 1);
    const first = active[0] || current;
    current = active.at(-1) || current;
    return first;
  });
}
export async function attachPageFurniture(
  bytes,
  context,
  input,
  proof,
  headings,
  cover,
  diagnostics,
  edition,
) {
  const { chrome } = input.note.renderConfig;
  if (
    !chrome ||
    (![chrome.header, chrome.footer, chrome.pageNumbers].some((s) => s?.enabled) && !proof.pages.some(p=>p.continuedTables?.length))
  )
    return bytes;
  const doc = await PDFDocument.load(bytes),
    total = doc.getPageCount(),
    indices = [];
  const { layout, tokens } = input.design,
    v = tokens.semantic;
  const {
    widthMm: w,
    heightMm: h,
    marginMm: { left, right },
  } = layout;
  const chapters = pageHeadings(proof, headings, total);
  // A small index in the existing header/footer bands, measured after
  // pagination. It never consumes a line of the author's body text.
  const accent = {grid:"#163c77",paper:"#8e371c",magazine:"#07525b",poster:"#102c81",collage:"#07555a",business:"#064b38",architecture:"#924627",graphic:"#533ba0",product:"#1b43bd",engineering:"#01526b"}[edition];
  const ornament = edition === "poster" ? "#c33314" : edition === "collage" ? "#e37223" : accent;
  const furniture = accent ? `
    div[data-part=header] span:first-child{color:${accent};font-weight:650;letter-spacing:.026em}
    div[data-part=header]::after{position:absolute;bottom:-.55pt;left:0;width:12.5%;height:1.6pt;background:${ornament};content:""}
    div[data-part=footer] span:last-child{color:${accent};font-weight:700;letter-spacing:.045em}
    div[data-part=footer]::before{content:"";position:absolute;left:30%;right:30%;height:1.05pt;top:50%;background:linear-gradient(to right,${ornament} var(--read),${tokens.color.rule} var(--read))}
    ${edition === "paper" ? 'div[data-part=header] span:last-child{font-family:"Noto Serif CJK SC",serif;color:#702e15}' : ''}
    ` : "";
  let content = "";
  for (let i = 0; i < total; i++) {
    if (!i && !(cover ? v["paper.cover.chrome"] : chrome.showOnFirstPage))
      continue;
    const bands = [];
    for (const part of ["header", "footer"]) {
      const edge = chrome[part],
        where = part === "header" ? "top" : "bottom";
      const fields = edgeText(
        input,
        part,
        i + 1,
        total,
        chapters[i].title,
        chapters[i].index,
      );
      if(part==="header"&&proof.pages[i].continuedTables?.length){
        const label=proof.pages[i].continuedTables.map(ref=>"续"+ref).join(" · ");
        const empty=fields.findIndex(f=>!f);
        if(empty>=0)fields[empty]=label;
        else fields[0]=label+"　"+fields[0];
      }
      if (!fields.some(Boolean) && !edge.enabled) continue;
      const columns = fields[1]
        ? "1fr 1fr 1fr"
        : fields[0] && fields[2]
          ? "1fr 0fr 1fr"
          : fields[0]
            ? "1fr 0fr 0fr"
            : "0fr 0fr 1fr";
      const border = edge.enabled ? edge.rule : 0;
      bands.push(
        `<div data-page="${i + 1}" data-part="${part}" style="--read:${(100*(i+1)/total).toFixed(3)}%;${where}:${edge.offset}mm;height:${edge.height}mm;grid-template-columns:${columns};border-${where === "top" ? "bottom" : "top"}:${border}pt solid ${tokens.color.rule}">${fields.map((f) => "<span>" + escape(f) + "</span>").join("")}</div>`,
      );
    }
    if (bands.length) {
      indices.push(i);
      content += "<section>" + bands.join("") + "</section>";
    }
  }
  if (!indices.length) return bytes;
  const page = await context.newPage();
  try {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
      @page{size:${w}mm ${h}mm;margin:0}html,body{margin:0;padding:0}
      section{width:${w - 0.4}mm;height:${h - 0.4}mm;position:relative;break-after:page}
      section:last-child{break-after:auto}
      div{box-sizing:border-box;display:grid;align-items:center;position:absolute;left:${left}mm;right:${right}mm;color:${tokens.color.muted};
      font:${v["type.size.note"]}pt/1.18 "Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums}
      span{min-width:0;overflow-wrap:anywhere}span:nth-child(2){text-align:center}span:last-child{text-align:right}
      ${furniture}
    </style><body>${content}</body>`);
    await loadDocumentFonts(page);
    const issues = await page.evaluate(() => {
      const issues = [];
      for (const el of document.querySelectorAll("div")) {
        const spans = [...el.children].filter((s) => s.textContent);
        for (const span of spans) {
          if (span.offsetHeight <= el.clientHeight + 1) continue;
          // Only the running label may be abbreviated. The full title stays in the text.
          span.style.whiteSpace = "nowrap";
          span.style.overflow = "hidden";
          span.style.textOverflow = "ellipsis";
          issues.push({
            page: +el.dataset.page,
            part: el.dataset.part,
            actual: span.textContent,
          });
        }
      }
      return issues;
    });
    if (issues.length)
      diagnostics.push({
        severity: "warning",
        code: "RUNNING_LABEL_LONG",
        rule: "S04-R01",
        message: "长页眉页脚采用省略显示，正文完整保留",
        suggestion: "指定 shortTitle 或增大装饰高度",
        ...issues[0],
      });
    const sheet = await PDFDocument.load(
      await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        omitBackground: true,
      }),
    );
    if (sheet.getPageCount() !== indices.length)
      fail("CHROME_PAGINATION", "页装饰计数与物理页不一致", 422, {
        rule: "S04-R01",
      });
    const overlays = await doc.embedPages(sheet.getPages());
    overlays.forEach((overlay, i) => {
      const p = doc.getPage(indices[i]);
      p.drawPage(overlay, { x: 0, y: 0, ...p.getSize() });
    });
    return await doc.save();
  } finally {
    await page.close();
  }
}
