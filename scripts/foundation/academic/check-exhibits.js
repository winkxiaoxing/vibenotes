// Inspect the Office package itself. A repeated graph with new labels,
// reordered series or a different palette is still the same graph.
import assert from "node:assert/strict";
import path from "node:path";
import { DOMParser } from "linkedom";
import { hash } from "../../../server/core/utils.js";
import { auditCharts } from "./check-charts.js";

const all = (node, tag) => Array.from(node.getElementsByTagName(tag));
const first = (node, tag) => all(node, tag)[0];
const parse = (text) => new DOMParser().parseFromString(text, "text/xml");
const digest = (data) => hash(JSON.stringify(data));
const numbers = (a, b) => a - b;
const positions = (a) =>
  [a[0], a[1], a[Math.floor(a.length / 2)], a.at(-2), a.at(-1)].filter(Boolean);

export function unique(items, label) {
  const seen = new Map();
  for (const [i, entry] of items.entries()) {
    assert.ok(entry, label + " empty entry " + (i + 1));
    assert.ok(
      !seen.has(entry),
      label + " repeated at " + seen.get(entry) + " and " + (i + 1),
    );
    seen.set(entry, i + 1);
  }
}

// Compare appearance independently of the literal colours and text. Sample
// edges, interiors and header/key columns in the same way as print-exhibits.
export function officeTable(table) {
  const rows = all(table, "a:tr").map((r) => all(r, "a:tc"));
  const body = rows.map((r) =>
    r.map((c) =>
      all(c, "a:t")
        .map((t) => t.textContent)
        .join("")
        .replace(/\s+/gu, ""),
    ),
  );
  const fills = new Map();
  const sketch = positions(rows).map((r) =>
    positions(r).map((c) => {
      const props = first(c, "a:tcPr");
      const fill = Array.from(props.children)
        .find((p) => p.tagName === "a:solidFill")
        ?.firstElementChild?.getAttribute("val");
      if (!fills.has(fill)) fills.set(fill, fills.size);
      const edges = ["T", "R", "B", "L"].map((d) => {
        const edge = first(props, "a:ln" + d);
        const size = Number(edge?.getAttribute("w"));
        if (!size || first(edge, "a:noFill")) return 0;
        return size >= 12700 ? 2 : 1;
      });
      return [
        edges,
        fills.get(fill),
        first(c, "a:pPr")?.getAttribute("algn"),
        first(c, "a:rPr")?.getAttribute("b") === "1",
      ];
    }),
  );
  return {
    rows: rows.length,
    columns: rows[0].length,
    style: digest(sketch),
    content: digest(body),
  };
}

export function officeChart(text) {
  const doc = parse(text),
    plot = first(doc, "c:plotArea");
  const family = Array.from(plot.children).find((e) =>
    /^c:\w+Chart$/.test(e.tagName),
  );
  const kind = family.tagName.slice(2, -5);
  const series = all(family, "c:ser");
  assert.ok(series.length);
  const values = series.flatMap((s) => {
    const ref = first(s, "c:yVal") || first(s, "c:val");
    return all(ref, "c:pt").map((pt) => Number(first(pt, "c:v").textContent));
  });
  const option = (tag) => first(family, "c:" + tag)?.getAttribute("val");
  let style = kind;
  if (kind === "bar")
    style = [kind, option("barDir"), option("grouping")].join("/");
  if (
    kind === "line" &&
    series.every((s) => {
      const stroke = first(first(s, "c:spPr"), "a:ln");
      return (
        stroke &&
        (first(stroke, "a:noFill") || stroke.getAttribute("w") === "0")
      );
    })
  )
    style = "markers";
  return { style, values, content: digest(values.toSorted(numbers)) };
}

// Require the multiset, not just its size. The same reading may legitimately
// occur several times, e.g. two zeros or tied scores.
export function retain(have, required, label) {
  const left = have.slice();
  for (const entry of required) {
    const i = left.indexOf(entry);
    assert.notEqual(i, -1, label + " missing " + entry);
    left.splice(i, 1);
  }
}

