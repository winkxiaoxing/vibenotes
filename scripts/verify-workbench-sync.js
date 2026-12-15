import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";

const workspace = await harness();
const out = "qa/workbench-sync";
const checks = [];
await fs.mkdir(out, { recursive: true });
try {
  const project = await workspace.store.createProject({ name: "Workbench selection review" });
  const content = Array.from({ length: 16 }, (_, i) =>
    `## 第 ${i + 1} 页的观测记录\n\n样本 ${i + 1} 确认 **共同术语** 后完成复查。\n\n${i === 7 ? "CheetahAnchor 位于这一页，双击前面的英文可定位源码。" : "正文中的可编辑数据以及复查结果。"}`
  ).join("\n\n<!-- pagebreak -->\n\n");
  const pdf = await workspace.store.createNote(project.id, {
    title: "双向对照长文", type: "pdf", content,
  });
  const html = await workspace.store.createNote(project.id, {
    title: "独立 HTML 文档", type: "html",
    content: `<!doctype html><html><head><title>Preview</title></head><body>
    <section data-vn-page="first"><h1>第一节</h1><p>颜色 &amp; 测量，选择这里的文字。</p>
    <button onclick="this.nextElementSibling.value=Number(this.nextElementSibling.value)+1">增加</button><output>0</output></section>
    <section data-vn-page="second"><h1>第二节</h1><p>可见的第二节内容。</p></section></body></html>`,
  });
  await workspace.renderer.render(project.id, pdf.id, { expectedRevision: 1 });
  await workspace.renderer.render(project.id, html.id, { expectedRevision: 1 });
  const page = await (await getBrowser()).newPage({ viewport: { width: 1800, height: 1060 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const start = Date.now();
  await page.goto(workspace.url + "/?note=" + pdf.id);
  await page.locator('.vn-pdf-text-layer[data-ready]').first().waitFor();
  await page.locator('canvas.vn-pdf-page[data-ready]').first().waitFor();
  const firstPaintMs = Date.now() - start;
  assert.equal(await page.locator('.vn-pdf-sheet').count(), 16);
  const initialSurfaces = await page.locator('.vn-pdf-page').count();
  assert.ok(initialSurfaces < 5);
  checks.push({ case: "visible-pages-only", total: 16, initialSurfaces, firstPaintMs });

  async function sourceSelect(group, needle, after = "") {
    return page.evaluate(({ group, needle, after }) => {
      const entry = vn.editors.get(getGroupEl(group));
      const source = entry.view.state.doc.toString();
      const from = source.indexOf(needle, after ? source.indexOf(after) : 0);
      if (from < 0) throw Error("source text not present");
      entry.view.focus();
      VNEditor.reveal(entry.view, { from, to: from + needle.length });
      return from;
    }, { group, needle, after });
  }
  const wanted = await sourceSelect(0, "共同术语", "样本 8");
  await page.waitForFunction(() => {
    const mark = CSS.highlights.get("vn-preview-selection");
    const range = mark && [...mark][0];
    return range?.startContainer.parentElement.closest(".vn-pdf-sheet").dataset.page === "8";
  });
  assert.equal(await page.evaluate(() => [...CSS.highlights.get("vn-preview-selection")][0].toString()), "共同术语");
  await page.screenshot({ path: out + "/pdf-forward.png" });
  checks.push({ case: "repeat-text-located-by-neighbors", page: 8 });
  const eighth = page.locator('.vn-pdf-sheet[data-page="8"]');
  const target = eighth.locator(".vn-pdf-text-layer span").filter({ hasText: "CheetahAnchor" }).first();
  await target.scrollIntoViewIfNeeded();
  const coords = await target.evaluate((span) => {
    const range = document.createRange();
    const from = span.textContent.indexOf("CheetahAnchor");
    range.setStart(span.firstChild, from + 3);
    range.setEnd(span.firstChild, from + 5);
    const rect = range.getBoundingClientRect();
    return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
  });
  await page.mouse.dblclick(coords.x, coords.y);
  await page.waitForFunction(() => {
    const { view } = vn.editors.get(getGroupEl(0)), { from, to } = view.state.selection.main;
    return view.state.sliceDoc(from, to) === "CheetahAnchor";
  });
  assert.equal(await page.evaluate(() => getSelection().toString()), "CheetahAnchor");
  await page.screenshot({ path: out + "/pdf-reverse.png" });
  checks.push({ case: "real-pdf-double-click-and-native-selection", page: 8 });

  const before = await eighth.locator(".vn-pdf-text-layer").elementHandle();
  await page.evaluate(() => groupZoom(0, -30));
  await page.waitForFunction(() => document.querySelector('.vn-artifact').dataset.zoom === "70");
  assert.equal(await before.evaluate((node) => node.isConnected), true);
  assert.ok(await page.locator(".vn-pdf-page").count() < 9);
  checks.push({ case: "same-text-layer-after-zoom", zoom: 70 });

  await page.evaluate((id) => { addGroup(0); setLayout(0, "both"); openNote(id, 1); setLayout(1, "both"); }, html.id);
  const frame = page.frameLocator('.doc-group[data-group="1"] iframe');
  await page.locator('.doc-group[data-group="1"] .vn-artifact[data-layout-ready]').waitFor();
  await frame.getByRole("button", { name: "增加" }).evaluate((button) => button.click());
  assert.equal(await frame.locator("output").textContent(), "1");
  await sourceSelect(1, "颜色 &amp; 测量");
  await frame.locator("body").evaluate(() => new Promise((resolve, reject) => {
    const deadline = Date.now() + 4000;
    const check = () => {
      const matches = CSS.highlights.get("vn-source-selection");
      if (matches && [...matches][0].toString() === "颜色 & 测量") resolve();
      else if (Date.now() > deadline) reject(Error("HTML selection did not arrive"));
      else requestAnimationFrame(check);
    };
    check();
  }));
  await frame.locator('p').first().evaluate((node) => {
    const r = document.createRange(), text = node.firstChild;
    r.setStart(text, text.data.indexOf("选择"));
    r.setEnd(text, text.data.indexOf("这里") + 2);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await page.waitForFunction(() => {
    const { view } = vn.editors.get(getGroupEl(1)), { from, to } = view.state.selection.main;
    return view.state.sliceDoc(from, to) === "选择这里";
  });
  checks.push({ case: "html-bidirectional-selection-across-sandbox" });
  const iframe = await page.locator('.doc-group[data-group="1"] iframe').elementHandle();
  await page.evaluate(() => { window.savedRight = document.querySelector('.doc-group[data-group="1"] iframe'); });
  await workspace.store.updateNote(project.id, pdf.id, {
    expectedRevision: 1, content: content + "\n\n新的修订内容。",
  });
  await page.evaluate(() => poll());
  await page.waitForFunction(() => vn.editors.get(getGroupEl(0))?.view.state.doc.toString().includes("新的修订内容"));
  const started = Date.now();
  await page.evaluate((id) => renderDocument(id), pdf.id);
  await page.waitForFunction(() => document.querySelector('.doc-group[data-group="0"] .vn-actual>.vn-receiptbar span').textContent.includes("成品 r2"));
  assert.equal(await iframe.evaluate((node) => node === window.savedRight && node.isConnected), true);
  assert.equal(await frame.locator("output").textContent(), "1");
  assert.equal(await page.evaluate(() => {
    const { view } = vn.editors.get(getGroupEl(1)), { from, to } = view.state.selection.main;
    return view.state.sliceDoc(from, to);
  }), "选择这里");
  assert.equal(await page.evaluate((from) => vn.editors.get(getGroupEl(0)).view.state.doc.sliceString(from, from + 4), wanted), "共同术语");
  assert.deepEqual(errors, []);
  await page.screenshot({ path: out + "/split-preserved.png" });
  checks.push({ case: "other-pane-survives-external-save-and-generation", affectedGenerationMs: Date.now() - started });
  console.log(JSON.stringify({ checks, errors }));
  await fs.writeFile(out + "/results.json", JSON.stringify({ checks, errors }, null, 2) + "\n");
} finally {
  await workspace.close();
}
