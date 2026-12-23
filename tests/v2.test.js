import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import JSZip from "jszip";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { harness } from "./harness.js";
import { getBrowser } from "../server/render/browser.js";
import { prepareInput } from "../server/render/pipeline.js";
import { resolveDesign } from "../server/render/design.js";
import { validate } from "../server/render/index.js";
import { componentManifests } from "../server/render/content.js";
import { readVNote } from "../server/render/vnote.js";
import { hash } from "../server/core/utils.js";
import { restoreBackup } from "../server/core/backup.js";
import { Store } from "../server/core/store.js";

const out = "qa/v2",
  fence = (spec) => "\n\n```component\n" + spec + "\n```\n\n";
const vector = fence(
  "component: asset-scene\nid: speed\ncaption: 向量长度\ndata: {kind: vector, x: 3, y: 4, measure: {symbol: q, program: [x, y, hypot, 2, ^]}}",
);
const bar = fence(
  "component: chart-line\nid: bars\nvariant: bar\ncaption: 端点距离\ndata: {labels: [A, B], values: [2, 5], unit: m, source: 教学算例}",
);
const table = fence(
  "component: text-table\nid: measures\nvariant: compact\ncaption: 测量记录\ndata: {headers: [对象, 长度], rows: [[A, 2], [B, 5]]}",
);
let h, p;
test.before(async () => {
  await fs.mkdir(out, { recursive: true });
  h = await harness();
  p = await h.store.createProject({ name: "V2 契约验收" });
});
test.after(async () => h?.close());

const basic = (content, type = "pdf") => ({
  note: {
    title: "测试",
    content,
    type,
    renderConfig: { designVersion: "2.0.0", mode: "standard" },
  },
  project: { name: p.name },
  assets: [],
});
const file = (receipt, filename) =>
  path.join(h.dir, "exports", receipt.id, filename);
const render = (n) =>
  h.renderer.render(p.id, n.id, { expectedRevision: n.revision });
const create = (opts) => h.store.createNote(p.id, opts);
const save = (n, patch) =>
  h.store.updateNote(p.id, n.id, { expectedRevision: n.revision, ...patch });
async function request(url, options = {}) {
  const r = await fetch(h.url + url, {
    ...options,
    headers: {
      authorization: "Bearer " + h.store.adminToken,
      ...options.headers,
    },
  });
  if (!r.ok) throw Error(await r.text());
  return r;
}

test("S01 singular title, source locations, identifiers, schema and references", async () => {
  const content =
    "---\ntitle: 观测\nversion: '1.0'\n---\n# 观测\n\n## 数据\n\n参见 [](#bars)。[^m]\n" +
    bar +
    table +
    "[^m]: 教学演示。";
  const result = await validate(basic(content), { deep: true });
  assert.ok(result.valid, JSON.stringify(result.diagnostics));
  const { nodes } = result.documentModel;
  assert.equal(
    nodes.filter((n) => n.kind === "heading" && n.level === 1).length,
    1,
  );
  assert.equal(nodes[0].line, 5);
  assert.equal(nodes.find((n) => n.id === "bars").parent, nodes[1].id);
  const inlineIssue = await validate(
    basic("第一行\n第二行\n引用 [](#missing)"),
  );
  assert.equal(inlineIssue.report.issues[0].source.line, 3);
  const again = await prepareInput(
    basic("\n\n# 观测\n\n## 数据\n\n段落" + bar),
  );
  assert.equal(again.documentModel.nodes[1].id, nodes[1].id);
  for (const [source, code] of [
    [vector + "{{value:speed:missing}}", "BINDING_INVALID"],
    [vector.replace("hypot", "alert"), "SCENE_INVALID"],
    [vector.replace("x, y, hypot, 2, ^", "x, y"), "SCENE_INVALID"],
    [bar + bar, "DUPLICATE_ID"],
    ["[](#unknown)", "REFERENCE_MISSING"],
    ["![x](assets/missing.png)", "ASSET_MISSING"],
    ["<style>body{margin:0}</style>", "CONTENT_STYLE_DENIED"],
    ["---\nfont: 1\n---", "METADATA_INVALID"],
    [bar.replace("variant: bar", "variant: fake"), "COMPONENT_INVALID"],
    [bar.replace("id: bars", "color: red"), "COMPONENT_INVALID"],
    [vector.replace("x: 3", "x: 55"), "SCENE_INVALID"],
    ["---\ntitle: [", "YAML_INVALID"],
    ["缺失脚注[^missing]", "REFERENCE_MISSING"],
  ]) {
    const check = await validate(basic(source));
    assert.equal(check.valid, false, source);
    const problem = check.report.issues[0];
    assert.equal(problem.code, code, JSON.stringify(problem));
    assert.ok(problem.rule && problem.source.line >= 1 && problem.suggestion);
  }
});

