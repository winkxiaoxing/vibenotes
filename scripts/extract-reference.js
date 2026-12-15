import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import crypto from "node:crypto";

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const page = await browser.newPage({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(pathToFileURL(path.resolve("reference/index.html")).href);
await page.evaluate(() => document.fonts.ready);
const resources = await page.evaluate(() => ({
  templates: templates.map((t) => ({
    ...t,
    type:
      presentation(t) === "ppt"
        ? "pptx"
        : presentation(t) === "dashboard"
          ? "html"
          : "pdf",
  })),
  components: p1Components,
  projects,
  notes,
  assets: p1Assets,
  css: [...document.querySelectorAll("style")]
    .map((s) => s.textContent)
    .join("\n"),
  matureCSS: MATURE_CSS,
  designCSS: vnDesignCSS,
}));
await fs.writeFile(
  "qa/baseline/resources.json",
  JSON.stringify(resources, null, 2),
);
await fs.writeFile("shared/design.css", resources.css);
await fs.writeFile(
  "shared/components.json",
  JSON.stringify(resources.components, null, 2),
);
await fs.mkdir("templates/_assets", { recursive: true });
for (const a of Object.values(resources.assets).flat()) {
  const data = a.data.startsWith("data:")
    ? a.data.split(",").slice(1).join(",")
    : null;
  if (data)
    await fs.writeFile(
      "templates/_assets/" + a.name,
      a.data.split(",")[0].includes(";base64")
        ? Buffer.from(data, "base64")
        : decodeURIComponent(data),
    );
}
for (const t of resources.templates) {
  const dir = "templates/" + t.id;
  await fs.mkdir(dir, { recursive: true });
  const ext = t.type === "html" ? "html" : "md";
  const meta = {
    id: t.id,
    name: t.name,
    english: t.english || "",
    type: t.type,
    description: t.desc,
    version: t.version || "1.0",
    category: t.galleryCategory || "legacy",
    builtin: true,
    exampleIsSynthetic: true,
    examplePages: t.matureCount || 1,
    capabilities: t.matureCapabilities || [],
  };
  await fs.writeFile(dir + "/template.json", JSON.stringify(meta, null, 2));
  for (const [f, body] of Object.entries({
    ["starter." + ext]: t.starterBody || "# 新建文档\n\n",
    ["example." + ext]: t.body,
    "INSTRUCTIONS.md": t.rules || "",
    "FORMAT.md": t.formatRules || "",
    "render.json": JSON.stringify(t.renderConfig || {}, null, 2),
  }))
    await fs.writeFile(dir + "/" + f, body);
}
const cases = [
  ["empty", () => {}],
  ["workbench", () => openNote("sample-whitepaper")],
  ["templates", () => go("templates")],
  ["template-detail", () => previewTemplate("style-meridian")],
  ["components", () => go("components")],
  ["component-detail", () => p1ShowComp("chart-line")],
  ["assets", () => p1OpenAssets("agent-system")],
  ["modal", () => openNew("agent-system")],
];
const geometry = {};
for (const [w, h] of [
  [1600, 1000],
  [1920, 1080],
  [900, 780],
]) {
  await page.setViewportSize({ width: w, height: h });
  for (const [name, fn] of cases) {
    await page.evaluate(() => {
      closeModal();
      groups = [{ ids: [], active: null, tabs: {}, layout: "both", zoom: 100 }];
      activeGroup = 0;
      state.view = "note";
      render();
    });
    await page.evaluate(fn);
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    await page.screenshot({ path: `qa/baseline/${name}-${w}.png` });
    geometry[`${name}-${w}`] = await page.evaluate(() =>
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
  }
}
await page.evaluate(() => {
  closeModal();
  state.theme = "dark";
  state.view = "note";
  openNote("sample-presentation");
});
await page.screenshot({ path: "qa/baseline/dark-900.png" });
await fs.writeFile(
  "qa/baseline/geometry.json",
  JSON.stringify(geometry, null, 2),
);
await fs.writeFile(
  "qa/baseline/environment.json",
  JSON.stringify(
    {
      browser: browser.version(),
      platform: process.platform,
      dpr: 1,
      errors,
      sha256: crypto
        .createHash("sha256")
        .update(await fs.readFile("reference/index.html"))
        .digest("hex"),
      components: resources.components.length,
      templates: resources.templates
        .filter((t) => t.matureCount)
        .map((t) => ({ id: t.id, pages: t.matureCount })),
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    components: resources.components.length,
    templates: resources.templates.filter((t) => t.matureCount).length,
    pages: resources.templates.reduce((s, t) => s + (t.matureCount || 0), 0),
    errors,
  }),
);
await browser.close();
