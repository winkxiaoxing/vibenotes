import { applyBlocks, decorateFigure } from "./block-layout.js";
import { parseHTML } from "linkedom";
import { fail } from "../core/utils.js";
import { tableAlignments } from "./markdown.js";

// Ordinary Markdown headings/links remain the authoring contract. Numbering is opt-in.
export function publication(html, config = {}, model, values = {}) {
  const { document } = parseHTML(html),
    v2 = config.designVersion === "2.0.0" || config.syntax === "markdown",
    options = v2
      ? { figures: true, tables: true, ...config.numbering }
      : config.numbering || {},
    used = new Set(),
    counters = [0, 0, 0, 0, 0, 0],
    headings = [];
  const nodes = applyBlocks(document, model, values);
  const slug = (text) => text.trim().replace(/\s+/g, "-");
  const unique = (base) => {
    let candidate = base || "section",
      suffix = 1;
    while (used.has(candidate)) candidate = base + "-" + ++suffix;
    used.add(candidate);
    return candidate;
  };
  for (const heading of document.querySelectorAll(
    ".m-paper-title h1,.m-paper-body h1,.m-paper-body h2,.m-paper-body h3,.m-paper-body h4,.m-paper-body h5,.m-paper-body h6",
  )) {
    const article = heading.closest("article"),
      excluded = ["book-cover", "cover", "toc"].includes(
        article?.dataset.layout,
      ),
      original = heading.textContent,
      level = Number(heading.localName.slice(1)) - 1;
    heading.id = unique(heading.id || slug(original));
    if (
      options.headings &&
      !excluded &&
      (!heading.dataset.vnNode || heading.dataset.vnSection)
    ) {
      for (let i = 0; i < level; i++) if (!counters[i]) counters[i] = 1;
      counters[level]++;
      counters.fill(0, level + 1);
      const span = document.createElement("span");
      span.className = "vn-section-number";
      span.textContent =
        (heading.dataset.vnSection || counters.slice(0, level + 1).join(".")) +
        " ";
      heading.prepend(span);
    }
    heading.dataset.vnReference = heading.textContent;
    if (
      !excluded &&
      heading.dataset.vnRole !== "title" &&
      heading.dataset.vnToc !== "false" &&
      (!v2 || level <= (values["nav.toc.depth"] ?? 3))
    )
      headings.push({
        text: heading.textContent,
        id: heading.id,
        nodeId: heading.dataset.vnNode,
        level: heading.localName,
      });
  }
  const manuscript = ["iclr", "robotics"].includes(config.publicationStyle);
  if (options.figures || manuscript || v2)
    for (const paragraph of document.querySelectorAll(".m-paper-body p")) {
      if (
        !paragraph.children.length ||
        [...paragraph.children].some((e) => e.localName !== "img") ||
        paragraph.textContent.trim()
      )
        continue;
      const figure = document.createElement("figure"),
        images = [...paragraph.children];
      const caption = document.createElement("figcaption");
      const supplied =
        manuscript &&
        paragraph.nextElementSibling?.localName === "p" &&
        /^Figure\s+\d+\./.test(paragraph.nextElementSibling.textContent.trim())
          ? paragraph.nextElementSibling
          : null;
      if (supplied) {
        caption.innerHTML = supplied.innerHTML;
        supplied.remove();
      } else if (options.figures)
        caption.textContent = images[0].getAttribute("alt") || "图片";
      for (const image of images) {
        const width = image.getAttribute("title")?.match(/^width=(\d{1,2})%$/);
        if (width && +width[1] >= 10) image.style.width = width[1] + "%";
      }
      for (const a of paragraph.attributes)
        figure.setAttribute(a.name, a.value);
      figure.append(...images);
      if (caption.textContent) figure.append(caption);
      paragraph.replaceWith(figure);
    }
  for (const [selector, label, enabled, prefix] of [
    [".m-paper-body figure", "图", options.figures, "figure"],
    [".m-paper-body table:not(.vn-matrix)", "表", options.tables, "table"],
  ]) {
    let count = 0;
    for (const element of document.querySelectorAll(selector)) {
      const number = Number(element.dataset.vnNumber) || count + 1;
      count = Math.max(count, number);
      if (prefix === "figure")
        decorateFigure(element, nodes.get(element.dataset.vnNode), document);
      element.id = unique(element.id || prefix + "-" + number);
      element.dataset.vnReference = label + " " + number;
      if (enabled) {
        const tag = prefix === "figure" ? "figcaption" : "caption";
        let caption = element.querySelector(tag);
        if (!caption) {
          caption = document.createElement(tag);
          element.append(caption);
        }
        const span = document.createElement("span");
        if (
          /^(?:图|表|Figure|Table)\s*\d+[ .·:：]/i.test(
            caption.textContent.trim(),
          )
        )
          continue;
        span.textContent =
          label +
          " " +
          number +
          (!v2 || caption.textContent.trim() ? " · " : "");
        caption.prepend(span);
      }
    }
  }
  if (values["figure.caption.position"] === "top") {
    for (const f of document.querySelectorAll("figure")) {
      const cap = f.querySelector("figcaption");
      if (cap) f.prepend(cap);
    }
  }
  for (const table of document.querySelectorAll(".m-paper-body table:not(.vn-matrix)")) {
    const heads = [...table.querySelectorAll("thead th")],
      rows = [...table.querySelectorAll("tbody tr:not(.vn-table-note)")];
    // Keep the last data row and its notes together without repeating the
    // notes as a tfoot. A row group must never cut across a merged cell.
    const noteRow = table.querySelector("tbody > tr.vn-table-note");
    if (noteRow && rows.length) {
      let first = rows.length - 1;
      for (let i = first - 1; i >= 0; i--) {
        if (
          [...rows[i].children].some(
            (cell) => i + Number(cell.getAttribute("rowspan") || 1) > first,
          )
        )
          first = i;
      }
      const tail = document.createElement("tbody");
      tail.className = "vn-table-tail";
      const body = noteRow.parentElement;
      body.after(tail);
      tail.append(...rows.slice(first), noteRow);
      if (!body.childElementCount) body.remove();
    }
    // Structured headers can have a different cell count in each row. Use the
    // column indices already validated by the data adapter, not flattened headers.
    if(table.hasAttribute("data-table-preset"))continue;
    const alignments = tableAlignments(
      [heads, ...rows.map((row) => [...row.children])].map((row) =>
        row.map((cell) => cell.textContent),
      ),
      heads.map((head) => head.style.textAlign),
    );
    for (const [i, a] of alignments.entries())
      if (a === "right" && !heads[i].style.textAlign)
        alignments[i] = values["table.numeric.align"] || a;
    for (let column = 0; column < heads.length; column++)
      for (const cell of [
        heads[column],
        ...rows.map((row) => row.children[column]).filter(Boolean),
      ]) {
        cell.setAttribute("data-vn-align", alignments[column]);
        cell.style.setProperty("text-align", alignments[column], "important");
        cell.style.setProperty("font-variant-numeric", "tabular-nums");
      }
  }
  if (v2) {
    let number = 0;
    for (const eqn of document.querySelectorAll(
      ".m-paper-body section > eqn",
    )) {
      const section = eqn.parentElement;
      number = Number(section.dataset.vnNumber) || number + 1;
      section.id = unique(section.id || "equation-" + number);
      section.classList.add("vn-equation");
      section.dataset.vnReference = "式 " + number;
      section.style.cssText =
        "display:flex;align-items:center;gap:.65em;break-inside:avoid";
      eqn.style.cssText = "flex:1;min-width:0";
      if (
        options.equations !== false &&
        !section.querySelector("eqno") &&
        !eqn.querySelector(".tag")
      ) {
        const span = document.createElement("span");
        span.className = "vn-equation-number";
        span.textContent = "(" + number + ")";
        section.append(span);
      }
    }
    for (const heading of document.querySelectorAll(
      ".m-paper-body :is(h1,h2,h3,h4,h5,h6)",
    )) {
      if (
        !/^(?:[\d.]+\s*)?(?:参考文献|参考资料|References|Bibliography)\s*$/i.test(
          heading.textContent,
        )
      )
        continue;
      for (
        let item = heading.nextElementSibling;
        item && !/^h[1-6]$/.test(item.localName);
        item = item.nextElementSibling
      ) {
        const n =
          item.localName === "p" && item.textContent.match(/^\[(\d+)\]\s/)?.[1];
        if (!n) continue;
        item.id = unique(item.id || "ref-" + n);
        item.dataset.vnReference = "[" + n + "]";
      }
    }
  }
  for (const toc of document.querySelectorAll(".vn-inline-toc")) {
    toc.setAttribute("aria-label", "目录");
    for (const h of headings) {
      const link = document.createElement("a");
      link.setAttribute("href", "#" + encodeURIComponent(h.id));
      const text = document.createElement("span");
      text.textContent = h.text;
      link.append(text);
      if (
        config.designVersion &&
        config.syntax !== "markdown" &&
        values["nav.toc.pageNumber"] !== false
      ) {
        const page = document.createElement("span");
        page.className = "vn-toc-page";
        page.textContent = " ";
        link.append(page);
      }
      link.style.paddingLeft = +h.level[1] - 1 + "em";
      toc.append(link);
    }
  }
  for (const link of document.querySelectorAll('a[href^="#"]')) {
    const href = link.getAttribute("href");
    let key;
    try {
      key = decodeURIComponent(href.slice(1));
    } catch {
      fail("REFERENCE_INVALID", "交叉引用编码无效", 422);
    }
    if (!key) continue;
    const target = document.getElementById(key);
    if (!target)
      fail("REFERENCE_MISSING", "交叉引用目标不存在：" + key, 422, {
        suggestion: "使用标题锚点、figure-N 或 table-N，检查拼写与章节顺序",
      });
    link.setAttribute("href", "#" + key);
    if (v2 && link.textContent.length <= 12) link.classList.add("vn-short-ref");
    if (!link.textContent.trim())
      link.textContent =
        target.dataset.vnReference || target.textContent.slice(0, 100);
  }
  for (const [i, item] of [
    ...document.querySelectorAll(".footnote-item"),
  ].entries()) {
    const id = item.id;
    item.setAttribute("value", String(i + 1));
    for (const a of document.querySelectorAll(".footnote-ref a"))
      if (a.getAttribute("href") === "#" + id)
        a.textContent = "[" + (i + 1) + "]";
  }
  return { html: document.toString(), headings };
}

export function footnoteDefinitions(source) {
  const definitions = new Map();
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let fence;
  for (let i = 0; i < lines.length; i++) {
    const mark = lines[i].match(/^(`{3,}|~{3,})/);
    if (mark) {
      fence = fence ? null : mark[1][0];
      continue;
    }
    if (fence) continue;
    const match = lines[i].match(/^\[\^([^\]]+)\]:\s*/);
    if (!match) continue;
    const block = [lines[i]];
    while (
      i + 1 < lines.length &&
      /^(?: {4}|\t)\S|^(?: {4}|\t)\s/.test(lines[i + 1])
    )
      block.push(lines[++i]);
    definitions.set(match[1], block.join("\n"));
  }
  return definitions;
}
export function withFootnoteDefinitions(source, definitions) {
  const missing = [...definitions].filter(
    ([label]) =>
      source.includes("[^" + label + "]") &&
      !new RegExp(
        "^\\[\\^" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\]:",
        "m",
      ).test(source),
  );
  return (
    source +
    (missing.length
      ? "\n\n" + missing.map(([, block]) => block).join("\n\n")
      : "")
  );
}
