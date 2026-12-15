import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { buildVisual } from "../server/core/visual-assets.js";
import { readVNote } from "../server/render/vnote.js";

async function checkLegacyLab(h) {
  const result = await h.app.locals.library(
    "templates",
    "tpl-interactive",
    "html",
    false,
  );
  const html = await fs.readFile(result.dir + "/" + result.file, "utf8");
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net/i);
  const browser = await getBrowser();
  const legacy = await browser.newPage({
    viewport: { width: 1360, height: 840 },
    offline: true,
  });
  legacy.setDefaultTimeout(6000);
  const issues = [];
  legacy.on("request", (r) => {
    if (/^https?:/.test(r.url())) issues.push(r.url());
  });
  legacy.on("pageerror", (e) => issues.push(e.message));
  try {
    await legacy.setContent(html);
    await legacy.locator('[data-tab="robot"]').click();
    await legacy.locator("#front").click();
    const canvas = legacy.locator("#robotCanvas");
    await canvas.scrollIntoViewIfNeeded();
    await legacy.waitForFunction(
      () => document.querySelector("#xyz").textContent.length > 0,
    );
    const snapshot = () =>
      legacy.evaluate(() => ({
        shoulder: +document.querySelector("#j1").value,
        elbow: +document.querySelector("#j2").value,
        point: document.querySelector("#xyz").textContent,
      }));
    const initial = await snapshot();
    const { x, y, width, height } = await canvas.boundingBox();
    const a = (25 * Math.PI) / 180,
      b = (35 * Math.PI) / 180;
    const scale = Math.min(width, height) * 0.29;
    const hit = async (tip) => {
      const radius =
        0.9 * Math.cos(b) + (tip ? 0.7 * Math.cos(-Math.PI / 6) : 0);
      const level =
        0.7 + 0.9 * Math.sin(b) + (tip ? 0.7 * Math.sin(-Math.PI / 6) : 0);
      const X = x + width / 2 + radius * Math.cos(a) * scale;
      const Y =
        y +
        0.77 * height -
        (level * Math.cos(0.05) - radius * Math.sin(a) * Math.sin(0.05)) *
          scale;
      await legacy.mouse.move(X, Y);
      await legacy.mouse.down();
      await legacy.mouse.move(X - 14, Y - 36, { steps: 6 });
      await legacy.mouse.up();
      await legacy.waitForFunction(
        (point) => document.querySelector("#xyz").textContent !== point,
        initial.point,
      );
      const changed = await snapshot();
      assert.notEqual(
        changed[tip ? "elbow" : "shoulder"],
        initial[tip ? "elbow" : "shoulder"],
      );
      assert.equal(
        changed[tip ? "shoulder" : "elbow"],
        initial[tip ? "shoulder" : "elbow"],
      );
      await legacy.locator("#resetRobot").click();
      await legacy.waitForFunction(
        (point) => document.querySelector("#xyz").textContent === point,
        initial.point,
      );
      await legacy.locator("#front").click();
      return changed;
    };
    const elbow = await hit(true),
      shoulder = await hit(false);
    assert.deepEqual(issues, []);
    assert.deepEqual(await snapshot(), initial);
    return { case: "offline-canvas-joints", initial, elbow, shoulder, issues };
  } finally {
    await legacy.close();
  }
}

const out = "qa/v2",
  checks = [],
  errors = [];
