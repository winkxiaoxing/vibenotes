// Build a browser proof from the native PPTX. Work on temporary duplicates,
// observe the timing targets in the OOXML and keep the real PDF for the final
// state. Browser playback never executes document code or invokes Office.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";
import JSZip from "jszip";
import sharp from "sharp";
import { letteringEnvironment } from "../../server/render/folio-fonts.js";
import lettering from "../../vendor/lettering/manifest.json" with { type: "json" };

const run = promisify(execFile);
const width = 1440,
  height = 810;
const marked = (xml) =>
  new DOMParser().parseFromString(xml, "text/xml").documentElement;

// Only read the effects emitted by slide-motion.js. Group by actual
// click/with-previous events, independent of text, name or z-order.
export function stepsIn(xml, size = [12192000, 6858000]) {
  const slide = marked(xml);
  const transition =
    slide
      .getElementsByTagName("p:transition")[0]
      ?.firstElementChild?.nodeName.slice(2) || "none";
  const shapes = new Map();
  const groups = [],
    initial = new Set(),
    actions = [[]];
  for (const tag of slide.getElementsByTagName("p:cNvPr")) {
    const shape = tag.parentElement.parentElement;
    const id = tag.getAttribute("id");
    const point = shape.getElementsByTagName("a:off")[0];
    const span = [...shape.getElementsByTagName("a:ext")].find((n) =>
      n.hasAttribute("cx"),
    );
    if (!point || !span) continue;
    // Pad the native bounds to also include half-strokes, thin connectors,
    // anti-aliasing and glyph overhang. All rectangles use source pixels.
    const coord = (n, k, i) =>
      (Number(n.getAttribute(k)) * [width, height][i]) / size[i];
    const left = coord(point, "x", 0),
      top = coord(point, "y", 1);
    const right = left + coord(span, "cx", 0),
      bottom = top + coord(span, "cy", 1);
    const x = Math.max(0, Math.floor(left) - 5),
      y = Math.max(0, Math.floor(top) - 5);
    const w = Math.min(width, Math.ceil(right) + 5) - x,
      h = Math.min(height, Math.ceil(bottom) + 5) - y;
    const kind =
      shape.nodeName === "p:pic"
        ? "picture"
        : shape.getElementsByTagName("c:chart").length
          ? "chart"
          : shape.getElementsByTagName("a:tbl").length
            ? "table"
            : shape.getElementsByTagName("a:t").length
              ? "text"
              : "shape";
    shapes.set(id, { id, kind, rect: [x, y, w, h], order: shapes.size });
  }
  for (const node of slide.getElementsByTagName("p:cTn")) {
    const trigger = node.getAttribute("nodeType");
    if (trigger !== "clickEffect" && trigger !== "withEffect") continue;
    if (trigger === "clickEffect") {
      groups.push(new Set());
      actions.push([]);
    }
    const targets = new Set(
      [...node.getElementsByTagName("p:spTgt")].map((t) =>
        t.getAttribute("spid"),
      ),
    );
    assert.equal(targets.size, 1, "Expected one shape per effect");
    const [id] = targets;
    const shape = shapes.get(id);
    assert.ok(
      shape &&
        shape.rect.every(Number.isFinite) &&
        shape.rect[2] > 0 &&
        shape.rect[3] > 0,
      "Missing native bounds for " + id,
    );
    (groups.at(-1) || initial).add(id);
    const first = (key) => node.getElementsByTagName("p:" + key)[0];
    const anim = first("animEffect");
    const duration = Number(
      anim.getElementsByTagName("p:cTn")[0].getAttribute("dur"),
    );
    const delay = Number(first("cond").getAttribute("delay"));
    assert.ok(duration > 0 && duration <= 1500 && delay >= 0 && delay <= 1000);
    const action = {
      ...shape,
      duration,
      delay,
      effect: { "wipe(up)": "up", "wipe(right)": "right", fade: "fade" }[
        anim.getAttribute("filter")
      ],
    };
    assert.ok(action.effect);
    if (first("animScale")) {
      action.effect = "scale";
      action.from = Number(first("from").getAttribute("x")) / 100000;
      assert.ok(action.from > 0 && action.from <= 1);
    } else if (first("animMotion")) {
      const path = /^M ([-.\d]+) ([-.\d]+) L 0 0 E$/.exec(
        first("animMotion").getAttribute("path"),
      );
      assert.ok(path);
      action.effect = "move";
      action.from = path.slice(1).map(Number);
      assert.ok(action.from.every((n) => Math.abs(n) <= 1));
    }
    actions.at(-1).push(action);
  }
  assert.ok(["none", "fade", "push", "wipe"].includes(transition));
  assert.ok(groups.length <= 8);
  return { transition, groups, initial, actions };
}

