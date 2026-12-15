import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir, cpus } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";
import JSZip from "jszip";
import { sceneMarkup, sceneRuntime } from "../server/render/scenes.js";
import { buildVNote, readVNote, vnoteCSP } from "../server/render/vnote.js";
import { hash } from "../server/core/utils.js";

const obj = Buffer.from(
  "v 0 0 0\nv 1 1 0\nv 0 1 1\nv 1 0 1\nf 1 2 3\nf 3 4 1\nf 1 2 4\nf 2 3 4",
);
const model = {
  name: "tip.obj",
  mime: "model/obj",
  reference: "assets/tip.obj",
  data: obj,
};
const input = {
  note: {
    id: "n-test",
    title: "向量与单关节运动",
    content: "# 仅在创作包中",
    instructions: "私有读写说明",
    format: "内部规范",
  },
  documentModel: { assets: ["assets/tip.obj"] },
  assets: [
    model,
    {
      reference: "assets/unused.json",
      name: "unused.json",
      mime: "application/json",
      data: Buffer.from('{"private":"private text"}'),
    },
  ],
};
const vector = {
  kind: "vector",
  x: 3,
  y: 4,
  drive: { duration: 4, x: [3], y: [4, "t", 2, "*", "-"] },
  paths: [
    {
      closed: true,
      points: [
        [0, 0],
        [["x"], 0],
        [["x"], ["y"]],
      ],
    },
  ],
  plot: {
    domain: [0, 360],
    x: ["magnitude", "u", "rad", "cos", "*"],
    y: ["magnitude", "u", "rad", "sin", "*"],
  },
};
const arm = {
  kind: "arm",
  angle: 35,
  length: 2,
  model: "assets/tip.obj",
  drive: { duration: 4, angle: [35, "t", 15, "*", "+"] },
};
const figures = [vector, arm].map((spec) =>
  sceneMarkup(spec, { interactive: true, assets: [model] }),
);
const html =
  '<!doctype html><html lang="zh-CN"><head><meta http-equiv="Content-Security-Policy" content="' +
  vnoteCSP +
  '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>main{max-width:644px;margin:auto}</style></head><body><main>' +
  figures.join("<hr>") +
  "</main><script>" +
  sceneRuntime +
  "</script></body></html>";
const cover = await sharp(Buffer.from(sceneMarkup(arm, { assets: [model] })))
  .png()
  .toBuffer();
const bytes = await buildVNote({ input, html, cover });
const pack = (zip) =>
  zip.generateAsync({ type: "nodebuffer", platform: "UNIX" });
async function mutate(change) {
  const zip = await JSZip.loadAsync(bytes);
  const manifest = JSON.parse(await zip.file("manifest.json").async("string"));
  await change(zip, manifest);
  zip.file("manifest.json", JSON.stringify(manifest));
  return pack(zip);
}

test("S07 local VNOTE compatibility package retains its original runtime", async (t) => {
  const fixture = await readFile("qa/v2/compatibility/runtime-1.0.0.vnote").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (fixture === null) return t.skip("Local VNOTE compatibility package was not supplied");

  const previous = await readVNote(fixture);
  assert.equal(previous.manifest.runtimeVersion, "1.0.0");
  assert.ok(previous.html.includes(sceneRuntime));
});

test("S07 authored paths and trajectories share static initial values", async () => {
  assert.equal((await readVNote(bytes)).manifest.runtimeVersion, "1.0.1");
  assert.match(
    sceneMarkup(vector),
    /data-geometry=""[^>]*M183.00 171.00L261.00 171.00L261.00 67.00Z/,
  );
  for (const patch of [
    { drive: { duration: 4, x: [0], y: [0] } },
    { drive: { duration: 4, x: ["host"], y: [4] } },
    { drive: { duration: 4, x: [3, "t", 10, "*", "+"], y: [4] } },
    {
      paths: [
        {
          tone: "<style>",
          points: [
            [0, 0],
            [1, 1],
          ],
        },
      ],
    },
    {
      paths: [
        {
          points: [
            [0, 0],
            [["x"], ["u"]],
          ],
        },
      ],
    },
    { paths: Array(13).fill(vector.paths[0]) },
  ])
    assert.throws(() => sceneMarkup({ ...vector, ...patch }), {
      code: "SCENE_INVALID",
    });
});

