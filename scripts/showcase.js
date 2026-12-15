import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { isDeepStrictEqual, promisify } from "node:util";
import sharp from "sharp";
import JSZip from "jszip";
import { Store } from "../server/core/store.js";
import {
  exportPackage,
  readPackage,
  rewriteAssetReferences,
} from "../server/core/packages.js";
import { closeBrowser, getBrowser } from "../server/render/browser.js";
import { createApp } from "../server/app.js";
import { engineInfo } from "../server/render/index.js";
import { publicationFigure } from "../shared/motion-figure.js";
import { hash } from "../server/core/utils.js";
import { paperPages, isFixedPaper } from "../server/render/paper-layout.js";

const root = "examples/research-studio",
  output = "qa/showcase",
  specs = JSON.parse(
    await fs.readFile(path.join(root, "manifest.json"), "utf8"),
  ),
  mode = process.argv[2],
  local = mode === "--install" || mode === "--revise",
  selected = mode?.startsWith("--only=") ? mode.slice(7).split(",") : null,
  edition = selected
    ? specs.notes.filter((note) => selected.includes(note.id))
    : specs.notes,
  exec = promisify(execFile);
if (
  process.argv.length > 3 ||
  (mode && !local && edition.length !== selected?.length)
)
  throw new Error(
    "Usage: node scripts/showcase.js [--install|--revise|--only=note-id,...]",
  );
await fs.mkdir(output, { recursive: true });
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-showcase-"));

// Transcribed from the cited primary sources. Check each row in the exported PDF.
const publishedRows = {
  "rdt-reference": [
    ["RDT (regress)", "12.5", "50", "12.5"],
    ["RDT (small)", "37.5", "62.5", "25"],
    ["RDT (scratch)", "0", "25", "62.5"],
    ["RDT (ours)", "50", "62.5", "100"],
  ],
  "pi0-reference": [
    ["image encoders", "14"],
    ["observation forward pass", "32"],
    ["x10 action forward pass (flow)", "27"],
    ["network latency (if off-board)", "13"],
    ["total on-board inference", "73"],
    ["total off-board inference", "86"],
  ],
  "nerf-paper": [
    ["Diffuse Synthetic 360°", "40.15", "0.991", "0.023"],
    ["Realistic Synthetic 360°", "31.01", "0.947", "0.081"],
    ["Real Forward-Facing", "26.50", "0.811", "0.250"],
  ],
  "depth-paper": [
    ["KITTI", "0.127", "0.076"],
    ["KITTI", "0.850", "0.947"],
    ["NYUv2", "0.048", "0.043"],
    ["NYUv2", "0.980", "0.981"],
    ["Sintel", "0.587", "0.458"],
    ["Sintel", "0.699", "0.760"],
    ["DDAD", "0.251", "0.230"],
    ["DDAD", "0.766", "0.789"],
    ["ETH3D", "0.139", "0.127"],
    ["ETH3D", "0.867", "0.882"],
    ["DIODE", "0.075", "0.066"],
    ["DIODE", "0.942", "0.952"],
    ["NYUv2", "0.056", "0.984", "Table 3"],
    ["KITTI", "0.046", "0.982", "Table 4"],
  ],
};
const chartValues = {
  "nerf-deck": [40.15, 31.01, 26.5],
  "attention-deck": [28.4, 41.8],
  "robotics-briefing": [50, 62.5, 100, 0, 25, 62.5, 14, 32, 27, 13],
};

