import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";

const h = await harness();
const out = "qa/creation-transfer",
  checks = [];
await fs.mkdir(out, { recursive: true });
try {
  const project = await h.store.createProject({ name: "面板验收" });
  const note = await h.store.createNote(project.id, {
    title: "预览位置",
    type: "pdf",
    content: ["第一页", "第二页", "第三页"]
      .map((s) => "# " + s + "\n\n真实成品预览。")
      .join("\n\n<!-- pagebreak -->\n\n"),
  });
  const receipt = await h.renderer.render(project.id, note.id, {
    expectedRevision: 1,
  });
  const page = await (
    await getBrowser()
  ).newPage({ viewport: { width: 1600, height: 950 }, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(receipt.reviewUrl);
  const preview = page.locator(".preview-content:has(.vn-actual)");
  await preview.locator("canvas[data-ready]").first().waitFor();
  await preview.evaluate((el) => {
    el.scrollTop = 520;
  });
  const sticky = await preview.evaluate((el) => ({
    top:
      el.querySelector(".vn-receiptbar").getBoundingClientRect().top -
      el.getBoundingClientRect().top,
    scroll: el.scrollTop,
  }));
  assert.ok(
    sticky.scroll >= 400 && Math.abs(sticky.top) <= 1,
    JSON.stringify(sticky),
  );
  checks.push("receipt-sticks-without-gap");
  await preview.getByTitle("下载实际成品").click();
  await page.screenshot({ path: out + "/export.png" });
  await page.locator("#vnExportLocation").selectOption("browser");
  const downloading = page.waitForEvent("download");
  await page.locator("#vnExportConfirm").click();
  const downloaded = await downloading;
  assert.equal(downloaded.suggestedFilename(), note.title + ".pdf");
  assert.equal(
    (await fs.readFile(await downloaded.path())).subarray(0, 4).toString(),
    "%PDF",
  );
  checks.push("explicit-export-downloads-actual-pdf");

  await page.evaluate((pid) => openNew(pid), project.id);
  const format = page.locator("#newFormat");
  for (const type of ["pptx", "html", "pdf"]) {
    await format.selectOption(type);
    const choices = await page
      .locator('input[name="vnNewTemplate"]')
      .evaluateAll((nodes) => nodes.map((input) => input.value));
    assert.ok(choices.length > 1 && choices.includes("blank"));
    assert.ok(
      choices
        .filter((id) => id !== "blank")
        .every((id) => h.store.templates.get(id).type === type),
    );
  }
  assert.ok(
    await page
      .locator("#newTemplate img")
      .first()
      .evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth > 0;
      }),
  );
  await page.screenshot({ path: out + "/new-note.png" });
  await format.selectOption("vnote");
  assert.equal(await page.locator("#vnCreateNote").isEnabled(), true);
  assert.equal(
    await page.locator("#newTemplate input:checked").inputValue(),
    "lab",
  );
  await format.selectOption("pptx");
  await page.locator("#newTitle").fill("新建演示");
  await page.locator("#vnCreateNote").click();
  await page.waitForFunction(() =>
    notes.some((n) => n.title === "新建演示" && n.type === "pptx"),
  );
  checks.push("filtered-templates-and-vnote");

  await page.getByRole("button", { name: "渲染设置", exact: true }).click();
  await page.screenshot({ path: out + "/render-settings.png" });
  await page.locator("#p1footerRight").fill("{project}");
  await page.getByRole("button", { name: "应用", exact: true }).click();
  await page.locator("#p1footerRight").waitFor({ state: "detached" });
  assert.equal(
    h.store.listNotes(project.id).find((n) => n.title === "新建演示")
      .renderConfig.chrome.footer.right,
    "{project}",
  );
  checks.push("render-settings-save");

  await page.evaluate((pid) => {
    state.project = pid;
    go("assets");
  }, project.id);
  await page.getByRole("button", { name: "上传资产", exact: true }).click();
  await page
    .locator("#vnUploadFiles")
    .setInputFiles({
      name: "check.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"ok":true}'),
    });
  assert.equal(h.store.listAssets(project.id).length, 0);
  await page.screenshot({ path: out + "/upload.png" });
  await page.locator("#vnUploadConfirm").click();
  await page.locator("#vnUploadConfirm").waitFor({ state: "detached" });
  assert.equal(h.store.listAssets(project.id)[0].name, "check.json");
  checks.push("asset-upload-waits-for-confirmation");

  await page.evaluate(() => p1ShowComp("motion-transport"));
  await page.evaluate(() => VNLibrary.componentFormat("html"));
  const stream = page.locator(".vn-sample-stream");
  const iframe = page.locator(
    '[data-sample-section="motion-transport"] iframe',
  );
  await iframe.waitFor();
  await page.waitForFunction(() => {
    const host = document.querySelector(
      '[data-sample-section="motion-transport"] .vn-artifact',
    );
    return host?.style.height.endsWith("px");
  });
  const metrics = await iframe
    .contentFrame()
    .locator("html")
    .evaluate((root) => ({
      viewport: root.clientHeight,
      body: Math.ceil(document.body.getBoundingClientRect().bottom),
      overflow: getComputedStyle(root).overflowY,
    }));
  assert.ok(
    metrics.viewport + 2 >= metrics.body && metrics.overflow === "hidden",
    JSON.stringify(metrics),
  );
  const bounds = await iframe.boundingBox();
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    Math.min(820, bounds.y + 120),
  );
  await page.mouse.wheel(0, 250);
  await page.waitForFunction(
    () => document.querySelector(".vn-sample-stream").scrollTop >= 180,
  );
  assert.ok(await stream.isVisible());
  checks.push("html-preview-scrolls-with-sample-stream");
  assert.deepEqual(errors, []);
  const report = { checks, errors };
  await fs.writeFile(
    out + "/results.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await h.close();
}
