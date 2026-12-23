// Short end-to-end exercise. Use only the disposable service and the MCP
// configuration issued by the UI. Never write the scoped token to a report.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import JSZip from "jszip";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { harness } from "../tests/harness.js";
import { hash } from "../server/core/utils.js";
import { getBrowser } from "../server/render/browser.js";

const h = await harness();
const client = new Client({ name: "workflow-sdk", version: "1" });
const results = { client: "MCP SDK stdio", errors: [] };
try {
  const browser = await getBrowser();
  const page = await browser.newPage({
    viewport: { width: 1500, height: 950 },
  });
  page.setDefaultTimeout(18000);
  page.on("pageerror", (e) => results.errors.push(e.message));
  const ready = () =>
    page.waitForFunction(
      () => document.documentElement.dataset.ready === "true",
    );
  const preview = (id) =>
    page
      .locator(`[data-eid="${id}"] canvas[data-ready=true]`)
      .first()
      .waitFor();
  await page.goto(h.url);
  await ready();
  await page.evaluate(() => newProject());
  await page.fill("#pname", "链路验证");
  await page.fill("#prules", "仅用可核对的来源");
  await page.locator("#modalroot .primary").click();
  await page.waitForFunction(
    () => state.view === "project" && projects.length === 1,
  );
  await page.evaluate(() => go("templates"));
  await page.locator('button.vn-lib-image[data-key="daily"]').click();
  await page.getByRole("button", { name: "资料来源", exact: true }).click();
  const citation = page.locator(".vn-template-sources a").first();
  assert.equal(await citation.getAttribute("href"), "https://aclanthology.org/2024.tacl-1.9.pdf");
  assert.equal(await citation.getAttribute("rel"), "noopener noreferrer");
  results.citations = true;
  await page.getByRole("button", { name: "使用模板", exact: true }).click();
  assert.equal(
    await page.locator('input[name="vnNewTemplate"]:checked').inputValue(),
    "daily",
  );
  await page.fill("#newTitle", "阅读记录");
  await page.click("#vnCreateNote");
  await page.waitForSelector(".cm-content");
  const [note] = [...h.store.notes.values()];
  assert.equal(note.isExample, false);
  assert.equal(note.templateId, "daily");
  assert.match(note.content, /\d{4}-\d\d-\d\d/);
  await page.evaluate((id) => openConnect("note", id), note.id);
  await page.locator("#agentSegments button").getByText("其他").click();
  await page.getByRole("button", { name: "创建授权并获取配置" }).click();
  const config = JSON.parse(
    await page.locator("#modalroot textarea[readonly]").first().inputValue(),
  );
  const server = config.mcpServers.vibenotes;
  assert.equal(server.env.VIBENOTES_URL, h.url);
  await client.connect(new StdioClientTransport(server));
  const call = async (name, args = {}) => {
    const response = await client.callTool({ name, arguments: args });
    const value = JSON.parse(response.content[0].text);
    assert.ok(!response.isError, name + " " + value.error?.message);
    return value;
  };
  const status = await call("get_status");
  assert.equal(status.authorization.noteId, note.id);
  assert.equal(status.authorization.status, "verified");
  await page.getByRole("button", { name: "检查真实调用" }).click();
  await page.waitForFunction(() => connections[0]?.status === "已验证");
  await page.evaluate(() => closeModal());
  const target = { projectId: note.projectId, noteId: note.id };
  const brief = await call("list_templates", { summary: true });
  assert.equal(brief.length, h.store.templates.size);
  assert.ok(brief.every((t) => !("example" in t) && !("starter" in t)));
  results.templateListBytes = Buffer.byteLength(JSON.stringify(brief));
  const list = await call("list_notes", {
    projectId: note.projectId,
    summary: true,
  });
  assert.deepEqual(
    list.map((n) => n.id),
    [note.id],
  );
  assert.ok(!("content" in list[0]));
  const current = await call("get_note", target);
  assert.equal(current.project.instructions, "仅用可核对的来源");
  const version = (n) => ({
    ...target,
    expectedRevision: n.revision,
    expectedContext: n.context.hash,
  });
  const updated = await call("update_note", {
    ...version(current),
    content: current.content.replace("我想验证的一个观察", "智能体已核对原稿"),
  });
  assert.equal(updated.revision, 2);
  assert.equal((await call("validate_note", version(updated))).valid, true);
  const agentExport = await call("render_note", version(updated));
  assert.equal(agentExport.revision, 2);
  await page.evaluate(() => poll());
  await preview(agentExport.id);
  await page.waitForFunction(() =>
    [...vn.editors.values()][0].view.state.doc
      .toString()
      .includes("智能体已核对原稿"),
  );
  results.agentRevision = agentExport.revision;
  // Hold a real response so the second save and download both overlap it.
  const release = Promise.withResolvers();
  const route = "**/notes/" + note.id + "/render";
  let count = 0;
  const first = Promise.withResolvers();
  await page.route(route, async (r) => {
    const index = ++count;
    const response = await r.fetch();
    if (index === 1) {
      first.resolve();
      await release.promise;
    }
    await r.fulfill({ response });
  });
  const edit = async (word) =>
    page.evaluate(async (word) => {
      const { view } = [...vn.editors.values()][0];
      const source = view.state.doc.toString();
      VNEditor.replace(
        view,
        source.replace(/智能体已核对原稿|第一次保存/, word),
      );
      return Promise.all([saveNote(), saveNote()]);
    }, word);
  assert.deepEqual(await edit("第一次保存"), [true, true]);
  const deadline = AbortSignal.timeout(18000);
  await Promise.race([
    first.promise,
    new Promise((_, reject) =>
      deadline.addEventListener(
        "abort",
        () => reject(new Error("Missing render response for r3")),
        { once: true },
      ),
    ),
  ]);
  assert.deepEqual(await edit("第二次保存"), [true, true]);
  await page.evaluate(() => vnExportDocument(note(), "pdf"));
  await page.locator("#vnExportLocation").selectOption("browser");
  const pendingDownload = page.waitForEvent("download");
  await page.locator("#vnExportConfirm").click();
  release.resolve();
  const download = await pendingDownload;
  await page.unroute(route);
  const output = h.store.listExports(note.projectId, note.id);
  assert.deepEqual(
    output.map((e) => e.revision),
    [4, 3, 2],
  );
  assert.equal(count, 2);
  assert.equal(
    hash(await fs.readFile(await download.path())),
    output[0].sha256,
  );
  await preview(output[0].id);
  results.latestRevision = output[0].revision;
  results.matchedDownload = true;
  await page.reload();
  await ready();
  await preview(output[0].id);
  await page.goto(agentExport.reviewUrl);
  await ready();
  await preview(agentExport.id);
  await page.waitForSelector(".vn-receipt-label.vn-conflict");
  await page.evaluate(() => vnExportReceipt(activeReceipt(note()).id));
  await page.locator("#vnExportLocation").selectOption("browser");
  const history = page.waitForEvent("download");
  await page.locator("#vnExportConfirm").click();
  assert.equal(
    hash(await fs.readFile(await (await history).path())),
    agentExport.sha256,
  );
  results.pinnedRevision = 2;
  await page.evaluate(() => {
    go("components");
    VNLibrary.facet("catalog");
  });
  const cover = page.locator('.vn-lib-image[data-key="text-headings"] img');
  await cover.scrollIntoViewIfNeeded();
  await cover.evaluate((img) => img.decode());
  assert.equal(
    await cover.evaluate((img) => {
      VNLibrary.search("text-headings");
      const reused = img.isConnected;
      VNLibrary.search("");
      return reused && img.isConnected;
    }),
    true,
  );
  await page.locator('.vn-lib-image[data-key="text-headings"]').click();
  await page
    .locator(".vn-lib-detail .vn-pdf-text-layer[data-ready=true]")
    .first()
    .waitFor();
  assert.equal((await fs.readdir(h.dir)).includes("library"), false);
  // Dirty human instructions must survive an external content revision.
  await page.evaluate((id) => {
    openNote(id);
    setGroupTab(activeGroup, "instructions");
    VNEditor.replace([...vn.editors.values()][0].view, "保留这份本地要求");
  }, note.id);
  const previous = await call("get_note", target);
  const remote = await call("update_note", {
    ...version(previous),
    content: previous.content.replace("第二次保存", "外部更新"),
  });
  await page.evaluate(() => poll());
  assert.equal(await page.evaluate(() => saveNote()), false);
  await page.getByRole("button", { name: "查看并合并" }).click();
  await page.waitForSelector('[data-merge="instructions"]');
  assert.equal(await page.locator("[data-merge]").count(), 1);
  await page.locator("#vnAcceptMerge").click();
  await page.evaluate(() => localStorage.setItem("vn-auto-render", "false"));
  assert.equal(await page.evaluate(() => saveNote()), true);
  const merged = await call("get_note", target);
  assert.equal(merged.content, remote.content);
  assert.equal(merged.instructions, "保留这份本地要求");
  results.mergedRevision = merged.revision;

  const destination = await h.store.createProject({ name: "历史文件目标" });
  await h.store.moveNote(note.projectId, note.id, {
    expectedRevision: merged.revision,
    projectId: destination.id,
  });
  const archived = await page.request.get(
    h.url + agentExport.url + "?download=1",
  );
  assert.equal(hash(await archived.body()), agentExport.sha256);
  const checked = await page.request.post(
    h.url + "/api/bindings/" + status.authorization.id + "/test",
  );
  const binding = await checked.json();
  assert.equal(binding.status, "unavailable");
  assert.equal(binding.verified, false);
  results.afterMove = binding.status;
  await page.evaluate(() => poll());

  for (const [template, format] of [
    ["slides", "pptx"],
    ["research-board", "html"],
  ]) {
    await page.evaluate(({ pid, template }) => openNew(pid, template), {
      pid: note.projectId,
      template,
    });
    await page.fill("#newTitle", "格式验证 " + format);
    await page.click("#vnCreateNote");
    await page.waitForFunction((t) => note()?.templateId === t, template);
    const receipt = await page.evaluate(() => renderDocument(note().id));
    assert.equal(receipt.format, format);
    assert.equal(receipt.previewStatus, "ready");
    if (format === "pptx") await preview(receipt.id);
    else
      await page.frameLocator(".vn-artifact-frame").locator("body").waitFor();
    await page.evaluate(() => vnExportDocument(note(), note().type));
    await page.locator("#vnExportLocation").selectOption("browser");
    const downloaded = page.waitForEvent("download");
    await page.locator("#vnExportConfirm").click();
    const bytes = await fs.readFile(await (await downloaded).path());
    assert.equal(hash(bytes), receipt.sha256);
    if (format === "pptx") {
      const slides = await JSZip.loadAsync(bytes);
      assert.ok(slides.file("ppt/slides/slide1.xml"));
    } else assert.match(bytes.toString("utf8"), /<html/i);
    results[format] = {
      pages: receipt.pages,
      bytes: bytes.length,
      matchedDownload: true,
    };
  }
  // Switch with a live preview and an idle reader. No previous workspace
  // data or preview task may survive, even for a restored copy of a Note.
  await page.evaluate(([id, eid]) => vnOpenExport(id, eid), [note.id, output[0].id]);
  await preview(output[0].id);
  const empty = await page.evaluate(async () => {
    const workspace = await api("/api/workspaces", {
      method: "POST",
      body: { name: "隔离检查" },
    });
    await vnSwitchWorkspace(workspace.id, false);
    return [
      projects.length,
      notes.length,
      vn.raw.size,
      Object.keys(vn.exports).length,
      vn.editorStates.size,
      vn.pdfTasks.size,
      idlePDFs.size,
      vnPDFBytes.size,
      Number(Boolean(previewWorker)),
    ];
  });
  assert.deepEqual(empty, Array(9).fill(0));
  results.workspaceCleared = true;
  assert.deepEqual(results.errors, []);
  console.log(JSON.stringify(results));
} finally {
  await client.close();
  await h.close();
}