async function prepareProject(source) {
  const project = await source.createProject({
      name: specs.name,
      description: specs.description,
      instructions: specs.instructions,
    }),
    code = await fs.readFile(path.join(root, "image-lab.js"), "utf8"),
    { ImageLab } = vm.runInNewContext(code + "\n;({ImageLab})");
  const width = 950,
    height = 400;
  const rendered = ImageLab.render(width, height, Math.PI / 10);
  const image = ImageLab.combine(
    width,
    height,
    rendered.rgb,
    rendered.depth,
    "split",
    0.54,
  );
  await source.uploadAsset(project.id, "image-lab.js", Buffer.from(code));
  await source.uploadAsset(
    project.id,
    "render-plate.png",
    await sharp(Buffer.from(image), { raw: { width, height, channels: 4 } })
      .png()
      .toBuffer(),
  );
  const tiles = [],
    raw = { width: 195, height: 123, channels: 4 };
  for (const [index, angle] of [
    -0.95, -0.6, -0.28, 0.25, 0.62, 1.03,
  ].entries()) {
    const view = ImageLab.render(raw.width, raw.height, angle);
    for (const [row, image] of [view.rgb, view.depth].entries())
      tiles.push({
        input: Buffer.from(image),
        raw,
        left: index * 200,
        top: row * 128,
      });
  }
  await source.uploadAsset(
    project.id,
    "depth-plate.png",
    await sharp({
      create: { width: 1195, height: 251, channels: 4, background: "#e8ebec" },
    })
      .composite(tiles)
      .png()
      .toBuffer(),
  );
  const installedAssets = new Set(
    source.listAssets(project.id).map((asset) => asset.name),
  );
  for (const note of edition) {
    const template = source.template(note.templateId);
    let content = await fs.readFile(path.join(root, note.source), "utf8");
    const authoredAssets = isFixedPaper(content)
      ? paperPages(content).flatMap((page) =>
          page.artwork.map(([ref]) => ref.slice("assets/".length)),
        )
      : note.assets;
    for (const filename of authoredAssets) {
      if (installedAssets.has(filename)) continue;
      const bytes = await fs.readFile(path.join(root, "figures", filename));
      await source.uploadAsset(project.id, filename, bytes);
      installedAssets.add(filename);
    }
    for (const asset of [
      ...note.models.map((id) => `motion-${id}.svg`),
      ...authoredAssets,
    ])
      assert.ok(
        content.includes(`assets/${asset}`),
        `${note.id}: missing asset reference ${asset}`,
      );
    for (const model of note.models) {
      const file = `motion-${model}-${note.id}.svg`;
      const svg = publicationFigure(model, 1.6, { theme: note.layout });
      await source.uploadAsset(project.id, file, Buffer.from(svg));
      content = rewriteAssetReferences(
        content,
        new Map([[`motion-${model}.svg`, file]]),
      );
    }
    await source.createNote(project.id, {
      title: note.title,
      templateId: template.id,
      content,
      instructions: specs.instructions,
      renderConfig: {
        ...template.renderConfig,
        ...note.layout,
        ...(template.type === "pdf"
          ? { numbering: { figures: false, tables: false } }
          : {}),
      },
    });
  }
  return exportPackage(source, "project", project.id);
}

async function openWorkspace(url) {
  const landing = await fetch(url),
    cookie = landing.headers.getSetCookie()[0]?.split(";")[0];
  await landing.text();
  assert.match(cookie, /^vn_session=/);
  return async function request(route, options = {}) {
    const { method = "GET", body, type = "application/json" } = options;
    const response = await fetch(url + route, {
      method,
      headers: { cookie, ...(body ? { "Content-Type": type } : {}) },
      body: body && (type === "application/json" ? JSON.stringify(body) : body),
      signal: AbortSignal.timeout(125000),
    });
    if (!response.ok)
      throw new Error(
        `${method} ${route}: ${response.status} ${await response.text()}`,
      );
    return response;
  };
}

