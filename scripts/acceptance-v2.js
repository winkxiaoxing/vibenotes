import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import sharp from "sharp";
import { plates } from "../examples/height/plates.js";
import { sample, samples, sources, works } from "../examples/height/works.js";
import {
  exportPackage,
  readPackage,
  importPackage,
} from "../server/core/packages.js";
import { buildVisual } from "../server/core/visual-assets.js";
import { context } from "../server/render/browser.js";
import { readVNote } from "../server/render/vnote.js";
import { harness } from "../tests/harness.js";

// Use a new workspace for every run. Only publication files and diagnostics
// from this synthetic project leave the temporary directory.
const root = "qa/v2/works",
  output = (name) => path.join(root, name);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const license = "VibeNotes 原创教学算例，允许复制和修改";
const summary = { samples, works: {}, files: {} };
async function save(name, bytes) {
  await fs.writeFile(output(name), bytes);
  summary.files[name] = { bytes: Buffer.byteLength(bytes), sha256: sha(bytes) };
}
async function proof(key, file, count) {
  const isSlide = key === "seminar";
  const width = isSlide ? 600 : 440,
    height = isSlide ? 338 : 623,
    columns = isSlide ? 2 : 3;
  const frames = [];
  execFileSync(process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm", [
    "-scale-to",
    "1280",
    "-png",
    file,
    output(key),
  ]);
  const pages = execFileSync(
    process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
    ["-layout", file, "-"],
  )
    .toString()
    .split("\f");
  assert.equal(count, pages.length - 1);
  for (let i = 0; i < count; i++) {
    assert.ok(
      pages[i].trim().length > 8 && !pages[i].includes("�"),
      "缺字或空页",
    );
    const image = await sharp(output(key + "-" + (i + 1) + ".png"))
      .resize(width, height, { fit: "contain", background: "#fff" })
      .png()
      .toBuffer();
    frames.push({
      input: image,
      left: (i % columns) * (width + 8) + 8,
      top: Math.floor(i / columns) * (height + 8) + 8,
    });
  }
  await sharp({
    create: {
      width: columns * (width + 8) + 8,
      height: Math.ceil(count / columns) * (height + 8) + 8,
      channels: 3,
      background: "#d7dade",
    },
  })
    .composite(frames)
    .png()
    .toFile(output(key + "-proof.png"));
  return pages.slice(0, count).map((s) => s.trim().length);
}
async function checkDeck(bytes) {
  const zip = await JSZip.loadAsync(bytes);
  const notes = zip.file(/^ppt\/notesSlides\/notesSlide\d+\.xml$/);
  const slides = await Promise.all(
    zip.file(/^ppt\/slides\/slide\d+\.xml$/).map((s) => s.async("string")),
  );
  const result = {
    notes: notes.length,
    slides: slides.length,
    charts: zip.file(/^ppt\/charts\/chart\d+\.xml$/).length,
    tables: slides.filter((s) => s.includes("<a:tbl>")).length,
  };
  assert.equal(result.charts, 1);
  assert.equal(result.tables, 1);
  const vectors = zip.file(/^ppt\/media\/.*\.svg$/);
  assert.equal(vectors.length, 2);
  const assets = await Promise.all(
    vectors.map((s) => s.async("nodebuffer").then(sha)),
  );
  assert.deepEqual(
    assets.sort(),
    ["arm-detail", "mirror-detail"]
      .map((k) => summary.files["assets/" + k + ".svg"].sha256)
      .sort(),
  );
  for (const png of zip.file(/^ppt\/media\/.*\.png$/)) {
    const buffer = await png.async("nodebuffer");
    const m = await sharp(buffer).metadata();
    assert.ok(
      m.width >= 128 && m.height >= 35,
      "小图或失效的兼容预览 " + png.name,
    );
  }
  result.svg = vectors.length;
  assert.equal(notes.length, slides.length);
  assert.match(
    (await Promise.all(notes.map((n) => n.async("string")))).join(""),
    /先请听众/,
  );
  return result;
}
async function labProof(h, receipt) {
  async function read(url, method = "GET") {
    const r = await fetch(h.url + url, {
      method,
      headers: { authorization: "Bearer " + h.store.adminToken },
    });
    if (!r.ok) throw Error(await r.text());
    return r;
  }
  for (const kind of ["publication", "authoring"]) {
    const bytes = Buffer.from(
      await (
        await read(
          receipt.vnote.url + (kind === "authoring" ? "?kind=authoring" : ""),
        )
      ).arrayBuffer(),
    );
    const result = await readVNote(bytes);
    assert.equal(result.manifest.packageKind, kind);
    if (kind === "publication") {
      assert.equal(result.html, await fs.readFile(output("lab.html"), "utf8"));
      assert.ok(
        result.manifest.assets.some((a) => a.reference === "assets/mass.obj"),
      );
      assert.ok(
        result.manifest.assets.every((a) => !a.reference.endsWith(".txt")),
      );
    }
    await save(
      kind === "publication" ? "lab.vnote" : "lab-authoring.vnote",
      bytes,
    );
  }
  const run = await (
    await read("/api/exports/" + receipt.id + "/interaction-test", "POST")
  ).json();
  assert.equal(run.status, "passed", JSON.stringify(run));
  assert.equal(run.checks.length, 2);
  for (const { before, after, timeline } of run.checks) {
    assert.equal(timeline.ok, true);
    if (before.kind === "vector") {
      assert.equal(timeline.end.x, -3);
      assert.equal(timeline.end.y, 4);
    } else {
      assert.equal(timeline.end.angle, 120);
    }
    for (const s of [before, after, timeline.end]) {
      const expected =
        s.kind === "arm" ? sample(s.angle).potential : s.x * s.x + s.y * s.y;
      assert.ok(
        Math.abs(s.reading - expected) < 1e-8,
        "实时读数与独立计算不符",
      );
    }
  }
  const browser = await context();
  try {
    await browser.setOffline(true);
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent(await fs.readFile(output("lab.html"), "utf8"));
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1080, 390]) {
      await page.setViewportSize({ width, height: 940 });
      const overflow = await page.evaluate(
        () => document.body.scrollWidth - innerWidth,
      );
      assert.ok(overflow <= 1, "页面横向溢出 " + overflow);
      await page.screenshot({
        path: output("lab-" + width + ".png"),
        fullPage: true,
      });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
  return run;
}
async function publish(h, pid, note, work) {
  const { key, content } = work;
  await save(key + ".md", content);
  const n = await h.store.updateNote(pid, note.id, {
    content,
    expectedRevision: note.revision,
  });
  const receipt = await h.renderer.render(pid, n.id, {
    expectedRevision: n.revision,
  });
  const { id, report, pages } = receipt;
  const result = (summary.works[key] = {
    pages,
    status: report.status,
    diagnostics: report.issues,
    theme: n.renderConfig.themeId,
    layout: n.renderConfig.layoutId,
    revision: n.revision,
  });
  console.log(key, JSON.stringify(result).slice(0, 900));
  const file = path.join(h.dir, receipt.file);
  const data = await fs.readFile(file);
  await save(key + "." + n.type, data);
  if (n.type === "html") result.interaction = await labProof(h, receipt);
  else {
    const pdf = n.type === "pdf" ? file : path.join(h.dir, receipt.preview);
    if (n.type === "pdf") {
      const audit = JSON.parse(
        await fs.readFile(path.join(h.dir, "exports", id, "layout.json")),
      );
      result.occupancy = audit.pages.map((p) => p.occupancy);
    } else await save(key + ".pdf", await fs.readFile(pdf));
    result.textCharacters = await proof(key, pdf, pages);
    if (n.type === "pptx") result.native = await checkDeck(data);
  }
  assert.equal(
    report.status,
    "passed",
    key + ": " + JSON.stringify(report.issues).slice(0, 650),
  );
  assert.equal(receipt.previewStatus, "ready");
}
await fs.mkdir(output("assets"), { recursive: true });
const h = await harness();
const failures = [];
try {
  const { store } = h;
  const { id: pid } = await store.createProject({ name: "端点的高度" });
  async function upload(filename, source) {
    await save("assets/" + filename, source);
    return store.uploadAsset(pid, filename, Buffer.from(source), {
      origin: "agent",
      license,
    });
  }
  for (const [file, source] of Object.entries(sources))
    await upload(file, source);
  for (const work of works) {
    const { title, type, templateId, themeId, layoutId, key } = work;
    try {
      const note = await store.createNote(pid, {
        title,
        type,
        ...(templateId ? { templateId } : {}),
        ...(themeId
          ? {
              renderConfig: {
                designVersion: "2.0.0",
                themeId,
                layoutId,
                mode: "standard",
              },
            }
          : {}),
      });
      if (key === "atlas" || key === "seminar") {
        for (const [name, code] of Object.entries(plates)) {
          if (name.endsWith("-detail") !== (key === "seminar")) continue;
          const source = await upload(name + ".txt", code);
          const built = await buildVisual(store, pid, {
            name: name + ".svg",
            noteId: note.id,
            expectedContext: store.agentContext(pid, note.id).hash,
            expectedRevision: note.revision,
            sourceId: source.id,
            sourceHash: source.sha256,
            license,
          });
          assert.deepEqual(built.diagnostics, []);
          await save(built.reference, await store.assetBytes(pid, built.id));
        }
      }
      await publish(h, pid, note, work);
    } catch (error) {
      console.error(
        key,
        error.code,
        error.message.slice(0, 800),
        JSON.stringify(error.details)?.slice(0, 700),
        error.stack?.split("\n").slice(1, 4).join("\n"),
      );
      failures.push(key);
    }
  }
  assert.deepEqual(failures, []);
  const { bytes } = await exportPackage(store, "project", pid);
  const parsed = await readPackage(bytes);
  const copy = await importPackage(store, parsed, {
    sha256: parsed.sha256,
    name: "独立复验",
  });
  assert.equal(copy.notes.length, works.length);
  for (const work of works) {
    const n = copy.notes.find((n) => n.title === work.title);
    const restored = store.note(copy.project.id, n.id);
    assert.equal(restored.content, work.content);
    const again = await h.renderer.render(copy.project.id, n.id, {
      expectedRevision: restored.revision,
    });
    assert.equal(again.report.status, "passed");
    assert.equal(again.pages, summary.works[work.key].pages);
    summary.works[work.key].reimport = again.report.status;
  }
  await save("height-project.zip", bytes);
  console.log(
    "V2 works: " +
      copy.notes.length +
      " publications imported and rendered again",
  );
} finally {
  await h.close();
  await fs.writeFile(
    output("results.json"),
    JSON.stringify({ ...summary, failures }, null, 2) + "\n",
  );
}
