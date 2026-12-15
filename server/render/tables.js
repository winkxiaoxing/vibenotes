import { escape, fail, whitelist } from "../core/utils.js";

// Optional structured data for a professional table whose merged cells cannot
// be expressed by a GFM pipe table. Cell text still uses ordinary Markdown.
export function tableSpec(input) {
  let value;
  try {
    value = typeof input === "string" ? JSON.parse(input) : input;
  } catch {
    fail("TABLE_INVALID", "表格 JSON 无效", 422);
  }
  whitelist(value, ["caption", "columns", "rows", "compact"]);
  if (
    typeof value.caption !== "string" ||
    value.caption.length > 2000 ||
    !Number.isInteger(value.columns) ||
    value.columns < 1 ||
    value.columns > 24 ||
    !Array.isArray(value.rows) ||
    !value.rows.length ||
    value.rows.length > 300
  )
    fail("TABLE_INVALID", "表格标题、列数或行数无效", 422);
  const occupied = new Set(),
    grid = value.rows.map(() => Array(value.columns).fill(""));
  for (let r = 0; r < value.rows.length; r++) {
    const row = value.rows[r];
    whitelist(row, ["header", "cells"]);
    if (!Array.isArray(row.cells) || row.cells.length > value.columns)
      fail("TABLE_INVALID", "表格单元格无效", 422);
    let col = 0;
    for (const cell of row.cells) {
      whitelist(cell, ["text", "colspan", "rowspan"]);
      const cols = cell.colspan ?? 1,
        rows = cell.rowspan ?? 1;
      while (occupied.has(`${r}:${col}`)) col++;
      if (
        typeof cell.text !== "string" ||
        cell.text.length > 2000 ||
        /!\[/.test(cell.text) ||
        !Number.isInteger(cols) ||
        !Number.isInteger(rows) ||
        cols < 1 ||
        rows < 1 ||
        col + cols > value.columns ||
        r + rows > value.rows.length
      )
        fail("TABLE_INVALID", "表格合并区域或文字无效", 422);
      for (let dy = 0; dy < rows; dy++)
        for (let dx = 0; dx < cols; dx++) {
          const key = `${r + dy}:${col + dx}`;
          if (occupied.has(key)) fail("TABLE_INVALID", "表格合并区域重叠", 422);
          occupied.add(key);
          grid[r + dy][col + dx] = cell.text;
        }
      col += cols;
    }
  }
  return { ...value, grid };
}
export function tableMarkup(spec, inline) {
  const tag = (row) => (row.header ? "th" : "td");
  const rows = spec.rows.map(
    (row) =>
      `<tr>${row.cells
        .map(
          (c) =>
            `<${tag(row)} colspan="${c.colspan ?? 1}" rowspan="${c.rowspan ?? 1}">${inline(c.text)}</${tag(row)}>`,
        )
        .join("")}</tr>`,
  );
  // Only the leading contiguous headers may repeat; preserve merged body rows.
  const count = spec.rows.findIndex((row) => !row.header);
  const head =
    count > 0 &&
    spec.rows
      .slice(0, count)
      .every((row, i) => row.cells.every((c) => (c.rowspan ?? 1) + i <= count))
      ? `<thead>${rows.splice(0, count).join("")}</thead>`
      : "";
  return `<table class="m-table vn-structured-table" data-columns="${spec.columns}"${spec.compact ? ' data-compact="true"' : ""}><caption>${inline(spec.caption)}</caption>${head}<tbody>${rows.join("")}</tbody></table>`;
}