async function reviseProject(request, project, pack) {
  const installed = JSON.parse(
    await fs.readFile(path.join(output, "installed.json"), "utf8"),
  );
  assert.equal(
    installed.project.id,
    project.id,
    "Expected the installed showcase",
  );
  const { payload, files } = await readPackage(pack.bytes);
  const assetsRoute = `/api/projects/${project.id}/assets`;
  const assets = new Map(
    (await (await request(assetsRoute)).json()).map((a) => [
      a.name.toLowerCase(),
      a,
    ]),
  );
  const mapping = new Map();
  const imports = payload.assets.map((asset) => {
    const current = assets.get(asset.name.toLowerCase());
    let name = asset.name;
    if (current && current.sha256 !== asset.sha256) {
      const ext = path.extname(name);
      name = `${path.basename(name, ext)}-${asset.sha256.slice(0, 10)}${ext}`;
    }
    const existing = assets.get(name.toLowerCase());
    if (existing) {
      assert.equal(existing.sha256, asset.sha256, `Asset collision: ${name}`);
      name = existing.name;
    }
    if (name !== asset.name) mapping.set(asset.name, name);
    return { name, existing, asset };
  });
  const changes = [];
  const notesRoute = `/api/projects/${project.id}/notes`;
  const existingNotes = new Map(
    (await (await request(notesRoute)).json()).map((note) => [
      note.title,
      note,
    ]),
  );
  for (const note of payload.notes) {
    const record = installed.notes.find((n) => n.title === note.title);
    const patch = {
      content: rewriteAssetReferences(note.content, mapping),
      instructions: rewriteAssetReferences(note.instructions, mapping),
      format: rewriteAssetReferences(note.format, mapping),
      renderConfig: note.renderConfig,
    };
    const current = existingNotes.get(note.title);
    if (!record && !current) {
      changes.push({
        route: notesRoute,
        method: "POST",
        patch: {
          ...patch,
          title: note.title,
          type: note.type,
          templateId: note.provenance?.templateId || undefined,
        },
      });
      continue;
    }
    assert.ok(current, `Missing installation record: ${note.title}`);
    if (record) assert.equal(current.id, record.noteId);
    assert.equal(current.type, note.type);
    if (
      Object.keys(patch).every((key) =>
        isDeepStrictEqual(patch[key], current[key]),
      )
    )
      continue;
    assert.ok(record, `Preserving an unrelated document: ${current.title}`);
    assert.equal(
      current.revision,
      record.revision,
      `Preserving edited document: ${current.title}`,
    );
    changes.push({
      route: `${notesRoute}/${current.id}`,
      method: "PATCH",
      patch: { ...patch, expectedRevision: current.revision },
    });
  }
  for (const { name, existing, asset } of imports)
    if (!existing)
      await request(assetsRoute + "?name=" + encodeURIComponent(name), {
        method: "POST",
        type: "application/octet-stream",
        body: files.get(asset.file),
      });
  for (const { route, method, patch } of changes)
    await request(route, { method, body: patch });
}

