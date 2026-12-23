// Open the same local index as a user, walk every full-size page and
// exercise mobile layout, direct links, group changes and keyboard paging.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { closeBrowser, getBrowser } from "../../server/render/browser.js";
import { hash } from "../../server/core/utils.js";

const dir = "qa/foundation/selection/";
const index = pathToFileURL(dir + "index.html").href;
const { entries, groups } = JSON.parse(await fs.readFile(dir + "index.json"));
const checked = { pages: 0, groups: {}, viewports: [] },
  errors = [];
try {
  const tab = await (
    await getBrowser()
  ).newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  tab.on("pageerror", (e) => errors.push(e.message));
  tab.on("requestfailed", (r) => errors.push(r.url()));
  await tab.route(/^https?:/, (r) => r.abort());
  await tab.goto(index);
  const tag = (q) => tab.locator(q);
  async function checkPage(item, p) {
    await tab.waitForFunction(
      (file) =>
        document.getElementById("page").src.endsWith("/" + file + ".png"),
      p.file,
      { timeout: 5000 },
    );
    const dimensions = await tab.evaluate(async () => {
      const img = document.querySelector("#page");
      await img.decode();
      const rect = img.getBoundingClientRect();
      return {
        w: img.naturalWidth,
        h: img.naturalHeight,
        visible:
          rect.top >= 0 &&
          rect.left >= 0 &&
          rect.bottom <= innerHeight + 0.5 &&
          rect.right <= innerWidth + 0.5 &&
          rect.width > 80 &&
          rect.height > 60,
        active: document.querySelectorAll('[aria-current="page"]').length,
        overflow:
          document.documentElement.scrollWidth > innerWidth + 1 ||
          document.documentElement.scrollHeight > innerHeight + 1,
      };
    });
    assert.deepEqual(
      dimensions,
      { w: p.width, h: p.height, visible: true, active: 1, overflow: false },
      p.file,
    );
    assert.equal(
      hash(await fs.readFile(dir + "../verified/" + p.file + ".png")),
      p.sha256,
    );
    assert.equal(await tag("h1").innerText(), item.name);
  }
  for (const [k, group] of groups.entries()) {
    const docs = entries.filter((e) => e.group === k);
    await tag("nav button").nth(k).click();
    await checkPage(docs[0], docs[0].pages[0]);
    assert.equal(await tag("#list button").count(), docs.length);
    checked.groups[group] = docs.length;
    for (const [i, item] of docs.entries()) {
      await tag("#list button").nth(i).click();
      await checkPage(item, item.pages[0]);
      assert.equal(await tag("#strip button").count(), item.pages.length);
      assert.equal(
        await tag("#document").getAttribute("href"),
        "../verified/" + item.id + "." + item.type,
      );
      assert.equal(
        await tag("#single").getAttribute("href"),
        "../verified/" + item.id + "-template.zip",
      );
      for (const [number, p] of item.pages.entries()) {
        if (number) {
          if (number === 1) await tab.keyboard.press("ArrowRight");
          else await tag("#strip button").nth(number).click();
          await checkPage(item, p);
        }
        checked.pages++;
      }
      assert(await tag("#next").isDisabled());
    }
  }
  await tag("nav button").first().click();
  await checkPage(entries[0], entries[0].pages[0]);
  await tag("#find").fill("瑞士网格");
  assert.equal(await tag("#list button").count(), 1);
  await tag("#list button").click();
  await checkPage(entries[2], entries[2].pages[0]);
  await tag("#find").fill("");
  for (const [width, height, id, n] of [
    [1440, 900, "deck-atlas", 3],
    [1366, 768, "role-service", 5],
    [820, 1180, "paper-pi", 7],
    [390, 844, "deck-form", 1],
    [360, 720, "annual-network", 3],
    [320, 683, "role-service", 13],
    [668, 375, "slides", 11],
    [844, 390, "style-paper", 2],
  ]) {
    const item = entries.find((e) => e.id === id);
    await tab.setViewportSize({ width, height });
    await tab.goto(index + "#" + id + "/" + n);
    await checkPage(item, item.pages[n - 1]);
    await tab.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()));
    });
    await tab.screenshot({ path: dir + "view-" + width + ".png" });
    checked.viewports.push([width, height, id, n]);
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(
    dir + "check.json",
    JSON.stringify(checked, null, 2) + "\n",
  );
  console.log(checked);
  await tab.close();
} finally {
  await closeBrowser();
}