// A packed sheet can hold many independent objects but never two whose
// paint bounds touch. Time and native stacking order remain independent.
function sheetsFor(actions) {
  const sheets = [];
  const overlaps = ([x, y, w, h], [a, b, c, d]) =>
    x < a + c && y < b + d && a < x + w && b < y + h;
  const shapes = actions
    .flat()
    .sort((a, b) => b.rect[2] * b.rect[3] - a.rect[2] * a.rect[3]);
  for (const action of shapes) {
    let sheet = sheets.findIndex((items) =>
      items.every((s) => !overlaps(s.rect, action.rect)),
    );
    if (sheet === -1) sheet = sheets.push([]) - 1;
    sheets[sheet].push(action);
    action.sheet = sheet;
  }
  return sheets;
}

function isolate(xml, sheet, color) {
  const ids = new Set(sheet.map((s) => s.id));
  const bg = `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></p:bgPr></p:bg>`;
  return beforeNextClick(xml, ids, true)
    .replace(/<p:bg\b[\s\S]*?<\/p:bg>/, "")
    .replace(/<p:cSld\b[^>]*>/, (match) => match + bg);
}

// Two mattes avoid hard-coded PDF stream parsing and prevent a moving
// label from dragging a paper-coloured rectangle over other labels.
async function transparentSheet(dark, light) {
  const rgb = (file) =>
    sharp(file)
      .resize(width, height, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer();
  const [black, white] = await Promise.all([rgb(dark), rgb(light)]);
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < black.length; i += 3, j += 4) {
    const a = Math.min(
      255,
      255 -
        Math.round(
          (white[i] -
            black[i] +
            white[i + 1] -
            black[i + 1] +
            white[i + 2] -
            black[i + 2]) /
            3,
        ),
    );
    if (a <= 0) continue;
    for (let k = 0; k < 3; k++)
      pixels[j + k] = Math.min(255, Math.round((black[i + k] * 255) / a));
    pixels[j + 3] = a;
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

function beforeNextClick(xml, hidden, isolate = false) {
  // Keep the exact serialized drawing attributes and shape coordinates. The
  // producer emits only top-level drawing objects. Never reserialize the tree.
  const remaining = new Set(hidden);
  const result = xml
    .replace(/<p:timing\b[\s\S]+?<\/p:timing>/, "")
    .replace(/<p:transition\b[\s\S]+?<\/p:transition>/, "")
    .replace(/<p:(sp|pic|graphicFrame|cxnSp)\b[\s\S]*?<\/p:\1>/g, (shape) => {
      const id = /<p:cNvPr\b[^>]*?\bid="(\d+)"/.exec(shape)?.[1];
      return remaining.delete(id) !== isolate ? "" : shape;
    });
  assert.equal(remaining.size, 0, "Missing a timed object");
  return result;
}

async function pagesOf(pdf, directory, prefix, count) {
  await run(
    process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm",
    ["-scale-to", String(width), "-png", pdf, path.join(directory, prefix)],
    { timeout: 90000 },
  );
  const pages = (await fs.readdir(directory))
    .filter((name) => name.startsWith(prefix + "-") && name.endsWith(".png"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  assert.equal(pages.length, count);
  return pages.map((file) => path.join(directory, file));
}

// A temporary presentation contains only the intermediate states. It shares
// the masters, relationships, charts and embedded media of this publication.
async function stagesOf(book, directory, pages, deck) {
  const read = (name) => book.file(name).async("string");
  const slideIds = [],
    relations = [],
    types = [];
  const dims = marked(await read("ppt/presentation.xml")).getElementsByTagName(
    "p:sldSz",
  )[0];
  const size = ["cx", "cy"].map((k) => Number(dims.getAttribute(k)));
  assert.ok(Math.abs(size[0] / size[1] - width / height) < 0.001);
  for (let i = 1; i <= pages; i++) {
    const xml = await read("ppt/slides/slide" + i + ".xml");
    const { groups: clicks, initial, actions, transition } = stepsIn(xml, size);
    const sheets = sheetsFor(actions);
    const groups = initial.size ? [initial, ...clicks] : clicks;
    const entry = {
      transition,
      steps: clicks.length,
      ...(groups.length ? { actions, sheets: sheets.length } : {}),
    };
    assert.ok(
      groups.length + sheets.length + 1 <= 20,
      "WebP strip height limit",
    );
    if (groups.length) {
      const rel = (
        await read("ppt/slides/_rels/slide" + i + ".xml.rels")
      ).replace(/<Relationship\b[^>]*\/notesSlide"[^>]*\/>/g, "");
      const states = groups.map((_, i) =>
        beforeNextClick(
          xml,
          groups.slice(i).flatMap((group) => [...group]),
        ),
      );
      for (const sheet of sheets)
        states.push(
          isolate(xml, sheet, "000000"),
          isolate(xml, sheet, "FFFFFF"),
        );
      for (const state of states) {
        const index = slideIds.length + 1;
        const part = "slide" + (index + pages) + ".xml";
        const rid = "rStage" + index;
        book.file("ppt/slides/" + part, state);
        book.file("ppt/slides/_rels/" + part + ".rels", rel);
        slideIds.push(`<p:sldId id="${index + 255}" r:id="${rid}"/>`);
        relations.push(
          `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/${part}"/>`,
        );
        types.push(
          `<Override PartName="/ppt/slides/${part}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
        );
      }
    }
    deck.push(entry);
  }
  if (!slideIds.length) return [];
  const presentation = "ppt/presentation.xml";
  book.file(
    presentation,
    (await read(presentation)).replace(
      /<p:sldIdLst>[\s\S]*?<\/p:sldIdLst>/,
      "<p:sldIdLst>" + slideIds.join("") + "</p:sldIdLst>",
    ),
  );
  for (const [file, tag, add] of [
    ["ppt/_rels/presentation.xml.rels", "Relationships", relations],
    ["[Content_Types].xml", "Types", types],
  ]) {
    const close = "</" + tag + ">";
    book.file(file, (await read(file)).replace(close, add.join("") + close));
  }
  const temp = path.join(directory, "stages.pptx");
  await fs.writeFile(temp, await book.generateAsync({ type: "nodebuffer" }));
  // Intermediate animation frames need the same embedded typefaces as
  // the end state. Only activate the installed, hash-verified OFL faces.
  const faces = new Set(
    lettering
      .filter((f) => book.file("ppt/fonts/" + f.file))
      .map((f) => f.family),
  );
  const env = await letteringEnvironment(directory, faces);
  await run(
    process.env.SOFFICE_PATH || "libreoffice",
    [
      "-env:UserInstallation=" +
        pathToFileURL(path.join(directory, "profile")).href,
      "--headless",
      "--norestore",
      "--convert-to",
      "pdf",
      "--outdir",
      directory,
      temp,
    ],
    { timeout: 90000, env },
  );
  return pagesOf(
    path.join(directory, "stages.pdf"),
    directory,
    "part",
    slideIds.length,
  );
}

export async function buildRehearsal(result, writeAsset) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "vn-slides-"));
  try {
    const file = path.join(result.dir, result.file);
    const book = await JSZip.loadAsync(await fs.readFile(file));
    const deck = [];
    const stages = await stagesOf(book, directory, result.pages, deck);
    if (
      !deck.some((row) => row.transition !== "none" || row.steps || row.sheets)
    )
      return;
    const finals = await pagesOf(
      path.join(result.dir, result.preview),
      directory,
      "end",
      result.pages,
    );
    let next = 0;
    for (const [i, row] of deck.entries()) {
      const count = row.steps + Number(!!row.actions?.[0]?.length);
      const files = [...stages.slice(next, next + count), finals[i]];
      next += count;
      const layers = await Promise.all(
        files.map(async (file, j) => ({
          input: await sharp(file)
            .resize(width, height, { fit: "fill" })
            .png()
            .toBuffer(),
          left: 0,
          top: j * height,
        })),
      );
      // Each click must actually change the page.
      for (let j = 1; j < layers.length; j++)
        assert.ok(
          !layers[j - 1].input.equals(layers[j].input),
          "Invisible slide step " + (i + 1),
        );
      for (let k = 0; k < (row.sheets || 0); k++) {
        const input = await transparentSheet(stages[next], stages[next + 1]);
        next += 2;
        layers.push({ input, left: 0, top: height * layers.length });
      }
      const tape = await sharp({
        create: {
          width,
          height: height * layers.length,
          channels: 4,
          background: "#00000000",
        },
      })
        .composite(layers)
        .webp({ quality: 92 })
        .toBuffer();
      row.strip = await writeAsset(tape, "webp");
    }
    assert.equal(next, stages.length);
    return deck;
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}