test("S02–05 immutable constraints, theme change, template preview, optimistic adoption and rollback", async () => {
  const template = h.store.template("style-paper");
  const n = await create({ title: "继承", templateId: template.id });
  assert.equal(n.instructions, template.instructions);
  assert.equal(n.format, template.format);
  assert.deepEqual(n.renderConfig, template.renderConfig);
  const legacy = [];
  for (const t of h.store.templates.values()) {
    if (!t.renderConfig.designVersion) {
      legacy.push(t.id);
      assert.equal(t.renderConfig.paperFlow, "journal");
      assert.ok(t.instructions.trim() && t.format.includes("<!-- vn:layout-guide -->"));
      continue;
    }
    assert.ok(
      t.instructions.trim() && t.format.includes("<!-- vn:effective -->"),
    );
    assert.ok(resolveDesign(t.renderConfig, t.type).tokens);
  }
  assert.deepEqual(legacy.sort(), ["paper-pi", "paper-rdt"]);
  const d = resolveDesign(
    { ...n.renderConfig, font: "sans", columns: 1, accent: "#ffff00" },
    "pdf",
  );
  assert.equal(d.config.accent, template.renderConfig.templateOverrides["color.accent"]);
  assert.equal(d.config.accent, "#244b89");
  assert.equal(d.config.columns, 2);
  assert.ok(d.diagnostics.some((i) => i.code === "DESIGN_LOCKED"));
  assert.throws(
    () => resolveDesign({ ...n.renderConfig, themeId: "style-prism" }, "pdf"),
    { code: "DESIGN_TARGET" },
  );
  assert.throws(
    () =>
      resolveDesign(
        { ...n.renderConfig, mode: "creative", text: "#ffffff" },
        "pdf",
      ),
    { code: "DESIGN_CONTRAST" },
  );
  await assert.rejects(
    save(n, { renderConfig: { ...n.renderConfig, margin: 0 } }),
    { code: "UNKNOWN_FIELD" },
  );
  const edited = await save(n, {
    format: n.format.replace("style-paper", "forged") + "\n补充规则",
    instructions: "独立任务",
    renderConfig: { ...n.renderConfig, themeId: "editorial" },
  });
  assert.equal(edited.content, n.content);
  assert.match(edited.format, /editorial/);
  assert.doesNotMatch(edited.format, /forged/);
  assert.equal(h.store.template(template.id).instructions, n.instructions);
  const delta = await h.store.templatePlan(p.id, n.id, "style-brief");
  assert.equal(delta.affectsPagination, true);
  assert.deepEqual(
    delta.changes.find((d) => d.field === "themeId"),
    {
      field: "themeId",
      before: "editorial",
      after: delta.to.renderConfig.themeId,
    },
  );
  assert.deepEqual(delta.preserved, ["content", "instructions", "assets"]);
  await assert.rejects(
    h.store.applyTemplate(p.id, n.id, {
      expectedRevision: 2,
      templateId: "style-brief",
      digest: "stale",
    }),
    { code: "TEMPLATE_CONFLICT" },
  );
  const changed = await h.store.applyTemplate(p.id, n.id, {
    expectedRevision: 2,
    templateId: "style-brief",
    digest: delta.digest,
  });
  assert.equal(changed.instructions, edited.instructions);
  assert.equal(changed.content, n.content);
  const restored = await h.store.restoreHistory(p.id, n.id, {
    expectedRevision: 3,
    revision: 2,
  });
  assert.equal(restored.templateId, n.templateId);
  assert.equal(restored.format, edited.format);
  assert.deepEqual(restored.renderConfig, edited.renderConfig);
  const old = await create({
    title: "旧版文档",
    content: "# 兼容",
    renderConfig: { style: "paper", columns: 2 },
  });
  assert.equal(resolveDesign(old.renderConfig, "pdf").version, "1");
  const custom = await h.store.saveTemplate({
    name: "精简记录",
    type: "pdf",
    starter: "# 摘要",
    example: "# 例子",
    format: "简洁",
    instructions: "要求",
    renderConfig: n.renderConfig,
  });
  const pinned = await create({ title: "升级", templateId: custom.id });
  const newer = await h.store.saveTemplate(
    { expectedRevision: 1, format: "新增专业指导" },
    custom.id,
  );
  assert.equal(h.store.note(p.id, pinned.id).templateVersion, "1");
  const diff = await h.store.templatePlan(p.id, pinned.id, newer.id);
  assert.match(diff.to.format, /新增专业指导/);
  assert.equal(diff.to.templateVersion, "2");
});

