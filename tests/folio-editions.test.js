import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { DOMParser } from "linkedom";
import {
  readLayoutGuide,
  withLayoutGuide,
} from "../server/core/layout-guide.js";
import { templateFacets, purposesByStyle } from "../shared/library-taxonomy.js";
import {
  folioLayouts,
  folioMasters,
  folioMedia,
  folioTableValid,
} from "../shared/folio-layouts.js";
import {
  officeChart,
  officeTable,
  checkPrint,
  retain,
  unique,
} from "../scripts/foundation/academic/check-exhibits.js";
import { exhibitFloors } from "../scripts/foundation/academic/exhibit-floors.js";

test("Eight PPTX editions have independent covers, interior page designs, masters and editable data", async () => {
  const decks = [];
  for (const dir of await fs.readdir("templates", { withFileTypes: true })) {
    if (!dir.isDirectory() || dir.name.startsWith("_")) continue;
    const base = "templates/" + dir.name + "/";
    const meta = JSON.parse(await fs.readFile(base + "template.json", "utf8"));
    if (templateFacets(meta).visualStyle !== "pptx") continue;
    assert.equal(meta.type, "pptx");
    const guide = readLayoutGuide(
      withLayoutGuide({
        ...meta,
        format: await fs.readFile(base + "FORMAT.md", "utf8"),
        example: await fs.readFile(base + "example.md", "utf8"),
        renderConfig: JSON.parse(
          await fs.readFile(base + "render.json", "utf8"),
        ),
      }),
    );
    assert.ok(guide);
    const { master, pages } = guide;
    assert.ok(Object.hasOwn(folioMasters, master));
    assert.equal(pages.length, 10);
    const layouts = pages.map((p) => p.layout);
    const types = layouts
      .filter((k) => folioMedia[k] === "chart")
      .map((k) => folioLayouts[k].data);
    assert.equal(new Set(types).size, 2);
    assert.ok(layouts.some((k) => folioMedia[k] === "table"));
    for (const body of ["starter", "example"]) {
      const doc = await fs.readFile(base + body + ".md", "utf8");
      assert.deepEqual(
        [...doc.matchAll(/^<!-- layout: ([\w-]+) -->/gm)].map((m) => m[1]),
        layouts,
      );
      assert.equal(
        new Set(
          [...doc.matchAll(/assets\/(folio-[\w-]+\.jpg)/g)].map((m) => m[1]),
        ).size,
        4,
      );
    }
    decks.push({ master, layouts, purpose: templateFacets(meta).purpose });
  }
  assert.equal(decks.length, 8);
  unique(
    decks.map((d) => d.master),
    "master",
  );
  unique(
    decks.flatMap((d) => d.layouts),
    "page layout",
  );
  for (const purpose of purposesByStyle.pptx)
    assert.equal(decks.filter((d) => d.purpose === purpose).length, 2);
});

test("A timeline or matrix cannot quietly turn invalid user data into an illustration", () => {
  const page = (kind) =>
    Object.keys(folioLayouts).find((k) => folioLayouts[k].data === kind);
  const valid = [
    ["任务", "起始", "截止", "负责人"],
    ["排练", "1", "4", "甲"],
    ["联排", "5", "6", "乙"],
    ["交付", "10", "12", "丙"],
  ];
  for (const k of ["gantt", "span"]) {
    assert.ok(folioTableValid(page(k), valid));
    for (const [a, b] of [
      ["0", "3"],
      ["4", "2"],
      ["2", "13"],
      ["0.3", "10"],
    ]) {
      assert.equal(
        folioTableValid(page(k), [
          valid[0],
          ["排练", a, b, "甲"],
          ...valid.slice(2),
        ]),
        false,
      );
    }
  }
  const matrix = [
    ["组", "甲", "乙"],
    ["一", "-1.2", "0"],
    ["二", "1", "2"],
    ["三", "0.003", "3"],
  ];
  assert.ok(folioTableValid(page("matrix"), matrix));
  assert.equal(
    folioTableValid(page("matrix"), [...matrix, ["四", "—", "4"]]),
    false,
  );
  assert.equal(
    folioTableValid(page("matrix"), [...matrix, ["漏项", "4"]]),
    false,
  );
});