test("S07 2D/3D static geometry, model boundaries, VNOTE publication and authoring", async () => {
  const svg = sceneMarkup(vector);
  assert.match(svg, /\|v\| = 5.00/);
  assert.match(svg, /data-curve=.*?d="M313\.00 171\.00L/);
  for (const plot of [
    { ...vector.plot, domain: [0, 0] },
    { ...vector.plot, x: ["length"] },
    { ...vector.plot, y: ["u", "host"] },
    { ...vector.plot, y: [...Array(49).fill("x")] },
    { ...vector.plot, y: [1, 2] },
    { ...vector.plot, html: "<script>" },
  ])
    assert.throws(() => sceneMarkup({ ...vector, plot }), {
      code: "SCENE_INVALID",
    });
  assert.match(sceneMarkup(arm, { assets: [model] }), /data-object="tool"/);
  assert.equal((await sharp(cover).metadata()).width, 644);
  assert.throws(() => sceneMarkup({ ...vector, y: Infinity }), /必须/);
  assert.throws(() => sceneMarkup({ ...arm, angle: 121 }), /必须/);
  assert.throws(() => sceneMarkup(arm), /不存在/);
  assert.throws(
    () =>
      sceneMarkup(arm, {
        assets: [{ ...model, data: Buffer.from("mtllib other.mtl") }],
      }),
    /外部依赖/,
  );
  const { manifest, cover: preview } = await readVNote(bytes);
  assert.equal(manifest.formatVersion, 1);
  assert.deepEqual(manifest.capabilities, [
    "svg",
    "pointer",
    "orthographic-3d",
  ]);
  assert.deepEqual(cover, preview);
  assert.deepEqual(
    manifest.assets.map((a) => a.reference),
    ["assets/tip.obj"],
  );
  const archive = await JSZip.loadAsync(bytes);
  for (const entry of Object.values(archive.files))
    assert.doesNotMatch(
      await entry.async("string"),
      /私有读写说明|仅在创作包中|内部规范|private text/,
    );
  const source = await buildVNote({
    input,
    html,
    cover,
    packageKind: "authoring",
  });
  assert.equal((await readVNote(source)).manifest.packageKind, "authoring");
  const sourceZip = await JSZip.loadAsync(source);
  assert.equal(
    await sourceZip.file("sources/INSTRUCTIONS.md").async("string"),
    input.note.instructions,
  );
  assert.equal(
    await sourceZip.file("document/content.md").async("string"),
    input.note.content,
  );
  const basic = await buildVNote({
    input: { note: input.note },
    html: "<p>纯文档</p>",
    cover,
  });
  assert.equal(
    (await readVNote(basic)).manifest.files.some((f) =>
      f.path.startsWith("runtime/"),
    ),
    false,
  );
});

test("S07 checks component identity and references even if the file digest matches", async () => {
  const component = {
    id: "arm",
    component: "asset-scene",
    variant: "arm",
    dependencies: [model.reference],
  };
  for (const invalid of [
    { component: "unregistered" },
    { component: "pdf-page", variant: "journal" },
    { variant: "unknown" },
    { dependencies: ["assets/missing.obj"] },
    { dependencies: [model.reference, model.reference] },
  ]) {
    const archive = await mutate(async (zip, m) => {
      const document = JSON.parse(await zip.file(m.document).async("string"));
      document.components = [{ ...component, ...invalid }];
      const body = JSON.stringify(document);
      const file = m.files.find((f) => f.path === m.document);
      file.sha256 = hash(body);
      file.bytes = Buffer.byteLength(body);
      zip.file(m.document, body, { createFolders: false });
    });
    await assert.rejects(readVNote(archive), { code: "VNOTE_INVALID" });
  }
});

test("S07 broken manifests, forged archive entries and untrusted HTML are rejected", async () => {
  await assert.rejects(readVNote(Buffer.from("invalid")), /ZIP/);
  await assert.rejects(readVNote(bytes.subarray(0, bytes.length - 1)), /ZIP/);
  for (const change of [
    (z, m) => (m.network = "all"),
    (z, m) => (m.runtimeVersion = "1.1.0"),
    (z, m) => (m.formatVersion = 3),
    (z, m) => (m.files[0].sha256 = "0".repeat(64)),
    (z, m) => (m.assets[0].mediaType = "text/javascript"),
    (z, m) => z.remove(m.assets[0].path),
    (z) => z.file("../secret.txt", "bad", { createFolders: false }),
    (z) => z.file("link.txt", "bad", { unixPermissions: 0o120777 }),
    (z) => z.remove("runtime/scenes.js"),
    (z) => z.file("private.txt", "hidden"),
    (z, m) => {
      const f = m.files.find((f) => f.path === "runtime/scenes.js");
      const js = "alert(1)";
      f.bytes = js.length;
      f.sha256 = hash(js);
      z.file(f.path, js, { createFolders: false });
    },
  ])
    await assert.rejects(readVNote(await mutate(change)), {
      code: "VNOTE_INVALID",
    });
  for (const payload of [
    '<iframe src="about:blank"></iframe>',
    '<a href="https://example.invalid/">go</a>',
    '<img src="http://127.0.0.1/api">',
    '<meta http-equiv="refresh" content="0">',
    "<script>while(true){}</script>",
    '<svg onload="alert(1)"></svg>',
  ]) {
    await assert.rejects(
      readVNote(
        await mutate((z, m) => {
          const f = m.files.find((f) => f.path === "index.html");
          const changed = html.replace("</body>", payload + "</body>");
          f.bytes = Buffer.byteLength(changed);
          f.sha256 = hash(changed);
          z.file(f.path, changed);
        }),
      ),
      { code: "VNOTE_INVALID" },
    );
  }
  await assert.rejects(
    buildVNote({ input: { ...input, assets: [] }, html, cover }),
    /缺少/,
  );
});

const position = async (loc) => {
  const b = await loc.boundingBox();
  assert.ok(b?.width > 0);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const state = (loc) => loc.evaluate((el) => el.sceneController.snapshot());
async function drag(page, from, to, touch) {
  if (!touch) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  } else {
    const send = (type, pts) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
    await send("touchStart", [from]);
    for (let i = 1; i <= 12; i++)
      await send("touchMove", [
        {
          x: from.x + ((to.x - from.x) * i) / 12,
          y: from.y + ((to.y - from.y) * i) / 12,
        },
      ]);
    await send("touchEnd", []);
  }
}
async function interact(page, scope, touch) {
  const v = scope.locator("[data-vn-scene=vector]"),
    a = scope.locator("[data-vn-scene=arm]");
  assert.equal((await state(v)).magnitude, 5);
  const pathBefore = await v.locator("[data-geometry]").getAttribute("d");
  const start = await position(v.locator("[data-object=tip]"));
  const px = await v.locator("svg").evaluate((svg) => svg.getScreenCTM().a);
  await v.evaluate((el) => {
    window.events = [];
    el.sceneController.subscribe((s) => window.events.push(s));
  });
  await drag(
    page,
    start,
    { x: start.x - 52 * px, y: start.y + 26 * px },
    touch,
  );
  const after = await state(v);
  assert.notEqual(
    await v.locator("[data-geometry]").getAttribute("d"),
    pathBefore,
  );
  const curve = await v.locator("[data-curve]").getAttribute("d");
  const radius = (Number(curve.match(/^M([\d.]+)/)[1]) - 183) / 26;
  assert.ok(
    Math.abs(radius - after.magnitude) < 0.001,
    "重绘圆半径应与向量长度一致",
  );
  assert.ok(
    Math.abs(after.x - 1) < 0.09 && Math.abs(after.y - 3) < 0.09,
    JSON.stringify(after),
  );
  assert.ok(Math.abs(after.magnitude - Math.hypot(after.x, after.y)) < 1e-9);
  assert.ok((await v.evaluate(() => window.events.length)) >= 2);
  assert.match(
    await v.locator("output").textContent(),
    new RegExp(after.magnitude.toFixed(2)),
  );
  await v.locator("[data-stage]").press("ArrowRight");
  assert.equal((await state(v)).x, after.x + 0.25);
  await v.locator("[data-reset]").click();
  assert.equal((await state(v)).magnitude, 5);
  await v.locator("[data-clock]").press("End");
  assert.equal((await state(v)).y, -4);
  await v.locator("[data-reset]").click();
  await a.scrollIntoViewIfNeeded();
  const box = await a.locator("svg").boundingBox(),
    k = await a.locator("svg").evaluate((svg) => svg.getScreenCTM().a);
  const camera = { x: box.x + 30 * k, y: box.y + 46 * k };
  const orig = await state(a);
  assert.equal(orig.angle, 35);
  await drag(
    page,
    camera,
    { x: camera.x + 50 * k, y: camera.y + 20 * k },
    touch,
  );
  const turned = await state(a);
  assert.notEqual(turned.yaw, orig.yaw);
  assert.notEqual(turned.pitch, orig.pitch);
  assert.equal(orig.angle, turned.angle);
  const tip = await position(a.locator("[data-object=tip]"));
  await drag(page, tip, { x: tip.x + 25 * k, y: tip.y + 60 * k }, touch);
  const moved = await state(a);
  assert.equal(moved.selected, "tip");
  assert.ok(Math.abs(moved.angle - orig.angle) > 10);
  assert.ok(
    Math.abs(moved.x - 2 * Math.cos((moved.angle * Math.PI) / 180)) < 1e-9,
  );
  assert.ok(
    Math.abs(moved.y - 2 * Math.sin((moved.angle * Math.PI) / 180)) < 1e-9,
  );
  assert.ok(Math.abs(Math.hypot(moved.x, moved.y) - 2) < 1e-9);
  await a.locator("[data-reset]").click();
  assert.deepEqual(await state(a), orig);
  const arm = await a.locator("[data-object=arm]").last();
  const p = await position(arm);
  await drag(page, p, { x: p.x, y: p.y - 25 * k }, touch);
  assert.equal((await state(a)).selected, "arm");
  assert.notEqual((await state(a)).angle, orig.angle);
  await a.locator("[data-play]").click();
  await page.waitForTimeout(120);
  const playing = await state(a);
  assert.equal(playing.playing, true);
  await a.locator("[data-play]").click();
  const paused = await state(a);
  assert.ok(Math.abs(paused.angle - 35 - 15 * paused.time) < 1e-8);
  assert.ok(paused.time > 0);
  await page.waitForTimeout(80);
  assert.equal((await state(a)).angle, paused.angle);
  await a.locator("[data-reset]").click();
  assert.equal(
    await scope
      .locator("html")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
    0,
  );
  return { vector: after, arm: moved };
}

test(
  "S07 sealed VNOTE, disconnected file://, keyboard, mouse and real Chromium touch input",
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || "/usr/bin/google-chrome",
      args: ["--no-sandbox"],
    });
    const location = await mkdtemp(join(tmpdir(), "vn-s07-"));
    const file = join(location, "document.vnote"),
      standalone = join(location, "index.html");
    await writeFile(file, bytes);
    const doc = await readVNote(await readFile(file));
    const zip = await JSZip.loadAsync(bytes);
    await writeFile(
      standalone,
      await zip.file("index.html").async("nodebuffer"),
    );
    const issues = [],
      results = {};
    try {
      for (const mobile of [false, true]) {
        const ctx = await browser.newContext({
          viewport: mobile
            ? { width: 390, height: 860 }
            : { width: 1024, height: 1180 },
          hasTouch: mobile,
          isMobile: mobile,
          offline: true,
          serviceWorkers: "block",
        });
        const page = await ctx.newPage();
        page.on("pageerror", (e) => issues.push(e.message));
        page.on("console", (e) => {
          if (e.type() === "error") issues.push(e.text());
        });
        page.on("request", (r) => {
          if (/^https?:/i.test(r.url())) issues.push(r.url());
        });
        const cdp = mobile ? await ctx.newCDPSession(page) : undefined;
        await page.goto(pathToFileURL(standalone).href);
        results[mobile ? "touch" : "mouse"] = await interact(page, page, cdp);
        if (!mobile) {
          results.metrics = {};
          for (const kind of ["vector", "arm"]) {
            const host = page.locator('[data-vn-scene="' + kind + '"]');
            await host.scrollIntoViewIfNeeded();
            results.metrics[kind] = await host.evaluate(async (host, kind) => {
              const samples = [],
                latency = [];
              for (let i = 0; i < 60; i++) {
                const before = performance.now();
                host.sceneController.update(
                  kind === "arm"
                    ? { angle: i }
                    : { x: 4 * Math.cos(i * 0.1), y: 4 * Math.sin(i * 0.1) },
                );
                const t = await new Promise(requestAnimationFrame);
                latency.push(performance.now() - before);
                samples.push(t);
              }
              latency.sort((a, b) => a - b);
              host.sceneController.reset();
              const eventTimes = [];
              host.querySelector("[data-stage]").addEventListener(
                "pointermove",
                (e) => {
                  if (!(e.buttons & 1)) return;
                  const t = performance.now();
                  requestAnimationFrame(() =>
                    eventTimes.push(performance.now() - t),
                  );
                },
                true,
              );
              host.eventTimes = eventTimes;
              return {
                frames: samples.length,
                fps: 59000 / (samples[59] - samples[0]),
                updateToNextRafP95: latency[56],
              };
            }, kind);
            const at = await position(host.locator("[data-object=tip]"));
            await drag(page, at, { x: at.x - 42, y: at.y + 65 }, false);
            const times = await host.evaluate(async (el) => {
              await new Promise(requestAnimationFrame);
              return el.eventTimes.sort((a, b) => a - b);
            });
            assert.ok(times.length > 1);
            results.metrics[kind].inputEvents = times.length;
            results.metrics[kind].pointerToNextRafP95 =
              times[Math.ceil(times.length * 0.95) - 1];
            await host.locator("[data-reset]").click();
          }
          await page.screenshot({ path: join(location, "desktop.png") });
        }
        await page.goto("about:blank");
        await page.setContent(
          '<style>body{margin:0}</style><iframe style="display:block;width:100%;height:100vh;border:0" sandbox="allow-scripts"></iframe>',
        );
        await page
          .locator("iframe")
          .evaluate((frame, src) => (frame.srcdoc = src), doc.html);
        const reader = page.frameLocator("iframe");
        await reader.locator("[data-stage]").first().waitFor();
        await interact(page, reader, cdp);
        if (mobile)
          await page.screenshot({ path: join(location, "mobile.png") });
        await ctx.close();
      }
      const record = {
        browser: browser.version(),
        cpu: cpus()[0].model,
        platform: process.platform,
        models: { vector: "One endpoint", arm: "One link, 4-face OBJ" },
        results,
        issues,
      };
      await mkdir("qa/v2", { recursive: true });
      await writeFile("qa/v2/input.json", JSON.stringify(record, null, 2));
      console.log(JSON.stringify(record.results.metrics));
      assert.deepEqual(issues, []);
    } finally {
      await browser.close();
    }
  },
);
