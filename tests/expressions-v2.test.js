import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { harness } from "./harness.js";
import { getBrowser } from "../server/render/browser.js";
import {
  exampleDeclaration,
  exampleSnippet,
  resolveExpression,
  componentManifests,
} from "../server/render/expressions.js";
import { readComponentCatalog } from "../server/component-catalog.js";
import { readVNote } from "../server/render/vnote.js";
import { validate } from "../server/render/index.js";
import { hash } from "../server/core/utils.js";

const { records, byId } = await readComponentCatalog();
const h = await harness();
const project = await h.store.createProject({ name: "可移植表达" });
const pid = project.id;
test.after(async () => h.close());
const out = "qa/v2";
await fs.mkdir(out, { recursive: true });

test("S06 numeric motion presets keep the author's dataset and respect overrides", async () => {
  let count = 0;
  const input = { note: { type: "html", renderConfig: {} }, assets: [] };
  for (const definition of componentManifests) {
    if(definition.kind!=="motion")continue;
    for (const preset of definition.presets) {
      count++;
      assert.ok(Object.values(preset.parameters).every(Number.isFinite));
      const { component, data } = exampleDeclaration(preset.id);
      const { parameters, duration, ...content } = data;
      const result = await resolveExpression(
        { component, preset: preset.id, data: { ...content, duration: 3 } },
        input,
      );
      assert.equal(result.variant, preset.variant);
      assert.equal(result.data.duration, 3);
      for (const [key, value] of Object.entries(preset.parameters))
        assert.equal(result.data.parameters[key], value);
      if (content.items)
        assert.deepEqual(
          result.data.content.items.map((v) => v.label),
          content.items.map((v) => v.label),
        );
    }
  }
  assert.equal(count, 35);
  await assert.rejects(
    resolveExpression(
      { component: "motion-assembly", preset: "other", data: {} },
      input,
    ),
    { code: "COMPONENT_INVALID" },
  );
  await assert.rejects(
    resolveExpression(
      { component: "motion-assembly", preset: "motion-assembly", data: {} },
      input,
    ),
    { code: "COMPONENT_INVALID" },
  );
});

test("S06 checked catalog routes, data declarations, original examples and fallbacks", async () => {
  const result = [];
  for (const item of records) {
    const family = componentManifests.find((m) => m.examples.includes(item.id));
    assert.ok(family);
    const input = exampleDeclaration(item.id);
    if (input) {
      const assets = await h.store.templateAssetFiles(
        undefined,
        JSON.stringify(input),
      );
      for (const a of assets) {
        a.reference = "assets/" + a.name;
        a.mime = await h.store.checkAsset(a.name, a.data);
      }
      for (const type of ["pdf", "pptx", "html"]) {
        const prepared = await resolveExpression(input, {
          note: { type, renderConfig: {} },
          assets,
        });
        assert.equal(prepared.component, family.id);
      }
    }
    result.push({
      id: item.id,
      family: family.id,
      formats: item.formats,
      source: input ? "component" : "snippet",
      variant: input?.variant,
    });
  }
  assert.equal(result.length, 111);
  assert.ok(result.filter((i) => i.source === "component").length >= 65);
  await fs.writeFile(
    out + "/declarations.json",
    JSON.stringify(result, null, 2),
  );
});

