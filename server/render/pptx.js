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
import { slideMotion, applySlideMotion } from "./slide-motion.js";
import { letteringEnvironment } from "./folio-fonts.js";
import { studioLayouts, readStudioPage } from "./studio-layouts.js";
import { folioLayouts, folioGuide } from "../../shared/folio-layouts.js";
import { reviewTables } from "../../shared/academic-masters.js";
import { researchLayouts, inverseResearchPage } from "./research-layouts.js";
import { chartSpec, chartSVG, chartColors } from "./charts.js";
import {coverRegions,shortStructure} from "./slide-structures.js";
import { context, katexCSS, diagram } from "./browser.js";
import { escape, fail, hash } from "../core/utils.js";
import { loadDocumentFonts } from "./fonts.js";
import { mix } from "./theme.js";
import { briefingLayouts, drawBriefing } from "./briefing.js";
import { registerMotion, assetMotion, motionGIF } from "./motion-export.js";
import { edgeText } from "./page-furniture.js";
import { tableSpec } from "./tables.js";
import { RenderCache } from "./render-cache.js";
const exec = promisify(execFile);
const graphicCache = new RenderCache(20 * 1024 * 1024);
function rich(children = [], destinations) {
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
            : link && destinations?.get(decodeURIComponent(link.slice(1)))
              ? {
                  hyperlink: {
                    slide: destinations.get(decodeURIComponent(link.slice(1))),
                  },
                }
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
          row.push(rich(children, ctx.destinations));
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
          runs: rich(t.children, ctx.destinations),
          heading,
          listDepth,
          quote,
          children: t.children,
        });
      heading = 0;
      continue;
    }
    if (t.type === "fence" && t.info.trim() === "table") {
      const spec = tableSpec(t.content);
      if (spec.caption)
        blocks.push({
          type: "text",
          text: spec.caption,
          runs: rich(md.parseInline(spec.caption, {})[0].children),
          heading: 3,
          tableTitle: true,
        });
      blocks.push({
        type: "table",
        rows: spec.grid.map((row) =>
          row.map((cell) => rich(md.parseInline(cell, {})[0].children)),
        ),
        alignments: [],
      });
      const detail = [spec.unit, spec.notes, spec.source]
        .filter(Boolean)
        .join(" · ");
      if (detail)
        blocks.push({
          type: "text",
          text: detail,
          runs: [{ text: detail, options: {} }],
          caption: true,
        });
      if (
        spec.rows.some((row) =>
          row.cells.some((c) => c.colspan > 1 || c.rowspan > 1),
        )
      )
        ctx.diagnostics.push({
          code: "TABLE_SPANS_EXPANDED",
          severity: "info",
          page,
          message: "合并表格在 PPTX 中展开为原生网格，同一合并区重复显示原值。",
        });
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
    title,
    blocks,
    motion: slideMotion(tokens, page),
    chapter: tokens.find(t=>t.type==="vn_comment" && /^<!--\s*chapter:/.test(t.content))?.content.match(/^<!--\s*chapter:\s*([^<>\n]{1,16}?)\s*-->\s*$/)?.[1]?.trim(),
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
    diagram(source, {
      ...ctx,
      design: input.note.renderConfig,
      tokens: input.design?.tokens,
    });
  const ppt = new PptxGenJS();
  const layoutSpec = input.design?.layout;
  const meta = input.documentModel?.metadata || {};
  if (layoutSpec?.widthIn) {
    ppt.defineLayout({
      name: "VN_CANVAS",
      width: layoutSpec.widthIn,
      height: layoutSpec.heightIn,
    });
    ppt.layout = "VN_CANVAS";
  } else ppt.layout = "LAYOUT_WIDE";
  ppt.author = Array.isArray(meta.author)
    ? meta.author.join("、")
    : meta.author || "VibeNotes";
  ppt.subject = input.project.name;
  ppt.title = input.note.title;
  ppt.lang = meta.language || "zh-CN";
  ppt.company = "VibeNotes";
  const cfg = input.note.renderConfig,
    style = cfg.style || "clarity",
    tokens = input.design?.tokens,
    v = tokens?.semantic || {},
    adaptive =
      !!tokens &&
      (!cfg.style ||
        cfg.style === "default" ||
        Object.keys(cfg.overrides || {}).length > 0 ||
        Object.keys(cfg.templateOverrides || {}).length > 0),
    safe = layoutSpec?.safeIn,
    dark = tokens?.color.dark ?? style === "meridian",
    bg = color(cfg.background || "#fffaf5"),
    ink = color(cfg.text || "#25354a"),
    accent = color(cfg.accent || "#315d8c"),
    soft = tokens
      ? color(tokens.color.wash)
      : cfg.appearance === "custom"
        ? color(mix("#" + accent, "#" + bg, 0.09))
        : dark
          ? "1D3851"
          : style === "prism"
            ? "E6F0ED"
            : "F3EEE8",
    muted = tokens
      ? color(tokens.color.muted)
      : cfg.appearance === "custom"
        ? color(mix("#" + ink, "#" + bg, 0.72))
        : dark
          ? "AEC5D3"
          : "627383",
    font = cfg.font === "serif" ? "Noto Serif CJK SC" : "Noto Sans CJK SC";
  const headFont =
    tokens?.typography.headingRole === "serif"
      ? "Noto Serif CJK SC"
      : "Noto Sans CJK SC";
  ppt.theme = { headFontFace: headFont, bodyFontFace: font, lang: ppt.lang };
  const objects = [],
    motion = [],
    slides = [],
    briefingSlides = new Map(),
    W = layoutSpec?.widthIn ?? 13.333333,
    H = layoutSpec?.heightIn ?? 7.5,
    M = safe?.left ?? 0.63,
    bodyW = W - M - (safe?.right ?? M),
    gap = v["slide.gutter"] ?? 0.32,
    bottom = H - (safe?.bottom ?? 0.9);
  let top = safe?.top ?? 2.04,
    activeNode,
    currentSource;
  const slideMeta = new Map(),
    masterName = "VN_Publication";
  if (tokens) {
    ppt.defineSlideMaster({
      title: masterName,
      background: { color: bg },
      margin: [top, safe.right, safe.bottom, M],
      objects: [
        {
          rect: {
            x: 0,
            y: 0,
            w: W,
            h: v["graphic.stroke.strong"] / 72,
            fill: { color: accent },
            line: { transparency: 100 },
          },
        },
      ],
    });
  }
  const makePage = () =>
    tokens ? ppt.addSlide({ masterName }) : ppt.addSlide();
  const origin = () => ({
    nodeId: activeNode?.id,
    line: activeNode?.line ?? currentSource,
  });
  const shape = (slide, x, y, w, h, fill, lineColor = fill) => {
    slide.addShape(ppt.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color: fill },
      line: { color: lineColor, width: v["graphic.stroke.thin"] ?? 0.6 },
    });
  };
  const text = (
    slide,
    runs,
    x,
    y,
    w,
    h,
    size = tokens?.typography.slideBodyPt ?? 19,
    opts = {},
  ) => {
    if (x < 0 || y < 0 || x + w > W + 0.01 || y + h > H + 0.01)
      fail("PPTX_LAYOUT_OVERFLOW", "文本盒超出幻灯片范围", 422, {
        ...origin(),
        page: slides.indexOf(slide) + 1,
        actual: { x, y, w, h },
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
      paraSpaceAfterPt: 0,
      ...opts,
    });
    objects.push({
      page: slides.indexOf(slide) + 1,
      ...origin(),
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
      return sharp(asset.data)
        .resize({ width: 1800, height: 1350, fit: "inside" })
        .png()
        .toBuffer();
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
    const slide = makePage();
    slides.push(slide);
    slide.background = { color: bg };
    slideMeta.set(slide, {
      title,
      layout,
      section: section || title,
      continued: cont,
    });
    if (adaptive) {
      const hero = !cont && ["cover", "statement", "section"].includes(layout);
      const label =
        section ||
        sectionLabels[layout] ||
        { toc: "目录", section: "章节", summary: "总结", visual: "图版" }[
          layout
        ] ||
        "正文";
      const tagY = Math.max(
        0.48,
        v["chrome.header.offset"] + v["chrome.header.height"] + 0.1,
      );
      const titleY = hero
        ? Math.max(tagY + 0.48, H * 0.245)
        : v["slide.title.top"];
      const heading = title + (cont ? " · 续" : "");
      const pt = hero ? v["type.size.title"] : v["type.size.h1"];
      const th = Math.max(
        0.45,
        (lines(heading, bodyW - 0.12, pt) * pt * 1.35) / 72 + 0.07,
      );
      if (th + titleY > bottom - 0.45)
        fail("PPTX_LAYOUT_OVERFLOW", "标题超出画布可读区", 422, {
          ...origin(),
          page: slides.length,
          actual: { titleY, th, bottom },
          suggestion: "缩短标题或扩大画布",
        });
      const fieldLabel=v["slide.master.label"];
      const academic=fieldLabel==="技术评审";
      const studio=academic||fieldLabel==="VibeNotes";
      if(studio&&!hero&&titleY-tagY>.26){
        const wash=mix("#"+accent,"#"+bg,.065).slice(1);
        shape(slide,0,.035,W,tagY+.37,wash);
        shape(slide,M,tagY+.36,1.15,.032,accent);
        text(slide,String(slides.length).padStart(2,"0"),W-M-.8,tagY-.18,.8,.46,21,
          {bold:true,fontFace:"Liberation Mono",color:accent,align:"right",valign:"middle"});
      }
      if (titleY - tagY > 0.26) {
        const head = v["slide.master.label"] || input.project.name;
        text(
          slide,
          head + "   /   " + label,
          M,
          hero ? titleY - 0.48 : tagY,
          studio&&!hero?bodyW-1:bodyW,
          0.29,
          v["type.size.note"],
          { color: accent, bold: true },
        );
      }
      text(slide, heading, M, titleY, bodyW, th, pt, {
        bold: true,
        fontFace: headFont,
      });
      top = Math.max(safe.top, titleY + th + 0.12);
      if (hero)
        shape(
          slide,
          M,
          top - 0.035,
          Math.min(bodyW * 0.2, 1.35),
          0.025,
          accent,
        );
      return slide;
    }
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
      cover ? 57 : statement ? 49 : (tokens?.typography.slideTitlePt ?? 34),
      {
        bold: true,
        fontFace:
          style === "prism" && (cover || statement)
            ? "Noto Serif CJK SC"
            : tokens?.typography.headingRole === "sans"
              ? "Noto Sans CJK SC"
              : font,
      },
    );
    return slide;
  };
  const parsed = splitPages(input.note.content, "pptx");
  // Source pages are logical. Resolve internal links after every continuation
  // slide is known, so the final relationships point at physical slide numbers.
  const logicalPages = new Map();
  const transitions = new Map();
  const frames = new Map();
  const lettering = new Set();
  const outline = input.documentModel?.pages ?? [];
  const pages = parsed.map(({source},i)=>slideBlocks(source,ctx,i+1));
  const chapterNames = [...new Set(pages.map(p=>p.chapter).filter(Boolean))];
  ctx.destinations = new Map(
    (input.documentModel?.nodes ?? [])
      .filter((n) => n.anchor)
      .map((n) => [n.anchor, n.page]),
  );
  for (let pageIndex = 0; pageIndex < parsed.length; pageIndex++) {
    logicalPages.set(pageIndex + 1, slides.length + 1);
    const source = parsed[pageIndex].source,
      parts = pages[pageIndex];
    if (parts.motion) transitions.set(slides.length + 1, parts.motion);
    let layout = hint(source) || (pageIndex === 0 ? "cover" : "content");
    const pageNodes =
      input.documentModel?.nodes.filter(
        (n) => n.page === pageIndex + 1 && n.kind !== "directive",
      ) || [];
    parts.title ||= pageIndex
      ? input.note.title + " · " + (pageIndex + 1)
      : input.note.title;
    if (layout === "toc" && !parts.blocks.length) {
      for (const item of outline.filter(
        (p) =>
          p.number !== pageIndex + 1 &&
          p.title &&
          !["cover", "toc"].includes(p.role),
      )) {
        const label =
          String(parts.blocks.length + 1).padStart(2, "0") + "　" + item.title;
        parts.blocks.push({
          type: "text",
          text: label,
          runs: [
            { text: label, options: { hyperlink: { slide: item.number } } },
          ],
        });
      }
    }
    currentSource = parsed[pageIndex].line;
    activeNode = pageNodes.find((n) => n.kind === "heading");
    if (!pageIndex && tokens) {
      const author = Array.isArray(meta.author)
        ? meta.author.join("、")
        : meta.author;
      const intro = [
        meta.subtitle,
        [author, meta.date, meta.version]
          .filter((x) => x !== undefined)
          .join(" · "),
        meta.abstract,
        meta.keywords?.join(" · "),
      ].filter(Boolean);
      parts.blocks.unshift(
        ...intro.map((value) => ({
          type: "text",
          text: value,
          runs: [{ text: value, options: {} }],
          subtitle: value === meta.subtitle,
          caption: value !== meta.abstract && value !== meta.subtitle,
        })),
      );
    }
    if (!adaptive && parts.title.length > 85)
      fail("PPTX_LAYOUT_OVERFLOW", "标题过长，无法保持可读字号", 422, {
        page: pageIndex + 1,
        suggestion: "将标题控制在两行，细节移入正文",
      });
    if(adaptive&&(layout==="cover"||layout==="statement")){
      const regions=coverRegions({parts,M,bodyW,bottom,v,lines,plain});
      const backing=regions&&input.assets.find(a=>a.reference===regions.image.src||"assets/"+a.name===regions.image.src);
      if(backing&&!assetMotion(backing)){
        const {left,image,w,x,start,headingHeight,intro}=regions;
        const slide=makePage();
        slides.push(slide);
        slide.background={color:bg};
        slideMeta.set(slide,{title:parts.title,layout,section:parts.section||parts.title});
        if(parts.notes)slide.addNotes(parts.notes);
        if(parts.section)text(slide,parts.section,M,start-.56,left,.39,Math.max(14,v["type.size.note"]),{color:accent,bold:true});
        text(slide,regions.heading,M,start,left,headingHeight,v["type.size.title"],{fontFace:headFont,bold:true});
        let copyY=start+headingHeight+.24;
        for(const [i,row] of intro.entries()){
          text(slide,row.runs,M,copyY,left,row.h,row.size,{color:i?muted:accent});
          copyY+=row.h+.17;
        }
        const bytes=await imageBytes(image),meta=await sharp(bytes).metadata();
        const ratio=Math.min(w/meta.width,(bottom-.84)/meta.height);
        const imageBox={w:meta.width*ratio,h:meta.height*ratio,x:x+(w-meta.width*ratio)/2,y:(bottom+.72-meta.height*ratio)/2};
        addSlidePicture(slide,imageBox,bytes,backing,image.alt,false);
        objects.push({page:slides.length,...imageBox,kind:"image",...origin()});
        continue;
      }
    }
    if (studioLayouts.has(layout)) {
      parts.studio=readStudioPage(parts,layout,plain);
      if(!parts.studio){
        const spec = layout.startsWith("review-") && reviewTables[layout.slice(7)];
        const folio = folioLayouts[layout];
        const message = folio
          ? `${folio.role}需导语、三级短题、${folio.images} 幅图片和 ${folio.points} 组四级分题与说明。${folioGuide(folio).slice(1).join("。")} 本页已改用可续页版式，保留原文。`
          : spec
          ? `${layout} 需 ${spec[0]}–${spec[1]} 行数据，列序为 ${spec[3]} 请核对表格、导语和说明组数。本页已按普通内容排版，保留原文。`
          : "内容结构有变化，已切换至可续页版式。";
        ctx.diagnostics.push({code:"SLIDE_REFLOW",severity:"info",page:pageIndex+1,message});
        layout="content";
      }
    }
    if (briefingLayouts.has(layout)) {
      if (layoutSpec?.aspect && layoutSpec.aspect !== "16:9")
        fail(
          "DESIGN_CONFLICT",
          "专用 briefing 版式要求 16:9，普通演示可以使用当前画布",
          422,
          { page: pageIndex + 1, line: currentSource, field: "slide.size" },
        );
      const slide = parts.studio ? ppt.addSlide() : makePage();
      slides.push(slide);
      slideMeta.set(slide,{title:parts.title,layout,section:parts.section||parts.title});
      briefingSlides.set(slide, parts.studio ? {studio:true} : researchLayouts.has(layout) ? {citation:parts.citation || input.project.name, inverse:inverseResearchPage(layout,v["slide.master.label"])} : parts.citation || input.project.name);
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
        series: v["slide.master.label"],
        lettering,
        chapter:parts.chapter,
        chapterNames,
        // DrawingML picture crops and gradients stay editable, independently
        // of whether an author enables slide transitions.
        frame: (settings, name) => {
          const page = slides.length;
          if(!frames.has(page)) frames.set(page, []);
          return "VN:frame:" + (frames.get(page).push(settings) - 1) + ":" + name;
        },
        pageCount:parsed.length,
        labelNumberFormat,
        imageBytes,
        track: (kind,box)=>objects.push({page:slides.length,...origin(),...box,kind}),
        // Match normal slide export: place live vectors with their PNG fallback
        // and embed the actual animation, including its presenter metadata.
        async plateImage(block,frame,objectName){
          const asset=input.assets.find(a=>a.reference===block.src||"assets/"+a.name===block.src);
          const spec=assetMotion(asset);
          if(spec)ctx.used.add(asset.id);
          const animation=spec&&registerMotion(spec,input,ctx);
          const data=animation?await motionGIF(animation.spec,ctx.signal):await imageBytes(block);
          const meta=await sharp(data).metadata();
          const r=Math.min(frame.w/meta.width,frame.h/meta.height);
          const w=meta.width*r,h=meta.height*r;
          const box={x:frame.x+(frame.w-w)/2,y:frame.y+(frame.h-h)/2,w,h};
          addSlidePicture(slide,{...box,objectName},data,asset,block.alt,!!animation);
          if(animation)motion.push({...animation,page:slides.length,x:box.x*72,y:box.y*72,
             width:w*72,height:h*72,pageWidth:W*72,pageHeight:H*72});
          return box;
        }
      });
      if (parts.notes) slide.addNotes(parts.notes);
      continue;
    }
    let sideStarted = false;
    const sideLayout = ["evidence", "showcase", "image-text"].includes(layout);
    const columnCount =
      layout === "three-column"
        ? 3
        : ["two-column", "columns"].includes(layout)
          ? 2
          : layout === "content"
            ? (v["slide.columns"] ?? 1)
            : 1;
    const columnWidth = (bodyW - gap * (columnCount - 1)) / columnCount;
    let column = 0,
      lowWater = 0;
    let slide = newSlide(parts.title, layout, false, parts.section),
      y = adaptive
        ? top
        : layout === "cover"
          ? 4.05
          : layout === "statement"
            ? 3.6
            : top;
    if (parts.notes) slide.addNotes(parts.notes);
    let columnTop = y;
    const more = (flow = false) => {
      if (flow && column < columnCount - 1) {
        lowWater = Math.max(lowWater, y);
        column++;
        y = columnTop;
        return;
      }
      column = 0;
      lowWater = 0;
      sideStarted = false;
      ctx.diagnostics.push({
        code: "SLIDE_CONTINUED",
        rule: "S04-R05",
        severity: "info",
        ...origin(),
        page: slides.length + 1,
        message: "正文已按画布安全区续页",
      });
      slide = newSlide(parts.title, layout, true, parts.section);
      y = columnTop = top;
      if (parts.notes) slide.addNotes(parts.notes);
    };
    const room = (h, flow = false) => {
      if (y + h > bottom + 0.001) {
        more(flow);
        if (y + h > bottom)
          fail("PPTX_LAYOUT_OVERFLOW", "组件无法容纳在单页安全区", 422, {
            page: pageIndex + 1,
            suggestion: "缩短组件或拆分数据",
          });
      }
    };
    let nodeIndex = 0;
    const ordered = pageNodes.filter(
      (n) => n !== activeNode && n.kind !== "list",
    );
    const columnBudget = Math.ceil(
      parts.blocks.filter((b) => ["code", "text"].includes(b.type)).length /
        columnCount,
    );
    let columnItems = 0,
      afterSpanningBlock = false;
    for (const b of parts.blocks) {
      if (!b.caption && !b.subtitle)
        activeNode =
          ordered[b.tableTitle ? nodeIndex : nodeIndex++] || activeNode;
      if (activeNode?.layout?.breakBefore && y > top) more();
      if (!["text", "code"].includes(b.type)) {
        afterSpanningBlock = true;
        if (sideStarted) more();
        if (column) {
          y = Math.max(y, lowWater);
          column = 0;
          lowWater = 0;
        }
      }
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
        if(adaptive&&activeNode?.component){
          const nextY=shortStructure({instance:input.instances?.get(activeNode.id),slide,layout,rows,runs:b.rows,lines,text,shape,M,y,bodyW,accent,muted,ink,rule:color(tokens.color.rule),v,bottom});
          if(nextY!==undefined){y=nextY;continue;}
        }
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
        const fontSize = v["table.fontSize"] ?? (head.length > 5 ? 14 : 17),
          padding = v["table.cellPadding"] ?? 0.1,
          widths =
            activeNode?.layout?.widths?.length === head.length
              ? activeNode.layout.widths.map((x) => (x * bodyW) / 100)
              : columnWidths(rows, bodyW),
          alignments = tableAlignments(rows, b.alignments).map((a, i) =>
            a === "right" && !b.alignments[i]
              ? (v["table.numeric.align"] ?? a)
              : a,
          ),
          rowHeight = (row) =>
            Math.max(
              0.43,
              ...row.map(
                (cell, index) =>
                  ((lines(cell, widths[index] - padding * 2, fontSize) *
                    fontSize) /
                    72) *
                    1.36 +
                  padding * 2,
              ),
            ),
          headerHeight = rowHeight(head);
        if (!head.length || head.length > 10)
          fail("PPTX_LAYOUT_OVERFLOW", "表格列数过多", 422, {
            suggestion: "拆成多张表格",
          });
        if (
          headerHeight > bottom - top - 0.43 ||
          (data.length && headerHeight + rowHeight(data[0]) > bottom - top)
        )
          more();
        let start = 0;
        while (start < data.length || (!data.length && start === 0)) {
          const header = !start || v["table.repeatHeader"] !== false;
          let batch = [],
            rowHeights = header ? [headerHeight] : [],
            height = header ? headerHeight : 0;
          if (headerHeight > bottom - top - 0.43)
            fail("PPTX_LAYOUT_OVERFLOW", "表格表头过高", 422, {
              suggestion: "缩短表头或拆分表格",
            });
          while (start + batch.length < data.length) {
            const row = data[start + batch.length],
              rh = rowHeight(row);
            if (rh + (header ? headerHeight : 0) > bottom - top)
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
            ...(header ? [b.rows[0]] : []),
            ...b.rows.slice(start + 1, start + batch.length + 1),
          ].map((row, rowIndex) =>
            row.map((runs, column) => ({
              text: structuredClone(runs),
              options: {
                align: alignments[column],
                valign: "top",
                ...(header && rowIndex === 0
                  ? {
                      bold: true,
                      color: accent,
                      fill: v["table.style"] === "three-line" ? bg : soft,
                    }
                  : v["table.style"] === "tinted" && rowIndex % 2 === 0
                    ? { fill: soft }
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
            margin: padding,
            border: [0, 1, 2, 3].map((side) => ({
              type:
                side % 2 || v["table.style"] === "three-line"
                  ? "none"
                  : "solid",
              pt: v["table.rule.width"] ?? 0.6,
              color: tokens
                ? color(tokens.color.rule)
                : dark
                  ? "36536B"
                  : "D8E3E5",
            })),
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
            ...origin(),
            rows: header ? [head, ...batch] : batch,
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
        if (bottom - top < 2.4) more();
        const h = Math.min(
          c.type==="panels" ? 3.6 : adaptive && sideLayout ? 3.65 : adaptive&&layout==="chart"?bottom-top-.65:2.8,
          bottom - top - 0.54,
        );
        room(h + 0.48);
        if (["bar", "line", "pie"].includes(c.type) && !c.interval && !c.annotation && !c.monochrome && !c.focus) {
          const series = (
            c.series || [{ name: c.title || "数值", values: c.values }]
          ).map((s) => ({ name: s.name, labels: c.labels, values: s.values }));
          slide.addChart(ppt.ChartType[c.type], series, {
            x: M,
            y,
            w: sideLayout ? bodyW * 0.66 : bodyW,
            h,
            showTitle: !!c.title,
            title: c.title || "",
            ...(c.type==="bar"&&series.every(s=>s.values.every(v=>v>=0))?{valAxisMinVal:0}:{}),
            ...(c.type==="bar"&&series.some(s=>s.values.some(v=>v<0))&&series.every(s=>s.values.every(v=>v<=0))?{valAxisMaxVal:0}:{}),
            titleFontSize: 16,
            titleColor: ink,
            showLegend:
              v["chart.legend"] === "always" ||
              (v["chart.legend"] !== "none" &&
                (series.length > 1 || c.type === "pie")),
            legendColor: muted,
            legendFontSize: v["chart.label.size"] ?? 14,
            catAxisLabelColor: muted,
            catAxisLabelFontSize: v["chart.label.size"] ?? 14,
            valAxisLabelColor: muted,
            valAxisLabelFontSize: v["chart.label.size"] ?? 14,
            showValue: c.type !== "line",
            dataLabelFormatCode:
              c.type === "pie"
                ? "0%"
                : labelNumberFormat(series.flatMap((item) => item.values)),
            chartColors: (tokens?.color.data ?? chartColors(c.type, dark)).map(
              color,
            ),
            catAxisLineColor: color(v["chart.axis.line"] ?? "#64748b"),
            valAxisLineColor: color(v["chart.axis.line"] ?? "#64748b"),
            valGridLine: {
              style: v["chart.grid"] === false ? "none" : "solid",
              color: color(tokens?.color.rule ?? "#dce1e8"),
            },
            lineDataSymbol:
              v["chart.marker"] === "none" ||
              (v["chart.marker"] === "auto" && c.labels.length > 24)
                ? "none"
                : "circle",
            showCatName: c.type === "pie",
            showPercent: c.type === "pie",
            showCatNameInLegend: true,
            showBorder: false,
            showSerName: false,
            showMarker: true,
            valAxisTitle: c.unit || "",
            showValAxisTitle: !!c.unit,
            showLegendKey: false,
            ...(adaptive
              ? {}
              : { layout: { x: 0.1, y: 0.15, w: 0.8, h: 0.7 } }),
            dataLabelPosition: c.type === "pie" ? "bestFit" : "outEnd",
            dataLabelColor: ink,
            showLine: true,
            lineSize: v["chart.series.stroke"] ?? 2,
            legendPos: "b",
          });
        } else {
          const png = await graphic(
              chartSVG(c, dark, tokens?.color.accent, "standard", tokens),
            ),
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
          (c.title&&(!["bar","line","pie"].includes(c.type)||c.interval||c.annotation||c.monochrome||c.focus)?c.title+"　":"")+"来源：" + (c.source || "未提供") + "　单位：" + (c.unit || "未标明"),
          M,
          y + h + 0.05,
          sideLayout ? bodyW * 0.66 : bodyW,
          0.38,
          v["type.size.caption"] ?? 12,
          { color: muted },
        );
        objects.push({
          page: slides.length,
          ...origin(),
          kind: "chart",
          x: M,
          y,
          w: sideLayout ? bodyW * 0.66 : bodyW,
          h,
        });
        y += h + (v["space.figure.block"] ?? 0.16) + 0.34;
        if (sideLayout) {
          sideStarted = true;
          y = top + 0.15;
        }
      } else if (
        ["diagram", "image", "math", "math-inline", "motion"].includes(b.type)
      ) {
        let data, h, animation;
        const backing =
          b.type === "image"
            ? input.assets.find(
                (a) => a.reference === b.src || "assets/" + a.name === b.src,
              )
            : null;
        const reusable = b.type === "motion" ? b.text : assetMotion(backing);
        if (reusable) {
          if (backing) ctx.used.add(backing.id);
          animation = registerMotion(reusable, input, ctx);
          data = await motionGIF(animation.spec, ctx.signal);
          h = layout === "showcase" ? 3.75 : 2.6;
        } else if (b.type === "diagram") {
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
          const captionOnly =
            first === b &&
            parts.blocks.length === 2 &&
            caption.type === "text" &&
            lines(
              plain(caption.runs),
              bodyW,
              tokens?.typography.slideBodyPt ?? 19,
            ) === 1;
          if (
            tokens &&
            y === top &&
            (single || captionOnly || (sideLayout && first === b))
          ) {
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
        if (bottom - top < h + 0.2 && top > safe?.top + 0.35) more();
        h =
          layout === "visual"
            ? bottom - top - 0.2
            : Math.min(h, bottom - top - 0.2);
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
        addSlidePicture(
          slide,
          imageBox,
          data,
          tokens ? backing : null,
          b.alt,
          animation,
        );
        if (animation)
          motion.push({
            ...animation,
            page: slides.length,
            x: (M + (regionW - imageW) / 2) * 72,
            y: (y + (h - imageH) / 2) * 72,
            width: imageW * 72,
            height: imageH * 72,
            pageWidth: W * 72,
            pageHeight: H * 72,
          });
        objects.push({
          page: slides.length,
          ...imageBox,
          kind: b.type,
          ...origin(),
        });
        y += h + (v["space.figure.block"] ?? 0.25);
        if (sideLayout) {
          sideStarted = true;
          y = top + 0.15;
        }
      } else if (b.type === "text" || b.type === "code") {
        if (afterSpanningBlock) {
          columnTop = y;
          columnItems = 0;
          afterSpanningBlock = false;
        }
        const code = b.type === "code",
          indent = Math.min(3, b.listDepth ?? 0) * (v["list.indent"] ?? 0.23);
        const size = code
          ? (v["code.size"] ?? 15)
          : b.subtitle
            ? (v["type.size.subtitle"] ?? 24)
            : b.caption
              ? (v["type.size.caption"] ?? 13)
              : b.heading
                ? (v["type.size.subtitle"] ?? 24)
                : !adaptive && ["cover", "statement"].includes(layout)
                  ? 23
                  : (v["type.size.body"] ?? 19);
        const lineHeight = (v["type.lineHeight.body"] ?? 1.25) * 1.18;
        const margin = v["slide.text.margin"] ?? 0;
        const before = (v["space.paragraph.before"] ?? 0) / 72;
        const after =
          (b.listDepth
            ? (v["list.gap"] ?? 5)
            : (v["space.paragraph.after"] ?? 9)) / 72;
        if (
          columnCount > 1 &&
          column < columnCount - 1 &&
          columnItems >= columnBudget
        ) {
          more(true);
          columnItems = 0;
        }
        columnItems++;
        const numbered =
          activeNode?.layout?.lineNumbers ?? v["code.lineNumbers"];
        const raw = code
          ? numbered
            ? b.text
                .trimEnd()
                .split("\n")
                .map((line, i) => String(i + 1).padStart(2) + "  " + line)
                .join("\n")
            : b.text
          : plain(b.runs);
        let offset = 0;
        while (offset < raw.length) {
          const inset =
            b.quote || code ? (v["space.component.inner"] ?? 0.12) : 0;
          const x =
            (sideStarted
              ? M + bodyW * 0.68
              : M + column * (columnWidth + gap)) +
            indent +
            inset;
          const width =
            (sideStarted ? bodyW * 0.32 : columnWidth) - indent - inset * 2;
          const usable = width - 2 * margin - (b.listDepth ? 0.12 : 0);
          const leading = (size * lineHeight) / 72;
          const extra = 2 * margin + 0.06;
          const available = bottom - y - before - extra - 2 * inset;
          const capacity = Math.floor(available / leading);
          if (
            (usable < 0.8 && !sideStarted) ||
            (capacity < 1 && y === top && slideMeta.get(slide)?.continued)
          ) {
            fail(
              "PPTX_LAYOUT_OVERFLOW",
              "当前栏宽或字号无法容纳一行文字",
              422,
              {
                ...origin(),
                page: slides.length,
                actual: { width, capacity, size },
                suggestion: "减少分栏或增大画布",
              },
            );
          }
          if (capacity < 1 || usable < 0.8) {
            more(true);
            columnItems = 0;
            continue;
          }
          let low = offset,
            high = Math.min(
              raw.length,
              offset + Math.ceil((capacity * usable * 144) / size) + 2,
            );
          while (low < high) {
            const mid = Math.ceil((low + high) / 2);
            if (lines(raw.slice(offset, mid), usable, size) <= capacity)
              low = mid;
            else high = mid - 1;
          }
          if (low < raw.length) {
            if (/[\uD800-\uDBFF]/.test(raw[low - 1])) low--;
            for (let k = low; k > Math.max(offset + 2, low - 18); k--)
              if (/[\s，。；、,.]/.test(raw[k - 1])) {
                low = k;
                break;
              }
          }
          if (low <= offset) {
            if (y === top && slideMeta.get(slide)?.continued)
              fail("PPTX_LAYOUT_OVERFLOW", "无法容纳文本片段", 422, {
                page: slides.length,
                ...origin(),
              });
            more(true);
            continue;
          }
          const segment = raw.slice(offset, low),
            height = lines(segment, usable, size) * leading + extra;
          y += before + inset;
          // Keep every formatting and hyperlink run on automatic continuation slides.
          let start = 0;
          const runs = b.runs
            ? b.runs.flatMap((r) => {
                const end = start + r.text.length,
                  from = Math.max(0, offset - start),
                  to = Math.min(low - start, r.text.length);
                start = end;
                return to > from
                  ? [{ ...r, text: r.text.slice(from, to) }]
                  : [];
              })
            : segment;
          if (inset) {
            shape(
              slide,
              x - inset,
              y - inset,
              width + inset * 2,
              height + inset * 2,
              soft,
            );
            if (b.quote)
              shape(
                slide,
                x - inset,
                y - inset,
                (v["graphic.stroke.normal"] ?? 1) / 36,
                height + inset * 2,
                accent,
              );
          }
          text(slide, runs, x, y, width, height, size, {
            bold: !!b.heading,
            color: b.heading ? accent : b.caption ? muted : ink,
            align: activeNode?.layout?.align ?? v["type.align.body"] ?? "left",
            margin: margin * 72,
            lineSpacingMultiple: v["type.lineHeight.body"] ?? 1,
            ...(b.listDepth && offset === 0
              ? {
                  bullet: {
                    indent: Math.round((v["list.indent"] ?? 0.23) * 72),
                  },
                  hanging: 4,
                }
              : {}),
            ...(code
              ? { fontFace: v["type.family.mono"] ?? "Liberation Mono" }
              : {}),
          });
          y += height + inset + after;
          offset = low;
          if (offset < raw.length) {
            more(true);
            columnItems = 0;
          }
        }
      }
    }
  }
  for (const slide of slides)
    for (const rel of slide._rels || []) {
      if (rel.data === "slide" && logicalPages.has(+rel.Target))
        rel.Target = String(logicalPages.get(+rel.Target));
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
    const research = briefingSlides.get(slides[i]);
    if(research?.studio) continue;
    if (research && typeof research === "object") {
      const foreground = research.inverse ? bg : ink;
      const secondary = mix("#"+foreground, "#"+(research.inverse?ink:bg), .77).slice(1);
      text(slides[i],research.citation,.49,7.035,10.85,.22,10.3,{color:secondary});
      text(slides[i],String(i+1).padStart(2,"0")+"    /    "+String(total).padStart(2,"0"),11.55,7.005,1.29,.25,12,{color:foreground,bold:true,align:"right"});
    } else if (!ch) {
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
    } else if (show && tokens) {
      const info = slideMeta.get(slides[i]);
      activeNode = null;
      for (const part of ["header", "footer"]) {
        const edge = ch[part],
          isTop = part === "header";
        const fields = edgeText(
          input,
          part,
          i + 1,
          total,
          info?.section || "",
          i + 1,
        );
        const y = isTop ? edge.offset : H - edge.offset - edge.height;
        if (edge.enabled && edge.rule > 0)
          shape(
            slides[i],
            M,
            isTop ? y + edge.height + 0.025 : y - 0.04,
            bodyW,
            edge.rule / 72,
            color(tokens.color.rule),
          );
        const slots = fields[1] ? 3 : fields[0] && fields[2] ? 2 : 1;
        const width = bodyW / slots;
        for (const [k, value] of fields.entries()) {
          if (!value) continue;
          const lineSize = Math.min(12, Math.max(10, v["type.size.note"]));
          if (lines(value, width - 0.03, lineSize) > 1) {
            ctx.diagnostics.push({
              code: "SLIDE_CHROME_LONG",
              rule: "S04-R01",
              page: i + 1,
              severity: "warning",
              message: "演示页眉或页脚过长，请提供短标题",
              actual: value,
              suggestion: "通过 shortTitle 或页装饰缩短重复标签",
            });
          }
          text(
            slides[i],
            value,
            [M, M + (bodyW - width) / 2, M + bodyW - width][k],
            y,
            width,
            edge.height,
            lineSize,
            {
              align: ["left", "center", "right"][k],
              valign: "middle",
              color: muted,
            },
          );
        }
      }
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
  const effects = await applySlideMotion(file, transitions, ctx.diagnostics, {frames,lettering});
  await fs.writeFile(
    path.join(outDir, "layout.json"),
    JSON.stringify(
      {
        width: W,
        height: H,
        slides: total,
        effects,
        safeIn: safe,
        roles: slides.map((s) => slideMeta.get(s)),
        objects,
      },
      null,
      2,
    ),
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
      { timeout: 60000, maxBuffer: 1024 * 1024, signal: ctx.signal, env: await letteringEnvironment(profile,lettering) },
    );
    previewPath = path.join(outDir, "preview", "document.pdf");
    const pdf = await PDFDocument.load(await fs.readFile(previewPath));
    if (pdf.getPageCount() !== total)
      fail("PPTX_PREVIEW_MISMATCH", "实际转换页数与 PPTX 不一致", 422);
    if (motion.length) {
      await pdf.attach(
        Buffer.from(JSON.stringify({ schema: 1, motion })),
        "vibenotes-motion.json",
        { mimeType: "application/json" },
      );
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
  if (motion.length)
    ctx.diagnostics.push({
      code: "PPTX_MOTION_VIEWER",
      severity: "info",
      message:
        "动画作为循环 GIF 嵌入 PPTX；PowerPoint 放映时播放，编辑视图及部分 Office 阅读器显示首帧。",
    });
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