test("S02–04 ordinary Markdown, measured pagination, repeating headers and theme differences", async () => {
  const source =
    "---\ntitle: 工程观测与误差分析\nauthor: VibeNotes\n---\n\n## 观测说明\n\n中英混排 Measurement 12.5%。参见 [](#bars) 与 [](#equation-1)。[^test]\n\n$$\nr=\\sqrt{x^2+y^2}\n$$\n" +
    bar +
    table +
    "\n[^test]: 长度的单位为米。\n\n## 采样记录\n\n| 采样编号 | 结果 |\n|---|---:|\n" +
    Array.from(
      { length: 85 },
      (_, i) => "| 第 " + (i + 1) + " 项 | " + (i + 1) + " |",
    ).join("\n");
  let note = await create({ title: "无样式排版", content: source });
  const results = [];
  for (const themeId of ["academic", "technical", "editorial"]) {
    if (themeId !== "academic")
      note = await save(note, {
        renderConfig: { ...note.renderConfig, themeId },
      });
    assert.equal(note.content, source);
    const receipt = await render(note);
    const pdf = path.join(h.dir, receipt.file);
    const layout = JSON.parse(await fs.readFile(file(receipt, "layout.json")));
    assert.ok(layout.pages.length === receipt.pages && receipt.pages >= 3);
    assert.ok(layout.pages.every((p) => p.occupancy > 0 && p.tableRows > 0));
    const long = layout.nodes.find(
      (n) => n.tag === "table" && n.start.page !== n.end.page,
    );
    assert.equal(long.start.page, 1);
    assert.equal(long.end.page, receipt.pages);
    const text = execFileSync(
      process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
      ["-layout", pdf, "-"],
    ).toString();
    assert.equal(text.split("\f")[0].match(/工程观测与误差分析/g)?.length, 1);
    assert.ok((text.match(/采样编号/g) || []).length >= 2);
    assert.match(text, /长度的单位为米/);
    assert.match(text, /第\s*85\s*项/);
    const fonts = execFileSync("/usr/bin/pdffonts", [pdf]).toString();
    const rows = [
      ...fonts.matchAll(/\s+(yes|no)\s+(yes|no)\s+(yes|no)\s+\d+\s+\d+\s*$/gm),
    ];
    assert.ok(
      rows.length && rows.every((row) => row[1] === "yes" && row[3] === "yes"),
      fonts,
    );
    assert.equal(receipt.engine.fonts.length, 4);
    await fs.writeFile(out + "/" + themeId + "-fonts.txt", fonts);
    const page = await h.renderer.previewPage(receipt.id, 1);
    const image = await fs.readFile(page);
    await fs.writeFile(out + "/" + themeId + ".png", image);
    await fs.copyFile(pdf, out + "/" + themeId + ".pdf");
    results.push({
      themeId,
      sha256: hash(image),
      pages: layout.pages,
      report: receipt.report,
    });
  }
  assert.equal(new Set(results.map((r) => r.sha256)).size, 3);
  await fs.writeFile(
    out + "/typesetting.json",
    JSON.stringify(results, null, 2),
  );
});

