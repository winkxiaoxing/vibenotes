// Use the real library and note creation dialog in an empty, isolated store.
// Verify persisted content as well as the PDF for every option.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { getBrowser } from "../../../server/render/browser.js";
import { harness } from "../../../tests/harness.js";
import { datedPages } from "../../../web/log-dates.js";
import { hash } from "../../../server/core/utils.js";
const qa = "qa/foundation/academic";
const jobs = [
  ["record", "one", "2026-12-19", 1, "检索工作日志 2026-12-19"],
  [
    "daily",
    "workweek",
    "2026-12-26",
    5,
    "阅读工作日志 2026-12-28 至 2027-01-01",
  ],
  ["test", "week", "2028-02-27", 7, "回归验算"],
  [
    "style-brief",
    "workweek",
    "2026-12-31",
    5,
    "决策工作日志 2026-12-31 至 2027-01-06",
  ],
  ["daily", "empty", "", 1, "未定日期"],
  ["record", "example", "", 3, "保留原稿"],
];
const h = await harness({ hidden: true });
try {
  const p = await h.store.createProject({ name: "日志试写" });
  const browser = await getBrowser();
  const report = [],
    errors = [];
  await fs.mkdir(qa + "/checks", { recursive: true });
  for (const [id, span, start, count, title] of jobs) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      timezoneId: "Asia/Shanghai",
      reducedMotion: "reduce",
    });
    try {
      page.setDefaultTimeout(10000);
      page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
      page.on("response", (r) => {
        if (r.status() >= 400)
          errors.push([r.status(), new URL(r.url()).pathname]);
      });
      await page.clock.setFixedTime(new Date("2026-12-18T16:05:00Z"));
      await page.goto(h.url + "/?view=templates&style=grid&item=" + id);
      await page.locator("html[data-ready]").waitFor();
      await page.getByRole("button", { name: "使用模板", exact: true }).click();
      const log = page.locator("#newLogOptions"),
        date = page.locator("#newLogDate"),
        selection = page.locator("#newLogSpan");
      const example = page.locator("#newUseExample"),
        name = page.locator("#newTitle");
      const submit = page.locator("#vnCreateNote");
      await log.waitFor();
      const visible = await page.locator("#newTemplate").evaluate((list) => {
        const card = list
          .querySelector("input:checked")
          .closest("label")
          .getBoundingClientRect();
        const box = list.getBoundingClientRect();
        return card.top >= box.top - 1 && card.bottom <= box.bottom + 1;
      });
      assert.ok(visible, id + " selected log hidden");
      assert.equal(await date.inputValue(), "2026-12-19");
      assert.equal(await selection.inputValue(), "one");
      assert.equal(
        await page.locator("input[name=vnNewTemplate]:checked").inputValue(),
        id,
      );
      await example.check();
      assert.ok(await log.isHidden());
      if (span !== "example") {
        await example.uncheck();
        await log.waitFor();
        if (span === "one") {
          await page
            .locator('input[name="vnNewTemplate"][value="style-paper"]')
            .check();
          assert.ok(await log.isHidden());
          await page.locator("#newFormat").selectOption("pptx");
          assert.ok(await log.isHidden());
          await page.locator("#newFormat").selectOption("pdf");
          await page
            .locator('input[name="vnNewTemplate"][value="record"]')
            .check();
          await date.clear();
          await submit.click();
          assert.equal(h.store.listNotes(p.id).length, 0);
        }
        await selection.selectOption(span);
        if (start) await date.fill(start);
        assert.equal(await date.isDisabled(), span === "empty");
      }
      if (["example", "empty", "week"].includes(span)) await name.fill(title);
      else assert.equal(await name.getAttribute("placeholder"), title);
      if (id === "daily" && span === "workweek") {
        const modal = page.locator("#modalroot .modal");
        const overflow = () =>
          modal.evaluate((el) =>
            Array.from(
              el.querySelectorAll("#newLogOptions,.vn-create-fields,.field"),
            ).some((e) => e.scrollWidth > e.clientWidth + 2),
          );
        assert.equal(await overflow(), false);
        await modal.screenshot({ path: qa + "/checks/create-log.png" });
        await page.setViewportSize({ width: 390, height: 820 });
        assert.equal(await overflow(), false);
        await modal.screenshot({ path: qa + "/checks/create-log-small.png" });
        await page.setViewportSize({ width: 1280, height: 800 });
      }
      await Promise.all([
        // A cold library can generate its preview on the same local queue.
        page.waitForResponse((r) => r.url().endsWith("/visit") && r.ok(), {
          timeout: 60000,
        }),
        submit.click(),
      ]);
      const n = h.store.listNotes(p.id).find((n) => n.title === title);
      assert.ok(n, title);
      const saved = h.store.note(p.id, n.id),
        t = h.store.template(id);
      assert.equal(saved.templateId, id);
      const expected =
        span === "example"
          ? t.example
          : span === "empty"
            ? t.starter
            : datedPages(t.starter, start, span);
      assert.equal(saved.content, expected);
      assert.equal(!!saved.isExample, span === "example");
      const receipt = await h.renderer.render(p.id, saved.id, {
        expectedRevision: saved.revision,
      });
      assert.equal(receipt.pages, count, title);
      assert.equal(receipt.previewStatus, "ready");
      assert.deepEqual(
        receipt.diagnostics.filter(
          (d) =>
            d.severity === "error" || /OVERFLOW|REFLOW|FALLBACK/.test(d.code),
        ),
        [],
      );
      report.push({
        id,
        span,
        start,
        title,
        sha256: hash(saved.content),
        pages: receipt.pages,
      });
      console.log(id, span, receipt.pages);
    } catch (e) {
      await page.screenshot({ path: qa + "/checks/create-log-error.png" });
      console.error(errors);
      throw e;
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
  assert.equal(h.store.listNotes(p.id).length, jobs.length);
  await fs.writeFile(
    qa + "/logbook.json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
