// Validate the position of text after LibreOffice's font substitution and
// line wrapping. The slide layout manifest only has the pre-export frames.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { DOMParser } from "linkedom";

const exec = promisify(execFile);
const parse = (source) => new DOMParser().parseFromString(source, "text/xml");
const elements = (root, name) => Array.from(root.getElementsByTagName(name));
const compact = (s) => s.replace(/\s+/gu, "");

function coord(node, name) {
  const value = node.getAttribute(name);
  assert.ok(value?.trim() && Number.isFinite(+value), name);
  return +value;
}

function readBox(node) {
  return {
    text: node.textContent,
    l: coord(node, "xMin"),
    t: coord(node, "yMin"),
    r: coord(node, "xMax"),
    b: coord(node, "yMax"),
  };
}

function checkBoxes(page, where) {
  const width = coord(page, "width");
  const height = coord(page, "height");
  const words = elements(page, "word")
    .map(readBox)
    .sort((a, b) => a.l - b.l);
  assert.ok(words.length, where + " has no extracted words");
  for (const [i, a] of words.entries()) {
    assert.ok(
      a.l >= -0.1 && a.r <= width + 0.1 && a.t >= -0.1 && a.b <= height + 0.1,
      where + " outside page: " + a.text,
    );
    // Poppler reports font extents, not the ink itself. Ignore minor
    // kerning and line-height intersections. Dimensions are in PDF points.
    for (let j = i + 1; j < words.length && words[j].l < a.r - 1; j++) {
      const b = words[j];
      const dx = Math.min(a.r, b.r) - b.l;
      const dy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      const minWidth = Math.min(a.r - a.l, b.r - b.l);
      const minHeight = Math.min(a.b - a.t, b.b - b.t);
      if (dx > 1 && (dx > 2 || dx > 0.13 * minWidth) && dy > 0.36 * minHeight)
        assert.fail(where + " overlap: " + a.text + " / " + b.text);
    }
  }
  return words;
}

export async function auditText(pdf, deck, count) {
  const extract = async (mode) =>
    (
      await exec("/usr/bin/pdftotext", [mode, pdf, "-"], {
        maxBuffer: 16 * 1024 * 1024,
      })
    ).stdout;
  const pages = elements(parse(await extract("-bbox-layout")), "page");
  const raw = (await extract("-raw")).split("\f");
  assert.equal(pages.length, count, pdf);
  const stats = { textBoxes: 0, paragraphs: 0 };
  for (const [i, page] of pages.entries()) {
    const where = pdf + " p." + (i + 1);
    const words = checkBoxes(page, where);
    stats.textBoxes += words.length;
    // Content-stream order keeps paragraphs in adjoining columns apart.
    // Geometric order covers subscripts drawn in a separate font pass (π₀).
    const content = compact(raw[i]);
    const rows = compact(
      words
        .sort((a, b) => a.t - b.t || a.l - b.l)
        .map((w) => w.text)
        .join(""),
    );
    const slide = await deck
      .file("ppt/slides/slide" + (i + 1) + ".xml")
      .async("string");
    for (const p of elements(parse(slide), "a:p")) {
      const text = compact(
        elements(p, "a:t")
          .map((t) => t.textContent)
          .join(""),
      );
      if (!text) continue;
      assert.ok(
        content.includes(text) || rows.includes(text),
        where + " missing paragraph: " + text,
      );
      stats.paragraphs++;
    }
  }
  assert.ok(stats.paragraphs >= count, pdf);
  return stats;
}
