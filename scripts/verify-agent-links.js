// Copy a real link in an isolated workbench. Never persist or print its private fragment.
import assert from "node:assert/strict";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const h = await harness();
const client = new Client({ name: "link-verifier", version: "1" });
const results = {};
try {
  const p = await h.store.createProject({
    name: "材料汇编",
    instructions: "分别记录来源和结论",
  });
  const other = await h.store.createProject({ name: "未授权项目" });
  const attachment = await h.store.uploadAsset(
    p.id,
    "引用.txt",
    Buffer.from("资料"),
  );
  const personal = await h.store.saveTemplate({
    name: "私有模板",
    type: "pdf",
    starter: "# 内部",
    example: "# 初稿",
    instructions: "私有规则",
    format: "简洁",
    renderConfig: {},
  });
  const note = await h.store.createNote(p.id, {
    title: "读书记录",
    content: "# 初稿",
    type: "pdf",
  });
  const reader = await (
    await getBrowser()
  ).newContext({ permissions: ["clipboard-write", "clipboard-read"] });
  const page = await reader.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.name));
  page.setDefaultTimeout(10000);
  await page.goto(h.url + "/?project=" + p.id);
  await page.waitForFunction(
    () => document.documentElement.dataset.ready === "true",
  );
  for (const noteId of ["", false, 0]) {
    const invalid = await page.request.post(h.url + "/api/agent-links", {
      data: { projectId: p.id, scope: "write", noteId },
    });
    assert.equal(invalid.status(), 400);
  }
  assert.equal(h.store.bindings.size, 0);
  results.invalidTargetsRejected = true;
  const copy = async (kind, id, scope = "write") => {
    if (kind === "project")
      await page.getByRole("button", { name: "复制项目链接" }).first().click();
    else {
      await page.evaluate((id) => openNote(id), id);
      await page
        .locator('.doc-group button[onclick*="copyLink"]')
        .first()
        .click();
    }
    await page.selectOption("#vnLinkScope", scope);
    await page.click("#vnCopyAgentLink");
    await page.locator("#vnCopyAgentLink").waitFor({ state: "detached" });
    const u = new URL(
      await page.evaluate(() => navigator.clipboard.readText()),
    );
    assert.ok(u.origin === h.url && /^#vn1_[0-9a-f]{64}$/.test(u.hash));
    const key = u.hash.slice(1);
    assert.equal(u.search, "");
    return {
      address: u.href,
      path: u.pathname,
      id: u.pathname.split("/").pop(),
      key,
    };
  };
  const request = (
    grant,
    route = grant.path,
    method = "GET",
    body,
    more = {},
  ) =>
    fetch(h.url + route, {
      method,
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + grant.key,
        ...more,
      },
      body: body && JSON.stringify(body),
    });
  const project = await copy("project", p.id);
  const guide = await fetch(project.address);
  assert.equal(guide.headers.get("set-cookie"), null);
  const text = await guide.text();
  assert.ok(
    text.includes("Authorization: Bearer") &&
      !text.includes(p.name) &&
      !text.includes(project.key),
  );
  const projectEntry = await (await request(project)).json();
  assert.equal(projectEntry.project.id, p.id);
  assert.equal(projectEntry.notes.length, 1);
  assert.equal(projectEntry.access.status, "verified");
  const isolated = await (await getBrowser()).newContext();
  const editor = await isolated.newPage();
  editor.setDefaultTimeout(10000);
  editor.on("pageerror", (error) => errors.push(error.name));
  await editor.goto(project.address);
  await editor.locator("#documents").waitFor();
  assert.equal(await editor.inputValue("#documents"), "");
  await editor.press("#documents", "ArrowDown");
  await editor.locator("#source").waitFor();
  assert.equal(await editor.inputValue("#source"), note.content);
  results.firstProjectDocument = true;
  assert.equal(
    (await request(project, "/api/projects/" + other.id)).status,
    403,
  );
  const created = await request(
    project,
    projectEntry.endpoints.create,
    "POST",
    {
      title: "新资料",
      type: "pdf",
      content: "# 汇编\n\n[材料](" + attachment.reference + ")",
      expectedContext: projectEntry.context.hash,
    },
  );
  assert.equal(created.status, 201);
  const otherNote = await created.json();
  const custom = "/api/templates/" + personal.id;
  for (const link of [
    custom,
    custom + "/thumbnail",
    custom + "/download",
    custom + "/artifact",
  ])
    assert.equal((await request(project, link)).status, 403);
  assert.deepEqual(
    await (await request(project, "/api/templates?view=custom")).json(),
    [],
  );
  assert.equal(
    (
      await request(project, projectEntry.endpoints.create, "POST", {
        title: "私有模板",
        templateId: personal.id,
        expectedContext: projectEntry.context.hash,
      })
    ).status,
    403,
  );
  results.projectCreated = true;
  const refreshed = await (await request(project)).json();
  const templates = await (
    await request(project, refreshed.endpoints.templates)
  ).json();
  const poster = templates.find((t) => t.id === "poster-voyager");
  assert.ok(poster && !templates.some((t) => t.id === personal.id));
  const started = await request(project, refreshed.endpoints.create, "POST", {
    title: "旅行者号资料卡",
    templateId: poster.id,
    expectedContext: refreshed.context.hash,
  });
  assert.equal(started.status, 201);
  const draft = await started.json();
  assert.equal(draft.templateId, poster.id);
  assert.equal(draft.content, h.store.template(poster.id).starter);
  assert.match(draft.instructions, /## 样例依据/);
  assert.ok(draft.context.hash);
  results.builtinTemplateDraft = true;
  const doc = await copy("note", note.id);
  const state = await (await request(doc)).json();
  const refs =
    "/api/projects/" + p.id + "/assets/" + attachment.id + "/references";
  assert.deepEqual(
    (await (await request(project, refs)).json()).notes.map((n) => n.id),
    [otherNote.id],
  );
  assert.deepEqual((await (await request(doc, refs)).json()).notes, []);
  results.customTemplatesAndSiblingReferencesPrivate = true;
  assert.equal(state.note.id, note.id);
  assert.equal(state.note.content, note.content);
  assert.equal(state.project.instructions, p.instructions);
  assert.equal((await request(doc, project.path)).status, 403);
  const target = state.endpoints.note;
  const cookie = (await reader.cookies(h.url))
    .map((c) => c.name + "=" + c.value)
    .join("; ");
  assert.equal(
    (await request(doc, "/api/snapshot", "GET", null, { Cookie: cookie }))
      .status,
    403,
  );
  assert.equal(
    (
      await request({ ...doc, key: "invalid" }, "/api/snapshot", "GET", null, {
        Cookie: cookie,
      })
    ).status,
    401,
  );
  assert.equal(
    (await request(doc, projectEntry.endpoints.create + "/" + otherNote.id))
      .status,
    403,
  );
  assert.equal(
    (await request(doc, projectEntry.endpoints.create, "POST", {})).status,
    403,
  );
  assert.equal((await request(doc, target, "DELETE", {})).status, 403);
  assert.equal(
    (await request(doc, target, "PATCH", { instructions: "不应通过" })).status,
    403,
  );
  assert.equal(
    (
      await request(
        project,
        "/api/projects/" + p.id + "/assets/build",
        "POST",
        {},
      )
    ).status,
    403,
  );
  const body = {
    content: "# 来源\n\n已核对正文。",
    expectedRevision: note.revision,
    expectedContext: state.note.context.hash,
  };
  const saved = await (await request(doc, target, "PATCH", body)).json();
  assert.equal(saved.revision, 2);
  assert.equal((await request(doc, target, "PATCH", body)).status, 409);
  const expected = {
    expectedRevision: saved.revision,
    expectedContext: saved.context.hash,
  };
  const validation = await request(doc, target + "/validate", "POST", expected);
  assert.equal(validation.status, 200);
  const rendered = await request(doc, target + "/render", "POST", expected);
  assert.equal(rendered.status, 201);
  assert.equal((await rendered.json()).revision, 2);
  results.restEditedAndRendered = true;
  await editor.goto(doc.address);
  await editor.locator("#source").waitFor();
  assert.equal(new URL(editor.url()).hash, "");
  assert.equal((await isolated.cookies(h.url)).length, 0);
  assert.equal(await editor.inputValue("#source"), body.content);
  await editor.fill("#source", "# 浏览器修订");
  await editor.click("#save");
  await editor.getByText("已保存 r3").waitFor();
  assert.equal(h.store.note(p.id, note.id).content, "# 浏览器修订");
  await editor.fill("#source", "# 草稿");
  await h.store.updateNote(p.id, note.id, {
    expectedRevision: 3,
    content: "# 并发编辑",
  });
  await editor.click("#save");
  await editor.locator("#conflict").waitFor();
  assert.equal(await editor.inputValue("#source"), "# 草稿");
  await editor.fill("#source", "# 并发编辑 + 草稿");
  await editor.click("#merge");
  await editor.click("#save");
  await editor.getByText("已保存 r5").waitFor();
  await editor.goto(project.address);
  await editor.click("#new");
  await editor.fill("#title", "网页新建");
  await editor.fill("#source", "# 经授权的新文稿");
  editor.once("dialog", (dialog) => dialog.dismiss());
  await editor.selectOption("#documents", note.id);
  await editor.waitForFunction(
    () => !document.querySelector("#workspace").inert,
  );
  assert.equal(await editor.inputValue("#documents"), "");
  assert.equal(await editor.inputValue("#source"), "# 经授权的新文稿");
  results.cancelSwitchKeepsDraft = true;
  await h.store.updateProject(p.id, {
    expectedRevision: 1,
    instructions: "更新后须写明材料的出处",
  });
  await editor.click("#save");
  await editor.locator("#conflict").waitFor();
  assert.match(await editor.innerText("#remote"), /更新后须写明材料的出处/);
  assert.equal(await editor.isDisabled("#save"), true);
  await editor.click("#merge");
  assert.equal(await editor.inputValue("#title"), "网页新建");
  assert.equal(await editor.inputValue("#source"), "# 经授权的新文稿");
  await editor.fill("#source", "# 经授权的新文稿\n\n出处见原稿。");
  await editor.click("#save");
  await editor.getByText("已保存 r1").waitFor();
  results.newDocumentRuleConflict = true;
  results.browserEditorAndMerge = true;
  const read = await copy("note", note.id, "read");
  assert.equal((await request(read, target, "PATCH", body)).status, 403);
  await editor.goto(read.address);
  await editor.locator("#source").waitFor();
  assert.equal(await editor.locator("#source").isEditable(), false);
  assert.equal(await editor.locator("#save").isVisible(), false);
  const expiring = h.store.bindings.get(read.id);
  await h.store.saveBinding({
    ...expiring,
    expiresAt: new Date(0).toISOString(),
  });
  assert.equal((await request(read)).status, 401);
  assert.equal(
    h.store.publicBinding(h.store.bindings.get(read.id)).status,
    "expired",
  );
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ["server/mcp.js"],
      env: { VIBENOTES_LINK: doc.address },
    }),
  );
  const result = await client.callTool({
    name: "get_note",
    arguments: { projectId: p.id, noteId: note.id },
  });
  const mcpCurrent = JSON.parse(result.content[0].text);
  assert.equal(mcpCurrent.revision, 5);
  const mcpContent = mcpCurrent.content + "\n\n更新依据见项目说明。";
  const mcpSaved = await client.callTool({
    name: "update_note",
    arguments: {
      projectId: p.id,
      noteId: note.id,
      content: mcpContent,
      expectedRevision: mcpCurrent.revision,
      expectedContext: mcpCurrent.context.hash,
    },
  });
  assert.ok(!mcpSaved.isError);
  assert.equal(JSON.parse(mcpSaved.content[0].text).revision, 6);
  assert.equal((await (await request(doc)).json()).note.content, mcpContent);
  results.mcpLinkWrittenRevision = 6;
  results.mcpLink = true;
  const snapshot = await page.request.get(
    h.url + "/api/snapshot?view=workbench",
  );
  const publicText = await snapshot.text();
  assert.ok(![doc, read, project].some((x) => publicText.includes(x.key)));
  await h.store.revokeBinding(doc.id);
  assert.equal((await request(doc)).status, 401);
  assert.equal((await request(doc, target)).status, 401);
  const afterRevoke = await client.callTool({
    name: "get_note",
    arguments: { projectId: p.id, noteId: note.id },
  });
  assert.equal(afterRevoke.isError, true);
  await h.store.updateProject(p.id, { expectedRevision: 2 }, "delete");
  assert.equal((await request(project)).status, 401);
  results.revocationExpiryAndScope = true;
  await isolated.close();
  await reader.close();
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(results));
} finally {
  await client.close();
  await h.close();
}
