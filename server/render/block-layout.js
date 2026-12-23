// Source markers survive Markdown lowering and template transforms. Only bounded
// semantic fields from DocumentModel can change a block's appearance.
import { escape } from "../core/utils.js";

// Preserve highlighting across logical lines, including a multiline span.
// A gutter per line follows a soft wrap and never covers the next line.
function numberCodeLines(document, pre, code) {
  const rows = [];
  function addRow() {
    const line = document.createElement("span");
    line.className = "vn-code-line";
    line.dataset.line = String(rows.length + 1);
    rows.push(line);
  }
  function visit(node, parents) {
    if (node.nodeType === 3) {
      for (const [i, part] of node.textContent.split("\n").entries()) {
        if (i) addRow();
        if (!part) continue;
        let host = rows.at(-1);
        for (const parent of parents) {
          const span = parent.cloneNode(false);
          host.append(span);
          host = span;
        }
        host.append(document.createTextNode(part));
      }
    } else if (node.nodeType === 1) {
      for (const child of node.childNodes) visit(child, [...parents, node]);
    }
  }
  addRow();
  for (const node of code.childNodes) visit(node, []);
  if (!rows.at(-1).textContent) rows.pop();
  pre.classList.add("vn-numbered-code");
  code.replaceChildren(...rows);
}
function annotate(el, local) {
  if (!local) return;
  if (local.width) el.dataset.vnWidth = local.width;
  if (local.align) {
    el.dataset.vnAlign = local.align;
    el.style.setProperty("text-align", local.align, "important");
  }
  if (local.keep) el.classList.add("vn-keep");
  if (local.breakBefore) el.classList.add("vn-break");
  if (local.columns)
    el.style.setProperty("--vn-columns", String(local.columns));
  if (local.wrap) el.dataset.vnWrap = local.wrap;
  if (local.columns) el.classList.add("vn-columns");
}
export function applyBlocks(document, model, values) {
  const nodes = new Map(model?.nodes.map((n) => [n.id, n]));
  const elements = new Map();
  for (const marker of document.querySelectorAll("vn-source")) {
    const id = marker.getAttribute("data-node");
    const el = marker.nextElementSibling;
    marker.remove();
    if (el && el.localName !== "vn-source") el.dataset.vnNode = id;
  }
  for (const el of document.querySelectorAll("[data-vn-node]")) {
    const node = nodes.get(el.dataset.vnNode);
    if (!node) continue;
    elements.set(node.id, el);
    el.dataset.vnLine = node.line;
    if (node.role) el.dataset.vnRole = node.role;
    if (node.anchor) el.id = node.anchor;
    if (node.number) el.dataset.vnNumber = node.number;
    if (node.sectionNumber) el.dataset.vnSection = node.sectionNumber;
    const local = node.layout;
    if (local?.toc === false) el.dataset.vnToc = "false";
    annotate(el, local);
    if (el.localName === "table") {
      if (local?.caption || local?.unit) {
        const title =
          el.querySelector("caption") || document.createElement("caption");
        title.textContent = [local.caption || title.textContent, local.unit]
          .filter(Boolean)
          .join(" · ");
        el.prepend(title);
      }
      if (local?.widths) {
        const colgroup = document.createElement("colgroup");
        colgroup.innerHTML = local.widths
          .map((width) => '<col style="width:' + width + '%">')
          .join("");
        el.querySelector("colgroup")?.remove();
        el.insertBefore(colgroup,el.querySelector("thead,tbody"));
        el.style.tableLayout = "fixed";
      }
      if (local?.notes || local?.source) {
        const row = document.createElement("tr");
        row.className = "vn-table-note";
        const td = document.createElement("td");
        td.setAttribute("colspan", String(node.header.length || 1));
        td.textContent = [local.notes, local.source]
          .filter(Boolean)
          .join(" · ");
        row.append(td);
        el.querySelector("tbody")?.append(row);
      }
    }
    if (["reference", "term", "endnote"].includes(node.kind))
      el.classList.add("vn-" + node.kind);
    if (node.kind === "reference" && node.anchor?.startsWith("ref-"))
      el.dataset.vnReference = "[" + node.anchor.slice(4) + "]";
    if (el.localName === "pre") {
      const code = el.querySelector("code") || el;
      if (values?.["code.highlight"] === false)
        code.textContent = code.textContent;
      if (local?.lineNumbers ?? values?.["code.lineNumbers"]) {
        numberCodeLines(document, el, code);
      }
    }
  }
  for (const group of model?.groups ?? []) {
    const children = group.nodes.map((id) => elements.get(id)).filter(Boolean);
    const first = children[0];
    if (!first) continue;
    const host = document.createElement("div");
    host.className = "vn-group";
    host.dataset.vnNode = group.id;
    host.dataset.vnLine = group.line;
    annotate(host, group.layout);
    first.before(host);
    for (const child of children)
      if (child.parentElement === host.parentElement) host.append(child);
  }
  return nodes;
}
export function metadataMarkup(meta, { cover = false } = {}) {
  const author = Array.isArray(meta.author)
    ? meta.author.join("、")
    : meta.author;
  const byline = [author, meta.date, meta.version]
    .filter((x) => x !== undefined)
    .map((x) => escape(String(x)))
    .join("　·　");
  return (
    (meta.subtitle
      ? '<div class="vn-subtitle">' + escape(meta.subtitle) + "</div>"
      : "") +
    (byline ? '<div class="vn-byline m-paper-meta">' + byline + "</div>" : "") +
    (cover
      ? ""
      : (meta.abstract
          ? '<div class="vn-abstract">' + escape(meta.abstract) + "</div>"
          : "") +
        (meta.keywords?.length
          ? '<div class="vn-keywords">' +
            meta.keywords.map((word) => "<span>" + escape(word) + "</span>").join('<span class="vn-keyword-sep">　·　</span>') +
            "</div>"
          : ""))
  );
}
export function decorateFigure(fig, node, document) {
  if (!node?.layout) return;
  const { caption, source, notes } = node.layout;
  if (!caption && !source && !notes) return;
  const tag =
    fig.querySelector("figcaption") || document.createElement("figcaption");
  if (caption) tag.textContent = caption;
  for (const [text, cls] of [
    [notes, "vn-figure-note"],
    [source, "m-source"],
  ]) {
    if (!text) continue;
    const el = document.createElement("small");
    el.className = cls;
    el.textContent = text;
    tag.append(el);
  }
  fig.append(tag);
}
