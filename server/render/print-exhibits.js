import { hash } from "../core/utils.js";

// Measure only the final, visible print DOM. Positional samples make the
// table signature independent of its text, specific colours, and dimensions.
// A split table can have more than one physical part in a journal.
export async function printExhibits(page) {
  const items = await page.evaluate(() => {
    const select = (list) =>
      [
        list[0],
        list[1],
        list[Math.floor(list.length / 2)],
        list[list.length - 2],
        list[list.length - 1],
      ].filter(Boolean);
    function tableStyle(t) {
      const backgrounds = new Map();
      return select(Array.from(t.rows)).map((r) =>
        select(Array.from(r.cells)).map((cell) => {
          const css = getComputedStyle(cell);
          const bg = css.backgroundColor;
          if (!backgrounds.has(bg)) backgrounds.set(bg, backgrounds.size);
          const edges = ["Top", "Right", "Bottom", "Left"].map(
            (d) => css["border" + d + "Style"],
          );
          return [
            edges,
            backgrounds.get(bg),
            css.backgroundImage !== "none",
            +css.fontWeight >= 600,
            css.textAlign,
            cell.colSpan > 1,
            cell.rowSpan > 1,
          ];
        }),
      );
    }
    const entries = [];
    for (const [i, sheet] of document
      .querySelectorAll("article.m-paper,article.j-page")
      .entries()) {
      for (const node of sheet.querySelectorAll(
        "table,img,svg[role=img],figure.m-chart > svg",
      )) {
        if (
          node.closest(".katex, [aria-hidden=true]") ||
          !node.getClientRects().length
        )
          continue;
        const box = node.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        const measure = {
          section: i + 1,
          layout: sheet.dataset.folio || sheet.dataset.layout || "journal",
          width: +(box.width * 0.75).toFixed(2),
          height: +(box.height * 0.75).toFixed(2),
        };
        if (node instanceof HTMLTableElement) {
          entries.push({
            ...measure,
            kind: "table",
            rows: node.rows.length,
            style: tableStyle(node),
            body: Array.from(node.rows, (r) =>
              Array.from(r.cells, (c) => c.textContent.replace(/\s+/gu, "")),
            ),
          });
        } else if (
          node instanceof HTMLImageElement ||
          !node.parentElement.closest("svg")
        ) {
          entries.push({
            ...measure,
            kind: "image",
            loaded:
              !(node instanceof HTMLImageElement) ||
              (node.complete &&
                node.naturalWidth > 0 &&
                node.naturalHeight > 0),
          });
        }
      }
    }
    return entries;
  });
  return items.map(({ style, body, ...shape }) =>
    style
      ? {
          ...shape,
          style: hash(JSON.stringify(style)),
          content: hash(JSON.stringify(body)),
        }
      : shape,
  );
}
