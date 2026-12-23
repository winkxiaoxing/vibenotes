import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import { harness } from "../tests/harness.js";
import { resolveDesign } from "../server/render/design.js";
import { getBrowser } from "../server/render/browser.js";
const h = await harness(),
  browser = await getBrowser(),
  resources = JSON.parse(
    await fs.readFile("qa/baseline/resources.json", "utf8"),
  ),
  ids = {},
  pids = {},
  results = [],
  errors = [],
  geometry = {},
  compare = {},
  approvedChanges = {};
let debugPage;
await fs.mkdir("qa/ui", { recursive: true });
try {
  for (const p of resources.projects) {
    const v = await h.store.createProject({
      name: p.name,
      description: p.desc,
      instructions: p.rules,
    });
    pids[p.id] = v.id;
  }
  for (const n of resources.notes) {
    const p = pids[n.project];
    if (!p) continue;
    const t = h.store.templates.get(n.template);
    const v = await h.store.createNote(p, {
      title: n.title,
      type:
        n.presentation === "ppt"
          ? "pptx"
          : n.presentation === "dashboard"
            ? "html"
            : "pdf",
      ...(t ? { templateId: t.id } : {}),
      useExample: true,
      content: n.body,
      instructions: n.rules || "",
      format: n.formatRules || "",
      renderConfig: n.renderConfig || {},
    });
    ids[n.id] = v.id;
  }
  for (const key of [
    "sample-whitepaper",
    "sample-presentation",
    "sample-interactive",
  ]) {
    const nid = ids[key];
    if (nid) {
      const raw = h.store.notes.get(nid);
      await h.renderer.render(raw.projectId, nid, {
        expectedRevision: raw.revision,
      });
    }
  }
  const context = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
      deviceScaleFactor: 1,
    }),
    page = await context.newPage();
  debugPage = page;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !message.text().startsWith("Failed to load resource:")
    )
      errors.push(message.text());
  });
  await page.goto(h.url);
  await page.waitForFunction(
    () => document.documentElement.dataset.ready === "true",
  );
  const caseFns = [
    ["empty", async () => {}],
    [
      "workbench",
      async () => page.evaluate((id) => openNote(id), ids["sample-whitepaper"]),
    ],
    ["templates", async () => page.evaluate(() => go("templates"))],
    [
      "template-detail",
      async () => page.evaluate(() => previewTemplate("style-meridian")),
    ],
    ["components", async () => page.evaluate(() => go("components"))],
    [
      "component-detail",
      async () => page.evaluate(() => p1ShowComp("chart-line")),
    ],
    [
      "assets",
      async () => page.evaluate((id) => p1OpenAssets(id), pids["agent-system"]),
    ],
    [
      "modal",
      async () => page.evaluate((id) => openNew(id), pids["agent-system"]),
    ],
  ];
  const baseline = JSON.parse(
    await fs.readFile("qa/baseline/geometry.json", "utf8"),
  );
  for (const [w, hh] of [
    [1600, 1000],
    [1920, 1080],
    [900, 780],
  ]) {
    await page.setViewportSize({ width: w, height: hh });
    for (const [name, fn] of caseFns) {
      await page.evaluate(() => {
        closeModal();
        groups = [
          { ids: [], active: null, tabs: {}, layout: "both", zoom: 100 },
        ];
        activeGroup = 0;
        state.view = "note";
        render();
      });
      console.log("UI", w, name);
      await fn();
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      if (["templates", "components"].includes(name)) {
        await page.waitForFunction(
          () =>
            [...document.images]
              .filter(
                (i) =>
                  i.getBoundingClientRect().top < innerHeight &&
                  i.getBoundingClientRect().bottom > 0,
              )
              .every((i) => i.complete && i.naturalWidth > 0),
          undefined,
          { timeout: 120000 },
        );
      }
      if (["workbench", "template-detail", "component-detail"].includes(name))
        await page.waitForFunction(
          () =>
            [
              ...document.querySelectorAll(
                ".vn-artifact canvas[data-ready=true]",
              ),
            ].some((c) => c.width > 0),
          undefined,
          { timeout: 120000 },
        );
      await page.screenshot({ path: `qa/ui/${name}-${w}.png` });
      const k = `${name}-${w}`;
      geometry[k] = await page.evaluate(() =>
        Object.fromEntries(
          [
            ".top",
            ".sidebar",
            "#statusbar",
            ".filetabbar",
            ".compactbar",
            ".panes",
            ".editor-pane",
            ".preview-pane",
            ".vn-gallery",
            ".modal",
          ].map((s) => {
            const el = document.querySelector(s),
              r = el?.getBoundingClientRect(),
              c = el && getComputedStyle(el);
            return [
              s,
              r
                ? {
                    x: r.x,
                    y: r.y,
                    width: r.width,
                    height: r.height,
                    font: c.font,
                    color: c.color,
                    background: c.backgroundColor,
                  }
                : null,
            ];
          }),
        ),
      );
      compare[k] = [];
      approvedChanges[k] = [];
      for (const selector of Object.keys(geometry[k])) {
        const a = baseline[k]?.[selector],
          b = geometry[k][selector];
        if (a && b)
          for (const key of ["x", "y", "width", "height"])
            if (Math.abs(a[key] - b[key]) > 1)
              ([
                "templates",
                "template-detail",
                "components",
                "component-detail",
              ].includes(name) && [".vn-gallery", ".modal"].includes(selector)
                ? approvedChanges[k]
                : compare[k]
              ).push({
                selector,
                key,
                reference: a[key],
                actual: b[key],
              });
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      assert.equal(overflow, false);
      results.push({
        case: k,
        status: "passed",
        geometryDifferences: compare[k],
      });
    }
  }
  await page.evaluate(() => go("templates"));
  const coreCount = [...h.store.templates.values()].filter(t => t.builtin && t.foundation).length;
  assert.equal(coreCount, 8);
  assert.equal(await page.locator(".vn-sheet").count(), h.store.templates.size);
  assert.equal(
    await page
      .locator("#sidebar .navrow[onclick=\"go('templates')\"] .num")
      .textContent(),
    String(h.store.templates.size),
  );
  assert.equal(await page.locator(".vn-sheet[data-foundation^=R]").count(), 0);
  assert.equal(await page.locator(".vn-lib-card").count(), h.store.templates.size);
  await page.getByRole("searchbox", { name: "搜索模板" }).fill("Monograph");
  assert.equal(await page.locator(".vn-lib-card").count(), 1);
  await page.locator(".vn-lib-image[data-key=style-monograph]").click();
  assert.equal(await page.locator("#modalroot .modal").count(), 0);
  assert.equal(await page.locator(".vn-lib-detail").count(), 1);
  const preview = page.locator(".vn-lib-detail .vn-artifact"),
    pager = page.locator(".vn-lib-preview-label .vn-page-controls"),
    pageNumber = pager.getByRole("spinbutton", { name: "实际页码" }),
    previousPage = pager.getByRole("button", { name: "实际文件上一页" });
  await preview.locator('canvas[data-ready=true][data-page="1"]').waitFor();
  assert.equal(await pageNumber.inputValue(), "1");
  assert.equal(await previousPage.isDisabled(), true);
  await pager.getByRole("button", { name: "实际文件下一页" }).click();
  await preview.locator('canvas[data-ready=true][data-page="2"]').waitFor();
  assert.equal(await pageNumber.inputValue(), "2");
  assert.equal(await preview.locator("canvas").count(), 1);
  const inspectedCanvas = await preview.locator("canvas").elementHandle();
  await page.getByRole("button", { name: "预览源码", exact: true }).click();
  assert.equal(
    await inspectedCanvas.evaluate(
      (canvas) => canvas === document.querySelector(".vn-lib-detail canvas"),
    ),
    true,
  );
  assert.equal(await pageNumber.inputValue(), "2");
  await page.getByRole("button", { name: "格式规范", exact: true }).click();
  results.push({
    case: "template-count-search-and-inline-preview",
    status: "passed",
  });
  const pack = await page.request.get(
      h.url + "/api/templates/style-field/download",
    ),
    packFile = path.join(h.dir, "shared-template.zip");
  await fs.writeFile(packFile, await pack.body());
  const beforeTemplateImport=h.store.templates.size;
  await page.evaluate(() => VNShare.pick(null, "template"));
  await page.locator("#vnUploadFiles").setInputFiles(packFile);
  await page.locator("#vnUploadConfirm").click();
  await page.waitForSelector("#vnImportConfirm");
  await page.locator("#vnImportName").fill("独立分享模板");
  await page.locator("#vnAppearanceOn").check();
  await page.locator("#vnAppearanceAccent").fill("#9a4938");
  await page.getByRole("button", { name: "创建独立副本", exact: true }).click();
  await page.waitForFunction(
    () =>
      state.view === "templates" &&
      !!templates.find((t) => t.name === "独立分享模板"),
  );
  assert.equal(h.store.templates.size,beforeTemplateImport+1);
  assert.equal(
    [...h.store.templates.values()].find((t) => t.name === "独立分享模板")
      .renderConfig.accent,
    "#9a4938",
  );
  assert.equal(await page.locator("#modalroot .modal").count(), 0);
  results.push({
    case: "template-export-inspect-import-adapt-and-independent-count",
    status: "passed",
  });
  await page.evaluate(() => {
    go("components");
    VNLibrary.advanced();
  });
  assert.equal(await page.locator('[data-section="advanced"] .vn-lib-card').count(), 8);
  assert.equal(await page.locator(".vn-lib-card").count(), 18);
  const liveCard = page.locator(".vn-lib-image[data-key=motion-assembly]");
  await liveCard.hover();
  const geometryOfCover = liveCard.locator(
    ".vn-cover-stage [data-vn-motion-frame]",
  );
  await geometryOfCover.waitFor();
  const first = await geometryOfCover.innerHTML();
  await page.waitForFunction((previous) => {
    const button = document.querySelector(
      ".vn-lib-image[data-key=motion-assembly]",
    );
    return (
      Number(button?.dataset.clock) > 0.2 &&
      button?.querySelector(".vn-cover-stage [data-vn-motion-frame]")
        ?.innerHTML !== previous
    );
  }, first);
  assert.equal(await liveCard.locator("iframe").count(), 0);
  await page.screenshot({ path: "qa/ui/motion-cover-animated.png" });
  await page.mouse.move(20, 20);
  assert.equal(await page.locator(".vn-cover-stage").count(), 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await liveCard.hover();
  assert.equal(await page.locator(".vn-cover-stage").count(), 0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await liveCard.click();
  const advanceFrame = page.locator('[data-sample-section="motion-assembly"] iframe'),
    advancedSlider = advanceFrame.contentFrame().getByRole("slider", { name: "展开距离" });
  await advancedSlider.fill("0.82");
  await page.getByRole("button", { name: "参数", exact: true }).click();
  assert.equal(await advancedSlider.inputValue(), "0.82");
  await page.locator('[data-example="motion-exploded"]').click();
  await page
    .locator('[data-sample-section="motion-exploded"] iframe')
    .contentFrame()
    .locator(".vn-motion")
    .waitFor();
  await page.getByRole("button", { name: "实际源码", exact: true }).click();
  assert.match(await page.locator(".vn-lib-read").innerText(), /'exploded'/);
  await page.getByRole("button", { name: /组件库$/ }).click();
  results.push({
    case: "real-motion-card-pause-on-leave-and-reduced-motion",
    status: "passed",
  });
  await page.evaluate(() => VNLibrary.category("text"));
  const printCard = page.locator('.vn-lib-image[data-key="text-headings"]');
  await printCard.locator("img[data-ready=true]").waitFor();
  await printCard.focus();
  await printCard.locator(".vn-cover-ink").waitFor();
  assert.ok(
    await printCard.evaluate((button) =>
      button
        .getAnimations({ subtree: true })
        .some((a) => a.effect.getKeyframes().some((k) => k.clipPath)),
    ),
  );
  await page.getByRole("searchbox", { name: "搜索组件" }).focus();
  assert.equal(await printCard.locator(".vn-cover-ink").count(), 0);
  await page.mouse.move(20, 20);
  assert.equal(await page.locator(".vn-cover-ink").count(), 0);
  await page.evaluate(() => VNLibrary.category("control"));
  const nativeCard = page.locator('.vn-lib-image[data-key="html-controls"]');
  await nativeCard.hover();
  const native = nativeCard.frameLocator("iframe");
  await native
    .locator('html[data-vn-card-step]:not([data-vn-card-step="0"])')
    .waitFor({ timeout: 120000 });
  assert.notEqual(
    await native.locator("#zeta").inputValue(),
    await native.locator("#zeta").getAttribute("value"),
  );
  await page.mouse.move(20, 20);
  assert.equal(await page.locator(".vn-lib-image iframe").count(), 0);
  results.push({
    case: "component-covers-use-real-print-pixels-and-drive-original-html-controls",
    status: "passed",
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate((id) => {
    closeModal();
    groups = [{ ids: [id], active: id, tabs: {}, layout: "both", zoom: 100 }];
    state.view = "note";
    render();
    localStorage.setItem("vn-auto-render", "false");
  }, ids["sample-whitepaper"]);
  await page.waitForFunction(() =>
    document.querySelector('.vn-artifact canvas[data-ready="true"]'),
  );
  const pageCount = await page.locator(".vn-artifact .vn-pdf-sheet").count(),
    readyCount = await page
      .locator('.vn-artifact canvas[data-ready="true"]')
      .count();
  assert.ok(
    pageCount >= 5 && readyCount < pageCount,
    "long actual PDF should reserve page dimensions and render nearby pages lazily",
  );
  await page
    .locator(".preview-content")
    .first()
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  await page.waitForFunction(
    () =>
      document.querySelector(".vn-artifact .vn-pdf-sheet:last-child canvas")?.dataset
        .ready === "true",
  );
  const savedPreviewScroll = await page
    .locator(".preview-content")
    .first()
    .evaluate((element) => element.scrollTop);
  await page.evaluate(() => {
    setGroupTab(0, "instructions");
    setGroupTab(0, "content");
  });
  await page.waitForFunction((scroll) => {
    const preview = document.querySelector(".preview-content");
    return preview && Math.abs(preview.scrollTop - scroll) < 5;
  }, savedPreviewScroll);
  await page.waitForFunction(
    () =>
      document.querySelector(".vn-artifact .vn-pdf-sheet:last-child canvas")?.dataset
        .ready === "true",
  );
  await page
    .locator(".preview-content")
    .first()
    .evaluate((el) => {
      el.scrollTop = 0;
    });
  await page
    .getByRole("button", { name: "实际文件下一页", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      document.querySelector('.vn-artifact canvas[data-page="2"]')?.dataset
        .ready === "true" &&
      document.querySelectorAll(".vn-artifact canvas").length === 1,
  );
  await page.evaluate(() => {
    setGroupTab(0, "instructions");
    setGroupTab(0, "content");
  });
  await page.waitForFunction(
    () =>
      document.querySelector('.vn-artifact canvas[data-page="2"]')?.dataset
        .ready === "true",
  );
  assert.equal(
    await page.getByRole("spinbutton", { name: "实际页码" }).inputValue(),
    "2",
  );
  await page.getByRole("button", { name: "全量", exact: true }).click();
  results.push({
    case: "lazy-actual-PDF-scroll-and-page-state-survives-tab-switch",
    status: "passed",
  });
  const editor = page.locator(".cm-content");
  await editor.click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n\nUI regression source evidence");
  const before = await page.evaluate(() => {
    const v = [...vn.editors.values()][0].view;
    window.vnEditorBeforeSave = v.dom;
    return {
      node: document.querySelector(".cm-editor") === v.dom,
      selection: v.state.selection.main.head,
      scroll: v.scrollDOM.scrollTop,
    };
  });
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => !state.dirty);
  const after = await page.evaluate(() => {
    const v = [...vn.editors.values()][0].view;
    return {
      node: window.vnEditorBeforeSave === v.dom,
      selection: v.state.selection.main.head,
      scroll: v.scrollDOM.scrollTop,
    };
  });
  assert.deepEqual(after, before);
  await page.keyboard.press("Control+z");
  assert.equal(await page.evaluate(() => state.dirty), true);
  await page.keyboard.press("Control+Shift+Z");
  assert.equal(await page.evaluate(() => state.dirty), false);
  results.push({
    case: "save-preserves-editor-selection-focus-scroll",
    status: "passed",
  });
  const sidebarHandle = page.locator("#sideResize"),
    sidebarBox = await sidebarHandle.boundingBox();
  await page.mouse.move(sidebarBox.x + 2, sidebarBox.y + 60);
  await page.mouse.down();
  await page.mouse.move(sidebarBox.x + 62, sidebarBox.y + 60, { steps: 10 });
  await page.mouse.up();
  assert.ok(
    (await page
      .locator(".sidebar")
      .evaluate((el) => el.getBoundingClientRect().width)) > 320,
  );
  await sidebarHandle.dblclick();
  assert.equal(
    Math.round(
      await page
        .locator(".sidebar")
        .evaluate((el) => el.getBoundingClientRect().width),
    ),
    278,
  );
  const divider = page.locator(".doc-group .divider").first(),
    paneBox = await divider.boundingBox(),
    initialWidth = await page
      .locator(".editor-pane")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
  await page.mouse.move(paneBox.x + 2, paneBox.y + 80);
  await page.mouse.down();
  await page.mouse.move(paneBox.x + 82, paneBox.y + 80, { steps: 10 });
  await page.mouse.up();
  assert.ok(
    (await page
      .locator(".editor-pane")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width)) >
      initialWidth + 50,
  );
  results.push({
    case: "native-pointer-sidebar-reset-and-editor-preview-resize",
    status: "passed",
  });
  await page.evaluate(() => setGroupTab(0, "instructions"));
  assert.equal(
    await page.locator(".codearea").getAttribute("aria-label"),
    "读写说明",
  );
  await page.evaluate(() => setGroupTab(0, "content"));
  await page.evaluate(() => {
    groups[0].layout = "edit";
    for (let i = 0; i < 4; i++) addGroup(groups.length - 1);
  });
  assert.equal(await page.locator(".doc-group").count(), 5);
  const third = ids["sample-presentation"];
  await page.evaluate((id) => openNote(id, 4), third);
  await page.evaluate(() => {
    draggingTab = { i: 4, id: groups[4].active };
    dropTab({ preventDefault() {}, stopPropagation() {} }, 0);
  });
  assert.equal(await page.evaluate(() => groups[0].active), third);
  await page.evaluate(() => closeGroup(4));
  assert.equal(await page.locator(".doc-group").count(), 4);
  await page.evaluate((id) => openNote(id, 2), third);
  assert.equal(
    await page.evaluate(
      (id) => groups.filter((group) => group.ids.includes(id)).length,
      third,
    ),
    1,
  );
  assert.equal(await page.evaluate(() => groups[2].active), third);
  await page.setViewportSize({ width: 900, height: 780 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  results.push({
    case: "five-groups-cross-group-move-close-wrap",
    status: "passed",
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  const dragIds = [
    ids["sample-whitepaper"],
    ids["sample-presentation"],
    ids["sample-interactive"],
  ];
  await page.evaluate((ids) => {
    groups = [
      { ids, active: ids[0], tabs: {}, layout: "edit", zoom: 100 },
      { ids: [], active: null, tabs: {}, layout: "edit", zoom: 100 },
    ];
    activeGroup = 0;
    render();
  }, dragIds);
  const groupDivider = await page.locator(".group-divider").boundingBox(),
    groupWidth = await page
      .locator('.doc-group[data-group="0"]')
      .evaluate((el) => el.getBoundingClientRect().width);
  await page.mouse.move(groupDivider.x + 2, groupDivider.y + 80);
  await page.mouse.down();
  await page.mouse.move(groupDivider.x + 102, groupDivider.y + 80, {
    steps: 10,
  });
  await page.mouse.up();
  assert.ok(
    (await page
      .locator('.doc-group[data-group="0"]')
      .evaluate((el) => el.getBoundingClientRect().width)) >
      groupWidth + 60,
  );
  await page
    .locator('.doc-group[data-group="0"] .tabopen')
    .nth(2)
    .dragTo(page.locator('.doc-group[data-group="0"] .filetab').first(), {
      targetPosition: { x: 4, y: 10 },
    });
  assert.deepEqual(await page.evaluate(() => groups[0].ids), [
    dragIds[2],
    dragIds[0],
    dragIds[1],
  ]);
  const orderBeforeCancel = await page.evaluate(() => groups[0].ids.slice()),
    tabBox = await page
      .locator('.doc-group[data-group="0"] .tabopen')
      .first()
      .boundingBox();
  await page.mouse.move(tabBox.x + 25, tabBox.y + 12);
  await page.mouse.down();
  await page.mouse.move(tabBox.x + 140, tabBox.y + 12, { steps: 12 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => groups[0].ids), orderBeforeCancel);
  assert.equal(await page.evaluate(() => draggingTab), null);
  await page
    .locator('.doc-group[data-group="0"] .tabopen')
    .first()
    .dragTo(page.locator('.doc-group[data-group="1"] .empty-doc'), {
      targetPosition: { x: 60, y: 50 },
    });
  assert.deepEqual(await page.evaluate(() => groups[1].ids), [dragIds[2]]);
  assert.equal(
    await page.evaluate((id) => groups[0].ids.includes(id), dragIds[2]),
    false,
  );
  results.push({
    case: "native-mouse-group-resize-tab-reorder-cross-group-and-escape-cancel",
    status: "passed",
  });
  await page.evaluate((id) => {
    groups = [{ ids: [id], active: id, tabs: {}, layout: "both", zoom: 100 }];
    activeGroup = 0;
    state.view = "note";
    openNote(id, 0);
  }, ids["sample-interactive"]);
  await page.waitForFunction(() =>
    document.querySelector(".vn-artifact iframe"),
  );
  await page.evaluate(
    (id) => updatePreference(id, "mode", "single"),
    ids["sample-interactive"],
  );
  const htmlFrame = page.frameLocator(".vn-artifact-frame");
  await htmlFrame.locator("#vn-document-chrome button").last().click();
  await page.waitForFunction(
    (id) => groups[0].previewOptions?.[id]?.page === 1,
    ids["sample-interactive"],
  );
  const chapterId = await htmlFrame
    .locator("[data-vn-page]:not([hidden])")
    .getAttribute("id");
  await page.evaluate(() => {
    setGroupTab(0, "instructions");
    setGroupTab(0, "content");
  });
  await htmlFrame
    .locator(`[data-vn-page]:not([hidden])[id="${chapterId}"]`)
    .waitFor();
  assert.equal(
    await page.evaluate(
      (id) => groups[0].previewOptions[id].page,
      ids["sample-interactive"],
    ),
    1,
  );
  results.push({
    case: "sandboxed-HTML-chapter-controls-preserve-reading-state-after-tab-switch",
    status: "passed",
  });
  const cancellable = await h.store.createNote(pids["agent-system"], {
    title: "界面取消验收",
    type: "html",
    content:
      "<html><body><section data-page><h1>取消验收</h1></section><script>window.__VIBENOTES_READY__=new Promise(resolve=>setTimeout(resolve,20000))</script></body></html>",
  });
  await page.evaluate(async (id) => {
    await poll();
    groups = [{ ids: [id], active: id, tabs: {}, layout: "both", zoom: 100 }];
    activeGroup = 0;
    render();
  }, cancellable.id);
  const cancelledResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/notes/${cancellable.id}/render`) &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "生成 HTML", exact: true }).click();
  for (
    let i = 0;
    i < 100 &&
    !h.renderer.listJobs(cancellable.projectId, cancellable.id).length;
    i++
  )
    await new Promise((resolve) => setTimeout(resolve, 20));
  await page.getByRole("button", { name: "取消生成", exact: true }).click();
  assert.equal((await cancelledResponse).status(), 409);
  await page.waitForFunction((id) => !vn.rendering.has(id), cancellable.id);
  assert.equal(
    h.store.listExports(cancellable.projectId, cancellable.id).length,
    0,
  );
  results.push({
    case: "workbench-cancel-button-cancels-actual-render",
    status: "passed",
  });
  const externalOutput = await h.store.createNote(pids["agent-system"], {
    title: "外部成品轮询",
    type: "pdf",
    content: "# 外部生成的真实成品\n\n正文版本保持不变。",
  });
  await page.evaluate(async (id) => {
    await poll();
    openNote(id);
  }, externalOutput.id);
  await page.waitForFunction(
    (id) => notes.some((note) => note.id === id),
    externalOutput.id,
  );
  const firstOutput = await h.renderer.render(
    externalOutput.projectId,
    externalOutput.id,
    { expectedRevision: 1 },
  );
  await page.evaluate(() => poll());
  await page.waitForFunction(
    (eid) =>
      document.querySelector(
        `.vn-artifact[data-eid="${eid}"] canvas[data-ready=true]`,
      ),
    firstOutput.id,
  );
  await page.evaluate(
    ({ nid, eid }) => {
      vn.selected[nid] = eid;
    },
    { nid: externalOutput.id, eid: firstOutput.id },
  );
  const secondOutput = await h.renderer.render(
    externalOutput.projectId,
    externalOutput.id,
    { expectedRevision: 1 },
  );
  await page.evaluate(() => poll());
  assert.equal(
    await page.evaluate((id) => vn.exports[id][0].id, externalOutput.id),
    secondOutput.id,
  );
  assert.equal(
    await page.evaluate(
      (id) => activeReceipt(notes.find((note) => note.id === id)).id,
      externalOutput.id,
    ),
    firstOutput.id,
  );
  results.push({
    case: "external-output-without-body-edit-refreshes-and-pinned-history-stays",
    status: "passed",
  });
  await page.evaluate(() => newProject());
  await page.locator("#pname").fill("浏览器业务验收");
  await page.locator("#pdesc").fill("通过真实前端提交与本地 Core 核对。");
  await page.getByRole("button", { name: "创建项目", exact: true }).click();
  await page.waitForFunction(() =>
    projects.some((project) => project.name === "浏览器业务验收"),
  );
  const businessProject = h.store
    .listProjects()
    .find((project) => project.name === "浏览器业务验收");
  await page.evaluate((pid) => openNew(pid), businessProject.id);
  await page.locator("#newTitle").fill("前端完整维护");
  await page.locator('input[name="vnNewTemplate"][value="style-field"]').check();
  await page.getByRole("button", { name: "创建 Note", exact: true }).click();
  await page.waitForFunction(() =>
    notes.some((note) => note.title === "前端完整维护"),
  );
  const businessNote = h.store.listNotes(businessProject.id)[0];
  await page.evaluate((id) => {
    groups = [{ ids: [id], active: id, tabs: {}, layout: "both", zoom: 100 }];
    activeGroup = 0;
    render();
  }, businessNote.id);
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type(
    "# Browser source evidence\n\nSaved through the UI.",
  );
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => !state.dirty);
  await page.evaluate(
    (id) => updatePreference(id, "columns", 2),
    businessNote.id,
  );
  const columnsNote = h.store.note(businessProject.id, businessNote.id);
  assert.equal(columnsNote.renderConfig.layoutId, "journal");
  assert.equal(resolveDesign(columnsNote.renderConfig, columnsNote.type).config.columns, 2);
  assert.equal(await page.evaluate(id => notes.find(n => n.id === id).renderColumns, businessNote.id), 2);
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n\nDraft survives a rename.");
  await page.evaluate((id) => {
    ctxTarget = id;
    contextAction("rename");
  }, businessNote.id);
  await page.locator("#ctxRename").fill("重命名后的完整维护");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await page.waitForFunction(
    (id) =>
      notes.find((note) => note.id === id)?.title === "重命名后的完整维护",
    businessNote.id,
  );
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => !state.dirty);
  assert.ok(
    h.store
      .note(businessProject.id, businessNote.id)
      .content.includes("Draft survives a rename."),
  );
  results.push({
    case: "frontend-project-note-creation-real-config-and-dirty-rename-save",
    status: "passed",
  });
  await page.evaluate(() => {
    p1Selected = "text-quote";
    p1Format = "pdf";
    p1InsertComp();
  });
  await page.locator("#p1Target").selectOption(businessNote.id);
  await page.getByRole("button", { name: "插入草稿", exact: true }).click();
  await page.waitForFunction((id) => isNoteDirty(id), businessNote.id);
  assert.equal(
    await page.evaluate((id) => vn.bases.get(id), businessNote.id),
    h.store.note(businessProject.id, businessNote.id).revision,
  );
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => !state.dirty);
  assert.ok(
    h.store
      .note(businessProject.id, businessNote.id)
      .content.includes("未经验证的性能结论"),
  );
  results.push({
    case: "component-insertion-preserves-content-and-records-draft-revision",
    status: "passed",
  });
  await page.locator(".cm-content").click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\nDiscard only after explicit choice.");
  await page.evaluate((pid) => vnArchiveProject(pid), businessProject.id);
  await page.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(
    await page.evaluate((id) => isNoteDirty(id), businessNote.id),
    true,
  );
  assert.ok(!h.store.project(businessProject.id).deletedAt);
  await page.evaluate((pid) => vnArchiveProject(pid), businessProject.id);
  await page
    .getByRole("button", { name: "放弃草稿并归档", exact: true })
    .click();
  await page.waitForFunction(
    (id) => !projects.some((project) => project.id === id),
    businessProject.id,
  );
  assert.equal(
    await page.evaluate((id) => isNoteDirty(id), businessNote.id),
    false,
  );
  assert.ok(h.store.project(businessProject.id, true).deletedAt);
  const archived = h.store.project(businessProject.id, true);
  await page.evaluate(
    ({ pid, revision }) => vnRestoreTrash("project", pid, null, revision),
    { pid: archived.id, revision: archived.revision },
  );
  assert.ok(!h.store.project(businessProject.id).deletedAt);
  results.push({
    case: "project-archive-cancel-explicit-draft-discard-and-real-recovery",
    status: "passed",
  });
  await page
    .locator("#modalroot .modal-footer")
    .getByRole("button", { name: "关闭", exact: true })
    .click();
  await page.evaluate((id) => {
    groups = [{ ids: [id], active: id, tabs: {}, layout: "both", zoom: 100 }];
    activeGroup = 0;
    state.view = "note";
    render();
  }, ids["sample-whitepaper"]);
  await page.locator(".cm-content").click();
  await page.keyboard.type("human draft ");
  const note = h.store.note(pids["agent-system"], ids["sample-whitepaper"]);
  await h.store.updateNote(note.projectId, note.id, {
    expectedRevision: note.revision,
    content: note.content + "\n\nExternal agent update",
  });
  await page.evaluate(() => poll());
  assert.equal(await page.evaluate(() => isNoteDirty(groups[0].active)), true);
  assert.ok(
    await page
      .locator(".cm-content")
      .innerText()
      .then((t) => t.includes("human draft")),
  );
  results.push({
    case: "external-revision-preserves-human-draft",
    status: "passed",
  });
  await page.evaluate(() => {
    drafts.clear();
    state.dirty = false;
    state.theme = "dark";
    render();
  });
  await page.screenshot({ path: "qa/ui/dark-900.png" });
  const receiving = await h.store.createNote(businessProject.id, {
    title: "嵌入模型测试",
    type: "html",
    content:
      '<!doctype html><html><head><meta charset="utf-8"><title>现有分析</title></head><body><main><section data-vn-page="existing"><h1>保留已撰写的 HTML 章节</h1></section></main></body></html>',
  });
  await page.evaluate(async () => {
    await refreshData({ paint: false });
    p1ShowComp("motion-crank");
    VNLibrary.componentFormat("html");
  });
  const insertAnimation = page.getByRole("button", { name: "创建交互文档", exact: true });
  const livePreview = page.locator("#tplInlinePreview iframe.vn-artifact-frame");
  await insertAnimation.click();
  assert.equal(await livePreview.count(), 0);
  await page.getByRole("dialog").getByTitle("关闭", {exact:true}).click();
  await livePreview.first().waitFor({state:"attached"});
  await insertAnimation.click();
  assert.equal(await livePreview.count(), 0);
  await page.locator("#p1Target").selectOption(receiving.id);
  await page.getByRole("button", { name: "插入草稿", exact: true }).click();
  await page.waitForFunction(
    (id) => isNoteDirty(id) && state.noteId === id,
    receiving.id,
  );
  await page.evaluate(() => saveGroup(activeGroup));
  await page.waitForFunction((id) => !isNoteDirty(id), receiving.id);
  const updated = h.store.note(businessProject.id, receiving.id);
  assert.equal(updated.revision, 2);
  assert.ok(updated.content.includes("保留已撰写的 HTML 章节"));
  assert.equal(updated.content.split('src="vibenotes:motion"').length, 2);
  const embedded = await h.renderer.render(businessProject.id, receiving.id, {
    expectedRevision: updated.revision,
  });
  assert.equal(embedded.pages, 2);
  assert.match(
    await fs.readFile(path.join(h.dir, embedded.file), "utf8"),
    /motion-crank/,
  );
  results.push({
    case: "advanced-motion-can-be-inserted-into-existing-html-and-renders-as-a-chapter",
    status: "passed",
  });
  assert.deepEqual(errors, []);
  results.push({ case: "zero-page-errors", status: "passed" });
  await context.close();
} catch (e) {
  if (debugPage && !debugPage.isClosed()) {
    await debugPage.screenshot({ path: "qa/ui/failure.png" }).catch(() => {});
    await fs.writeFile(
      "qa/ui/failure-state.json",
      JSON.stringify(
        await debugPage
          .evaluate(() => ({
            images: [...document.images].map((i) => ({
              src: i.src,
              complete: i.complete,
              width: i.naturalWidth,
              rect: i.getBoundingClientRect().toJSON(),
              loading: i.loading,
            })),
            view: state.view,
            selected: p1Selected,
            target: document.querySelector("#p1Target")?.value,
            component: document.querySelector("#p1Target")?.dataset.component,
            draftCount: drafts.size,
            noteId: state.noteId,
          }))
          .catch(() => ({})),
        null,
        2,
      ),
    );
  }
  results.push({
    case: "ui-test",
    status: "failed",
    error: e.message,
    stack: e.stack,
  });
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    "qa/ui/results.json",
    JSON.stringify(
      { browser: browser.version(), dpr: 1, results, errors },
      null,
      2,
    ),
  );
  await fs.writeFile("qa/ui/geometry.json", JSON.stringify(geometry, null, 2));
  await fs.writeFile("qa/ui/comparison.json", JSON.stringify(compare, null, 2));
  await fs.writeFile(
    "qa/ui/approved-changes.json",
    JSON.stringify(
      {
        reason: "用户明确要求重做两个库页、取消弹出预览；工作台壳层不变",
        changes: approvedChanges,
      },
      null,
      2,
    ),
  );
  await h.close();
}
console.log(
  JSON.stringify({
    cases: results.length,
    failed: results.filter((r) => r.status === "failed"),
    geometryDifferences: Object.entries(compare)
      .filter(([, v]) => v.length)
      .map(([k, v]) => ({ case: k, differences: v })),
  }),
);
