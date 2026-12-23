import { z } from "zod";
import { identifier } from "./datasets.js";
import { fail } from "../core/utils.js";
import { literal } from "./expressions.js";

const label = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .regex(/^[^\x00-\x1f]+$/);
export const roles = z.enum([
  "cover",
  "toc",
  "preface",
  "chapter",
  "body",
  "appendix",
  "bibliography",
  "endnotes",
  "glossary",
  "section",
  "summary",
]);
export const blockHint = z.strictObject({
  id: identifier.optional(),
  role: roles.optional(),
  number: z.number().int().min(1).max(99999).optional(),
  width: z.enum(["column", "full"]).optional(),
  align: z.enum(["left", "center", "right", "justify"]).optional(),
  columns: z.number().int().min(1).max(3).optional(),
  keep: z.boolean().optional(),
  breakBefore: z.boolean().optional(),
  toc: z.boolean().optional(),
  lineNumbers: z.boolean().optional(),
  caption: label.optional(),
  source: label.optional(),
  notes: label.optional(),
  unit: label.optional(),
  wrap: z.enum(["left", "right", "block"]).optional(),
  widths: z.array(z.number().positive().max(100)).min(1).max(24).optional(),
});
export const citation = z.strictObject({
  id: identifier,
  title: label,
  author: label,
  year: z.union([label, z.number().int()]),
  publisher: label.optional(),
  url: z
    .string()
    .url()
    .regex(/^https?:\/\//)
    .optional(),
});
export const explanation = z.strictObject({
  id: identifier,
  title: label.optional(),
  text: z.string().min(1).max(4000),
});
export function roleOf(title) {
  const text = title.replace(/^[\d.]+\s*/, "").trim();
  if (/^(?:前言|序言|preface|foreword)$/i.test(text)) return "preface";
  if (/^(?:附录|appendix)/i.test(text)) return "appendix";
  if (/^(?:参考文献|参考资料|references|bibliography)$/i.test(text))
    return "bibliography";
  if (/^(?:总结|结论|summary|conclusion)$/i.test(text)) return "summary";
  if (/^(?:目录|contents)$/i.test(text)) return "toc";
  return "chapter";
}
export function readHint(raw, line) {
  const m = raw
    .trim()
    .match(/^<!--\s*(block|group|\/group)\s*(?::\s*(.*?))?\s*-->$/);
  if (!m) return;
  const where = {
    file: "content.md",
    line,
    rule: "S01-R04",
    suggestion: "仅允许 block / group 受控布局提示，使用 JSON 对象",
  };
  if (m[1] === "/group" && !m[2]) return { type: m[1] };
  let value;
  try {
    value = JSON.parse(m[2]);
  } catch {
    fail("LAYOUT_HINT", "布局提示需要合法 JSON", 422, where);
  }
  const schema =
    m[1] === "group"
      ? blockHint.pick({
          columns: true,
          keep: true,
          width: true,
          align: true,
          breakBefore: true,
        })
      : blockHint;
  const result = schema.safeParse(value);
  if (!result.success)
    fail("LAYOUT_HINT", "布局提示属性无效", 422, {
      ...where,
      actual: result.error.issues[0],
    });
  return { type: m[1], value: result.data };
}

// Generate only in memory, after the saved lines. Inline code and fenced examples
// never participate in citation expansion. A declaration keeps its YAML source line.
export function backMatter(meta, lines, raw, style, type) {
  const refs = new Map(),
    positions = new Map();
  const definitions = [
    ["references", "@", "参考文献", "bibliography"],
    ["endnotes", "~", "尾注", "endnotes"],
    ["terms", "?", "术语", "glossary"],
  ];
  for (const [field, symbol, title, role] of definitions) {
    const items = meta[field];
    if (!items?.length) continue;
    const base = raw.findIndex((l) => l.startsWith(field + ":")) + 1;
    if (type === "pptx") lines.push("", "---");
    lines.push("", "## " + title, "");
    positions.set(lines.length - 1, { role, line: base });
    for (const [i, item] of items.entries()) {
      const key = symbol + item.id,
        id = field + "-" + item.id;
      const offset = raw
        .slice(base)
        .findIndex((l) => l.includes("id:") && l.includes(item.id));
      const line = offset < 0 ? base : base + offset + 1;
      if (refs.has(key))
        fail("DUPLICATE_ID", "重复声明 " + item.id, 422, {
          line,
          nodeId: id,
          file: "content.md",
        });
      const authorYear = style === "author-year";
      const mark =
        symbol === "@"
          ? authorYear
            ? "(" + item.author + ", " + item.year + ")"
            : "[" + (i + 1) + "]"
          : symbol === "~"
            ? "[注" + (i + 1) + "]"
            : item.title || item.id;
      refs.set(key, { id, mark });
      const text =
        symbol === "@"
          ? (authorYear
              ? item.author + " (" + item.year + "). "
              : mark + " " + item.author + ". ") +
            item.title +
            (item.publisher ? ". " + item.publisher : "") +
            (authorYear ? "" : ", " + item.year)
          : mark +
            "　" +
            (symbol === "~" && item.title ? item.title + " · " : "") +
            item.text.replace(/\s+/g, " ");
      lines.push(literal(text) + (item.url ? " <" + item.url + ">" : ""));
      positions.set(lines.length, { id, role, line, mark });
      lines.push("");
    }
  }
  return { refs, positions };
}
export function expandCitations(text, refs, line) {
  return text
    .split(/(`+[^`]*`+|\$[^$\n]+\$)/g)
    .map((part, i) =>
      i % 2
        ? part
        : part.replace(
            /(?<![!\\])\[([@~?][A-Za-z][\w.-]{0,79})\](?!\()/g,
            (_, key) => {
              const ref = refs.get(key);
              if (!ref)
                fail("REFERENCE_MISSING", "引用不存在 " + key, 422, {
                  file: "content.md",
                  target: key,
                  line,
                  rule: "S01-R05",
                });
              return "[" + literal(ref.mark) + "](#" + ref.id + ")";
            },
          ),
    )
    .join("");
}
