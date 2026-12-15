import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import PptxGenJS from "pptxgenjs";
import katex from "katex";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { md, splitPages, hint, tableAlignments } from "./markdown.js";
import { chartSpec, chartSVG, chartColors } from "./charts.js";
import { context, katexCSS, diagram } from "./browser.js";
import { escape, fail, hash } from "../core/utils.js";
import { loadDocumentFonts } from "./fonts.js";
import { mix } from "./theme.js";
import { briefingLayouts, drawBriefing } from "./briefing.js";
import { registerMotion, assetMotion, motionGIF } from "./motion-export.js";
import { tableSpec } from "./tables.js";
import { RenderCache } from "./render-cache.js";
const exec = promisify(execFile);
const graphicCache = new RenderCache(20 * 1024 * 1024);
function rich(children = []) {
  let bold = false,
    italic = false,
    strike = false,
    link;
  return children.flatMap((t) => {
    if (t.type === "strong_open") {
      bold = true;
      return [];
    }
    if (t.type === "strong_close") {
      bold = false;
      return [];
    }
    if (t.type === "em_open") {
      italic = true;
      return [];
    }
    if (t.type === "em_close") {
      italic = false;
      return [];
    }
    if (t.type === "s_open" || t.type === "s_close") {
      strike = t.type === "s_open";
      return [];
    }
    if (t.type === "link_open") {
      link = t.attrGet("href");
      return [];
    }
    if (t.type === "link_close") {
      link = undefined;
      return [];
    }
    if (t.type === "image") return [];
    return [
      {
        text:
          t.type === "softbreak" || t.type === "hardbreak" ? "\n" : t.content,
        options: {
          bold,
          italic,
          ...(strike ? { strike: "sngStrike" } : {}),
          ...(t.type === "code_inline" ? { fontFace: "Liberation Mono" } : {}),
          ...(link && !link.startsWith("#")
            ? { hyperlink: { url: link } }
            : {}),
        },
      },
    ];
  });
}
function slideBlocks(source, ctx, page) {
  const tokens = md.parse(source, {}),
    blocks = [];
  let listDepth = 0,
    quote = false,
    title = "",
    heading = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === "heading_open") {
      heading = +t.tag.slice(1);
      continue;
    }
    if (t.type === "bullet_list_open" || t.type === "ordered_list_open") {
      listDepth++;
      continue;
    }
    if (t.type === "bullet_list_close" || t.type === "ordered_list_close") {
      listDepth--;
      continue;
    }
    if (t.type === "blockquote_open") {
      quote = true;
      continue;
    }
    if (t.type === "blockquote_close") {
      quote = false;
      continue;
    }
    if (t.type === "table_open") {
      const rows = [],
        alignments = [];
      let row = [];
      while (++i < tokens.length && tokens[i].type !== "table_close") {
        const k = tokens[i];
        if (k.type === "tr_open") row = [];
        if (k.type === "th_open")
          alignments.push(
            k.attrGet("style")?.match(/text-align:(left|center|right)/)?.[1],
          );
        if (k.type === "inline") {
          const children = (k.children || []).map((child) => {
            if (!["image", "math_inline", "footnote_ref"].includes(child.type))
              return child;
            ctx.diagnostics.push({
              code: "PPTX_TABLE_INLINE_FALLBACK",
              severity: "warning",
              page,
              message:
                "表格内公式保留可编辑源串，图片保留替代文字，脚注保留引用标记；复杂对象未嵌入单元格",
              suggestion: "需要完整视觉对象时，将其放在表格旁的独立内容块",
            });
            return {
              ...child,
              type: "text",
              content:
                child.type === "image"
                  ? "[图片：" +
                    (child.content || child.attrGet("src") || "未命名") +
                    "]"
                  : child.type === "footnote_ref"
                    ? "[脚注 " + (child.meta.id + 1) + "]"
                    : child.content,
            };
          });
          row.push(rich(children));
        }
        if (k.type === "tr_close") rows.push(row);
      }
      blocks.push({ type: "table", rows, alignments });
      continue;
    }
    if (t.type === "inline") {
      if (!title && heading) {
        title = t.content;
        heading = 0;
        continue;
      }
      const images = t.children?.filter((x) => x.type === "image") || [];
      for (const image of images)
        blocks.push({
          type: "image",
          src: image.attrGet("src"),
          alt: image.content,
        });
      const math = t.children?.some((x) => x.type === "math_inline");
      if (t.content.replace(/!\[[^\]]*\]\([^)]*\)/g, "").trim())
        blocks.push({
          type: math ? "math-inline" : "text",
          text: t.content,
          runs: rich(t.children),
          heading,
          listDepth,
          quote,
          children: t.children,
        });
      heading = 0;
      continue;
    }
    if (t.type === "fence" && t.info.trim() === "table") {
      const spec=tableSpec(t.content);
      blocks.push({type:"text",text:spec.caption,runs:rich(md.parseInline(spec.caption,{})[0].children),heading:3});
      blocks.push({type:"table",rows:spec.grid.map((row)=>row.map((cell)=>rich(md.parseInline(cell,{})[0].children))),alignments:[]});
      ctx.diagnostics.push({code:"TABLE_SPANS_EXPANDED",severity:"info",page,message:"合并表格在 PPTX 中展开为原生网格，同一合并区重复显示原值。"});
      continue;
    }
    if (t.type === "fence")
      blocks.push({
        type:
          t.info.trim() === "motion"
            ? "motion"
            : t.info.trim() === "chart"
            ? "chart"
            : t.info.trim() === "mermaid"
              ? "diagram"
              : "code",
        text: t.content,
        language: t.info.trim(),
      });
    if (t.type === "math_block" || t.type === "math_block_eqno")
      blocks.push({ type: "math", text: t.content });
  }
  return {
    title: title || "未命名页面",
    blocks,
    section: source.match(/^\s*<!--\s*section:\s*([^\n]+?)\s*-->\s*$/m)?.[1],
    citation: source.match(/^\s*<!--\s*citation:\s*([^\n]+?)\s*-->\s*$/m)?.[1],
    notes: [...source.matchAll(/<!--\s*notes:\s*([\s\S]*?)-->/g)]
      .map((m) => m[1])
      .join("\n"),
  };
}
async function drawGraphic(page, html, math = false) {
  await page.setContent(
    `<!doctype html><html><meta charset="utf-8"><style>body{margin:0;background:transparent;font:24px 'Noto Sans CJK SC',sans-serif}#g{display:inline-block;max-width:1200px;padding:12px}svg{width:1100px;max-height:560px;height:auto} ${math ? await katexCSS() : ""}</style><body><div id="g">${html}</div></body></html>`,
  );
  await loadDocumentFonts(page, { serif: html.includes("Noto Serif CJK SC") });
  await page.evaluate(() => document.fonts.ready);
  return page.locator("#g").screenshot({ omitBackground: true, scale: "css" });
}
const color = (c) => c.replace("#", "");
const plain = (runs) =>
  runs.map((r) => (typeof r === "string" ? r : r.text)).join("");