test(
  "S06–07 self-contained timeline, in-document video, SVG paint and controller in a validated package",
  { timeout: 80000 },
  async () => {
    const browser = await getBrowser();
    const context = await browser.newContext({
      offline: true,
      viewport: { width: 790, height: 950 },
    });
    try {
      const page = await context.newPage();
      const requests = [],
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/^https?:/.test(r.url())) requests.push(r.url());
      });
      // Record a local, deterministic geometry sample without an external encoder.
      const webm = await page.evaluate(async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 90;
        const g = canvas.getContext("2d");
        const stream = canvas.captureStream(20);
        const recorder = new MediaRecorder(stream, {
          mimeType: "video/webm;codecs=vp8",
        });
        const chunks = [];
        const done = new Promise((r) => (recorder.onstop = r));
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.start();
        for (let i = 0; i < 12; i++) {
          g.fillStyle = "#092536";
          g.fillRect(0, 0, 160, 90);
          g.fillStyle = "#ffcf4b";
          g.fillRect(8 + i * 11, 36, 16, 16);
          await new Promise((r) => setTimeout(r, 52));
        }
        recorder.stop();
        await done;
        stream.getTracks().forEach((t) => t.stop());
        return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
      });
      const video = await h.store.uploadAsset(
        pid,
        "frame.webm",
        Buffer.from(webm),
      );
      const svg = await h.store.uploadAsset(
        pid,
        "axis.svg",
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="80"><defs><linearGradient id="g"><stop stop-color="#184861"/><stop offset="1" stop-color="#1ba194"/></linearGradient></defs><rect fill="url(#g)" width="320" height="80"/></svg>',
        ),
      );
      const note = await h.store.createNote(pid, {
        type: "vnote",
        title: "片段配置",
      });
      const snippet = exampleSnippet(byId.get("motion-assembly"), note);
      const content =
        "# 结构与运动\n\n" +
        snippet +
        "\n\n![运动片段](" +
        video.reference +
        ")\n\n![色阶](" +
        svg.reference +
        ")";
      const n = await h.store.createNote(pid, {
        type: "vnote",
        title: "复合表达",
        content,
      });
      const e = await h.renderer.render(pid, n.id, { expectedRevision: 1 });
      const html = await fs.readFile(path.join(h.dir, e.file), "utf8");
      const bytes = await fs.readFile(
        path.join(h.dir, "exports", e.id, "document.vnote"),
      );
      const opened = await readVNote(bytes);
      assert.equal(hash(opened.html), hash(html));
      assert.equal(
        (html.match(/http-equiv="Content-Security-Policy"/g) || []).length,
        1,
      );
      assert.ok(opened.manifest.capabilities.includes("timeline"));
      assert.deepEqual(opened.manifest.assets.map((a) => a.mediaType).sort(), [
        "image/svg+xml",
        "video/webm",
      ]);
      await page.setContent(opened.html);
      const motion = page.locator("[data-vn-timeline]");
      await motion.locator("[data-action=play]").waitFor({ timeout: 4000 });
      const play = motion.locator("[data-action=play]");
      if ((await play.textContent()) === "暂停") await play.click();
      await motion.locator("[data-action=reset]").click();
      const start = await motion.locator("svg").first().innerHTML();
      await play.click();
      await page.waitForFunction(
        (start) =>
          document.querySelector("[data-vn-timeline] svg").innerHTML !== start,
        start,
        { timeout: 5000 },
      );
      const media = await page.locator("video").evaluate(async (el) => {
        el.muted = true;
        await el.play();
        await new Promise((resolve) =>
          el.addEventListener("timeupdate", resolve, { once: true }),
        );
        el.pause();
        return [el.videoWidth, el.videoHeight, el.currentTime];
      });
      assert.deepEqual(media.slice(0, 2), [160, 90]);
      assert.ok(media[2] > 0);
      await page.screenshot({ path: out + "/media.png", fullPage: true });
      assert.deepEqual(requests, []);
      assert.deepEqual(errors, []);
      const result = await validate({
        note: {
          type: "pdf",
          content: "![演示](" + video.reference + ")",
          renderConfig: h.store.template("blank").renderConfig,
        },
        assets: [video],
      });
      assert.equal(result.diagnostics[0].code, "VIDEO_TARGET");
    } finally {
      await context.close();
    }
  },
);

test(
  "S03–04 responsive paired panels, S07 joint limits and live inline values",
  { timeout: 75000 },
  async () => {
    const spec = (id, angle) =>
      "```component\n" +
      JSON.stringify({
        component: "asset-scene",
        id,
        caption: "实测角度边界",
        data: {
          kind: "arm",
          angle,
          length: 2,
          measure: { symbol: "U", unit: "J", program: [9.81, "y", "*"] },
        },
      }) +
      "\n```";
    const content = [
      "# 边界读数",
      "两处读数分别为 {{value:left:reading}} 和 {{value:right:reading}}。",
      spec("left", -70),
      spec("right", 120),
    ].join("\n\n");
    const n = await h.store.createNote(pid, {
      type: "vnote",
      title: "并排读数",
      content,
      renderConfig: { layoutId: "infographic" },
    });
    const e = await h.renderer.render(pid, n.id, { expectedRevision: 1 });
    const response = await fetch(
      h.url + "/api/exports/" + e.id + "/interaction-test",
      {
        method: "POST",
        headers: { authorization: "Bearer " + h.store.adminToken },
      },
    );
    const check = await response.json();
    assert.equal(check.status, "passed", JSON.stringify(check));
    assert.equal(check.checks.length, 2);
    const bytes = await fs.readFile(
      path.join(h.dir, "exports", e.id, "document.vnote"),
    );
    const { html } = await readVNote(bytes);
    const page = await (
      await getBrowser()
    ).newPage({ viewport: { width: 1260, height: 900 } });
    try {
      await page.setContent(html);
      const first = page.locator("#left"),
        second = page.locator("#right");
      const left = await first.boundingBox(),
        right = await second.boundingBox();
      assert.ok(
        left.x + left.width < right.x && Math.abs(left.y - right.y) < 2,
      );
      await first.locator("[data-stage]").press("ArrowRight");
      assert.equal(
        await page.locator("[data-vn-bind=left]").innerText(),
        (9.81 * 2 * Math.sin((-68 * Math.PI) / 180)).toFixed(2),
      );
      assert.equal(
        await page.locator("[data-vn-bind=right]").innerText(),
        (9.81 * 2 * Math.sin((120 * Math.PI) / 180)).toFixed(2),
      );
      await page.screenshot({ path: out + "/infographic.png" });
      await page.setViewportSize({ width: 320, height: 820 });
      assert.ok(
        (await second.boundingBox()).y > (await first.boundingBox()).y + 300,
      );
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= 320),
      );
    } finally {
      await page.close();
    }
  },
);
