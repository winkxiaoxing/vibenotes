import { getBrowser, closeBrowser } from "../server/render/browser.js";
const browser = await getBrowser(),
  page = await browser.newPage({ viewport: { width: 1600, height: 1000 } }),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("console", m.text().slice(0, 400));
});
await page.goto("http://127.0.0.1:4173");
await page.waitForTimeout(1000);
console.log(
  await page.evaluate(() => ({
    ready: document.documentElement.dataset.ready,
    body: document.body.innerText.slice(0, 1200),
    globals: {
      notes: notes.length,
      projects: projects.length,
      templates: templates.length,
    },
  })),
);
console.log({ errors });
await page.screenshot({ path: "qa/screenshots/initial-1600.png" });
await closeBrowser();