await fs.mkdir(out, { recursive: true });
const h = await harness();
let page;
async function manipulate(frame, kind) {
  const scene = frame.locator('[data-vn-scene="' + kind + '"]');
  const tip = scene.locator("[data-object=tip]");
  await tip.scrollIntoViewIfNeeded();
  const state = () => scene.evaluate((s) => s.sceneController?.snapshot());
  const before = await state();
  assert.ok(before, "场景运行时未在沙箱中启动");
  const { x, y, width, height } = await tip.boundingBox();
  const X = x + width / 2,
    Y = y + height / 2;
  await page.mouse.move(X, Y);
  await page.mouse.down();
  await page.mouse.move(X - 35, Y + 45, { steps: 8 });
  await page.mouse.up();
  const after = await state();
  assert.notEqual(after.y, before.y);
  if (kind === "vector")
    assert.ok(Math.abs(after.magnitude - Math.hypot(after.x, after.y)) < 1e-8);
  else
    assert.ok(
      Math.abs(after.x - 2 * Math.cos((after.angle * Math.PI) / 180)) < 1e-8,
    );
  await scene.locator("[data-reset]").click();
  assert.deepEqual(await state(), before);
  checks.push({ kind, before, after });
}
try {
  const project = await h.store.createProject({ name: "交互测试" });
  page = await (
    await getBrowser()
  ).newPage({ viewport: { width: 1540, height: 960 }, acceptDownloads: true });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.warn(msg.text().slice(0, 220));
  });
  await page.goto(h.url);
  await page.waitForFunction(
    () => typeof VNShare !== "undefined" && projects.length,
  );
  await page.evaluate((pid) => openNew(pid), project.id);
  await page.locator("#newFormat").selectOption("vnote");
  await page.locator("#newTitle").fill("向量实验");
  await page.locator("#newUseExample").check();
  await page.locator("#vnCreateNote").click();
  await page.waitForFunction(() =>
    notes.some((n) => n.title === "向量实验" && isVNote(n)),
  );
  const note = () =>
    h.store.listNotes(project.id).find((n) => n.title === "向量实验");
  assert.equal(note().templateId, "lab");
  await page
    .locator('[data-current-note="' + note().id + '"]')
    .first()
    .waitFor();
  assert.ok(
    (await page.locator("body").innerText()).includes("向量实验.vnote"),
  );
  await page.getByText("格式规范", { exact: true }).first().click();
  await page.getByRole("button", { name: "渲染设置", exact: true }).click();
  await page.locator("#vnTheme").waitFor();
  await page.getByRole("button", { name: "取消", exact: true }).click();
  await page.getByText("正文", { exact: true }).first().click();
  checks.push("format-contract-settings");
  await page.getByRole("button", { name: "渲染设置", exact: true }).click();
  assert.equal(await page.locator("#vnTheme").inputValue(), "scientific");
  await page.locator("#vnTheme").selectOption("academic");
  await page.locator("#vnMode").selectOption("flexible");
  await page.locator("#vnAppearanceOn").check();
  assert.equal(
    await page.locator("#vnAppearanceBackground").isVisible(),
    false,
  );
  await page.locator("#vnAppearanceAccent").fill("#146051");
  await page.getByRole("button", { name: "应用", exact: true }).click();
  await page.locator("#vnTheme").waitFor({ state: "detached" });
  assert.equal(note().renderConfig.themeId, "academic");
  assert.equal(note().renderConfig.mode, "flexible");
  assert.equal(note().renderConfig.accent, "#146051");
  assert.equal(note().renderConfig.background, undefined);
  assert.match(note().format, /有效设计配置/);
  assert.ok(
    await page.evaluate(() =>
      notes.some(
        (n) =>
          n.title === "向量实验" &&
          n.effectiveDesign.includes("有效设计配置") &&
          !n.formatRules.includes("vn:effective"),
      ),
    ),
  );
  checks.push("lab-template-and-theme", "flexible-mode-and-guidance");
  await page.getByTitle("生成真实成品", { exact: true }).click();
  const preview = page.frameLocator(".vn-artifact-frame");
  await preview.locator("[data-vn-scene]").first().waitFor({ timeout: 45000 });
  assert.equal(
    await page.locator(".vn-artifact-frame").getAttribute("sandbox"),
    "allow-scripts",
  );
  await page.screenshot({ path: out + "/workbench.png" });
  await manipulate(preview, "vector");
  await page.getByTitle("下载实际成品").click();
  assert.equal(await page.locator("#vnExportKind").inputValue(), "vnote");
  await page.locator("#vnExportLocation").selectOption("browser");
  const download = page.waitForEvent("download");
  await page.locator("#vnExportConfirm").click();
  const file = await download;
  assert.equal(file.suggestedFilename(), "向量实验.vnote");
  const buffer = await fs.readFile(await file.path());
  const { manifest } = await readVNote(buffer);
  assert.equal(manifest.packageKind, "publication");
  checks.push("verified-browser-download");
  const editable = await page.evaluateHandle(async (url) => {
    const reply = await fetch(url + "?kind=authoring");
    if (!reply.ok) throw Error("创作包下载失败 " + reply.status);
    return reply.blob();
  }, h.store.listExports(project.id, note().id)[0].vnote.url);
  await page.evaluate(() => {
    VNShare.pick();
  });
  await page.locator("#vnUploadFiles").setInputFiles({
    name: file.suggestedFilename(),
    buffer,
    mimeType: "application/zip",
  });
  await page.locator("#vnUploadConfirm").click();
  const reader = page.frameLocator("#vnReader");
  await reader.locator("[data-vn-scene]").first().waitFor();
  assert.equal(
    await page.locator("#vnReader").getAttribute("sandbox"),
    "allow-scripts",
  );
  await page.context().setOffline(true);
  await manipulate(reader, "arm");
  await page.screenshot({ path: out + "/reader.png" });
  await page.locator("#vnToggleCover").click();
  assert.ok(
    await page.locator("#vnReaderCover").evaluate(async (img) => {
      await img.decode();
      return img.naturalWidth > 0 && !img.hidden;
    }),
  );
  await page.locator("#vnToggleCover").click();
  assert.equal(await page.locator("#vnReader").isVisible(), true);
  assert.equal(h.store.listNotes(project.id).length, 1);
  assert.equal(await page.locator("#vnEditCopy").count(), 0);
  checks.push("offline-switch-cover-without-import");
  await page.context().setOffline(false);
  await page.evaluate(() => {
    closeModal();
    vnUploadAssets();
  });
  const mesh =
    "v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 4\nf 2 3 4\nf 3 1 4";
  await page.locator("#vnUploadFiles").setInputFiles({
    name: "test.obj",
    mimeType: "model/obj",
    buffer: Buffer.from(mesh),
  });
  await page.locator("#vnUploadConfirm").click();
  await page.waitForFunction(() =>
    p1AssetList().some((a) => a.name === "test.obj"),
  );
  const obj = h.store.listAssets(project.id).find((a) => a.name === "test.obj");
  const definition = {
    component: "asset-scene",
    data: { kind: "arm", model: obj.reference, angle: 35 },
  };
  const source = await h.store.uploadAsset(
    project.id,
    "model.txt",
    Buffer.from(JSON.stringify(definition)),
  );
  const built = await buildVisual(h.store, project.id, {
    noteId: note().id,
    kind: "component",
    sourceId: source.id,
    sourceHash: source.sha256,
    expectedContext: h.store.agentContext(project.id, note().id).hash,
    expectedRevision: note().revision,
    name: "model.json",
  });
  await page.evaluate(() => refreshData({ paint: false }));
  for (const id of [obj.id, built.id]) {
    await page.evaluate((id) => p1AssetPreview(id), id);
    await page
      .locator("#modalroot img.p1-asset-image")
      .evaluate((img) => img.decode());
    assert.ok(
      await page
        .locator("#modalroot img.p1-asset-image")
        .evaluate((img) => img.naturalWidth >= 300),
    );
  }
  await page
    .context()
    .grantPermissions(["clipboard-read", "clipboard-write"], { origin: h.url });
  await page.locator("#vnCopyDeclaration").click();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual(
    JSON.parse(clipboard.split("\n").slice(1, -1).join("\n")),
    built.declaration,
  );
  checks.push("obj-upload-poster-copy-declaration");
  await page.evaluate(() => {
    closeModal();
    p1Selected = "motion-assembly";
    p1Format = "html";
    p1InsertComp();
  });
  await page.getByRole("button", { name: "插入草稿", exact: true }).click();
  await page.waitForFunction(() =>
    [...drafts.values()].some((s) => String(s).includes("motion-assembly")),
  );
  const draft = await page.evaluate(() =>
    Array.from(drafts.values()).find((s) => s.includes("motion-assembly")),
  );
  assert.ok(draft.includes("```component"));
  assert.doesNotMatch(draft, /<script|<html/);
  assert.equal(note().revision, 2);
  checks.push("insert-markdown-not-raw-html");
  const original = h.store.note(project.id, note().id);
  await page.evaluate(async (blob) => {
    const file = new File([blob], "可编辑.vnote", {
      type: "application/zip",
    });
    await VNShare.inspect(file);
  }, editable);
  await page.locator("#vnEditCopy").click();
  await page.locator("#vnImportName").fill("实验副本");
  await page.locator("#vnImportConfirm").click();
  await page.waitForFunction(() => notes.some((n) => n.title === "实验副本"));
  const target = h.store
    .listProjects()
    .find(
      (p) =>
        p.id !== project.id &&
        h.store.listNotes(p.id).some((n) => n.title === "实验副本"),
    );
  const copy = h.store.note(target.id, h.store.listNotes(target.id)[0].id);
  assert.equal(copy.content, original.content);
  assert.equal(copy.instructions, original.instructions);
  assert.equal(copy.renderConfig.syntax, "markdown");
  assert.equal(h.store.listNotes(project.id).length, 1);
  checks.push("authoring-copy-with-source-and-contract");
  await page.evaluate(() => p1ShowComp("chart-line"));
  await page.locator('[data-inspector-tab="parameters"]').click();
  const example = page.locator('[data-expression-example="chart-line"]');
  await example.getByRole("button", { name: "复制组件声明" }).click();
  const copiedExample = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  const declaration = JSON.parse(
    copiedExample.split("\n").slice(1, -1).join("\n"),
  );
  assert.equal(declaration.component, "chart-line");
  assert.equal(declaration.variant, "line");
  assert.ok(declaration.data.labels.length);
  checks.push("catalog-declaration-and-schema");
  checks.push(await checkLegacyLab(h));
  assert.deepEqual(errors, []);
  const result = {
    browser: page.context().browser().version(),
    checks,
    errors,
  };
  await fs.writeFile(out + "/ui.json", JSON.stringify(result, null, 2));
  console.log(result);
} catch (error) {
  console.error(errors, checks);
  await page?.screenshot({ path: "/tmp/vn-ui-failure.png" });
  throw error;
} finally {
  await page?.close();
  await h.close();
}
