// Independent authors see public instructions and the starter. Creation,
// assets, design, render and download all go through a scoped API binding.
import fs from "node:fs/promises";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { harness } from "../../tests/harness.js";
import { context } from "../../server/render/browser.js";

const [mode, id, key] = process.argv.slice(2);
const run = promisify(execFile);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const json = (value) => JSON.stringify(value, null, 2);
const h = await harness({ hidden: true });
try {
  const project = await h.store.createProject({ name: "新稿验证" });
  const b = await h.store.createBinding({
    projectId: project.id,
    scope: "write",
    agent: "独立创作者",
    allowDesign: true,
  });
  const projectPath = "/projects/" + project.id;
  async function api(url, method = "GET", body, file = false) {
    const headers = { Authorization: "Bearer " + b.token };
    if (body)
      headers["Content-Type"] = Buffer.isBuffer(body)
        ? "application/octet-stream"
        : "application/json";
    const response = await fetch(h.url + "/api" + url, {
      method,
      headers,
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
    if (!response.ok)
      throw Error(
        response.status +
          " " +
          url +
          " " +
          (await response.text()).slice(0, 3500),
      );
    return file ? Buffer.from(await response.arrayBuffer()) : response.json();
  }
  if (mode === "public" || mode === "extras") {
    const base =
      "qa/foundation/trials/" + (mode === "extras" ? "extended" : "public");
    await fs.mkdir(base, { recursive: true });
    const dump = (name, value) =>
      fs.writeFile(base + "/" + name + ".json", json(value) + "\n");
    const families = await api("/components?view=foundation");
    await dump(
      "catalog",
      families.map(({ code, id, name, cases }) => ({
        code,
        id,
        name,
        cases: cases.map(({ id, name }) => [id, name]),
      })),
    );
    for (const family of families) {
      const { foundation, ...schema } = await api(
        "/expressions/" + family.code,
      );
      await dump(family.code, schema);
      for (const c of family.cases)
        await dump(
          c.id,
          (await api("/expressions/" + c.id)).exampleDeclaration,
        );
    }
    const { themes, layouts } = await api("/design");
    await dump("design", {
      themes: Object.keys(themes),
      layouts: Object.keys(layouts),
    });
    for (const id of h.store.templates.keys()) {
      const { example, ...t } = await api("/templates/" + id);
      await dump(id, t);
    }
  } else if (mode === "guide") {
    const { example, ...template } = await api(
      "/templates/" + encodeURIComponent(id),
    );
    console.log(json(template));
  } else if (mode === "catalog") {
    for (const family of await api("/components?view=foundation"))
      console.log(
        family.code,
        family.id,
        family.name,
        family.cases.map((c) => c.id + " " + c.name).join(" | "),
      );
  } else if (mode === "describe" || mode === "example") {
    const { foundation, exampleDeclaration, ...schema } = await api(
      "/expressions/" + encodeURIComponent(id),
    );
    console.log(
      json(
        mode === "describe"
          ? { ...schema, exampleDeclaration }
          : exampleDeclaration,
      ),
    );
  } else if (mode === "design") {
    const { themes, layouts } = await api("/design");
    console.log(
      json({ themes: Object.keys(themes), layouts: Object.keys(layouts) }),
    );
  } else if (mode === "build" && /^[A-Z][0-9]{2}$/.test(key)) {
    const root = "qa/foundation/trials/" + key;
    const read = (name) => fs.readFile(root + "/" + name, "utf8");
    const write = (name, bytes) => fs.writeFile(root + "/" + name, bytes);
    const content = await read("source.md"),
      title = (await read("title.txt")).trim();
    const optional = (error) => {
      if (error.code === "ENOENT") return;
      throw error;
    };
    const design = JSON.parse(
      (await read("design.json").catch(optional)) || "null",
    );
    const assets = [];
    for (const name of (await fs.readdir(root + "/assets").catch(optional)) ||
      []) {
      const bytes = await fs.readFile(root + "/assets/" + name);
      const a = await api(
        projectPath +
          "/assets?name=" +
          encodeURIComponent(name) +
          "&license=original",
        "POST",
        bytes,
      );
      assets.push({ name, reference: a.reference, sha256: sha(bytes) });
    }
    const { context: projectContext } = await api(projectPath);
    const created = await api(projectPath + "/notes", "POST", {
      title,
      content,
      templateId: id,
      expectedContext: projectContext.hash,
      useExample: false,
    });
    const notePath = projectPath + "/notes/" + created.id;
    const lock = (n) => ({
      expectedRevision: n.revision,
      expectedContext: n.context.hash,
    });
    let note = await api(notePath);
    if (design) {
      await api(notePath + "/design", "PATCH", { set: design, ...lock(note) });
      note = await api(notePath);
    }
    const r = await api(notePath + "/render", "POST", lock(note));
    const base = "/exports/" + r.id;
    const get = (name) => api(base + "/" + name, "GET", undefined, true);
    const bytes = await get("file");
    if (r.sha256 !== sha(bytes)) throw Error("文稿哈希不一致");
    const record = {
      templateId: id,
      templateVersion: note.templateVersion,
      title,
      source: sha(content),
      design,
      assets,
      revision: note.revision,
      type: note.type,
      pages: r.pages,
      sha256: r.sha256,
      diagnostics: r.diagnostics,
    };
    await write("work." + note.type, bytes);
    if (note.type === "html") {
      const result = await api(base + "/interaction-test", "POST", {});
      record.interaction = result.status;
      await write("interaction.json", json(result) + "\n");
      const browser = await context();
      try {
        await browser.setOffline(true);
        const page = await browser.newPage();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.setContent(bytes.toString());
        await page.evaluate(() => document.fonts.ready);
        for (const width of [1120, 390]) {
          await page.setViewportSize({ width, height: 860 });
          for (const scene of await page
            .locator("[data-vn-scene],[data-vn-program]")
            .all()) {
            await scene.scrollIntoViewIfNeeded();
            await scene.evaluate(async (el) => {
              for (
                let i = 0;
                i < 8 &&
                (!el.sceneController ||
                  (el.hasAttribute("data-vn-program") &&
                    !el.querySelector("canvas")));
                i++
              )
                await new Promise(requestAnimationFrame);
            });
          }
          await page.evaluate(() => {
            window.scrollTo(0, 0);
            return new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
          });
          record["width" + width] = await page.evaluate(
            () => document.documentElement.scrollWidth,
          );
          await page.screenshot({
            fullPage: true,
            path: root + "/view-" + width + ".png",
          });
        }
      } finally {
        await browser.close();
      }
    } else {
      if (note.type === "pptx")
        await write("work-preview.pdf", await get("preview"));
      for (const name of await fs.readdir(root))
        if (/^view-\d+\.png$/.test(name)) await fs.unlink(root + "/" + name);
      await run("/usr/bin/pdftoppm", [
        "-png",
        "-scale-to",
        "1280",
        root + "/work" + (note.type === "pptx" ? "-preview" : "") + ".pdf",
        root + "/view",
      ]);
    }
    await write("receipt.json", json(record) + "\n");
    console.log(json(record).slice(0, 2300));
  } else
    throw Error(
      "guide <template> | catalog | example <id> | describe <id> | design | build <template> <T01 | T04 | T05 | T06 | P01>",
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