const joinCells = (cells, separator = " / ") =>
  cells.flatMap((runs, index) => [
    ...(index ? [{ text: separator, options: {} }] : []),
    ...runs,
  ]);
const textUnits = (text) =>
  [...text].reduce(
    (sum, char) => sum + (/[\u2e80-\uffff]/.test(char) ? 1 : 0.54),
    0,
  );
function columnWidths(rows, width) {
  const weights = (rows[0] || []).map((_, column) => {
    const lengths = rows
        .map((row) => textUnits(row[column] || ""))
        .sort((a, b) => a - b),
      typical = lengths[Math.ceil((lengths.length - 1) * 0.75)] || 0;
    return Math.max(
      4,
      Math.min(30, Math.max(typical, textUnits(rows[0][column] || ""))),
    );
  });
  const minimum = Math.min(0.8, width / weights.length),
    remainder = width - minimum * weights.length,
    total = weights.reduce((sum, value) => sum + value, 0);
  return weights.map((weight) => minimum + (remainder * weight) / total);
}
function labelNumberFormat(values) {
  if (
    values.some(
      (value) =>
        value !== 0 && (Math.abs(value) < 0.000001 || Math.abs(value) >= 1e12),
    )
  )
    return "0.###########E+00";
  const places = Math.max(
    0,
    ...values.map((value) => {
      const [mantissa, exponent = "0"] = String(value).toLowerCase().split("e");
      return Math.max(
        0,
        (mantissa.split(".")[1]?.length || 0) - Number(exponent),
      );
    }),
  );
  return places ? "0." + "#".repeat(Math.min(places, 12)) : "0";
}
const lines = (text, width, font) => {
  let n = 0,
    used = 0,
    limit = (width * 72) / font;
  for (const char of text) {
    if (char === "\n") {
      n++;
      used = 0;
      continue;
    }
    used += /[\u2e80-\uffff]/.test(char) ? 1 : 0.54;
    if (used > limit) {
      n++;
      used = 1;
    }
  }
  return n + 1;
};
export async function renderPPTX(input, outDir, ctx) {
  let canvasContext, page;
  try {
    return await renderSlides(input, outDir, ctx, async (html, math) => {
      ctx.signal?.throwIfAborted();
      const key = hash(JSON.stringify([Boolean(math), html]));
      const cached = graphicCache.get(key);
      if (cached) return cached;
      if (!page) {
        canvasContext = await context(ctx);
        page = await canvasContext.newPage();
      }
      const image = await drawGraphic(page, html, math);
      ctx.signal?.throwIfAborted();
      graphicCache.set(key, image, image.byteLength);
      return image;
    });
  } finally {
    await canvasContext?.close();
  }
}

// PptxGenJS 4 writes a broken-image placeholder as the PNG for SVGs on
// Node. Supply the actual poster while preserving both OOXML relationships.
// Keep this adapter local and verify both byte streams in the round-trip test.
function addSlidePicture(slide, box, png, asset, altText, animated) {
  const vector = !animated && asset?.mime === "image/svg+xml";
  const mime = vector ? asset.mime : animated ? "image/gif" : "image/png";
  slide.addImage({
    ...box,
    altText: altText || asset?.name || "",
    data: mime + ";base64," + (vector ? asset.data : png).toString("base64"),
  });
  if (!vector) return;
  const preview = slide._relsMedia?.at(-2);
  if (!preview?.isSvgPng || preview.type !== "image/png")
    fail("PPTX_SVG_PREVIEW", "请检查当前 PPTX 引擎是否支持双格式矢量图", 500);
  preview.data = "image/png;base64," + png.toString("base64");
  preview.isSvgPng = false;
}

