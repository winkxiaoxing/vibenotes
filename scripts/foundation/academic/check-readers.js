// Test the actual offline files. No galleries, networks or user data required.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { getBrowser, closeBrowser } from "../../../server/render/browser.js";
import { hash } from "../../../server/core/utils.js";
import {
  reasoning,
  t5,
  llamaShapes,
  cacheBytes,
  inference,
  robots,
  changes,
  omitTrial,
  timing,
} from "./evidence.js";
const dest = "qa/foundation/academic";
const widths = [320, 360, 390, 512, 768, 820, 1024, 1152, 1440, 1920];
async function verify(page, id) {
  const click = async (s) => page.locator(s).click();
  const choose = (key, value) =>
    click("button[data-" + key + '="' + value + '"]');
  const txt = async (s, value) =>
    assert.equal(await page.locator(s).textContent(), String(value), s);
  if (id === "study-sound") {
    for (const group of ["math", "other"]) {
      await choose("domain", group);
      for (const mode of ["first", "second", "diff"]) {
        await choose("measure", mode);
        const read = await page
          .locator("#matrix button")
          .evaluateAll((buttons) =>
            buttons.map((button) => button.textContent),
          );
        const expected = reasoning.flatMap((model) => {
          const [first, second] = model[group];
          return first.map((a, j) => {
            const b = second[j];
            return mode === "first"
              ? a.toFixed(1)
              : mode === "second"
                ? b.toFixed(1)
                : (b > a ? "+" : "") + (b - a).toFixed(1);
          });
        });
        assert.deepEqual(read, expected);
        const series = reasoning.map((m, i) =>
          expected.slice(6 * i, 6 * i + 6).map(Number),
        );
        const stats = Array.from({ length: 6 }, (_, j) =>
          series.map((v) => Math.round(v[j] * 10)).toSorted((a, b) => a - b),
        );
        assert.deepEqual(
          await page.locator("#matrix tfoot td").allTextContents(),
          [
            ...stats.map((v) => (v.reduce((a, b) => a + b) / 50).toFixed(2)),
            ...stats.map((v) => (v[2] / 10).toFixed(1)),
          ],
        );
      }
      const values = await page
        .locator("#matrix button")
        .evaluateAll((buttons) =>
          buttons.map((button) => {
            button.click();
            return ["first", "second", "lift", "possible"].map(
              (id) => document.getElementById(id).textContent,
            );
          }),
        );
      assert.deepEqual(
        values,
        reasoning.flatMap((m) =>
          m[group][0].map((a, j) => {
            const b = m[group][1][j];
            return [
              a.toFixed(1) + "%",
              b.toFixed(1) + "%",
              (b > a ? "+" : "") + (b - a).toFixed(1),
              "按两列准确率推算，至少占全部题目的 " +
                changes(a, b).fixed[0].toFixed(1) +
                "%，最多占 " +
                changes(a, b).fixed[1].toFixed(1) +
                "%。实际比例需逐题核对。",
            ];
          }),
        ),
      );
    }
    await page.locator("#matrix button").first().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await txt("#picked", "LaMDA-137B　/　StrategyQA");
    for (const baseline of [1, 2]) {
      await choose("base", baseline);
      assert.deepEqual(
        await page.locator("#nli .gain b").allTextContents(),
        inference.slice(1).map((r) => "+" + (r[3] - r[baseline]).toFixed(1)),
      );
    }
    assert.deepEqual(
      await page.locator("#nli tbody td:nth-child(5)").allTextContents(),
      inference
        .slice(1)
        .map(([, a, b]) => (b > a ? "+" : "") + (b - a).toFixed(1)),
    );
    return {
      bounds: 60,
      summaryCells: 72,
      scores: 60,
      matrixModes: 3,
      comparisons: 12,
      keyboard: true,
    };
  }
  if (id === "research-board") {
    for (const i of [0, 1, 2]) {
      await choose("task", i);
      const active = await page
        .locator("#film")
        .evaluate((node) => node.style.getPropertyValue("--row"));
      assert.ok(Math.abs(parseFloat(active) - (100 * i) / 3) < 0.001);
    }
    for (const arch of ["pi", "rdt"]) {
      await choose("arch", arch);
      assert.ok(await page.locator("#" + arch).isVisible());
    }
    for (const [i, model] of ["regress", "small", "scratch"].entries()) {
      await choose("model", model);
      for (let j = 0; j < 3; j++) {
        await choose("condition", j);
        const row = page.locator(".score[data-current]");
        assert.equal(
          await row.locator(".yes").count(),
          robots[3][j + 1] / 12.5,
        );
        assert.equal(
          await row.locator(".ref").count(),
          robots[i][j + 1] / 12.5,
        );
        const expected = robots[3][j + 1] - robots[i][j + 1];
        assert.ok(
          (await page.locator("#contrast").innerText()).includes(
            expected ? expected + " 个百分点" : "持平",
          ),
        );
        assert.equal(await page.locator("#ablation [data-reading]").count(), 3);
        await txt(
          "#difference td:nth-child(" + (j + 2) + ")",
          (expected > 0 ? "+" : "") + expected.toFixed(1),
        );
        const sensitivity = await page.locator("#sensitivity").innerText();
        for (const k of [robots[i][j + 1], robots[3][j + 1]]) {
          for (const rate of omitTrial(k / 12.5))
            assert.ok(
              sensitivity.includes(Math.round((rate * 7) / 100) + " / 7"),
            );
        }
      }
    }
    for (const [deploy, rate, ratio] of [
      ["remote", 20, "10.75%"],
      ["remote", 50, "17.20%"],
      ["local", 20, "9.13%"],
      ["local", 50, "14.60%"],
    ]) {
      await choose("deploy", deploy);
      await choose("rate", rate);
      await txt("#ratio", ratio);
      assert.deepEqual(
        await page.locator("#phase-share td").allTextContents(),
        timing.map((x, i) =>
          deploy === "local" && i === 3
            ? "—"
            : ((100 * x) / (deploy === "local" ? 73 : 86)).toFixed(1) + "%",
        ),
      );
      await txt("#interval", rate === 50 ? "500 ms" : "800 ms");
    }
    await click("#teaching > summary");
    assert.ok((await page.locator("#phase input").count()) > 0);
    return {
      cameraSequences: 3,
      architectures: 2,
      conditionPairs: 9,
      ratios: 4,
    };
  }
  for (const group of [1, 32, 8]) {
    await choose("scheme", group);
    assert.equal(await page.locator("#heads circle").count(), group);
    await txt("#per", 32 / group);
  }
  for (const i of [2, 3]) {
    await choose("compare", i);
    await txt("#time-ratio", (t5[2][1] / t5[i + 1][1]).toFixed(2) + "×");
    assert.deepEqual(
      await page.locator("#bench tbody tr td:last-child").allTextContents(),
      t5[i + 1].slice(3).map((v, j) => {
        const diff = v - t5[2][j + 3];
        return (
          (diff > 0 ? "+" : diff < 0 ? "−" : "") + Math.abs(diff).toFixed(1)
        );
      }),
    );
  }
  const cases = await page.evaluate(() => {
    const choose = (key, value) =>
      document
        .querySelector("button[data-" + key + '="' + value + '"]')
        .click();
    const cases = [];
    for (const i of [0, 1, 2]) {
      choose("model", i);
      for (const batch of [1, 4, 8, 16]) {
        choose("batch", batch);
        for (const bytes of [1, 2, 4]) {
          choose("bytes", bytes);
          for (let e = 10; e <= 17; e++) {
            const slider = document.getElementById("tokens");
            slider.value = e;
            slider.dispatchEvent(new Event("input"));
            const got = document
              .getElementById("substitution")
              .textContent.split(" = ")[1]
              .split(" ")[0];
            const current = document.querySelector(
              '#scale-out tr[aria-current="true"]',
            );
            if (
              current.cells[0].textContent !== 2 ** (e - 10) + "K" ||
              Number(current.cells[1].textContent.replaceAll(",", "")) !==
                batch * 2 ** e
            )
              throw Error("Misaligned context row");
            cases.push([
              i,
              batch,
              bytes,
              2 ** e,
              Number(got.replaceAll(",", "")),
              Number(current.cells[3].textContent.replaceAll(",", "")),
            ]);
          }
        }
      }
    }
    return cases;
  });
  for (const [i, batch, bytes, n, value, gib] of cases) {
    assert.equal(value, cacheBytes(llamaShapes[i], n, 8, batch, bytes));
    assert.ok(Math.abs(gib - value / 2 ** 30) < 0.0000501);
  }
  await click("#explore summary");
  const tick = page.locator(".vn-study input");
  const before = await page
    .locator(".lab-schedule")
    .first()
    .locator("thead .lab-current")
    .textContent();
  await tick.fill("8");
  assert.notEqual(
    await page
      .locator(".lab-schedule")
      .first()
      .locator("thead .lab-current")
      .textContent(),
    before,
  );
  for (const id of ["mask", "attention"]) {
    const scene = page.locator("#study-" + id);
    const mark = scene.locator("svg [data-vn-motion-frame]");
    const initial = await mark.innerHTML();
    const slider = scene.getByRole("slider");
    await slider.fill(await slider.getAttribute("max"));
    assert.notEqual(await mark.innerHTML(), initial);
    await scene.getByRole("button", { name: "复位", exact: true }).click();
    await scene.getByRole("button", { name: "播放", exact: true }).click();
    await page.waitForFunction(
      (id) => +document.getElementById("study-" + id).dataset.time > 0.1,
      id,
    );
    await scene.getByRole("button", { name: "暂停", exact: true }).click();
  }
  return {
    groupLayouts: 3,
    taskDeltas: 14,
    capacities: cases.length,
    scenes: 2,
    scheduling: true,
  };
}
const report = [];
const errors = [];
await fs.mkdir(dest, { recursive: true });
await fs.mkdir(dest + "/pages", { recursive: true });
try {
  const browser = await getBrowser();
  for (const [id, sections] of [
    ["research-board", 5],
    ["study-sound", 3],
    ["style-signal", 5],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1152, height: 750 },
      offline: true,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(6000);
    const issues = [];
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("request", (req) => {
      if (/^https?:/.test(req.url())) issues.push(req.url().slice(0, 140));
    });
    try {
      const html = await fs.readFile(
        "qa/foundation/verified/" + id + ".html",
        "utf8",
      );
      await page.setContent(html);
      await page.evaluate(async () => {
        await window.__VIBENOTES_READY__;
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      const chapters = await page
        .locator("[data-vn-page]")
        .evaluateAll((els) => els.map((el) => el.innerText.trim().length));
      assert.equal(chapters.length, sections);
      assert.ok(chapters.every((n) => n > 80));
      // Read computed styles from the final file after the host theme is applied.
      const contrastFailures = await page.evaluate(() => {
        const rgb = (s) => s.match(/[\d.]+/g)?.map(Number);
        const luma = (arr) =>
          arr.slice(0, 3).reduce((sum, x, j) => {
            x /= 255;
            return (
              sum +
              [0.2126, 0.7152, 0.0722][j] *
                (x < 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
            );
          }, 0);
        const low = [];
        for (const el of document.querySelectorAll(
          ".figure-note,.cf,.keys,.score small,.score span,table th,.rubric,.note,#sensitivity,figcaption",
        )) {
          if (!el.offsetWidth || !el.innerText?.trim()) continue;
          let ancestor = el,
            bg;
          do {
            bg = rgb(getComputedStyle(ancestor).backgroundColor);
            ancestor = ancestor.parentElement;
          } while (bg[3] === 0 && ancestor);
          const a = luma(rgb(getComputedStyle(el).color)) + 0.05,
            b = (bg[3] === 0 ? 1 : luma(bg)) + 0.05;
          if (Math.max(a / b, b / a) < 4.5)
            low.push([el.innerText.slice(0, 22), Math.max(a / b, b / a)]);
        }
        return low;
      });
      if (contrastFailures.length) issues.push({ contrastFailures });
      for (const width of widths) {
        await page.setViewportSize({ width, height: 860 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow > 0) issues.push({ width, overflow });
      }
      // Capture the full chapter, including labels and source notes, before
      // exercising its controls. Use the published, fully offline document.
      await page.setViewportSize({ width: 1440, height: 820 });
      const views = [];
      for (let i = 0; i < sections; i++) {
        const node = page.locator("[data-vn-page]").nth(i);
        await node.scrollIntoViewIfNeeded();
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        const source = await node.screenshot({ animations: "disabled" });
        const file = id + "-" + (i + 1) + ".webp";
        const bytes = await sharp(source)
          .webp({ quality: 94, smartSubsample: true })
          .toBuffer();
        await fs.writeFile(dest + "/pages/" + file, bytes);
        views.push({ file, sha256: hash(bytes), capture: hash(source) });
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await page.setViewportSize({ width: 1160, height: 900 });
      const pdf = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
      });
      const printed = (await PDFDocument.load(pdf)).getPageCount();
      if (printed !== sections) issues.push({ printed, sections });
      await fs.writeFile(dest + "/" + id + "-print.pdf", pdf);
      const checks = await verify(page, id);
      console.log(id, printed, checks, issues);
      assert.deepEqual(issues, []);
      report.push({
        id,
        sha256: hash(html),
        widths,
        printed,
        checks,
        views,
        printHash: hash(pdf),
      });
    } catch (e) {
      console.error(id, e.stack?.slice(0, 800), issues);
      errors.push(id);
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    dest + "/readers.json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await closeBrowser();
}
