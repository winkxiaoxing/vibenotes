import { drawStudio } from "./studio-slides.js";
import { studioLayouts } from "./studio-layouts.js";
import { researchLayouts } from "./research-layouts.js";
import { drawResearch } from "./research-spread.js";
import sharp from "sharp";
import { chartSpec } from "./charts.js";
import { mix } from "./theme.js";
import { fail } from "../core/utils.js";

export const briefingLayouts = new Set([
  "briefing",
  "briefing-flow",
  "briefing-thesis",
  "briefing-figure",
  "briefing-lanes",
  "briefing-results",
  ...researchLayouts,
  ...studioLayouts,
]);

export async function drawBriefing(ppt, slide, parts, layout, options) {
  if (studioLayouts.has(layout)) return drawStudio(ppt,slide,parts,layout,options);
  const {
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
    page,
    labelNumberFormat,
    imageBytes,
  } = options;
  const issue = (message) =>
    fail("PPTX_BRIEFING_LAYOUT", message, 422, {
      page,
      suggestion: "使用 2 至 4 个三级标题组织信息。将超出的内容拆到下一页。",
    });
  const sections = [],
    intro = [],
    closing = [];
  let closingTitle;
  for (const block of parts.blocks) {
    if (block.heading === 2 && sections.length && !closingTitle)
      closingTitle = plain(block.runs);
    else if (closingTitle) closing.push(block);
    else if (block.heading === 3)
      sections.push({ name: plain(block.runs), blocks: [] });
    else if (sections.length) sections.at(-1).blocks.push(block);
    else intro.push(block);
  }
  if (
    sections.length < 2 ||
    sections.length > 4 ||
    sections.some((section) => !section.blocks.length) ||
    intro.length > 2 ||
    intro.some((block) => block.type !== "text") ||
    closing.length > 1 ||
    closing.some((block) => block.type !== "text" || block.heading)
  )
    issue("密集简报需要 2 至 4 个有内容的分栏，页首最多两段导语");

  if (researchLayouts.has(layout))
    return drawResearch(ppt,slide,parts,layout,options,{sections,intro,closingTitle,closing,issue});
  const M = 0.46,
    figure = layout === "briefing-figure",
    thesis = layout === "briefing-thesis",
    lanes = layout === "briefing-lanes",
    results = layout === "briefing-results",
    open = figure || thesis || lanes || results,
    gap = open ? 0.32 : 0.18,
    width = W - M * 2,
    green = "176B57",
    violet = "574897",
    rule = mix("#" + ink, "#" + bg, 0.2).slice(1),
    columns = width - gap * (sections.length - 1),
    weights = sections.map(({ blocks }, i) =>
      figure || results
        ? i === 0
          ? 1.55
          : 1
        : thesis
          ? i === 0
            ? 1.26
            : 1
          : blocks.some(({ type }) => type === "chart")
            ? 1.68
            : 1,
    ),
    sum = weights.reduce((a, b) => a + b, 0),
    flow = layout === "briefing-flow";

  slide.background = { color: bg };
  shape(slide, 0, H - 0.09, W, 0.09, accent);
  shape(slide, M, 0.56, width, 0.017, rule);
  shape(slide, M, 0.56, 0.78, 0.038, accent);
  text(
    slide,
    input.note.title,
    M,
    0.25,
    parts.section ? width * 0.55 : width,
    0.2,
    11,
    {
      color: muted,
      bold: true,
      paraSpaceAfterPt: 0,
    },
  );
  if (parts.section) {
    if (lines(parts.section, width * 0.44, 11) > 1)
      issue("章节名需要放在同一行");
    text(slide, parts.section, M + width * 0.56, 0.25, width * 0.44, 0.2, 11, {
      color: accent,
      bold: true,
      align: "right",
      paraSpaceAfterPt: 0,
    });
  }
  const titleSize = thesis ? 39 : open ? 32 : 29;
  if (lines(parts.title, width, titleSize) > 1)
    issue("密集简报的题名需要放在同一行");
  text(slide, parts.title, M, 0.76, width, thesis ? 0.67 : 0.55, titleSize, {
    bold: true,
  });
  let start = thesis ? 1.57 : 1.42;
  for (const block of intro) {
    const h = lines(plain(block.runs), width, 14) * 0.24;
    text(slide, block.runs, M, start, width, h, 14, {
      color: muted,
      paraSpaceAfterPt: 0,
    });
    start += h + 0.07;
  }
  start += 0.13;
  const bottom = closingTitle ? 6.23 : 6.82;
  if (open) shape(slide, M, 6.98, width, 0.01, rule);
  if (closingTitle) {
    const closingText = closing[0]?.runs || [],
      labelWidth = Math.max(1.48, Array.from(closingTitle).length * 0.17 + 0.3);
    if (
      !closing.length ||
      lines(plain(closingText), width - labelWidth - 0.36, 12.5) > 2
    )
      issue("页尾核对条需要一段以内的文字");
    const tint = mix("#" + green, "#" + bg, 0.11).slice(1);
    shape(slide, M, 6.36, width, 0.55, tint);
    shape(slide, M, 6.36, 0.045, 0.55, green);
    text(slide, closingTitle, M + 0.15, 6.48, labelWidth - 0.1, 0.24, 13, {
      bold: true,
      color: green,
    });
    text(
      slide,
      closingText,
      M + labelWidth,
      6.45,
      width - labelWidth - 0.22,
      0.41,
      12.5,
      { paraSpaceAfterPt: 0 },
    );
  }

  let x = M;
  for (const [index, section] of sections.entries()) {
    const w = (columns * weights[index]) / sum,
      hue = [accent, green, violet, accent][index],
      tint = mix("#" + hue, "#" + bg, 0.08).slice(1),
      panel = !open || (thesis && index === 0),
      bodyX = x + (panel ? 0.17 : 0.02),
      bodyW = w - (panel ? 0.34 : 0.04),
      headingSize = open ? 17 : 16,
      label = lanes
        ? `${String(index + 1).padStart(2, "0")}  ${section.name}`
        : section.name,
      headingH = Math.max(0.44, lines(label, bodyW, headingSize) * 0.28 + 0.16);
    let y = start + headingH + (open ? 0.13 : 0.18);
    if (panel) {
      shape(slide, x, start, w, bottom - start, thesis ? tint : bg, rule);
      shape(slide, x, start, w, headingH, flow ? hue : tint);
    }
    if (!flow) shape(slide, x, start, w, 0.035, hue);
    if (open && index > 0)
      shape(slide, x - 0.17, start + 0.1, 0.009, bottom - start - 0.17, rule);
    text(
      slide,
      label,
      bodyX,
      start + 0.1,
      bodyW,
      headingH - 0.11,
      headingSize,
      {
        bold: true,
        color: flow ? "FFFFFF" : hue,
        paraSpaceAfterPt: 0,
      },
    );
    if ((flow || lanes) && index < sections.length - 1)
      slide.addShape(ppt.ShapeType.chevron, {
        x: x + w + 0.02,
        y: start + 0.14,
        w: gap - 0.04,
        h: 0.18,
        fill: { color: hue },
        line: { color: hue, transparency: 100 },
      });
    const take = (h) => {
      if (y + h > bottom - 0.08)
        issue("分栏「" + section.name + "」内容超出安全区");
      const at = y;
      y += h + 0.1;
      return at;
    };
    for (const block of section.blocks) {
      if (block.type === "text") {
        const size = block.heading ? (open ? 15 : 14) : open ? 14 : 13;
        const value = plain(block.runs),
          bullet = Boolean(block.listDepth);
        const height =
          lines(value, bodyW - (bullet ? 0.21 : 0.06), size) *
            (size / 72 + 0.063) +
          0.047;
        text(slide, block.runs, bodyX, take(height), bodyW, height, size, {
          bold: Boolean(block.heading),
          color: block.heading || block.quote ? hue : ink,
          paraSpaceAfterPt: 0,
          lineSpacingMultiple: 1.13,
          ...(bullet ? { bullet: { indent: 12 }, hanging: 3 } : {}),
        });
      } else if (block.type === "table") {
        const cols = block.rows[0]?.length || 0;
        if (
          cols < 2 ||
          cols > 5 ||
          block.rows.length > 8 ||
          block.rows.some((row) => row.length !== cols)
        )
          issue("简报分栏表格支持 2 至 5 列，最多 8 行");
        const colW = Array(cols).fill(bodyW / cols),
          size = 11.5;
        const rowH = Math.max(
          0.35,
          ...block.rows.map(
            (row) =>
              Math.max(
                ...row.map((cell, i) =>
                  lines(plain(cell), colW[i] - 0.16, size),
                ),
              ) *
                0.194 +
              0.13,
          ),
        );
        const height = rowH * block.rows.length;
        slide.addTable(
          block.rows.map((row, rowIndex) =>
            row.map((runs, col) => ({
              text: structuredClone(runs),
              options: {
                bold: rowIndex === 0,
                color: rowIndex === 0 ? hue : ink,
                fill: {
                  color: rowIndex === 0 || rowIndex % 2 === 0 ? tint : bg,
                },
                align:
                  { center: "center", right: "right", left: "left" }[
                    block.alignments[col]
                  ] ||
                  (/^[+-]?[\d.,]+(?:\s|$|[%％])/.test(plain(runs))
                    ? "right"
                    : "left"),
              },
            })),
          ),
          {
            x: bodyX,
            y: take(height),
            w: bodyW,
            colW,
            rowH,
            margin: [4, 5, 4, 5],
            fontFace: font,
            fontSize: size,
            autoPage: false,
            border: { type: "solid", pt: 0.45, color: rule },
            valign: "mid",
          },
        );
      } else if (block.type === "chart") {
        const chart = chartSpec(JSON.parse(block.text), input.assets);
        if (!["line", "bar", "pie"].includes(chart.type))
          issue("简报分栏支持原生折线、柱状和饼图");
        const series = (
          chart.series || [
            { name: chart.title || "读数", values: chart.values },
          ]
        ).map(({ name, values }) => ({ name, labels: chart.labels, values }));
        const h = results ? 2.55 : 2.33;
        slide.addChart(ppt.ChartType[chart.type], series, {
          x: bodyX,
          y: take(h),
          w: bodyW,
          h,
          chartColors: [accent, green, violet, "A0652C", "A04E71"],
          showTitle: Boolean(chart.title),
          title: chart.title,
          titleFontSize: 12,
          showLegend: series.length > 1 || chart.type === "pie",
          legendFontSize: 9,
          showValue: chart.type !== "line",
          showMarker: true,
          dataLabelFormatCode:
            chart.type === "pie"
              ? "0%"
              : labelNumberFormat(series.flatMap((item) => item.values)),
          catAxisLabelFontSize: 10,
          valAxisLabelFontSize: 9,
          valAxisTitle: chart.unit || "",
          showValAxisTitle: Boolean(chart.unit),
          showBorder: false,
        });
      } else if (figure && block.type === "image") {
        const data = await imageBytes(block),
          { width: iw, height: ih } = await sharp(data).metadata(),
          scale = Math.min(bodyW / iw, 2.72 / ih),
          w = iw * scale,
          h = ih * scale;
        slide.addImage({
          data: "image/png;base64," + data.toString("base64"),
          altText: block.alt,
          x: bodyX + (bodyW - w) / 2,
          y: take(h),
          w,
          h,
        });
      } else issue("简报分栏支持正文、列表、原生表格与基础图表");
    }
    x += w + gap;
  }
}
