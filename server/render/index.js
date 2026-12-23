import { prepareInput, report } from "./pipeline.js";
import { buildVNote, readVNote } from "./vnote.js";
import { isArticle } from "../core/contracts.js";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  id,
  now,
  hash,
  atomic,
  readJSON,
  revision,
  fail,
  AppError,
  safeId,
  whitelist,
} from "../core/utils.js";
import { config } from "../core/utils.js";
import { md, splitPages, hint, layouts, markdown } from "./markdown.js";
import { chartSpec } from "./charts.js";
import { diagram, context } from "./browser.js";
import { normalizeText, missingTextAcross } from "./semantics.js";
import { journalReadingOrder } from "./journal.js";
import { renderPDF } from "./pdf.js";
import { renderPPTX } from "./pptx.js";
import { renderHTML, packageHTML } from "./html.js";
import { fontManifest } from "./fonts.js";
import { scheduledRender } from "./scheduler.js";
import { isFixedPaper, paperPages } from "./paper-layout.js";
import { briefingLayouts } from "./briefing.js";
const exec = promisify(execFile);
const engineFiles = (await fs.readdir(new URL(".", import.meta.url)))
  .filter((f) => f.endsWith(".js"))
  .sort();
const bundledFonts = await fontManifest();
export const engineInfo = {
  fonts: bundledFonts,
  sourceHash: hash(
    Buffer.concat(
      await Promise.all([
        ...engineFiles.map((f) => fs.readFile(new URL(f, import.meta.url))),
        fs.readFile("server/core/visual-assets.js"),
        fs.readFile("shared/design.css"),
        fs.readFile("shared/academic-masters.js"),
        fs.readFile("shared/folio-layouts.js"),
        fs.readFile("vendor/lettering/manifest.json"),
        fs.readFile("shared/composition-contract.js"),
        fs.readFile("shared/motion.js"),
        fs.readFile("shared/motion-lab.js"),
        fs.readFile("shared/motion-research.js"),
        fs.readFile("shared/motion-styles.js"),
        fs.readFile("shared/motion-spec.js"),
        fs.readFile("shared/motion-figure.js"),
        fs.readFile("web/motion.js"),
        fs.readFile("third_party/anatomy/iso-kit.mjs"),
        fs.readFile("package-lock.json"),
        Buffer.from(JSON.stringify(bundledFonts)),
      ]),
    ),
  ),
  dependencies: JSON.parse(await fs.readFile("package.json", "utf8"))
    .dependencies,
};
export async function capabilities() {
  const check = async (cmd, args) => {
    try {
      const { stdout } = await exec(cmd, args, { timeout: 5000 });
      return { available: true, version: stdout.trim().slice(0, 180) };
    } catch {
      return { available: false };
    }
  };
  const [chromium, office] = await Promise.all([
    check(process.env.CHROMIUM_PATH || "/usr/bin/google-chrome", ["--version"]),
    check(process.env.SOFFICE_PATH || "libreoffice", ["--version"]),
  ]);
  return {
    pdf: chromium.available,
    pptx: true,
    html: chromium.available,
    vnote: chromium.available,
    officePreview: office.available,
    details: {
      node: process.version,
      chromium,
      office,
      platform: process.platform,
    },
  };
}
export async function validate(input, { deep = false, receive } = {}) {
  const diagnostics = [],
    ctx = { diagnostics, used: new Set(), diagram };
  try {
    input = await prepareInput(input, diagnostics);
    receive?.(input);
    const n = input.note;
    ctx.design = n.renderConfig;
    ctx.tokens = input.design?.tokens;
    ctx.diagram = (source) => diagram(source, ctx);
    if (n.type !== "pdf" && n.renderConfig.publicationStyle)
      fail("CONFIG_FORMAT_UNSUPPORTED", "论文样式只用于 PDF", 422);
    const allowedStyles = {
      pdf: ["default", "field", "monograph", "paper", "balance"],
      pptx: ["default", "clarity", "meridian", "prism"],
      html: ["default", "signal", "observatory", "kinetic", "folio"],
    };
    if (
      n.renderConfig.style &&
      !allowedStyles[n.type]?.includes(n.renderConfig.style)
    )
      fail("STYLE_FORMAT_MISMATCH", "当前样式不适用于该文档格式", 422);
    if (
      n.type !== "pdf" &&
      n.renderConfig.columns !== undefined &&
      n.renderConfig.columns !== 1
    )
      fail(
        "CONFIG_FORMAT_UNSUPPORTED",
        "自动分栏参数只用于 PDF；PPTX 使用语义版式，HTML 使用自身响应布局",
        422,
      );
    if (n.type !== "pdf" && !isArticle(n) && n.renderConfig.numbering)
      fail(
        "CONFIG_FORMAT_UNSUPPORTED",
        "章节/图表自动编号配置只用于 PDF；HTML 使用真实章节编号，PPTX 使用实际幻灯片编号",
        422,
      );
    if (n.type === "pdf" && isFixedPaper(n.content)) {
      paperPages(n.content, input.assets);
    } else if (n.type === "html") {
      if (deep) await packageHTML(input, ctx);
      else if (/<\s*(?:iframe|object|embed|base)\b/i.test(n.content))
        fail("HTML_RESOURCE_DENIED", "禁止活动框架/嵌入对象", 422);
    } else {
      for (const p of splitPages(n.content, n.type)) {
        const layout = hint(p.source);
        if (
          layout &&
          (!layouts.has(layout) ||
            (n.type !== "pptx" && briefingLayouts.has(layout)))
        )
          fail("LAYOUT_UNKNOWN", "未支持的版式：" + layout, 422, {
            line: p.line,
          });
        if (!p.source.trim())
          diagnostics.push({
            code: "EMPTY_PAGE",
            severity: "warning",
            message: "空白页",
            line: p.line,
          });
        for (const t of md.parse(p.source, {})) {
          if (t.type === "fence" && t.info.trim() === "paper-page")
            fail(
              "PAPER_LAYOUT_INVALID",
              "精确版式只支持由 paper-page 页块组成的 PDF",
              422,
            );
          if (t.type === "fence" && t.info.trim() === "chart") {
            try {
              chartSpec(JSON.parse(t.content), input.assets);
            } catch (e) {
              fail("CHART_INVALID", e.message, 422, {
                line: p.line + (t.map?.[0] || 0),
              });
            }
          }
        }
        if (deep) await markdown(p.source, input, ctx);
      }
    }
    const contents = input.documentModel ? "" : n.content,
      matches = [
        ...contents.matchAll(/assets\/([^\s"'<>\)\]\}]+(?:%[0-9A-Fa-f]{2})?)/g),
      ];
    for (const m of matches) {
      const ref = "assets/" + m[1];
      if (
        !input.assets.some(
          (a) => a.reference === ref || "assets/" + a.name === ref,
        ) &&
        !m[1].startsWith("<")
      )
        diagnostics.push({
          code: "ASSET_MISSING",
          severity: "error",
          message: "资产不存在：" + ref,
          asset: ref,
          suggestion: "上传同项目资产并使用服务返回的引用路径",
        });
    }
  } catch (e) {
    diagnostics.push({
      code: e.code || "SYNTAX_INVALID",
      severity: "error",
      message: e.message,
      ...e.details,
    });
  }
  return {
    valid: !diagnostics.some((d) => d.severity === "error"),
    diagnostics,
    report: report(input.note.type, diagnostics, input.documentModel),
    ...(deep && input.documentModel
      ? { documentModel: input.documentModel }
      : {}),
  };
}
export class Renderer {
  constructor(store, url) {
    this.store = store;
    this.url = url;
    this.tail = Promise.resolve();
    this.waiting = 0;
    this.jobs = new Map();
    this.jobWrites = Promise.resolve();
    this.queuedWrites = new Map();
    this.stopping = false;
  }
  saveJob(job) {
    const { controller, ...record } = job;
    const write = this.jobWrites
      .catch(() => {})
      .then(() =>
        atomic(
          path.join(this.store.dir, "render-jobs", job.id + ".json"),
          record,
        ),
      );
    this.jobWrites = write;
    write.catch(() => {});
    return write;
  }
  async initJobs() {
    this.jobs.clear();
    this.queuedWrites.clear();
    const records = [];
    for (const e of await this.store.entries("render-jobs")) {
      if (!e.isFile() || !/^j_[a-f0-9]{24}\.json$/.test(e.name)) continue;
      const job = await readJSON(
        path.join(this.store.dir, "render-jobs", e.name),
      );
      whitelist(job, [
        "id",
        "projectId",
        "noteId",
        "revision",
        "contextHash",
        "status",
        "createdAt",
        "finishedAt",
        "exportId",
        "error",
        "message",
      ]);
      safeId(job.id, "j");
      safeId(job.projectId, "p");
      safeId(job.noteId, "n");
      if (
        e.name !== job.id + ".json" ||
        !Number.isInteger(job.revision) ||
        job.revision < 1 ||
        this.store.notes.get(job.noteId)?.projectId !== job.projectId
      )
        continue;
      if (
        typeof job.createdAt !== "string" ||
        !Number.isFinite(Date.parse(job.createdAt)) ||
        (job.contextHash !== undefined &&
          !/^[a-f0-9]{64}$/.test(job.contextHash))
      )
        fail("RENDER_JOB_INVALID", "任务版本/上下文记录无效", 422);
      if (job.exportId) safeId(job.exportId, "e");
      if (
        ![
          "queued",
          "running",
          "publishing",
          "done",
          "failed",
          "cancelled",
        ].includes(job.status)
      )
        fail("RENDER_JOB_INVALID", "任务状态记录无效", 422);
      const receipt = [...this.store.exports.values()].find(
        (x) => x.jobId === job.id,
      );
      if (receipt) {
        job.status = "done";
        job.exportId = receipt.id;
        job.finishedAt = receipt.createdAt;
      } else if (["queued", "running", "publishing"].includes(job.status)) {
        job.status = "failed";
        job.error = "SERVICE_RESTARTED";
        job.message = "服务重启，未提交任务已终止；可用新任务标识重新生成";
        job.finishedAt = now();
      }
      records.push({ ...job, controller: new AbortController() });
    }
    records.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const job of records.slice(-100)) {
      this.jobs.set(job.id, job);
      await this.saveJob(job);
    }
    for (const job of records.slice(0, -100))
      await fs.rm(path.join(this.store.dir, "render-jobs", job.id + ".json"), {
        force: true,
      });
  }
  async render(pid, nid, request) {
    if (this.stopping) fail("SERVICE_CLOSING", "渲染服务正在停止", 503);
    whitelist(request, [
      "expectedRevision",
      "expectedContext",
      "format",
      "jobId",
    ]);
    const n = this.store.note(pid, nid);
    revision(n, request.expectedRevision);
    if (request.expectedContext !== undefined)
      this.store.assertAgentContext(pid, nid, request.expectedContext);
    if (
      request.format &&
      request.format !== n.type &&
      !(request.format === "vnote" && isArticle(n))
    )
      fail("FORMAT_MISMATCH", "生成格式必须与文档类型一致", 400);
    if (this.waiting >= 8) fail("RENDER_QUEUE_FULL", "渲染队列已满", 429);
    const jobId = request.jobId ? safeId(request.jobId, "j") : id("j");
    if (this.jobs.has(jobId)) fail("RENDER_JOB_EXISTS", "任务标识已使用", 409);
    const job = {
      id: jobId,
      projectId: pid,
      noteId: nid,
      revision: request.expectedRevision,
      contextHash: request.expectedContext,
      status: "queued",
      createdAt: now(),
      controller: new AbortController(),
    };
    this.jobs.set(jobId, job);
    for (const [key, value] of this.jobs) {
      if (this.jobs.size <= 100) break;
      if (!["queued", "running", "publishing"].includes(value.status)) {
        this.jobs.delete(key);
        this.jobWrites = this.jobWrites
          .catch(() => {})
          .then(() =>
            fs.rm(path.join(this.store.dir, "render-jobs", key + ".json"), {
              force: true,
            }),
          );
      }
    }
    const persisted = this.saveJob(job);
    this.queuedWrites.set(jobId, persisted);
    this.waiting++;
    const task = this.tail
      .catch(() => {})
      .then(async () => {
        await persisted;
        job.controller.signal.throwIfAborted();
        const receipt = await scheduledRender(async () => {
          job.controller.signal.throwIfAborted();
          job.status = "running";
          await this.saveJob(job);
          return this.run(pid, nid, request, job);
        });
        job.status = "done";
        job.exportId = receipt.id;
        return receipt;
      })
      .catch((e) => {
        job.status = job.controller.signal.aborted ? "cancelled" : "failed";
        job.error = e.code || "RENDER_FAILED";
        throw e;
      })
      .finally(async () => {
        this.waiting--;
        job.finishedAt = now();
        await this.saveJob(job);
        this.queuedWrites.delete(jobId);
      });
    this.tail = task.catch(() => {});
    let abort;
    const cancelled = new Promise((_, reject) => {
      abort = () => reject(job.controller.signal.reason);
      job.controller.signal.addEventListener("abort", abort, { once: true });
    });
    try {
      return await Promise.race([task, cancelled]);
    } finally {
      job.controller.signal.removeEventListener("abort", abort);
    }
  }
  listJobs(pid, nid) {
    this.store.note(pid, nid);
    return [...this.jobs.values()]
      .filter((job) => job.noteId === nid)
      .map(({ controller, ...job }) => job);
  }
  async stop() {
    this.stopping = true;
    for (const job of this.jobs.values())
      if (["queued", "running"].includes(job.status))
        job.controller.abort(
          new AppError(
            "SERVICE_CLOSING",
            "服务停止，未提交的生成任务已中止",
            503,
          ),
        );
    await this.tail;
    await this.jobWrites;
  }
  cancel(pid, nid, jobId) {
    this.store.note(pid, nid);
    safeId(jobId, "j");
    const job = this.jobs.get(jobId);
    if (!job || job.noteId !== nid)
      fail("RENDER_JOB_MISSING", "渲染任务不存在", 404);
    if (!["queued", "running", "cancelled"].includes(job.status))
      fail("RENDER_ALREADY_FINISHED", "成品已进入提交阶段或任务已结束", 409);
    job.controller.abort(
      new AppError("RENDER_CANCELLED", "已取消生成；保留已有成品", 409),
    );
    if (job.status === "queued") job.status = "cancelled";
    return { id: jobId, status: "cancelled" };
  }
  async run(pid, nid, request, job) {
    if (request.expectedContext !== undefined)
      this.store.assertAgentContext(pid, nid, request.expectedContext);
    const signal = job.controller.signal;
    signal.throwIfAborted();
    let prepared;
    const frozen = await this.store.freeze(
        pid,
        nid,
        request.expectedRevision,
        request.expectedContext,
      ),
      result = await validate(frozen, {
        receive: (value) => {
          prepared = value;
        },
      });
    signal.throwIfAborted();
    if (!result.valid) fail("VALIDATION_FAILED", "文档校验未通过", 422, result);
    const eid = id("e"),
      outDir = path.join(this.store.dir, "exports", eid),
      ctx = {
        diagnostics: result.diagnostics,
        used: new Set(),
        signal,
        resources: new Set(),
      };
    ctx.diagram = (source) => diagram(source, ctx);
    await fs.mkdir(outDir, { recursive: true });
    const timer = setTimeout(() => {
      job.controller.abort(
        new AppError("RENDER_TIMEOUT", "渲染超过 120 秒", 422),
      );
    }, 120000);
    let onAbort;
    const stopped = new Promise((_, reject) => {
      onAbort = () => {
        reject(signal.reason);
        for (const resource of ctx.resources) resource.close().catch(() => {});
      };
      signal.addEventListener("abort", onAbort, { once: true });
      if (signal.aborted) onAbort();
    });
    try {
      // Output is immutable and is indexed only after successful completion and validation.
      const output = await Promise.race([
        { pdf: renderPDF, pptx: renderPPTX, html: renderHTML }[
          frozen.note.type
        ](prepared, outDir, ctx),
        stopped,
      ]);
      signal.throwIfAborted();
      const bytes = await fs.readFile(output.filePath);
      if (bytes.length < 50) fail("OUTPUT_INVALID", "成品文件无有效内容", 422);
      const usedAssets = isArticle(frozen.note)
        ? frozen.assets.filter(
            (a) =>
              prepared.documentModel.assets.includes(a.reference) ||
              ctx.used.has(a.id),
          )
        : frozen.assets;
      let companion;
      if (isArticle(frozen.note)) {
        const html = bytes.toString("utf8");
        const cover = await fs.readFile(path.join(outDir, "thumbnail.png"));
        const payload = {
          ...frozen,
          assets: usedAssets,
          note: { ...frozen.note, title: prepared.note.title },
          documentModel: prepared.documentModel,
          design: prepared.design,
        };
        const archive = await buildVNote({
          input: payload,
          html,
          cover,
          packageKind: "publication",
        });
        const checked = await readVNote(archive);
        if (!checked.html) fail("VNOTE_INVALID", "生成的容器没有有效入口", 422);
        await atomic(path.join(outDir, "document.vnote"), archive);
        companion = {
          url: "/api/exports/" + eid + "/vnote",
          size: archive.length,
          sha256: hash(archive),
          formatVersion: checked.manifest.formatVersion,
        };
      }
      const frozenSources = frozen.assets.filter(
        (s) =>
          usedAssets.some((a) => a.source?.id === s.id) &&
          !usedAssets.includes(s),
      );
      for (const a of [...usedAssets, ...frozenSources])
        await atomic(path.join(outDir, "_assets", a.name), a.data);
      await atomic(path.join(outDir, "input.json"), {
        note: frozen.note,
        design: prepared.design,
        documentModel: prepared.documentModel,
        project: frozen.project,
        sources: frozenSources.map(({ data, ...a }) => a),
        assets: usedAssets.map(({ data, ...a }) => a),
      });
      const receipt = {
        id: eid,
        jobId: job.id,
        projectId: pid,
        noteId: nid,
        format: frozen.note.type,
        ...(companion ? { vnote: companion } : {}),
        revision: frozen.note.revision,
        templateId: frozen.note.templateId,
        templateVersion: frozen.note.templateVersion,
        createdAt: now(),
        url: `/api/exports/${eid}/file`,
        previewUrl: output.previewPath
          ? `/api/exports/${eid}/preview`
          : undefined,
        previewMime: output.previewMime,
        previewStatus: output.previewStatus,
        pages: output.pages,
        motion: output.motion?.length ? output.motion : undefined,
        sha256: hash(bytes),
        size: bytes.length,
        assetHashes: usedAssets.map((a) => ({
          reference: a.reference,
          sha256: a.sha256,
        })),
        diagnostics: ctx.diagnostics,
        reviewUrl: `${this.url}/?project=${pid}&note=${nid}&export=${eid}`,
        file: path.relative(this.store.dir, output.filePath),
        preview: output.previewPath
          ? path.relative(this.store.dir, output.previewPath)
          : undefined,
        mime: output.mime,
        engine: {
          ...engineInfo,
          node: process.version,
          pdf: "Chromium + Playwright",
          pptx: "PptxGenJS",
          html: "Chromium isolated",
        },
        thumbnail: `/api/exports/${eid}/thumbnail`,
      };
      if (output.previewMime === "application/pdf") {
        const tools = {
          text: process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext",
          thumbnail: process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm",
        };
        const [layoutText, rawText, thumbnail] = await Promise.allSettled([
          ...["-layout", "-raw"].map((mode) =>
            exec(tools.text, [mode, output.previewPath, "-"], {
              timeout: 10000,
              maxBuffer: 16 * 1024 * 1024,
              signal,
            }),
          ),
          exec(
            tools.thumbnail,
            [
              "-f",
              "1",
              "-singlefile",
              "-scale-to",
              "1200",
              "-png",
              output.previewPath,
              outDir + "/thumbnail",
            ],
            {
              timeout: 20000,
              maxBuffer: 1024 * 1024,
              signal,
            },
          ),
        ]);
        signal.throwIfAborted();
        try {
          if (layoutText.status === "rejected") throw layoutText.reason;
          const { stdout } = layoutText.value;
          await fs.writeFile(outDir + "/text.txt", stdout);
          if (!stdout.trim() && frozen.note.content.trim())
            fail("OUTPUT_TEXT_MISSING", "实际 PDF 无可提取文字", 422);
          receipt.textLength = stdout.length;
          if (rawText.status === "rejected") throw rawText.reason;
          const plain = rawText.value.stdout;
          const clipped = async (box, mode = "-layout") =>
            (
              await exec(
                tools.text,
                [
                  mode,
                  "-x",
                  "0",
                  "-y",
                  String(Math.floor(box.top || 0)),
                  "-W",
                  String(Math.ceil(box.width)),
                  "-H",
                  String(Math.ceil(box.height)),
                  output.previewPath,
                  "-",
                ],
                { timeout: 10000, maxBuffer: 16 * 1024 * 1024, signal },
              )
            ).stdout;
          let bodyText, noteText;
          if (output.textClip) {
            bodyText = await clipped(output.textClip);
            await fs.writeFile(outDir + "/text-body.txt", bodyText);
          }
          if (output.noteClip) {
            const { bodyPages } = output.noteClip;
            let raw = (await clipped(output.noteClip, "-raw"))
              .split("\f")
              .slice(0, bodyPages)
              .join("\f");
            if (receipt.pages > bodyPages) {
              const extra = await clipped(
                {
                  ...output.textClip,
                  height: output.textClip.height + output.noteClip.height,
                },
                "-raw",
              );
              raw += "\n" + extra.split("\f").slice(bodyPages).join("\f");
            }
            await fs.writeFile(outDir + "/text-footnotes.txt", raw);
            noteText = raw.replace(/^\s*\[\d+\s*续?\]\s*/gm, "");
          }
          let columnText;
          if (output.textColumns) {
            const columns = await Promise.all(
              output.textColumns.map(async (box) =>
                (
                  await exec(
                    tools.text,
                    [
                      "-layout",
                      "-x",
                      String(box.x),
                      "-y",
                      "0",
                      "-W",
                      String(box.width),
                      "-H",
                      String(Math.floor(box.height)),
                      output.previewPath,
                      "-",
                    ],
                    { timeout: 10000, maxBuffer: 16 * 1024 * 1024, signal },
                  )
                ).stdout.split("\f"),
              ),
            );
            columnText = columns[0]
              .map((_, i) => columns.map((c) => c[i] || "").join("\n"))
              .join("\n");
            await fs.writeFile(outDir + "/text-columns.txt", columnText);
          }
          let flowingText;
          if (output.journal?.pages.some(p=>p.fragments.length)) {
            const bbox = await exec(tools.text, ["-raw","-bbox",output.previewPath,"-"], {
              timeout:10000, maxBuffer:16*1024*1024, signal,
            });
            flowingText = journalReadingOrder(bbox.stdout,output.journal);
            await fs.writeFile(outDir+"/text-continuations.txt",flowingText);
          }
          const missing = missingTextAcross(
            prepared.note.content,
            prepared.note.type,
            [
              plain,
              stdout,
              ...(bodyText ? [bodyText] : []),
              ...(noteText ? [noteText] : []),
              ...(columnText ? [columnText] : []),
              ...(flowingText ? [flowingText] : []),
            ],
            prepared.instances,
          );
          await fs.writeFile(outDir + "/text-plain.txt", plain);
          if (missing.length) {
            const source = frozen.note.content.split(/\r?\n/);
            const at =
              source.findIndex((l) => normalizeText(l).includes(missing[0])) +
              1;
            const node = prepared.documentModel?.nodes.findLast(
              (n) => at && n.line <= at && n.endLine >= at,
            );
            const printed =
              output.extension === "pdf" && prepared.design?.tokens
                ? JSON.parse(await fs.readFile(outDir + "/layout.json", "utf8"))
                : null;
            const pos = printed?.nodes.find((n) => n.nodeId === node?.id);
            let page = pos?.start?.page;
            if (node?.kind === "footnote") {
              const notes = await fs
                .readFile(outDir + "/footnotes.json", "utf8")
                .then(JSON.parse)
                .catch(() => null);
              page = notes?.notes.find((n) => n.nodeId === node.id)?.page;
            }
            fail("CONTENT_MISSING", "实际文件缺少源文本文字", 422, {
              rule: "S04-R07",
              file: "content.md",
              line: at || node?.line,
              nodeId: node?.id,
              page,
              actual: missing[0],
              fragments: missing.slice(0, 20),
              count: missing.length,
              suggestion: "检查文本盒容量、分页与可编辑对象的实际转换结果",
            });
          }
        } catch (e) {
          signal.throwIfAborted();
          if (["OUTPUT_TEXT_MISSING", "CONTENT_MISSING"].includes(e.code))
            throw e;
          ctx.diagnostics.push({
            code: "TEXT_CHECK_UNAVAILABLE",
            severity: "warning",
            message: "缺少 PDF 文本检查能力",
          });
        }
        if (thumbnail.status === "rejected") {
          ctx.diagnostics.push({
            code: "THUMBNAIL_UNAVAILABLE",
            severity: "warning",
            message: "无法制作实际文件缩略图",
          });
        }
      }
      signal.throwIfAborted();
      receipt.report = report(
        receipt.format,
        ctx.diagnostics,
        prepared.documentModel,
      );
      if (receipt.report.status === "needs_revision")
        fail("OUTPUT_INVALID", "成品检查未通过", 422, {
          diagnostics: ctx.diagnostics,
          report: receipt.report,
        });
      job.status = "publishing";
      return await this.store.recordExport(receipt);
    } catch (e) {
      if (e.status && !e.details?.report)
        e.details = {
          ...e.details,
          report: report(
            frozen.note.type,
            [
              ...ctx.diagnostics,
              {
                code: e.code,
                message: e.message,
                ...e.details,
                severity: "error",
              },
            ],
            prepared.documentModel,
          ),
        };
      await atomic(path.join(outDir, "failure.json"), {
        code: e.code || "RENDER_FAILED",
        message: e.message,
        details: e.details || {},
        createdAt: now(),
      });
      throw e;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      await Promise.allSettled(
        [...ctx.resources].map((resource) => resource.close()),
      );
    }
  }
  async previewPage(eid, page) {
    const e = this.store.export(eid);
    if (!["application/pdf", "text/html"].includes(e.previewMime))
      fail("PREVIEW_FORMAT", "该成品没有可用的实际预览", 400);
    page = +page;
    if (!Number.isInteger(page) || page < 1 || page > e.pages)
      fail("PAGE_INVALID", "页码无效");
    const dest = path.join(
      this.store.dir,
      "exports",
      eid,
      "pages",
      "page-" + page,
    );
    await fs.mkdir(path.dirname(dest), { recursive: true });
    try {
      await fs.access(dest + ".png");
    } catch {
      if (e.previewMime === "text/html") {
        return scheduledRender(async () => {
          const controller = new AbortController(),
            timer = setTimeout(
              () =>
                controller.abort(
                  new AppError(
                    "RENDER_TIMEOUT",
                    "HTML 章节预览超过 120 秒",
                    422,
                  ),
                ),
              120000,
            ),
            control = { signal: controller.signal, resources: new Set() };
          let browserContext;
          try {
            browserContext = await context(control);
            const browserPage = await browserContext.newPage();
            await browserPage.setContent(
              await fs.readFile(path.join(this.store.dir, e.file), "utf8"),
            );
            await browserPage.evaluate(async () => {
              await document.fonts.ready;
              await Promise.resolve(window.__VIBENOTES_READY__);
            });
            await browserPage.evaluate(
              (index) =>
                window.postMessage(
                  { type: "vibenotes-preview", mode: "pages", page: index },
                  "*",
                ),
              page - 1,
            );
            await browserPage.waitForFunction((index) => {
              const sections = [...document.querySelectorAll("[data-vn-page]")];
              return (
                !sections.length ||
                sections.every((section, i) => section.hidden === (i !== index))
              );
            }, page - 1);
            await browserPage.evaluate(
              () =>
                new Promise((resolve) =>
                  requestAnimationFrame(() => requestAnimationFrame(resolve)),
                ),
            );
            await browserPage.screenshot({
              path: dest + ".png",
              fullPage: true,
            });
            controller.signal.throwIfAborted();
            return dest + ".png";
          } catch (error) {
            controller.signal.throwIfAborted();
            throw error;
          } finally {
            clearTimeout(timer);
            await browserContext?.close();
          }
        });
      }
      await exec(
        process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm",
        [
          "-f",
          String(page),
          "-l",
          String(page),
          "-singlefile",
          "-scale-to",
          "1440",
          "-png",
          path.join(this.store.dir, e.preview),
          dest,
        ],
        { timeout: 20000, maxBuffer: 1024 * 1024 },
      );
    }
    return dest + ".png";
  }
}
