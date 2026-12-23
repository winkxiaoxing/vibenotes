// Shared Markdown components for the print publications. Text and tables
// remain in the author's document, SVG is reserved for scientific figures.
import { read, json, writeEdition, printEditionVersion } from "./source.js";
export function mdTable(rows, numeric = true) {
  const r = [
    rows[0],
    rows[0].map((_, i) => (numeric && i ? "---:" : ":---")),
    ...rows.slice(1),
  ];
  return r.map((row) => "| " + row.join(" | ") + " |").join("\n");
}
export const plate = (block, key, alt) =>
  '<!-- block: {"id":"' +
  block +
  '"} -->\n\x60\x60\x60component\ncomponent: text-image\nvariant: frontispiece\nsource: assets/' +
  key +
  "\ndata:\n  alt: " +
  JSON.stringify(alt) +
  "\n\x60\x60\x60";
export const fig = (key, caption, alt = caption, id = "") =>
  "\x60\x60\x60component\ncomponent: text-image\nvariant: image\npreset: plate\n" +
  (id ? "id: " + id + "\n" : "") +
  "source: assets/vn-" +
  key +
  ".svg\ncaption: " +
  JSON.stringify(caption) +
  "\ndata:\n  alt: " +
  JSON.stringify(alt) +
  "\n\x60\x60\x60";
export const tab = (cap, rows, style = "") => {
  const {
    id,
    variant = "standard",
    preset = "technical",
    ...data
  } = typeof style === "string" ? { id: style } : style;
  return (
    "\x60\x60\x60component\ncomponent: text-table\nvariant: " +
    variant +
    "\npreset: " +
    preset +
    "\n" +
    (id ? "id: " + id + "\n" : "") +
    "caption: " +
    JSON.stringify(cap) +
    "\ndata:\n" +
    Object.entries(data)
      .map(([k, v]) => "  " + k + ": " + JSON.stringify(v) + "\n")
      .join("") +
    "  headers: " +
    JSON.stringify(rows[0]) +
    "\n  rows:\n" +
    rows
      .slice(1)
      .map((r) => "    - " + JSON.stringify(r))
      .join("\n") +
    "\n\x60\x60\x60"
  );
};
export const br = "\n\n<!-- pagebreak -->\n\n";
export const mdMeta = (meta) =>
  "---\n" +
  Object.entries(meta)
    .map(([k, v]) => k + ": " + JSON.stringify(v))
    .join("\n") +
  "\n---\n";
export async function paper({
  id,
  code,
  title,
  example,
  description,
  starter,
  pages,
  render,
  ...props
}) {
  const path = "templates/" + id + "/";
  const prev = await json(path + "template.json");
  const config = await json(path + "render.json");
  const foundation = code
    ? { ...prev.foundation, title, summary: description }
    : undefined;
  if (code && foundation?.code !== code) throw Error(code);
  if (!starter) starter = await read(path + "starter.md");
  if (!starter || starter === example)
    throw Error("Working draft needed " + id);
  const oldGuide = await read(path + "INSTRUCTIONS.md");
  const separator = "## 插入公共组件";
  if (
    code &&
    oldGuide.includes(separator) &&
    !props.instructions.includes(separator)
  )
    props.instructions += "\n\n" + separator + oldGuide.split(separator).at(-1);
  await writeEdition({
    id,
    order: prev.order,
    type: "pdf",
    version: printEditionVersion,
    synthetic: false,
    foundation,
    editionTitle: title,
    example,
    description,
    starter,
    pages,
    render: {
      ...config,
      ...render,
      overrides: { ...config.overrides, ...render?.overrides },
    },
    ...props,
  });
}