test("Table and chart comparisons ignore new captions, recolouring and ordering", () => {
  const parse = (xml) =>
    new DOMParser().parseFromString(xml, "text/xml").documentElement;
  const table = (value, fill, w = "0") =>
    officeTable(
      parse(
        "<a:tbl><a:tr><a:tc><a:t>" +
          value +
          '</a:t><a:tcPr><a:lnT w="' +
          w +
          '"/><a:solidFill><a:srgbClr val="' +
          fill +
          '"/></a:solidFill></a:tcPr></a:tc></a:tr></a:tbl>',
      ),
    );
  const before = table("开始", "FF0000"),
    changed = table("修改", "008800");
  assert.equal(before.style, changed.style);
  assert.notEqual(before.content, changed.content);
  assert.notEqual(before.style, table("开始", "FF0000", "12700").style);
  const plot = (dir, points) =>
    officeChart(
      '<c:plotArea><c:barChart><c:barDir val="' +
        dir +
        '"/><c:grouping val="clustered"/><c:ser><c:val>' +
        points.map((n) => "<c:pt><c:v>" + n + "</c:v></c:pt>").join("") +
        "</c:val></c:ser></c:barChart></c:plotArea>",
    );
  const a = plot("bar", [1, 2, 3]),
    b = plot("col", [2, 1, 3]);
  assert.notEqual(a.style, b.style);
  assert.equal(a.content, b.content);
  assert.equal(a.style, plot("bar", [2, 5, 6]).style);
  assert.throws(() => retain([0, 1, 2], [0, 0, 1], "chart"), /missing 0/);
  const t = { kind: "table", width: 50, height: 80, section: 1, ...before };
  const limit = { figures: 0, tables: 2, pages: 1 };
  assert.throws(() => checkPrint([t], limit, "paper"), /printed tables/);
  assert.throws(
    () => checkPrint([t, { ...t, ...changed }], limit, "paper"),
    /repeated/,
  );
});

test("Academic drafts carry distinct tables and illustration files and retain full example evidence", async () => {
  for (const [id, minimum] of Object.entries(exhibitFloors)) {
    for (const body of ["example", "starter"]) {
      const s = await fs.readFile(
        "templates/" + id + "/" + body + ".md",
        "utf8",
      );
      if (["paper-rdt", "paper-pi"].includes(id))
        assert.doesNotMatch(s, /\p{Script=Han}/u);
      assert.doesNotMatch(s, /undefined|NaN/);
      const figs = [
        ...s.matchAll(
          /!\[|^component: (?:text-image|diagram)$|^\x60\x60\x60(?:mermaid|chart)/gm,
        ),
      ];
      const tables = [
        ...s.matchAll(
          /^component: text-table$|^\| *:?-{2}|^\x60\x60\x60table/gm,
        ),
      ];
      if (body === "example" || minimum.release) {
        assert.ok(figs.length >= minimum.figures, id + " figures");
        assert.ok(tables.length >= minimum.tables, id + " tables");
      }
      unique(
        [...s.matchAll(/^\| .+(?:\n\| .+)+/gm)].map((m) => m[0]),
        id + " " + body + " table",
      );
      unique(
        [...s.matchAll(/!\[[^\]]*\]\(assets\/([\w.-]+)/g)].map((m) => m[1]),
        id + " " + body + " illustrations",
      );
      if (minimum.release) {
        unique(
          [...s.matchAll(/^<!-- layout: ([\w-]+) -->/gm)].map((m) => m[1]),
          id + " " + body + " layout",
        );
        unique(
          [...s.matchAll(/^\x60\x60\x60chart\n([\s\S]*?)\n\x60\x60\x60/gm)].map(
            (m) => JSON.stringify(JSON.parse(m[1]).series.map((v) => v.values)),
          ),
          id + " " + body + " data",
        );
      }
    }
  }
});