export function checkPrint(exhibits, floor, id) {
  const pictures = exhibits.filter((e) => e.kind === "image");
  const tables = exhibits.filter((e) => e.kind === "table");
  assert.ok(pictures.length >= floor.figures, id + " printed figures");
  assert.ok(tables.length >= floor.tables, id + " printed tables");
  assert.ok(
    exhibits.every(
      (e) =>
        e.width > 0 &&
        e.height > 0 &&
        e.section > 0 &&
        e.section <= floor.pages,
    ),
    id + " extent",
  );
  assert.ok(
    pictures.every((e) => e.loaded),
    id + " image decoding",
  );
  unique(
    tables.map((t) => t.style),
    id + " printed table structure",
  );
  unique(
    tables.map((t) => t.content),
    id + " printed table content",
  );
  return { pictures: pictures.length, tables: tables.length };
}

export async function checkOffice(deck, layout, floor, id) {
  const { charts, points, zeros } = await auditCharts(deck, id);
  assert.equal(layout.slides, floor.pages, id + " slides");
  assert.equal(deck.file(/^ppt\/slides\/slide\d+\.xml$/).length, floor.pages);
  unique(
    layout.roles.map((p) => p.layout),
    id + " page composition",
  );
  const pages = [],
    media = [],
    tables = [],
    plots = [];
  for (let page = 1; page <= layout.slides; page++) {
    const where = id + " p." + page;
    const xml = async (name) => deck.file("ppt/" + name).async("string");
    const slide = parse(await xml("slides/slide" + page + ".xml"));
    const rel = parse(await xml("slides/_rels/slide" + page + ".xml.rels"));
    const lookup = (el, attr) => {
      const ref = el.getAttribute("r:" + attr);
      const link = all(rel, "Relationship").find(
        (r) => r.getAttribute("Id") === ref,
      );
      assert.ok(link && !link.hasAttribute("TargetMode"), where + " " + ref);
      const dest = path.posix
        .resolve("/ppt/slides", link.getAttribute("Target"))
        .slice(1);
      assert.match(dest, /^ppt\/(?:media|charts)\//);
      return deck.file(dest);
    };
    // SVG and PNG fallback represent one image. Test the primary artwork.
    const pictures = [];
    for (const pic of all(slide, "p:pic")) {
      const blip = first(pic, "asvg:svgBlip") || first(pic, "a:blip");
      pictures.push(hash(await lookup(blip, "embed").async("nodebuffer")));
    }
    const registers = all(slide, "a:tbl").map(officeTable);
    const plotted = [];
    for (const ref of all(slide, "c:chart")) {
      plotted.push(officeChart(await lookup(ref, "id").async("string")));
    }
    const measured = layout.objects.filter(
      (o) => o.page === page && o.kind === "table",
    );
    assert.equal(measured.length, registers.length, where + " table tracking");
    registers.forEach((t, i) => {
      const { register, ordinal, rows, columns } = measured[i];
      assert.equal(t.rows, rows, where + " table rows");
      assert.equal(t.columns, columns, where + " table columns");
      t.register = register + "/" + ordinal;
    });
    const counts = {
      pictures: pictures.length,
      charts: plotted.length,
      tables: registers.length,
    };
    for (const key of Object.keys(counts)) {
      for (const stage of [floor.release, floor.revision]) {
        const required = stage[key].filter((p) => p === page).length;
        assert.ok(
          counts[key] >= required,
          where + " " + key + " expected at least " + required,
        );
      }
    }
    const readings = plotted.flatMap((p) => p.values);
    retain(readings, floor.readings[page] || [], where + " readings");
    pages.push({
      page,
      layout: layout.roles[page - 1].layout,
      ...counts,
      points: readings.length,
      plots: plotted.map((p) => p.style),
      registers,
    });
    media.push(...pictures);
    tables.push(...registers);
    plots.push(...plotted);
  }
  assert.equal(charts, plots.length, id + " linked charts");
  assert.equal(
    points,
    pages.reduce((s, p) => s + p.points, 0),
    id + " chart points",
  );
  unique(media, id + " picture");
  for (const [name, list] of [
    ["table", tables],
    ["chart", plots],
  ]) {
    for (const key of ["style", "content"])
      unique(
        list.map((e) => e[key]),
        id + " " + name + " " + key,
      );
  }
  return {
    pictures: media.length,
    charts,
    points,
    zeros,
    tables: tables.length,
    cells: tables.reduce((s, t) => s + t.rows * t.columns, 0),
    pages,
  };
}
