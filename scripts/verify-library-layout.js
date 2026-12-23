import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";

const h = await harness(), out = "qa/library-layout", cases = [];
await fs.mkdir(out, { recursive: true });
try {
  const project = await h.store.createProject({ name: "Library layout review" });
  const note = await h.store.createNote(project.id, { title: "预览顶栏", type: "pdf",
    content: "# 第一页\n\n" + "实际成品中的文字。".repeat(20) +
      "\n\n<!-- pagebreak -->\n\n# 第二页\n\n翻页后继续阅读。\n\n<!-- pagebreak -->\n\n# 第三页\n\n继续阅读实际成品。" });
  const receipt = await h.renderer.render(project.id, note.id, { expectedRevision: 1 });
  const page = await (await getBrowser()).newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [], requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (/\/api\/components\/[^/]+\/preview\?/.test(request.url())) requests.push(request.url());
  });
  const ready = (scope) => scope.locator("canvas[data-ready]").first().waitFor({ timeout: 90000 });
  await page.goto(receipt.reviewUrl);
  await ready(page.locator(".vn-actual"));
  const receiptBar = page.locator(".vn-actual > .vn-receiptbar");
  const label = await receiptBar.locator(".vn-receipt-label").boundingBox();
  const pager = await receiptBar.locator(".vn-page-controls").boundingBox();
  const right = await receiptBar.boundingBox();
  assert.ok(pager.x > label.x && Math.abs(label.y + label.height / 2 - pager.y - pager.height / 2) < 3);
  assert.ok(Math.abs(pager.x + pager.width - right.x - right.width) < 2);
  await receiptBar.getByRole("button", { name: "实际文件下一页" }).click();
  await page.locator('.vn-pdf-page[data-page="2"][data-ready]').waitFor();
  await page.screenshot({ path: out + "/workbench-toolbar.png" });
  cases.push({ case: "workbench-receipt-and-pager-share-one-row" });

  const preview = page.locator(".preview-content:has(.vn-actual)");
  const workbench = page.locator(".doc-group:has(.vn-actual)");
  const horizontalOverflow = () => preview.evaluate((el) => el.scrollWidth - el.clientWidth);
  await preview.locator(".vn-pdf-text-layer[data-ready]").first().waitFor();
  assert.equal(await horizontalOverflow(), 0);
  for (let i = 0; i < 3; i++) await workbench.getByTitle("放大", { exact: true }).click();
  const overflowAt130 = await horizontalOverflow();
  assert.ok(overflowAt130 > 100);
  assert.ok(await preview.evaluate((el) => { el.scrollLeft = el.scrollWidth; return el.scrollLeft; }) > 0);
  for (let i = 0; i < 4; i++) await workbench.getByTitle("缩小", { exact: true }).click();
  assert.equal(await horizontalOverflow(), 0);
  assert.equal(await preview.evaluate((el) => el.scrollLeft), 0);
  cases.push({ case: "pdf-scrolls-horizontally-only-for-overwide-paper", overflowAt130 });

  await page.evaluate(() => toggleTheme());
  const scroller = workbench.locator(".cm-scroller");
  assert.ok(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth));
  await scroller.hover();
  for (const port of [scroller, preview]) {
    const style = await port.evaluate((el) => {
      const { scrollbarColor, scrollbarWidth } = getComputedStyle(el);
      return { scrollbarColor, scrollbarWidth };
    });
    assert.equal(style.scrollbarWidth, "thin");
    assert.match(style.scrollbarColor, /\/ 0\.(3|52)\) rgba\(0, 0, 0, 0\)/);
  }
  await page.screenshot({ path: out + "/dark-preview.png" });
  await page.evaluate(() => toggleTheme());
  cases.push({ case: "dark-editor-and-preview-use-themed-scrollbars" });

  for (const [kind, facet, category, count] of [
    ["components", "原有分类", "advanced", 18],
  ]) {
    await page.evaluate((kind) => go(kind), kind);
    await page.getByRole("button", { name: facet, exact: true }).click();
    await page.locator(`.vn-lib-rail button[data-category="${category}"]`).click();
    assert.equal(await page.locator(".vn-lib-card").count(), count);
    const section = page.locator(`.vn-lib-category[data-section="${category}"]`);
    const [sectionBox, galleryBox] = await Promise.all([section.boundingBox(), page.locator(".vn-library").boundingBox()]);
    assert.ok(sectionBox.y > galleryBox.y - 4 && sectionBox.y < galleryBox.y + galleryBox.height);
    assert.ok(await section.locator("h2").textContent());
    assert.equal(await page.locator(`[data-category="${category}"]`).getAttribute("aria-current"), "location");
    await page.locator('.vn-lib-rail [data-category="all"]').click();
    assert.equal(await page.locator(".vn-library").evaluate((el) => el.scrollTop), 0);
    cases.push({ case: kind + "-category-navigation-keeps-all-sections", cards: count });
  }
  await page.evaluate(() => go("templates"));
  assert.equal(await page.locator(".vn-sheet").count(),h.store.templates.size);
  assert.equal(await page.locator(".vn-style-row:not([data-style=all])").count(),5);
  await page.locator('[data-style-choice="grid"]').click();
  await page.locator('[data-purpose-choice="daily"]').click();
  assert.equal(await page.locator('.vn-sheet:not([data-purpose="daily"])').count(),0);
  cases.push({case:"templates-filtered-by-style-and-purpose"});
  await page.getByRole("searchbox", { name: "搜索模板" }).fill("工作日报");
  assert.ok(await page.locator(".vn-lib-card").count() < h.store.templates.size);
  await page.locator('.vn-lib-image[data-key="daily"]').click();
  const template = page.locator(".vn-lib-detail");
  await ready(template);
  const title = await template.locator(".vn-lib-detail-title h1").boundingBox(), meta = await template.locator(".vn-lib-detail-title small").boundingBox();
  assert.equal(await template.locator(".vn-lib-title-divider").textContent(), "|");
  assert.ok(meta.x > title.x + title.width && Math.abs(meta.y - title.y) < 15);
  const previewPager = await template.locator(".vn-page-controls").boundingBox(), zoom = await template.locator(".vn-lib-preview-zoom").boundingBox();
  assert.ok(previewPager.x + previewPager.width < zoom.x);
  assert.ok(Math.abs(previewPager.y + previewPager.height / 2 - zoom.y - zoom.height / 2) < 3);
  await template.getByRole("button", { name: "实际文件下一页" }).click();
  await template.locator('canvas[data-page="2"][data-ready]').waitFor();
  async function dragAndVerify(scope, artifact) {
    const grip = scope.getByRole("separator", { name: "调整预览与详情宽度" });
    const initial = await scope.locator(".vn-lib-inspector").boundingBox();
    const handle = await artifact.elementHandle(), divider = await grip.boundingBox();
    await page.mouse.move(divider.x + divider.width / 2, divider.y + 100);
    await page.mouse.down();
    await page.mouse.move(divider.x - 81, divider.y + 100, { steps: 8 });
    await page.mouse.up();
    const widened = await scope.locator(".vn-lib-inspector").boundingBox();
    assert.ok(widened.width >= initial.width + 70);
    assert.equal(await handle.evaluate((el) => el.isConnected), true);
    await grip.press("ArrowRight");
    assert.ok((await scope.locator(".vn-lib-inspector").boundingBox()).width < widened.width);
    return { before: initial.width, after: widened.width };
  }
  const templateWidth = await dragAndVerify(template, template.locator(".vn-artifact"));
  assert.equal(await template.getByRole("spinbutton", { name: "实际页码" }).inputValue(), "2");
  await page.screenshot({ path: out + "/template-detail.png" });
  cases.push({ case: "template-title-pager-and-resize", ...templateWidth });

  await page.evaluate(() => p1ShowComp("text-headings"));
  const detail = page.locator(".vn-lib-component-detail");
  const main = detail.locator(".vn-sample-stream");
  const headlines = main.locator("h2");
  assert.equal(await headlines.count(), 10);
  assert.equal((await main.locator(".vn-sample-description").allTextContents()).filter((s) => s.trim()).length, 10);
  const rail = await detail.locator(".vn-lib-sample-nav").boundingBox(), center = await main.boundingBox();
  assert.ok(rail.x + rail.width <= center.x);
  const lead = main.locator('[data-sample-section="text-headings"]');
  await ready(lead);
  const budget = new Set(requests).size;
  assert.ok(budget < 10, `opening the sample stream fetched ${budget} previews`);
  await lead.locator(".vn-pdf-sheet[data-fragment]").waitFor();
  assert.ok((await lead.locator(".vn-pdf-sheet").boundingBox()).height < 400);
  const clearPosition = await dragAndVerify(detail, lead.locator(".vn-artifact"));
  const first = await headlines.first().elementHandle();
  const last = main.locator('[data-sample-section="ppt-notes"]');
  const preceding = main.locator('[data-sample-section="pdf-notes"]');
  // Let the slide appear before the previous sample expands from an estimate to its true height.
  let releasePreceding;
  const delayPreceding = new Promise((resolve) => { releasePreceding = resolve; });
  const precedingURL = "**/api/components/pdf-notes/preview?*";
  const delayPDF = async (route) => { await delayPreceding; await route.continue(); };
  await page.route(precedingURL, delayPDF);
  try {
    await detail.locator('[data-example="ppt-notes"]').click();
    await ready(last);
    releasePreceding();
    await ready(preceding);
  } finally {
    releasePreceding();
    await page.unroute(precedingURL, delayPDF);
  }
  assert.match(await last.locator("h2").textContent(), /PPTX/);
  assert.equal(await first.evaluate((e) => e.isConnected), true);
  const focusedArtifact = await last.locator(".vn-artifact").elementHandle();
  const slide = await last.locator(".vn-pdf-sheet").boundingBox(), readingPane = await main.boundingBox();
  const noteHeading = await last.locator("h2").boundingBox();
  const noteSlot = await last.locator(".vn-sample-slot").boundingBox();
  assert.ok(noteHeading.y >= readingPane.y && slide.y + slide.height <= readingPane.y + readingPane.height);
  assert.ok(Math.abs(slide.x - noteSlot.x - (noteSlot.x + noteSlot.width - slide.x - slide.width)) < 1);
  await detail.getByRole("button", { name: "实际源码", exact: true }).click();
  assert.ok(await detail.locator(".vn-lib-read pre").textContent());
  assert.equal(await focusedArtifact.evaluate((e) => e.isConnected), true);
  assert.equal(await detail.locator('[data-example="ppt-notes"]').getAttribute("aria-pressed"), "true");

  const renderedSlide = await last.locator("canvas[data-ready]").elementHandle();
  const slideRequests = () => requests.filter((url) => url.includes("/ppt-notes/preview?")).length;
  const beforeNearbyScroll = slideRequests();
  for (const gap of [240, 80, 240, 80]) {
    await main.evaluate(async (port, gap) => {
      const sample = port.querySelector('[data-sample-section="ppt-notes"] .vn-sample-slot');
      const rect = port.getBoundingClientRect();
      port.scrollTop += sample.getBoundingClientRect().top - rect.bottom - gap;
      // Allow both scroll and intersection callbacks to run.
      for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    }, gap);
    assert.equal(await renderedSlide.evaluate((el) => el.isConnected), true);
  }
  assert.equal(await detail.locator('[data-example="pdf-notes"]').getAttribute("aria-pressed"), "true");
  assert.equal(slideRequests(), beforeNearbyScroll);
  cases.push({ case: "speaker-notes-stay-centered-and-mounted-through-late-load-and-scroll", requests: beforeNearbyScroll });

  await detail.locator('[data-example="text-headings"]').click();
  await ready(lead);
  await last.locator(".vn-artifact").waitFor({ state: "detached" });
  await page.screenshot({ path: out + "/component-stream.png" });
  cases.push({ case: "continuous-samples-lazy-real-artifacts", entries: 10, initialPreviewRequests: budget, ...clearPosition });
  await page.setViewportSize({ width: 900, height: 780 });
  assert.equal(await detail.getByRole("separator").isVisible(), false);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.ok(await detail.locator(".vn-lib-sample-nav").isVisible());
  await page.screenshot({ path: out + "/component-stream-900.png" });
  cases.push({ case: "narrow-detail-keeps-reading-and-sample-nav" });

  const endpoint = h.url + "/api/components/text-inline/preview?format=pdf";
  const [normal, inline] = await Promise.all([page.request.get(endpoint), page.request.get(endpoint + "&inline=true")]);
  assert.match(inline.headers()["x-vibenotes-crop"], /^\d+,\d+,\d+,\d+$/);
  assert.equal(normal.headers()["x-vibenotes-crop"], undefined);
  assert.deepEqual(await normal.body(), await inline.body());
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.evaluate(() => p1ShowComp("diagram-flow"));
  const diagram = main.locator('[data-sample-section="diagram-sequence"]');
  await ready(diagram);
  const diagramSlot = await diagram.locator(".vn-sample-slot").boundingBox();
  const diagramSheet = await diagram.locator(".vn-pdf-sheet[data-fragment]").boundingBox();
  const leftGap = diagramSheet.x - diagramSlot.x;
  const rightGap = diagramSlot.x + diagramSlot.width - diagramSheet.x - diagramSheet.width;
  assert.ok(leftGap > 25 && Math.abs(leftGap - rightGap) < 1);
  await page.screenshot({ path: out + "/diagram-centered.png" });
  cases.push({ case: "short-diagram-preview-is-centered", leftGap, rightGap });

  await page.evaluate(() => { p1ShowComp("motion-transport"); VNLibrary.componentFormat("pdf"); });
  const motion = page.locator('[data-sample-section="motion-transport"] .vn-pdf-motion');
  await motion.waitFor({ timeout: 90000 });
  const drawing = await motion.locator("svg").innerHTML();
  await motion.getByRole("slider", { name: "动画时间轴" }).evaluate((slider) => {
    slider.value = "2.5";
    slider.dispatchEvent(new Event("input"));
  });
  assert.equal(await motion.getAttribute("data-time"), "2.5");
  assert.notEqual(await motion.locator("svg").innerHTML(), drawing);
  cases.push({ case: "inline-fragment-keeps-pdf-bytes-and-motion" });
  assert.deepEqual(errors, []);
  const result = { cases, errors };
  await fs.writeFile(out + "/results.json", JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result));
} finally {
  await h.close();
}