test("S06 same instances to PDF and editable PPTX with real LibreOffice preview", async () => {
  assert.equal(componentManifests.length, 25);
  assert.equal(componentManifests.filter(m=>m.examples.length||m.id==="asset-scene").length,19);
  assert.equal(
    new Set(componentManifests.flatMap((m) => m.examples)).size,
    111,
  );
  const parts = [
    bar,
    table,
    "\n\n距离平方为 {{value:speed:reading}}。" + vector,
    fence(
      "component: asset-scene\nid: arm\ncaption: 初始长度为二\ndata: {kind: arm, angle: 35, length: 2}",
    ),
  ];
  for (const type of ["pdf", "pptx"]) {
    const content = parts
      .map((v, i) => "<!-- layout: content -->\n## 观测 " + (i + 1) + v)
      .join(type === "pdf" ? "\n\n" : "\n---\n");
    const note = await create({ title: "通用声明 " + type, type, content });
    const receipt = await render(note);
    assert.equal(receipt.previewStatus, "ready");
    if (type === "pptx") {
      const zip = await JSZip.loadAsync(
        await fs.readFile(path.join(h.dir, receipt.file)),
      );
      assert.ok(zip.file("ppt/charts/chart1.xml"));
      const slides = await Promise.all(
        zip.file(/^ppt\/slides\/slide\d+\.xml$/).map((f) => f.async("string")),
      );
      assert.match(slides.join(""), /<a:tbl>/);
      assert.match(slides.join(""), /观测/);
      assert.match(slides.join(""), /25\.00/);
      assert.doesNotMatch(slides.join(""), /\{\{value:/);
      assert.match(slides.join(""), /<p:pic>/);
      await fs.copyFile(
        await h.renderer.previewPage(receipt.id, 2),
        out + "/slide.png",
      );
    }
    await fs.copyFile(
      path.join(h.dir, receipt.file),
      out + "/component." + type,
    );
  }
});

test(
  "S05–08 real SDK authoring, failure and repair, image source build, OBJ, offline interaction, backup",
  { timeout: 120000 },
  async () => {
    const projectId = p.id;
    const binding = await h.store.createBinding({
      projectId,
      scope: "write",
      agent: "V2 integration test",
    });
    const client = new Client({
      name: "contract-integration",
      version: "2.0.0",
    });
    const steps = [];
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve("server/mcp.js")],
        env: {
          ...process.env,
          VIBENOTES_URL: h.url,
          VIBENOTES_TOKEN: binding.token,
        },
      }),
    );
    async function call(name, args = {}) {
      const result = await client.callTool(
        { name, arguments: args },
        undefined,
        { timeout: 100000 },
      );
      assert.ok(
        !result.isError,
        name + " " + result.content[0].text.slice(0, 1000),
      );
      const value = JSON.parse(result.content[0].text);
      steps.push({
        name,
        revision: value.revision,
        status: value.status || value.report?.status,
      });
      if (result.content[1]?.type === "image") {
        const buf = Buffer.from(result.content[1].data, "base64");
        assert.equal((await sharp(buf).metadata()).format, "png");
        await fs.writeFile(out + "/" + name + ".png", buf);
      }
      return value;
    }
    try {
      await call("get_status");
      const catalog = await call("authoring_catalog");
      assert.ok(catalog.skills.includes("vibenotes-design"));
      assert.ok((await call("read_guide", { id: "vibenotes-design" })).references["references/composition.md"]);
      for (const schema of catalog.schemas)
        assert.equal(
          (await call("authoring_catalog", { schema })).$schema?.includes(
            "json-schema",
          ),
          true,
        );
      for (const id of catalog.skills)
        assert.ok((await call("read_guide", { id })).content.length > 80);
      assert.equal(
        (await call("describe_expression", { id: "asset-scene" })).schema
          .properties.data.oneOf.length,
        3,
      );
      const project = await call("get_project", { projectId });
      let n = await call("create_note", {
        projectId,
        type: "vnote",
        title: "向量与投影",
        expectedContext: project.context.hash,
      });
      const ids = { projectId, noteId: n.id };
      const preconditions = () => ({
        ...ids,
        expectedRevision: n.revision,
        expectedContext: n.context.hash,
      });
      n = await call("get_note", ids);
      assert.equal(n.templateId, null);
      assert.equal(n.type, "html");
      assert.equal(n.renderConfig.syntax, "markdown");
      const design = await call("design_resolve", ids);
      assert.ok(design.skills.includes("interaction"));
      assert.ok(n.format.includes(design.design.theme.id));
      const upload = (name, content) =>
        call("upload_asset", {
          projectId,
          name,
          base64: Buffer.from(content).toString("base64"),
        });
      const src =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 72"><title>轴线</title><path stroke="{{accent}}" stroke-width="4" d="M20 36H300"/><circle cx="220" cy="36" r="10" fill="{{text}}"/></svg>';
      const initial = await upload("origin.txt", src);
      const built = await call("build_svg", {
        ...preconditions(),
        sourceId: initial.id,
        sourceHash: initial.sha256,
        name: "origin.svg",
      });
      assert.equal(built.width, 320);
      const changed = await upload(
        "origin2.txt",
        src.replace('cx="220"', 'cx="160"'),
      );
      const asset = await call("build_svg", {
        ...preconditions(),
        sourceId: changed.id,
        sourceHash: changed.sha256,
        name: "origin2.svg",
        previousId: built.id,
        license: "本项目原创",
      });
      assert.notEqual(asset.sha256, built.sha256);
      assert.equal(asset.revision, 2);
      assert.equal(asset.source.id, changed.id);
      await call("preview_asset", { projectId, assetId: asset.id });
      const obj = await upload(
        "test.obj",
        "v 0 0 0\nv 1 0 1\nv 0 1 0\nf 1 2 3",
      );
      await call("preview_asset", { projectId, assetId: obj.id });
      const buildFrom = async (file, definition, previousId) => {
        const source = await upload(file + ".txt", JSON.stringify(definition));
        const asset = await call("build_expression_asset", {
          ...preconditions(),
          sourceId: source.id,
          sourceHash: source.sha256,
          name: file + ".json",
          previousId,
        });
        assert.equal(asset.build.renderer, "component-data/1");
        assert.equal(asset.declaration.source, asset.reference);
        await call("preview_asset", { projectId, assetId: asset.id });
        return asset;
      };
      const assembly = (
        await call("describe_expression", { id: "motion-assembly" })
      ).exampleDeclaration;
      const motion = await buildFrom("playback", {
        component: assembly.component,
        variant: assembly.variant,
        data: assembly.data,
      });
      assert.equal(motion.declaration.variant, "assembly");
      const segment = (angle) => ({
        component: "asset-scene",
        data: { kind: "arm", angle, length: 2, model: obj.reference },
      });
      const draft = await buildFrom("trial", segment(30));
      const arm = await buildFrom("arm", segment(35), draft.id);
      assert.equal(arm.revision, 2);
      assert.notEqual(draft.sha256, arm.sha256);
      const bitmap = await h.store.uploadAsset(
        projectId,
        "用户图.png",
        await sharp({
          create: { width: 72, height: 32, channels: 3, background: "#b59571" },
        })
          .png()
          .toBuffer(),
      );
      await upload("unused.json", '{"secret":"PRIVATE_TEST"}');
      const source =
        "# 数学实验\n\n## 距离\n\n参考 [](#speed)，初始值为 $\\sqrt{9+16}=5$。当前距离平方为 {{value:speed:reading}}。" +
        vector +
        "## 刚体\n\n关节臂长为 2 m。" +
        fence(
          "component: asset-scene\nid: joint\nsource: " +
            arm.reference +
            "\ncaption: 初始角度 35°",
        ) +
        "## 示意图\n\n![轴线](" +
        asset.reference +
        ")\n\n![标样](" +
        bitmap.reference +
        ")\n\n" +
        bar;
      n = await call("update_note", {
        ...preconditions(),
        content: source.replace("#speed", "#broken"),
      });
      const invalid = await call("validate_note", preconditions());
      assert.equal(invalid.valid, false);
      assert.ok(
        invalid.report.issues.some((i) => i.code === "REFERENCE_MISSING"),
      );
      n = await call("update_note", { ...preconditions(), content: source });
      const valid = await call("validate_note", preconditions());
      assert.ok(valid.valid, JSON.stringify(valid.diagnostics));
      assert.equal(valid.documentModel.assets.length, 4);
      await assert.rejects(h.store.deleteAsset(projectId, obj.id), {
        code: "ASSET_REFERENCED",
      });
      await assert.rejects(h.store.deleteAsset(projectId, changed.id), {
        code: "ASSET_REFERENCED",
      });
      const e = await call("render_note", preconditions());
      assert.equal(e.revision, n.revision);
      assert.ok(e.vnote?.sha256);
      await call("get_preview", { exportId: e.id });
      const check = await call("interaction_test", { exportId: e.id });
      assert.equal(check.status, "passed", JSON.stringify(check));
      assert.equal(check.checks.length, 2);
      const archive = Buffer.from(
        await (await request(e.vnote.url)).arrayBuffer(),
      );
      const agentHeaders = { authorization: "Bearer " + binding.token };
      assert.equal(
        (
          await fetch(h.url + e.vnote.url + "?kind=authoring", {
            headers: agentHeaders,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(h.url + "/api/vnote/open", {
            method: "POST",
            body: archive,
            headers: {
              ...agentHeaders,
              "Content-Type": "application/octet-stream",
            },
          })
        ).status,
        403,
      );
      const editable = Buffer.from(
        await (await request(e.vnote.url + "?kind=authoring")).arrayBuffer(),
      );
      const publication = await readVNote(archive);
      assert.equal(publication.manifest.assets.length, 4);
      assert.equal(hash(archive), e.vnote.sha256);
      assert.equal(
        (await readVNote(editable)).manifest.packageKind,
        "authoring",
      );
      const asZip = await JSZip.loadAsync(editable);
      const list = JSON.parse(
        await asZip.file("manifest.json").async("string"),
      );
      assert.ok(list.assets.find((a) => a.reference === changed.reference));
      assert.equal(
        list.assets.find((a) => a.reference === arm.reference).provenance.build
          .variant,
        "arm",
      );
      assert.ok(list.assets.some((a) => a.reference === "assets/arm.txt"));
      const vectorAsset = list.assets.find(
        (a) => a.reference === asset.reference,
      );
      assert.equal(vectorAsset.provenance.source.reference, changed.reference);
      assert.equal(vectorAsset.provenance.source.sha256, changed.sha256);
      assert.equal(vectorAsset.provenance.revision, 2);
      assert.equal(vectorAsset.license, "本项目原创");
      assert.ok(publication.manifest.assets.every((a) => !a.provenance));
      assert.equal(
        await asZip.file("document/content.md").async("string"),
        source,
      );
      for (const a of publication.manifest.assets)
        assert.ok(!/unused|trial|playback|\.txt$/.test(a.reference));
      assert.ok(!publication.html.includes("PRIVATE_TEST"));
      await fs.writeFile(out + "/lab.vnote", archive);
      await fs.copyFile(file(e, "document.html"), out + "/lab.html");
      await fs.writeFile(
        out + "/agent-check.json",
        JSON.stringify(
          {
            client: "MCP SDK stdio",
            steps,
            diagnostic: invalid.report,
            check,
            manifest: publication.manifest,
          },
          null,
          2,
        ),
      );
      const browser = await getBrowser(),
        ctx = await browser.newContext({
          offline: true,
          viewport: { width: 390, height: 844 },
          isMobile: true,
          hasTouch: true,
        });
      try {
        const errors = [],
          page = await ctx.newPage();
        page.on("request", (r) => {
          if (/^https?:/.test(r.url())) errors.push(r.url());
        });
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(pathToFileURL(path.resolve(out, "lab.html")).href);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(
          await page
            .locator("[data-vn-scene=vector]")
            .evaluate((el) => el.sceneController.snapshot().magnitude),
          5,
        );
        const reading = page.locator("[data-vn-bind=speed]");
        assert.equal(await reading.innerText(), "25.00");
        const stage = page.locator("[data-vn-scene=vector] [data-stage]");
        await stage.press("ArrowLeft");
        assert.equal(
          await reading.innerText(),
          (2.75 ** 2 + 4 ** 2).toFixed(2),
        );
        await stage.press("Home");
        assert.equal(await reading.innerText(), "25.00");
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          390,
        );
        await page.screenshot({
          path: out + "/lab-mobile.png",
          fullPage: true,
        });
        assert.deepEqual(errors, []);
      } finally {
        await ctx.close();
      }
      const backup = await h.store.backup();
      const dest = path.join(h.dir, "recovery-check");
      await restoreBackup(backup, dest);
      const restored = await new Store(dest).init();
      try {
        assert.equal(restored.note(projectId, n.id).content, source);
        assert.equal(restored.export(e.id).vnote.sha256, e.vnote.sha256);
      } finally {
        await restored.close();
      }
    } finally {
      await client.close();
    }
  },
);