async function renderSlides(input, outDir, ctx, graphic) {
  ctx.diagram = (source) =>
    diagram(source, { ...ctx, design: input.note.renderConfig });
  const ppt = new PptxGenJS();
  ppt.layout = "LAYOUT_WIDE";
  ppt.author = "VibeNotes";
  ppt.subject = input.project.name;
  ppt.title = input.note.title;
  ppt.lang = "zh-CN";
  ppt.company = "VibeNotes";
  const cfg = input.note.renderConfig,
    style = cfg.style || "clarity",
    tokens = input.design?.tokens,
    safe = input.design?.layout?.safeIn,
    dark = tokens?.color.dark ?? (style === "meridian"),
    bg = color(cfg.background || "#fffaf5"),
    ink = color(cfg.text || "#25354a"),
    accent = color(cfg.accent || "#315d8c"),
    soft =
      cfg.appearance === "custom"
        ? color(mix("#" + accent, "#" + bg, 0.09))
        : dark
          ? "1D3851"
          : style === "prism"
            ? "E6F0ED"
            : "F3EEE8",
    muted =
      cfg.appearance === "custom"
        ? color(mix("#" + ink, "#" + bg, 0.72))
        : dark
          ? "AEC5D3"
          : "627383",
    font = cfg.font === "serif" ? "Noto Serif CJK SC" : "Noto Sans CJK SC";
  ppt.theme = { headFontFace: font, bodyFontFace: font, lang: "zh-CN" };
  const objects = [], motion = [],
    slides = [],
    briefingSlides = new Map(),
    W = 13.333333,
    H = 7.5,
    M = safe?.left ?? 0.63,
    bodyW = W - M * 2,
    top = safe?.top ?? 2.04,
    bottom = H - (safe?.bottom ?? 0.9);
  const shape = (slide, x, y, w, h, fill, lineColor = fill) => {
    slide.addShape(ppt.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color: fill },
      line: { color: lineColor, width: 0.6 },
    });
  };
  const text = (slide, runs, x, y, w, h, size = tokens?.typography.slideBodyPt??19, opts = {}) => {
    if (x < 0 || y < 0 || x + w > W + 0.01 || y + h > H + 0.01)
      fail("PPTX_LAYOUT_OVERFLOW", "文本盒超出幻灯片范围", 422, {
        suggestion: "减少本页内容或拆分页面",
      });
    // PptxGenJS mutates run options while adding and serializing text. A table
    // header may be reused in a small label and a large comparison heading.
    slide.addText(typeof runs === "string" ? runs : structuredClone(runs), {
      x,
      y,
      w,
      h,
      fontSize: size,
      fontFace: font,
      color: ink,
      margin: 0,
      breakLine: false,
      valign: "top",
      paraSpaceAfterPt: 6,
      ...opts,
    });
    objects.push({
      page: slides.length,
      x,
      y,
      w,
      h,
      text: typeof runs === "string" ? runs : plain(runs),
      kind: "text",
    });
  };
  const imageBytes = async (block) => {
    const asset = input.assets.find(
      (a) => a.reference === block.src || "assets/" + a.name === block.src,
    );
    if (!asset)
      fail("ASSET_MISSING", "缺少图片资产", 422, { asset: block.src });
    ctx.used.add(asset.id);
    if (tokens && asset.mime === "image/svg+xml") {
      // Preserve the intrinsic aspect ratio of the SVG in the fallback. A
      // fixed-size browser screenshot introduces bars around portrait images.
      return sharp(asset.data).resize({width: 1800, height: 1350, fit: "inside"}).png().toBuffer();
    }
    return asset.mime === "image/svg+xml"
      ? graphic(asset.data.toString("utf8"))
      : sharp(asset.data).png().toBuffer();
  };
  const sectionLabels = {
    cover: "报告封面",
    statement: "核心问题",
    metrics: "关键指标",
    comparison: "方案对照",
    architecture: "系统方法",
    process: "实施步骤",
    timeline: "阶段安排",
    evidence: "数据与证据",
    showcase: "成果展示",
    summary: "结论与下一步",
    content: "报告正文",
    chart: "数据读图",
  };
  const newSlide = (title, layout, cont = false, section) => {
    const slide = ppt.addSlide();
    slides.push(slide);
    slide.background = { color: bg };
    shape(
      slide,
      style === "clarity" ? 0 : M,
      style === "prism" ? H - 0.085 : 0,
      style === "clarity" ? 0.13 : style === "prism" ? W : W - M * 2,
      style === "clarity" ? H : 0.07,
      accent,
    );
    if (!tokens && !cfg.chrome?.header?.enabled) {
      text(slide, input.project.name, M, 0.42, bodyW * 0.46, 0.25, 11, {
        color: muted,
      });
      text(
        slide,
        input.note.title,
        M + bodyW * 0.49,
        0.42,
        bodyW * 0.51,
        0.25,
        11,
        { color: muted, align: "right" },
      );
    }
    shape(slide, M, 0.74, bodyW, 0.01, mix("#" + ink, "#" + bg, 0.23).slice(1));
    text(
      slide,
      section || sectionLabels[layout] || "报告正文",
      M,
      0.91,
      11,
      0.27,
      12,
      {
        color: accent,
        bold: true,
      },
    );
    const cover = layout === "cover",
      statement = layout === "statement";
    if ((cover || statement) && !cont) {
      if (dark) {
        for (let row = 0; row < 7; row++)
          shape(
            slide,
            10.2 + row * 0.18,
            1.0 + row * 0.42,
            2.0 - row * 0.15,
            0.012,
            "27475B",
          );
        shape(slide, 9.75, 1.2, 0.018, 5.15, accent);
        text(
          slide,
          cover ? "MERIDIAN" : "PERSPECTIVE",
          10.05,
          5.75,
          2.4,
          0.28,
          10,
          { color: accent, charSpacing: 1.8 },
        );
      } else if (style === "clarity") {
        shape(slide, 10.65, 1.55, 2.05, 2.05, soft);
        text(
          slide,
          cover ? "01" : "“",
          10.85,
          1.8,
          1.65,
          1.15,
          cover ? 70 : 100,
          { color: accent, bold: true },
        );
        shape(slide, M, 6.15, 2.5, 0.025, accent);
      } else if (style === "prism") {
        shape(slide, M, 1.5, bodyW, 0.012, "C7D9D3");
        text(
          slide,
          cover ? "RESEARCH / 01" : "THESIS / 02",
          10.2,
          1.04,
          2.45,
          0.24,
          10,
          { color: accent, align: "right", charSpacing: 1.2 },
        );
        shape(slide, 10.4, 5.7, 2.0, 0.02, accent);
        shape(slide, 11.4, 4.9, 0.02, 1.6, accent);
      }
    }
    text(
      slide,
      title + (cont ? " · 续" : ""),
      M,
      cover ? 2.0 : statement ? 1.6 : 1.29,
      (cover || statement) && style !== "prism" ? 8.8 : bodyW,
      cover ? 1.6 : statement ? 1.55 : 0.65,
      cover ? 57 : statement ? 49 : (tokens?.typography.slideTitlePt??34),
      {
        bold: true,
        fontFace:
          style === "prism" && (cover || statement)
            ? "Noto Serif CJK SC"
            : tokens?.typography.headingRole==="sans"?"Noto Sans CJK SC":font,
      },
    );
    return slide;
  };
  const parsed = splitPages(input.note.content, "pptx");
  for (let pageIndex = 0; pageIndex < parsed.length; pageIndex++) {
    const source = parsed[pageIndex].source,
      parts = slideBlocks(source, ctx, pageIndex + 1),
      layout = hint(source) || (pageIndex === 0 ? "cover" : "content");
    if (parts.title.length > 85)
      fail("PPTX_LAYOUT_OVERFLOW", "标题过长，无法保持可读字号", 422, {
        page: pageIndex + 1,
        suggestion: "将标题控制在两行，细节移入正文",
      });
    if (briefingLayouts.has(layout)) {
      const slide = ppt.addSlide();
      slides.push(slide);
      briefingSlides.set(slide, parts.citation || input.project.name);
      await drawBriefing(ppt, slide, parts, layout, {
        W,
        H,
        font,
        accent,
        ink,
        muted,
        bg,
        text,
        shape,
        plain,
        lines,
        input,
        page: pageIndex + 1,
        labelNumberFormat,
        imageBytes,
      });
      if (parts.notes) slide.addNotes(parts.notes);
      continue;
    }
    let sideStarted = false;
    const sideLayout = ["evidence", "showcase"].includes(layout);
    let slide = newSlide(parts.title, layout, false, parts.section),
      y = layout === "cover" ? 4.05 : layout === "statement" ? 3.6 : top;
    if (parts.notes) slide.addNotes(parts.notes);
    const more = () => {
      slide = newSlide(parts.title, layout, true, parts.section);
      y = top;
    };
    const room = (h) => {
      if (y + h > bottom) {
        more();
        if (y + h > bottom)
          fail("PPTX_LAYOUT_OVERFLOW", "组件无法容纳在单页安全区", 422, {
            page: pageIndex + 1,
            suggestion: "缩短组件或拆分数据",
          });
      }
    };
    for (const b of parts.blocks) {
      if (b.type === "table") {
        const rows = b.rows.map((r) => r.map((cell) => plain(cell))),
          head = rows[0] || [],
          data = rows.slice(1),
          compactWidth = (bodyW - 0.44) / 3 - 0.48,
          compact =
            data.length > 0 &&
            data.length <= 6 &&
            head.length === 3 &&
            rows.every((row) => row.length === 3) &&
            (layout === "comparison"
              ? head
                  .slice(1)
                  .every((cell) => lines(cell, bodyW / 2 - 0.62, 27) === 1) &&
                data.every((row) =>
                  row
                    .slice(1)
                    .every(
                      (cell) =>
                        lines(row[0] + "　" + cell, bodyW / 2 - 0.62, 17) === 1,
                    ),
                )
              : data.every((row) =>
                  row.every(
                    (cell, index) =>
                      lines(
                        cell,
                        compactWidth,
                        (layout === "metrics" ? [17, 42, 13] : [16, 20, 13])[
                          index
                        ],
                      ) === 1,
                  ),
                ));
        if (
          ["metrics", "comparison", "timeline", "summary"].includes(layout) &&
          compact
        ) {
          room(2.82);
          text(slide, joinCells(b.rows[0]), M, y, bodyW, 0.24, 11, {
            color: muted,
          });
          y += 0.32;
          if (layout === "metrics") {
            room(2.5);
            const cw = (bodyW - 0.44) / 3;
            for (let j = 0; j < data.length; j++) {
              if (j && j % 3 === 0) {
                y += 2.2;
                room(2.1);
              }
              const x = M + (j % 3) * (cw + 0.22);
              if (dark) shape(slide, x, y, cw, 2.0, soft);
              else if (style === "clarity")
                shape(slide, x, y + 1.95, cw, 0.025, accent);
              else shape(slide, x, y, cw, 2.0, "FFFFFF");
              if (style !== "clarity") shape(slide, x, y, cw, 0.035, accent);
              text(
                slide,
                b.rows[j + 1][0],
                x + 0.24,
                y + 0.25,
                cw - 0.48,
                0.4,
                17,
                {
                  bold: true,
                },
              );
              text(
                slide,
                b.rows[j + 1][1],
                x + 0.24,
                y + 0.83,
                cw - 0.48,
                0.68,
                42,
                {
                  bold: true,
                  color: accent,
                },
              );
              text(
                slide,
                b.rows[j + 1][2],
                x + 0.24,
                y + 1.55,
                cw - 0.48,
                0.28,
                13,
                {
                  color: muted,
                },
              );
            }
            y += 2.3;
          } else if (layout === "comparison") {
            const cardHeight = Math.max(2.85, 1.45 + data.length * 0.46);
            room(cardHeight + 0.3);
            for (let col = 1; col <= 2; col++) {
              const x = M + (col - 1) * (bodyW / 2 + 0.12),
                w = bodyW / 2 - 0.12;
              const highlighted = col === 2 && style === "clarity",
                cellInk = highlighted ? "FFFFFF" : ink,
                cellMuted = highlighted ? "F8E7DE" : muted;
              shape(slide, x, y, w, cardHeight, highlighted ? accent : soft);
              text(
                slide,
                col === 1 ? "01 / BASELINE" : "02 / PROPOSED",
                x + 0.25,
                y + 0.2,
                w - 0.5,
                0.25,
                12,
                { color: highlighted ? "FFFFFF" : accent },
              );
              text(
                slide,
                b.rows[0][col],
                x + 0.25,
                y + 0.65,
                w - 0.5,
                0.45,
                27,
                {
                  bold: true,
                  color: cellInk,
                },
              );
              for (let j = 0; j < data.length; j++)
                text(
                  slide,
                  [
                    ...b.rows[j + 1][0].map((run) => ({
                      ...run,
                      options: { ...run.options, color: cellMuted },
                    })),
                    { text: "　", options: {} },
                    ...b.rows[j + 1][col].map((run) => ({
                      ...run,
                      options: { ...run.options, bold: true, color: cellInk },
                    })),
                  ],
                  x + 0.25,
                  y + 1.28 + j * 0.46,
                  w - 0.5,
                  0.4,
                  17,
                );
            }
            y += cardHeight + 0.3;
          } else {
            room(2.5);
            const cw = (bodyW - 0.44) / 3;
            for (let j = 0; j < data.length; j++) {
              if (j && j % 3 === 0) {
                y += 2.3;
                room(2.1);
              }
              const x = M + (j % 3) * (cw + 0.22);
              if (style === "clarity" && layout === "timeline") {
                shape(slide, x, y + 0.8, cw + 0.22, 0.025, accent);
              } else {
                shape(
                  slide,
                  x,
                  y,
                  cw,
                  2.15,
                  style === "prism" ? "FFFFFF" : soft,
                );
                shape(slide, x, y, cw, 0.035, accent);
              }
              text(
                slide,
                String(j + 1).padStart(2, "0"),
                x + 0.2,
                y + 0.22,
                cw - 0.4,
                0.5,
                34,
                { color: accent, bold: true },
              );
              text(
                slide,
                b.rows[j + 1][0],
                x + 0.2,
                y + 0.87,
                cw - 0.4,
                0.45,
                16,
                {
                  color: muted,
                },
              );
              text(
                slide,
                b.rows[j + 1][1],
                x + 0.2,
                y + 1.28,
                cw - 0.4,
                0.38,
                20,
                {
                  bold: true,
                },
              );
              text(
                slide,
                b.rows[j + 1][2],
                x + 0.2,
                y + 1.77,
                cw - 0.4,
                0.3,
                13,
                {
                  color: muted,
                },
              );
            }
            y += 2.4;
          }
          continue;
        }
        const fontSize = head.length > 5 ? 14 : 17,
          widths = columnWidths(rows, bodyW),
          alignments = tableAlignments(rows, b.alignments),
          rowHeight = (row) =>
            Math.max(
              0.43,
              ...row.map(
                (cell, index) =>
                  ((lines(cell, widths[index] - 0.2, fontSize) * fontSize) /
                    72) *
                    1.36 +
                  0.2,
              ),
            ),
          headerHeight = rowHeight(head);
        if (!head.length || head.length > 10)
          fail("PPTX_LAYOUT_OVERFLOW", "表格列数过多", 422, {
            suggestion: "拆成多张表格",
          });
        let start = 0;
        while (start < data.length || (!data.length && start === 0)) {
          let batch = [],
            rowHeights = [headerHeight],
            height = headerHeight;
          if (headerHeight > bottom - top - 0.43)
            fail("PPTX_LAYOUT_OVERFLOW", "表格表头过高", 422, {
              suggestion: "缩短表头或拆分表格",
            });
          while (start + batch.length < data.length) {
            const row = data[start + batch.length],
              rh = rowHeight(row);
            if (rh + headerHeight > bottom - top)
              fail(
                "PPTX_LAYOUT_OVERFLOW",
                "单个表格行与重复表头超过安全区",
                422,
                { suggestion: "拆分过长单元格内容" },
              );
            if (height + rh > bottom - y) break;
            batch.push(row);
            rowHeights.push(rh);
            height += rh;
          }
          if (!batch.length && data.length) {
            more();
            continue;
          }
          if (!data.length && y + height > bottom) more();
          const nativeRows = [
            b.rows[0],
            ...b.rows.slice(start + 1, start + batch.length + 1),
          ].map((row, rowIndex) =>
            row.map((runs, column) => ({
              text: structuredClone(runs),
              options: {
                align: alignments[column],
                valign: "top",
                ...(rowIndex === 0
                  ? { bold: true, color: accent, fill: soft }
                  : {}),
              },
            })),
          );
          slide.addTable(nativeRows, {
            x: M,
            y,
            w: bodyW,
            h: height,
            fontFace: font,
            fontSize,
            color: ink,
            margin: 0.1,
            border: {
              type: "solid",
              pt: 0.6,
              color: dark ? "36536B" : "D8E3E5",
            },
            rowH: rowHeights,
            colW: widths,
            autoPage: false,
            fill: bg,
            paraSpaceAfterPt: 0,
          });
          objects.push({
            page: slides.length,
            x: M,
            y,
            w: bodyW,
            h: height,
            kind: "table",
            rows: [head, ...batch],
            columnWidths: widths,
            alignments,
          });
          start += batch.length;
          y += height + 0.22;
          if (start < data.length) more();
          if (!data.length) break;
        }
      } else if (b.type === "chart") {
        let c;
        try {
          c = chartSpec(JSON.parse(b.text), input.assets);
        } catch (e) {
          fail(e.code || "CHART_INVALID", e.message, 422, {
            page: pageIndex + 1,
          });
        }
        // Reserve room for source captions and explanatory points on the same slide.
        const h = 2.8;
        room(h + 0.45);
        if (["bar", "line", "pie"].includes(c.type)) {
          const series = (
            c.series || [{ name: c.title || "数值", values: c.values }]
          ).map((s) => ({ name: s.name, labels: c.labels, values: s.values }));
          slide.addChart(ppt.ChartType[c.type], series, {
            x: M,
            y,
            w: sideLayout ? bodyW * 0.66 : bodyW,
            h,
            showTitle: true,
            title: c.title || "",
            titleFontSize: 16,
            titleColor: ink,
            showLegend: series.length > 1 || c.type === "pie",
            legendColor: muted,
            legendFontSize: 14,
            catAxisLabelColor: muted,
            catAxisLabelFontSize: 14,
            valAxisLabelColor: muted,
            valAxisLabelFontSize: 14,
            showValue: c.type !== "line",
            dataLabelFormatCode:
              c.type === "pie"
                ? "0%"
                : labelNumberFormat(series.flatMap((item) => item.values)),
            chartColors: chartColors(c.type, dark,tokens?.color.accent).map(color),
            showCatName: c.type === "pie",
            showPercent: c.type === "pie",
            showCatNameInLegend: true,
            showBorder: false,
            showSerName: false,
            showMarker: true,
            valAxisTitle: c.unit || "",
            showValAxisTitle: !!c.unit,
            showLegendKey: false,
            layout: { x: 0.1, y: 0.15, w: 0.8, h: 0.7 },
            dataLabelPosition: c.type === "pie" ? "bestFit" : "outEnd",
            dataLabelColor: ink,
            showLine: true,
            lineSize: 2,
            legendPos: "b",
          });
        } else {
          const png = await graphic(chartSVG(c, dark,tokens?.color.accent)),
            meta = await sharp(png).metadata(),
            regionW = sideLayout ? bodyW * 0.66 : bodyW,
            scale = Math.min(regionW / meta.width, h / meta.height),
            graphicW = meta.width * scale,
            graphicH = meta.height * scale;
          slide.addImage({
            data: "image/png;base64," + png.toString("base64"),
            x: M + (regionW - graphicW) / 2,
            y: y + (h - graphicH) / 2,
            w: graphicW,
            h: graphicH,
          });
          ctx.diagnostics.push({
            code: "CHART_STATIC_FALLBACK",
            severity: "info",
            message: c.type + " 图表以高清图形嵌入，数据保留在源码",
            page: slides.length,
            component: c.type,
          });
        }
        text(
          slide,
          "来源：" + (c.source || "未提供") + "　单位：" + (c.unit || "未标明"),
          M,
          y + h + 0.05,
          bodyW,
          0.3,
          12,
          { color: muted },
        );
        y += h + 0.5;
        if (sideLayout) {
          sideStarted = true;
          y = top + 0.15;
        }
      } else if (["diagram", "image", "math", "math-inline", "motion"].includes(b.type)) {
        let data, h, animation;
        const backing = b.type === "image" ? input.assets.find(a=>a.reference===b.src||"assets/"+a.name===b.src) : null;
        const reusable = b.type === "motion" ? b.text : assetMotion(backing);
        if (reusable) {
          if(backing)ctx.used.add(backing.id);
          animation = registerMotion(reusable, input, ctx);
          data = await motionGIF(animation.spec, ctx.signal);
          h = layout === "showcase" ? 3.75 : 2.6;
        } else
        if (b.type === "diagram") {
          data = await graphic(await ctx.diagram(b.text));
          h = layout === "process" ? 2.5 : 3.15;
          ctx.diagnostics.push({
            code: "DIAGRAM_IMAGE",
            severity: "info",
            message: "Mermaid 以高清图形嵌入，源图示保留",
            page: slides.length,
          });
        } else if (b.type === "image") {
          data = await imageBytes(b);
          const [first, caption] = parts.blocks;
          const single = first === b && parts.blocks.length === 1;
          const captionOnly = first === b && parts.blocks.length === 2 &&
            caption.type === "text" && lines(plain(caption.runs), bodyW, tokens?.typography.slideBodyPt ?? 19) === 1;
          if (tokens && y === top && (single || captionOnly || (sideLayout && first === b))) {
            h = bottom - top - (sideLayout || single ? 0.25 : 0.85);
          } else h = layout === "showcase" ? 3.75 : 2.6;
        } else {
          let html;
          if (b.type === "math")
            html = katex.renderToString(b.text, {
              displayMode: true,
              throwOnError: true,
              trust: false,
            });
          else
            html = (b.children || [])
              .map((t) =>
                t.type === "math_inline"
                  ? katex.renderToString(t.content, {
                      trust: false,
                      throwOnError: true,
                    })
                  : escape(t.content),
              )
              .join("");
          data = await graphic(html, true);
          h = b.type === "math" ? 1.1 : 0.8;
          ctx.diagnostics.push({
            code: "MATH_IMAGE",
            severity: "info",
            message:
              b.type === "math-inline"
                ? "含行内公式的段落整体以高清图像嵌入，文字不可选择或原生编辑"
                : "公式使用高清 KaTeX 图像，非原生可编辑公式",
            page: slides.length,
          });
        }
        room(h + 0.2);
        const imageMeta = await sharp(data).metadata(),
          regionW = sideLayout ? bodyW * 0.66 : bodyW,
          ratio = Math.min(regionW / imageMeta.width, h / imageMeta.height),
          imageW = imageMeta.width * ratio,
          imageH = imageMeta.height * ratio;
        const imageBox = {
          x: M + (regionW - imageW) / 2,
          y: y + (h - imageH) / 2,
          w: imageW,
          h: imageH,
        };
        addSlidePicture(slide, imageBox, data, tokens ? backing : null, b.alt, animation);
        if (animation) motion.push({...animation,page:slides.length,x:(M+(regionW-imageW)/2)*72,y:(y+(h-imageH)/2)*72,width:imageW*72,height:imageH*72,pageWidth:W*72,pageHeight:H*72});
        objects.push({
          page: slides.length,
          ...imageBox,
          kind: b.type,
        });
        y += h + 0.25;
        if (sideLayout) {
          sideStarted = true;
          y = top + 0.15;
        }
      } else if (b.type === "text" || b.type === "code") {
        const size =
          b.type === "code"
            ? 15
            : b.heading
              ? 24
              : b.quote
                ? 18
                : layout === "cover"
                  ? 23
                  : layout === "statement"
                    ? 23
                    : (tokens?.typography.slideBodyPt??19);
        const width =
            (sideStarted ? bodyW * 0.32 : bodyW) - (b.listDepth ? 0.2 : 0),
          raw = b.type === "code" ? b.text : plain(b.runs);
        const maxLines = Math.floor(((bottom - top) * 72) / (size * 1.45));
        let segments = [];
        let segment = "";
        for (const ch of raw) {
          if (lines(segment + ch, width, size) > maxLines) {
            segments.push(segment);
            segment = ch;
          } else segment += ch;
        }
        if (segment) segments.push(segment);
        for (let segIndex = 0; segIndex < segments.length; segIndex++) {
          const seg = segments[segIndex],
            h = ((lines(seg, width, size) * size) / 72) * 1.45 + 0.12;
          room(h);
          if (b.quote || b.type === "code") {
            shape(
              slide,
              (sideStarted ? M + bodyW * 0.68 : M) - 0.1,
              y - 0.05,
              width + 0.1,
              h + 0.06,
              soft,
            );
            if (b.quote)
              shape(
                slide,
                (sideStarted ? M + bodyW * 0.68 : M) - 0.1,
                y - 0.05,
                0.045,
                h + 0.06,
                accent,
              );
          }
          const runs = segments.length === 1 && b.runs ? b.runs : seg;
          text(
            slide,
            runs,
            (sideStarted ? M + bodyW * 0.68 : M) + (b.listDepth ? 0.25 : 0),
            y,
            width,
            h,
            sideStarted ? Math.min(size, 18) : size,
            {
              bold: !!b.heading,
              color: b.heading ? accent : ink,
              ...(b.listDepth ? { bullet: { indent: 16 }, hanging: 4 } : {}),
              ...(b.type === "code" ? { fontFace: "Liberation Mono" } : {}),
            },
          );
          y += h + 0.13;
        }
      }
    }
  }
  const total = slides.length;
  for (let i = 0; i < total; i++) {
    const ch = cfg.chrome,
      show = !ch || i > 0 || ch.showOnFirstPage !== false,
      fill = (s) =>
        String(s || "").replace(
          /\{(project|title|page|pages)\}/g,
          (_, k) =>
            ({
              project: input.project.name,
              title: input.note.title,
              page: i + 1,
              pages: total,
            })[k],
        );
    if (!ch) {
      if (!briefingSlides.has(slides[i]))
        shape(
          slides[i],
          M,
          6.86,
          bodyW,
          0.01,
          mix("#" + ink, "#" + bg, 0.23).slice(1),
        );
      text(
        slides[i],
        briefingSlides.get(slides[i]) ||
          (input.note.isExample
            ? "DESIGN REFERENCE · 合成案例"
            : input.project.name),
        M,
        7.02,
        8,
        0.2,
        11,
        { color: muted },
      );
      text(slides[i], `${i + 1} / ${total}`, 10.7, 7.02, 2, 0.2, 11, {
        color: muted,
        align: "right",
      });
    } else if (show) {
      if (ch.header?.enabled) {
        text(slides[i], fill(ch.header.left), M, 0.14, 6, 0.2, 10, {
          color: muted,
        });
        text(slides[i], fill(ch.header.right), 7, 0.14, 5.7, 0.2, 10, {
          color: muted,
          align: "right",
        });
      }
      if (ch.footer?.enabled) {
        text(slides[i], fill(ch.footer.left), M, 7.02, 6, 0.2, 10, {
          color: muted,
        });
        text(slides[i], fill(ch.footer.right), 7, 7.02, 5.7, 0.2, 10, {
          color: muted,
          align: "right",
        });
      }
      if (ch.pageNumbers?.enabled)
        text(slides[i], `${i + 1} / ${total}`, 11.5, 7.25, 1.2, 0.18, 10, {
          color: muted,
          align: "right",
        });
    }
  }
  const file = path.join(outDir, "document.pptx");
  await ppt.writeFile({ fileName: file, compression: true });
  await fs.writeFile(
    path.join(outDir, "layout.json"),
    JSON.stringify({ width: W, height: H, slides: total, objects }, null, 2),
  );
  let previewStatus = "unavailable",
    previewPath,
    diagnostics = [];
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-lo-"));
  try {
    await fs.mkdir(outDir + "/preview", { recursive: true });
    await exec(
      process.env.SOFFICE_PATH || "libreoffice",
      [
        "-env:UserInstallation=" + new URL("file://" + profile).href,
        "--headless",
        "--convert-to",
        "pdf",
        "--outdir",
        path.resolve(outDir, "preview"),
        path.resolve(file),
      ],
      { timeout: 60000, maxBuffer: 1024 * 1024, signal: ctx.signal },
    );
    previewPath = path.join(outDir, "preview", "document.pdf");
    const pdf = await PDFDocument.load(await fs.readFile(previewPath));
    if (pdf.getPageCount() !== total)
      fail("PPTX_PREVIEW_MISMATCH", "实际转换页数与 PPTX 不一致", 422);
    if (motion.length) {
      await pdf.attach(Buffer.from(JSON.stringify({schema:1,motion})), "vibenotes-motion.json", {mimeType:"application/json"});
      await fs.writeFile(previewPath, await pdf.save());
    }
    previewStatus = "ready";
  } catch (e) {
    ctx.signal?.throwIfAborted();
    if (e.code === "ENOENT")
      diagnostics.push({
        code: "PREVIEW_UNAVAILABLE",
        severity: "warning",
        message: "缺少 LibreOffice，PPTX 已生成；无法生成正式预览",
      });
    else
      diagnostics.push({
        code: "PREVIEW_FAILED",
        severity: "warning",
        message: "LibreOffice 转换失败，原生 PPTX 仍可下载",
      });
  } finally {
    await fs.rm(profile, { recursive: true, force: true });
  }
  ctx.diagnostics.push(...diagnostics);
  if (motion.length) ctx.diagnostics.push({code:"PPTX_MOTION_VIEWER",severity:"info",message:"动画作为循环 GIF 嵌入 PPTX；PowerPoint 放映时播放，编辑视图及部分 Office 阅读器显示首帧。"});
  return {
    filePath: file,
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    extension: "pptx",
    previewPath: previewStatus === "ready" ? previewPath : undefined,
    previewMime: previewStatus === "ready" ? "application/pdf" : undefined,
    previewStatus,
    pages: total,
    motion,
  };
}
