import { splitStudyTitles } from "../../shared/academic-masters.js";
import { renderBindings } from "./bindings.js";
import { md, splitPages, hint } from "./markdown.js";
import { footnoteDefinitions, withFootnoteDefinitions } from "./publication.js";
import { isFixedPaper, paperPages } from "./paper-layout.js";
import { tableSpec } from "./tables.js";
export const normalizeText = (s) =>
  String(s)
    .normalize("NFKC")
    .replace(/[\s\u00ad\u200b-\u200f]/g, "");
export function expectedText(source, type, instances) {
  if (type === "pdf" && isFixedPaper(source)) {
    const phrases = new Set();
    for (const { text } of paperPages(source))
      for (const [run] of text) {
        const chars = normalizeText(run);
        for (let i = 0; i < chars.length; i += 18) {
          const part = chars.slice(i, i + 18);
          if (part.length >= 3) phrases.add(part);
        }
      }
    return [...phrases];
  }
  const fragments = [];
  const definitions = type === "pdf" ? footnoteDefinitions(source) : new Map();
  for (const page of splitPages(source, type)) {
    const layout = hint(page.source);
    if (layout === "toc") continue;
    let splitHeading = false;
    for (const token of md.parse(
      withFootnoteDefinitions(page.source, definitions),
      {},
    )) {
      if (token.type === "heading_open" && type === "pptx") {
        splitHeading = layout === "study-front" && ["h1","h2"].includes(token.tag)
          || token.tag === "h4" && splitStudyTitles.includes(layout);
      } else if (token.type === "heading_close") splitHeading = false;
      if (token.type === "vn_comment" && instances) {
        const instance = instances.get(
          token.content.match(/^<!-- vn-instance:([\w.-]+) -->$/)?.[1],
        );
        if (!instance) continue;
        const { kind, caption, data } = instance;
        const fields = [caption];
        if (kind === "text") fields.push(data.text);
        if(kind==="information")fields.push(data.title,data.text,data.evidence,data.source);
        if(kind==="comparison")fields.push(...data.options,...data.rows.flatMap(r=>[r.label,...r.values]),data.conclusion);
        if(kind==="algorithm")fields.push(data.input,data.output,data.complexity,...data.lines.flatMap(x=>[x.text,x.comment]));
        if(["steps","collection","chronology","indicator"].includes(kind))for(const item of data.items)
          fields.push(item.label,item.value,item.title,item.detail,item.input,item.output,item.time,item.end,item.meta,item.period,item.change,item.target);
        if(kind==="image")fields.push(data.explanation,data.notes,data.credit,...(data.panels??[]).map(p=>p.caption));
        if (["table", "metrics"].includes(kind)) {
          fields.length = 0;
          for (const value of [
            caption,
            ...data.rows.flatMap((row) => row.cells.map((cell) => cell.text)),
          ])
            for (const child of md.parseInline(value, {})[0].children)
              if (["text", "code_inline"].includes(child.type))
                fields.push(child.content);
        }
        for (const field of fields.filter(x=>x!=null)) {
          const text = normalizeText(field);
          for (let i = 0; i < text.length; i += 18)
            if (text.slice(i, i + 18).length >= 3)
              fragments.push(text.slice(i, i + 18));
        }
      }
      if (token.type === "inline") {
        if (
          type === "pptx" &&
          token.children?.some((c) => c.type === "math_inline")
        )
          continue;
        for (const child of token.children || [])
          if (["text", "code_inline"].includes(child.type)) {
            if (child.type === "text")
              child.content = renderBindings(child.content, instances);
            // A value and its label become two independent PowerPoint
            // objects. Verify each, including very short numeric readings.
            if (splitHeading && child.content.includes("｜")) {
              for (const part of child.content.split("｜").map(normalizeText).filter(Boolean))
                fragments.push(part);
              continue;
            }
            const text = normalizeText(
              type === "pdf"
                ? child.content.replace(/^\[!NOTE\](?:\s|$)/, "")
                : child.content,
            );
            if (text.length >= 3)
              for (let i = 0; i < text.length; i += 18) {
                const part = text.slice(i, i + 18);
                if (part.length >= 3) fragments.push(part);
              }
          }
      } else if (token.type === "fence" && token.info.trim() === "table") {
        const spec = tableSpec(token.content);
        for (const value of [
          spec.caption,
          ...spec.rows.flatMap((r) => r.cells.map((c) => c.text)),
        ])
          for (const inline of md.parseInline(value, {})[0].children || [])
            if (inline.type === "text") {
              const text = normalizeText(inline.content);
              for (let i = 0; i < text.length; i += 18)
                if (text.slice(i, i + 18).length >= 3)
                  fragments.push(text.slice(i, i + 18));
            }
      } else if (
        token.type === "fence" &&
        !["mermaid", "chart", "motion"].includes(token.info.trim())
      ) {
        // Line-number gutters are separate from the source. Check each
        // logical line in full without expecting adjacent lines to touch.
        for (const line of token.content.split("\n")) {
          const text = normalizeText(line);
          for (let i = 0; i < text.length; i += 18)
            if (text.slice(i, i + 18).length >= 3)
              fragments.push(text.slice(i, i + 18));
        }
      }
    }
  }
  return [...new Set(fragments)];
}
export function missingText(source, type, actual) {
  return missingTextAcross(source, type, [actual]);
}
export function missingTextAcross(source, type, variants, instances) {
  // A TeX accent can be encoded as a separate positioned glyph. Poppler
  // recombines that mark with its base letter when extracting the new PDF.
  const fixed = type === "pdf" && isFixedPaper(source),
    comparison = fixed
      ? (s) => normalizeText(s).normalize("NFD").replace(/\p{M}/gu, "")
      : normalizeText,
    // Physical page counters interrupt a paragraph split across two pages.
    // Remove only the isolated counter immediately before a form feed; keep
    // every body number and verify the paragraph across that page boundary.
    texts = variants.map((s) =>
      comparison(s.replace(/\n[ \t]*\d+[ \t]*\/[ \t]*\d+[ \t]*\n?\f/g, "\f")),
    );
  return expectedText(source, type, instances).filter(
    (fragment) => !texts.some((text) => text.includes(comparison(fragment))),
  );
}