async function verifyWeb(file, note, dir) {
  const browser = await getBrowser(),
    page = await browser.newPage({ viewport: { width: 1312, height: 1000 } });
  try {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto("file://" + path.resolve(file));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await window.__VIBENOTES_READY__;
    });
    if (note.id === "robotics-board") {
      assert.match(
        await page.locator("#delta").textContent(),
        /37\.5 个百分点/,
      );
      await page.locator("#baseline").selectOption("small");
      assert.match(
        await page.locator("#delta").textContent(),
        /相差 0 个百分点/,
      );
      await page.locator("#frequency").selectOption("50");
      assert.equal(await page.locator("#period").textContent(), "0.5 s");
      await page.locator("#offboard").check();
      assert.equal(await page.locator("#latency").textContent(), "86 ms");
    } else if (note.id === "learning-atlas") {
      const lab = (id) => page.locator('[data-expression="lab-' + id + '"]');
      const threshold = lab("threshold");
      assert.equal(
        await threshold.locator('[data-count="tp"]').textContent(),
        "3",
      );
      await threshold.getByRole("slider").fill("0.60");
      assert.equal(
        await threshold.locator('[data-count="tp"]').textContent(),
        "5",
      );
      const optimizers = lab("optimizers");
      const before = await optimizers
        .locator("svg polyline")
        .first()
        .getAttribute("points");
      await optimizers.getByRole("slider").fill("18");
      assert.notEqual(
        await optimizers.locator("svg polyline").first().getAttribute("points"),
        before,
      );
      const normalization = lab("normalization");
      await normalization.getByRole("combobox").selectOption("rms");
      assert.match(
        await normalization.locator(".lab-status").textContent(),
        /RMS/,
      );
      const schedule = lab("scheduling");
      assert.match(
        await schedule.locator(".lab-status").textContent(),
        /静态批利用率 68%，连续批 94%/,
      );
      await schedule.getByRole("slider").fill("5");
      assert.match(
        await schedule.locator("figcaption").last().textContent(),
        /第 5 步后/,
      );
    } else {
      const isOptics = note.id === "optics-web";
      const model = isOptics ? "#volume-model" : "#optimizer-model";
      const animation = page.locator(model);
      await animation.locator("svg").waitFor();
      const slider = animation.getByRole("slider");
      const first = await animation.locator("svg").innerHTML();
      if (isOptics) {
        assert.match(first, /采样 9\/18.*累计权重 0\.712/);
        await slider.fill("1.60");
        assert.match(
          await animation.locator("svg").textContent(),
          /T = 0\.177/,
        );
      } else {
        const attention = page.locator("#attention-model");
        const attentionChart = attention.locator("svg");
        assert.match(await attentionChart.textContent(), /加权值 0\.584/);
        assert.match(await attentionChart.textContent(), /查询「表面」/);
        await attention.getByRole("slider").fill("0.35");
        assert.match(await attentionChart.textContent(), /加权值 0\.714/);
        assert.match(await attentionChart.textContent(), /查询「表面」/);
      }
      await slider.fill(await slider.getAttribute("max"));
      assert.notEqual(await animation.locator("svg").innerHTML(), first);
      await animation
        .getByRole("button", { name: "复位", exact: true })
        .click();
      await animation
        .getByRole("button", { name: "播放", exact: true })
        .click();
      await page.waitForFunction(
        (id) => Number(document.querySelector(id).dataset.time) > 0.28,
        model,
      );
      await animation
        .getByRole("button", { name: "暂停", exact: true })
        .click();
      if (isOptics) {
        const canvas = page.locator("#scene");
        const before = await canvas.evaluate((node) => node.toDataURL());
        await page.getByRole("button", { name: "深度", exact: true }).click();
        await page.waitForFunction(
          (value) => document.querySelector("#scene").toDataURL() !== value,
          before,
        );
        await canvas.press("Enter");
        await page.waitForFunction(() =>
          document.querySelector("#measure").value.includes("场景单位"),
        );
        const fixedDepth = await canvas.evaluate((node) => node.toDataURL());
        await page.locator("#appearance").fill("55");
        assert.equal(
          await page.locator("#apparent-angle").textContent(),
          "55°",
        );
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        assert.equal(
          await canvas.evaluate((node) => node.toDataURL()),
          fixedDepth,
        );
        await page.getByRole("button", { name: "彩色", exact: true }).click();
        await page.waitForFunction(
          (value) => document.querySelector("#scene").toDataURL() !== value,
          fixedDepth,
        );
        const changedAppearance = await canvas.evaluate((node) =>
          node.toDataURL(),
        );
        await page.locator("#appearance").fill("0");
        await page.waitForFunction(
          (value) => document.querySelector("#scene").toDataURL() !== value,
          changedAppearance,
        );
        await page.getByRole("button", { name: "对照", exact: true }).click();
        const old = await canvas.evaluate((node) => node.toDataURL());
        await page.locator("#yaw").fill("-31");
        await page.waitForFunction(
          (value) => document.querySelector("#scene").toDataURL() !== value,
          old,
        );
        await page.locator("#yaw").fill("18");
      } else {
        const oldTrajectory = await animation.locator("svg").innerHTML();
        const oldTime = await slider.inputValue();
        await page.locator("#step-size").fill("0.145");
        assert.notEqual(
          await animation.locator("svg").innerHTML(),
          oldTrajectory,
        );
        assert.equal(await slider.inputValue(), oldTime);
      }
    }
    await page.reload();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await window.__VIBENOTES_READY__;
      window.scrollTo({ top: 0, behavior: "instant" });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    await page.screenshot({ path: path.join(dir, "overview.png") });
    const sections = page.locator("[data-vn-page]");
    assert.equal(await sections.count(), note.pages);
    assert.ok(
      (
        await sections.evaluateAll((nodes) =>
          nodes.map((node) => node.innerText.trim().length),
        )
      ).every((length) => length >= 100),
      `${note.id} must have substantive content in each chapter`,
    );
    for (let i = 0; i < (await sections.count()); i++)
      await sections
        .nth(i)
        .screenshot({ path: path.join(dir, `section-${i + 1}.png`) });
    await page.setViewportSize({ width: 390, height: 820 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2,
      ),
    );
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
async function contactSheet(dir, type, count) {
  const width = 325,
    height = { pdf: 455, pptx: 190, html: 236 }[type];
  const files = (await fs.readdir(dir))
    .filter((f) => /^(?:page|section)-[0-9]+\.png$/.test(f))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  assert.equal(files.length, count);
  const columns = Math.min(3, count);
  const tiles = await Promise.all(
    files.map(async (file, i) => ({
      input: await sharp(path.join(dir, file))
        .resize(width, height, {
          fit: "contain",
          position: "north",
          background: "#eee",
        })
        .png()
        .toBuffer(),
      left: (i % columns) * (width + 6),
      top: Math.floor(i / columns) * (height + 6),
    })),
  );
  await sharp({
    create: {
      width: columns * (width + 6) - 6,
      height: Math.ceil(count / columns) * (height + 6) - 6,
      channels: 3,
      background: "#e5e5e5",
    },
  })
    .composite(tiles)
    .png()
    .toFile(path.join(dir, "contact.png"));
}
async function renderProject(request, url, project, verify) {
  const notes = await (
      await request(`/api/projects/${project.id}/notes`)
    ).json(),
    results = [];
  for (const note of edition) {
    const doc = notes.find((n) => n.title === note.title);
    assert.ok(doc, `Project is missing ${note.title}`);
    const base = `/api/projects/${project.id}/notes/${doc.id}`;
    const exports = await (
      await request(base + `/exports?revision=${doc.revision}`)
    ).json();
    const existing =
      exports.find(
        (e) =>
          e.previewStatus === "ready" &&
          e.engine?.sourceHash === engineInfo.sourceHash,
      ) ||
      (local &&
        exports.find(
          (e) => e.previewStatus === "ready" && e.pages === note.pages,
        ));
    const started = performance.now();
    const rendered =
      existing ||
      (await (
        await request(base + "/render", {
          method: "POST",
          body: { expectedRevision: doc.revision },
        })
      ).json());
    const renderMs = existing
      ? undefined
      : Math.round(performance.now() - started);
    if (!existing)
      assert.equal(rendered.engine.sourceHash, engineInfo.sourceHash);
    assert.equal(rendered.previewStatus, "ready");
    assert.equal(rendered.revision, doc.revision);
    assert.equal(
      rendered.pages,
      note.pages,
      `${note.id}: unexpected pagination`,
    );
    const details = {
      id: note.id,
      noteId: doc.id,
      title: doc.title,
      type: doc.type,
      pages: rendered.pages,
      revision: rendered.revision,
      sha256: rendered.sha256,
      exportId: rendered.id,
      engine: rendered.engine.sourceHash,
      renderMs,
      url: `${url}/?project=${project.id}&note=${doc.id}&export=${rendered.id}`,
    };
    const bytes = Buffer.from(
      await (await request(rendered.url)).arrayBuffer(),
    );
    assert.equal(hash(bytes), rendered.sha256);
    if (verify) {
      const dir = path.join(output, note.id);
      await fs.mkdir(dir, { recursive: true });
      for (const name of await fs.readdir(dir))
        if (/^(page|section)-\d+\.png$/.test(name))
          await fs.rm(path.join(dir, name));
      const file = path.join(dir, "document." + doc.type);
      await fs.writeFile(file, bytes);
      if (doc.type === "html") await verifyWeb(file, note, dir);
      else {
        const preview =
          doc.type === "pdf" ? file : path.join(dir, "slides.pdf");
        if (doc.type === "pptx") {
          const native = await JSZip.loadAsync(bytes);
          const charts = native.file(/^ppt\/charts\/chart\d+\.xml$/);
          assert.equal(charts.length, note.id === "robotics-briefing" ? 2 : 1);
          const chart = (
            await Promise.all(charts.map((entry) => entry.async("string")))
          ).join("\n");
          const values = [
            ...chart.matchAll(/<c:numCache>(.*?)<\/c:numCache>/gs),
          ]
            .flatMap((cache) => [...cache[1].matchAll(/<c:v>([^<]+)<\/c:v>/g)])
            .map((value) => Number(value[1]));
          assert.deepEqual(values, chartValues[note.id]);
          details.sourceNumbersVerified = values.length;
          assert.ok(
            Object.keys(native.files).some((name) =>
              /^ppt\/embeddings\/.*\.xlsx$/.test(name),
            ),
          );
          assert.ok(
            await native
              .file("ppt/notesSlides/notesSlide1.xml")
              ?.async("string"),
          );
          await fs.writeFile(
            preview,
            Buffer.from(
              await (await request(rendered.previewUrl)).arrayBuffer(),
            ),
          );
        }
        await exec("/usr/bin/pdftoppm", [
          "-scale-to",
          "1200",
          "-png",
          preview,
          path.join(dir, "page"),
        ]);
        const { stdout } = await exec("/usr/bin/pdftotext", [
          "-layout",
          preview,
          "-",
        ]);
        assert.ok(stdout.trim().length > 250);
        const pages = stdout.split("\f").slice(0, -1);
        assert.equal(pages.length, rendered.pages);
        pages.forEach((page, i) =>
          assert.ok(
            page.trim().length >= 85,
            `${note.id} page ${i + 1} is missing body content`,
          ),
        );
        if (doc.type === "pdf" && isFixedPaper(doc.content)) {
          const source = paperPages(doc.content);
          const info = (await exec("/usr/bin/pdfinfo", [preview])).stdout;
          assert.match(info, /Page size:\s+612 x 792 pts \(letter\)/);
          assert.equal(pages.length, source.length);
          details.editableCharacters = source.reduce(
            (total, page) =>
              total + page.text.reduce((sum, [text]) => sum + text.length, 0),
            0,
          );
          details.paperSize = source[0].size;
        } else if (doc.type === "pdf") {
          const raw =
            note.id === "pi0-reference"
              ? (await exec("/usr/bin/pdftotext", ["-raw", preview, "-"]))
                  .stdout
              : "";
          const lines = (stdout + "\n" + raw)
            .split("\n")
            .map((line) => line.replace(/\s+/g, " "));
          let count = 0;
          for (const row of publishedRows[note.id]) {
            assert.ok(
              lines.some((line) => line.includes(row.join(" "))),
              `Paper data mismatch: ${row.join(" / ")}`,
            );
            count += row
              .slice(1)
              .filter((item) =>
                (["rdt-reference", "pi0-reference"].includes(note.id)
                  ? /^\d+(\.\d+)?$/
                  : /^\d+\.\d+$/
                ).test(item),
              ).length;
          }
          if (note.id === "nerf-paper") {
            for (const row of [
              "位置编码 28.77 2.24",
              "方向依赖 27.66 3.35",
              "分层采样 30.06 0.95",
            ])
              assert.ok(
                lines.some((line) => line.includes(row)),
                `Ablation table mismatch: ${row}`,
              );
            assert.ok(stdout.includes("31.01 dB"));
            count += 4;
          }
          details.sourceNumbersVerified = count;
        }
      }
      await contactSheet(dir, doc.type, note.pages);
    }
    console.log(note.id, "ready", rendered.pages, rendered.id);
    results.push(details);
  }
  return {
    project: {
      id: project.id,
      name: project.name,
      url: `${url}/?project=${project.id}`,
    },
    notes: results,
  };
}
let running, server;
try {
  const source = await new Store(path.join(temp, "source")).init();
  let pack;
  try {
    pack = await prepareProject(source);
  } finally {
    await source.close();
  }
  let url = "http://127.0.0.1:4173";
  if (!local) {
    running = await createApp({ dataDir: path.join(temp, "review") });
    server = await new Promise((resolve) => {
      const listener = running.app.listen(0, "127.0.0.1", () =>
        resolve(listener),
      );
    });
    url = "http://127.0.0.1:" + server.address().port;
  }
  const request = await openWorkspace(url),
    projects = await (await request("/api/projects")).json();
  const prior =
    mode === "--revise" &&
    JSON.parse(await fs.readFile(path.join(output, "installed.json"), "utf8"));
  let project = projects.find(
    (p) => p.name === specs.name && (!prior || p.id === prior.project.id),
  );
  if (prior) assert.ok(project, "Expected the published showcase workspace");
  if (project && mode === "--revise") {
    await reviseProject(request, project, pack);
    if (
      project.description ===
      "两份论文排版复现、两套研究演讲和两份离线交互图谱。正文与视觉为 VibeNotes 原创重建，论文结果与教学模型分别标注。"
    )
      project = await (
        await request(`/api/projects/${project.id}`, {
          method: "PATCH",
          body: {
            expectedRevision: project.revision,
            description: specs.description,
          },
        })
      ).json();
  } else if (!project) {
    const options = {
        method: "POST",
        body: pack.bytes,
        type: "application/zip",
      },
      inspected = await (
        await request("/api/packages/inspect", options)
      ).json();
    assert.equal(inspected.notes.length, edition.length);
    project = (
      await (
        await request(
          "/api/packages/import?sha256=" + inspected.sha256,
          options,
        )
      ).json()
    ).project;
  }
  const result = await renderProject(request, url, project, !local);
  if (local) {
    const assets = await (
      await request(`/api/projects/${project.id}/assets`)
    ).json();
    result.activeAssets = assets.length;
  }
  await fs.writeFile(
    path.join(
      output,
      local ? "installed.json" : selected ? "focused.json" : "verified.json",
    ),
    JSON.stringify(result, null, 2) + "\n",
  );
  if (!local && !selected)
    await fs.writeFile(path.join(output, "research-studio.zip"), pack.bytes);
} finally {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await closeBrowser();
  await running?.store.close();
  await fs.rm(temp, { recursive: true, force: true });
}
