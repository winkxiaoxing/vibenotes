// One short offline path: play, drag, record, release, follow the page,
// republish the resulting state and read the new file with and without JS.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
import { caseById } from "../../server/foundation-catalog.js";
import { hash } from "../../server/core/utils.js";
import { interactionCheck } from "../../server/render/interaction-check.js";
const base = "qa/foundation";
const h = await harness({ hidden: true });
const r = { errors: [] };
try {
  const browser = await getBrowser();
  const project = await h.store.createProject({ name: "取景复核" });
  const markup = (id, spec) =>
    `<section id="${id}"><h2>${spec.data.label}</h2><script type="application/json" data-vn-composition>${JSON.stringify(spec.data).replaceAll("<", "\\u003c")}</script></section>`;
  const htmlPage = (title, body) =>
    `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{font:16px/1.6 sans-serif;margin:0 auto;padding:18px;max-width:930px}section{margin-block:36px 84px}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
  async function publish(title, content) {
    const note = await h.store.createNote(project.id, {
      type: "html",
      title,
      content,
    });
    const receipt = await h.renderer.render(project.id, note.id, {
      expectedRevision: note.revision,
    });
    return fs.readFile(
      h.dir + "/exports/" + receipt.id + "/document.html",
      "utf8",
    );
  }
  const names = [
    "currents",
    "mobius",
    "caustic",
    "relief",
    "letterpress",
    "weave",
    "contours",
    "framechange",
    "passage",
  ];
  const html = await publish(
    "线条图集",
    htmlPage(
      "线条图集",
      names
        .map((id) => markup(id, caseById.get("case-" + id).declaration))
        .join(""),
    ),
  );
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width: 1080, height: 790 },
    serviceWorkers: "block",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => r.errors.push(e.message));
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  const host = (name) => p.locator("#" + name + " [data-vn-program]");
  const read = async (el) => el.evaluate((n) => n.sceneController.snapshot());
  const diag = async (el) =>
    el.evaluate((n) => n.sceneController.diagnostics());
  const focus = async (el) => {
    await el
      .locator("[data-frame]")
      .evaluate((f) =>
        f.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    await el.locator("canvas").waitFor();
  };
  const flush = () =>
    p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  const currents = host("currents");
  await focus(currents);
  const initial = await diag(currents);
  const start = await p.evaluate(() => performance.now());
  await p.waitForTimeout(520);
  const final = await diag(currents);
  r.play = {
    durationMs: Math.round((await p.evaluate(() => performance.now())) - start),
    frames: final.frames - initial.frames,
    pixels: final.pixels,
  };
  assert.ok(r.play.frames > 0);
  await currents.evaluate((el) => el.sceneController.pause());
  await currents.locator("[data-clock]").fill("7.25");
  await currents.locator("[data-variable]").fill("1.6");
  await focus(currents);
  const box = await currents.locator("canvas").boundingBox();
  const move = (x, y) =>
    p.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 4 });
  await move(0.5, 0.5);
  await p.mouse.down();
  await move(0.72, 0.36);
  await p.mouse.up();
  await flush();
  await currents.locator("summary").click();
  await currents
    .locator("[data-record]")
    .filter({ hasText: "state:" })
    .waitFor();
  const raw = await currents.locator("[data-record]").textContent();
  const s = JSON.parse(raw.slice(raw.indexOf("{")));
  r.recorded = s;
  assert.ok(
    Math.abs(s.px - 0.72) < 0.005 &&
      Math.abs(s.py - 0.36) < 0.005 &&
      s.time === 7.25 &&
      s.value === 1.6,
  );
  const end = host("passage");
  await focus(end);
  await flush();
  r.released = await diag(currents);
  assert.equal(r.released.pixels, 0);
  const t0 = await read(end);
  await p.evaluate(() => scrollBy(0, -170));
  await flush();
  const t1 = await read(end);
  const follow = end.getByRole("button", { name: "跟随滚动" });
  await follow.click();
  await flush();
  const t2 = await read(end);
  await p.evaluate(() => scrollBy(0, -90));
  await flush();
  const t3 = await read(end);
  r.scroll = { follow: [t0.time, t1.time], manual: [t2.time, t3.time] };
  assert.ok(
    t0.follow && t0.time !== t1.time && !t2.follow && t2.time === t3.time,
  );
  await focus(currents);
  assert.deepEqual(await read(currents), {
    ...s,
    playing: false,
    follow: false,
  });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await focus(host("mobius"));
  await flush();
  r.reducedMotionPaused = !(await read(host("mobius"))).playing;
  assert.ok(r.reducedMotionPaused);
  const original = caseById.get("case-currents");
  const c = structuredClone(original.declaration);
  c.id = "replay";
  c.data.state = s;
  c.data.autoplay = false;
  c.data.density = 0.64;
  c.data.palette[0] = "#a7ead2";
  c.data.layers.push({
    type: "curve",
    mode: "points",
    ink: 2,
    samples: 81,
    radius: 1.5,
    scale: 0.95,
    x: [
      "px",
      0.5,
      "-",
      1.91,
      "*",
      0.46,
      "/",
      "u",
      "tau",
      "*",
      "cos",
      0.2,
      "*",
      "+",
      0.95,
      "/",
    ],
    y: [
      0.5,
      "py",
      "-",
      0.46,
      "/",
      "u",
      "tau",
      "*",
      "sin",
      0.2,
      "*",
      "+",
      0.95,
      "/",
    ],
  });
  const title = "示踪线的第二次取景";
  const body = htmlPage(
    title,
    "<p>金色取样圈跟随指针。保持积分步幅不变，观察取样圈内流线的转向。时间已暂停，拖动后可继续播放。</p>" +
      markup("replay", c) +
      "<p>这是一幅合成速度场。圈心按视口比例定位，圈的半径为图面短边的 9.2%。</p>",
  );
  const reloaded = await publish(title, body);
  await p.setContent(reloaded);
  await focus(host("replay"));
  r.restored = await read(host("replay"));
  assert.deepEqual(r.restored, { ...s, playing: false, follow: false });
  r.roundTrip = { source: hash(body), sha256: hash(reloaded) };
  await fs.mkdir(base + "/replay", { recursive: true });
  await fs.writeFile(base + "/replay/source.html", body);
  await fs.writeFile(base + "/replay/work.html", reloaded);
  await p.evaluate(() => scrollTo(0, 0));
  await flush();
  await p.screenshot({ fullPage: true, path: base + "/replay/reader.png" });
  await ctx.close();
  const plain = await browser.newContext({
    offline: true,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const q = await plain.newPage();
  await q.setContent(html);
  r.noScript = {
    posters: await q.locator("[data-frame] svg:visible").count(),
    controls: await q.locator("[data-tools]:visible").count(),
    width: await q.evaluate(() => document.documentElement.scrollWidth),
  };
  assert.deepEqual(r.noScript, { posters: 9, controls: 0, width: 390 });
  await plain.close();
  const example = await fs.readFile(base + "/cases/case-bisect.html", "utf8");
  const bisect = await interactionCheck(example);
  r.bisect = {
    status: bisect.status,
    pixelsChanged: bisect.checks[0]?.pixelsChanged,
  };
  assert.equal(r.bisect.status, "passed");
  assert.ok(r.bisect.pixelsChanged);
  assert.deepEqual(r.errors, []);
  await fs.writeFile(
    base + "/playback.json",
    JSON.stringify(r, null, 2) + "\n",
  );
  console.log(r);
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
