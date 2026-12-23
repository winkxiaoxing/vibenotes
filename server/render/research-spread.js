import { inverseResearchPage } from "./research-layouts.js";
import { chartSpec } from "./charts.js";
import { mix } from "./theme.js";
import { cue } from "./slide-motion.js";

// Related, reusable 16:9 compositions. All content comes from Markdown.
// Never rasterize type, series, row labels, or a whole slide.
export async function drawResearch(ppt, slide, parts, layout, options, story) {
  const {
    W,
    font,
    ink,
    bg,
    accent,
    text,
    plain,
    lines,
    shape,
    input,
    plateImage,
    track,
    labelNumberFormat,
  } = options;
  const { sections, intro, closingTitle, closing, issue } = story;
  const cover = layout === "briefing-cover",
    profile = layout === "briefing-profile",
    triptych = layout === "briefing-triptych",
    open = layout === "briefing-opener" || cover,
    review = layout === "briefing-review",
    panorama = layout === "briefing-panorama",
    pair = layout === "briefing-register",
    timing = layout === "briefing-timing",
    graph = layout === "briefing-findings" || timing;
  if (
    sections.length !== (triptych ? 3 : 2) ||
    intro.length !== 1 ||
    !closingTitle ||
    closing.length !== 1
  )
    issue(
      "研究简报需要一段导语、" +
        (triptych ? "三" : "两") +
        "栏资料及一条二级标题结论",
    );
  const negative = inverseResearchPage(layout, options.series),
    M = 0.49,
    full = W - 2 * M,
    paper = negative ? ink : bg,
    black = negative ? bg : ink,
    pigment = (a, b, f) => mix("#" + a, "#" + b, f).slice(1),
    dark = parseInt(paper.slice(2, 4), 16) < 130,
    red =
      dark && parseInt(accent.slice(2, 4), 16) < 140
        ? pigment(accent, "FFE1BA", 0.41)
        : !dark && parseInt(accent.slice(2, 4), 16) > 155
          ? pigment(accent, black, 0.41)
          : accent,
    secondInk = dark
      ? pigment("A2FFDA", black, 0.44)
      : pigment("066052", black, 0.7),
    detail = pigment(black, paper, 0.83),
    hair = pigment(black, paper, 0.32);
  const [first, second] = sections;
  slide.background = { color: paper };
  const rule = (x, y, width, color = hair) =>
    shape(slide, x, y, width, 0.011, color);
  // Narrative beats belong to the same editable objects in both exported
  // PowerPoint and the optional browser rehearsal. Keep the original printed
  // layout for notes without a chapter strip or motion directives.
  let beat;
  const target = (action, label) =>
    beat === undefined || !parts.motion?.build ? {} : cue(beat, action, label);
  const box = (value, x, y, w, h, size, opts = {}) => {
    const copy = typeof value === "string" ? value : plain(value);
    let pt = size;
    // Bounded copy fitting, never silently omit a paragraph.
    while (
      pt > Math.max(size * 0.85, 11) &&
      lines(copy, w - 0.04, pt) * pt * 1.25 > h * 72 + 1
    )
      pt -= 0.25;
    if (lines(copy, w, pt) * pt * 1.14 > h * 72 + 3)
      issue("内容超过文本栏容量。请缩短这段文字。" + copy.slice(0, 26));
    text(slide, value, x, y, w, h, pt, {
      color: black,
      paraSpaceAfterPt: 0,
      ...target(opts.bold ? "lift" : "detail", copy),
      ...opts,
    });
  };
  const headline = (value, x, y, w, pt = 18, c = black, height = 0.4) =>
    box(value, x, y, w, height, pt, { bold: true, color: c });
  const explanation = (runs, x, y, w, h, pt = 14.1) =>
    box(runs, x, y, w, h, pt, { color: detail, lineSpacingMultiple: 1.08 });
  const caption = (value, x, y, w, h = 0.55) =>
    box(value, x, y, w, h, 12.2, { color: detail });
  const figure = async (block, x, y, w, h) => {
    if (block?.type !== "image") issue("图版首项需要项目中的图片");
    const box = await plateImage(
      block,
      { x, y, w, h },
      target(panorama ? "reveal" : "photo", block.alt || "图版").objectName,
    );
    track("image", box);
  };
  const commentary = (section, x, y, w, last, expected) => {
    const list = section.blocks;
    if (
      list.length !== 2 * expected ||
      list.some((b, j) => b.type !== "text" || (j % 2 === 0) !== !!b.heading)
    )
      issue("解读栏需要 " + expected + " 组四级标题和正文");
    const step = (last - y) / expected;
    const saved = beat;
    for (let j = 0; j < expected; j++) {
      beat = j + 1;
      const top = y + step * j;
      rule(x, top, w);
      headline(
        String(j + 1).padStart(2, "0"),
        x,
        top + 0.1,
        0.47,
        12.2,
        red,
        0.28,
      );
      headline(plain(list[2 * j].runs), x + 0.53, top + 0.045, w - 0.53, 16.2);
      explanation(
        list[2 * j + 1].runs,
        x + 0.53,
        top + 0.465,
        w - 0.53,
        step - 0.49,
        13.2,
      );
    }
    beat = saved;
  };
  const table = (block, x, y, w, h, pivot = false) => {
    if (
      block?.type !== "table" ||
      block.rows.length < 2 ||
      block.rows.length > 6
    )
      issue("本栏使用 2 至 6 行的原生表格");
    const count = block.rows[0].length;
    if (
      count < 2 ||
      count > 5 ||
      block.rows.some((row) => row.length !== count)
    )
      issue("原生表格使用对齐的 2 至 5 列");
    // In paired source registers the second dataset reads across units.
    // Keep the original orientation for longer authored labels.
    const flip =
      pivot &&
      block.rows.length <= 5 &&
      count <= 4 &&
      block.rows.every((row) =>
        row.every(
          (v, i) =>
            lines(
              plain(v),
              w / block.rows.length - 0.15,
              i === 1 ? 13.5 : 11.7,
            ) <= 1,
        ),
      );
    const grid = flip
      ? block.rows[0].map((_, c) => block.rows.map((r) => r[c]))
      : block.rows;
    const columns = grid[0].length;
    const firstWidth = flip ? 1 / columns : count === 3 ? 0.38 : 0.277;
    const widths = Array.from(
      { length: columns },
      (_, i) => w * (i ? (1 - firstWidth) / (columns - 1) : firstWidth),
    );
    const rowH = Math.min(h / grid.length, flip ? 0.88 : 0.6),
      pt = flip ? 11.7 : count > 3 ? 12.6 : 13.5;
    const rows = grid.map((row, j) =>
      row.map((runs, k) => {
        const numeric = block.alignments?.[flip ? j : k] === "right";
        if (lines(plain(runs), widths[k] - 0.13, pt) > 1)
          issue("表格内容超出单行宽度。" + plain(runs));
        return {
          text: structuredClone(runs),
          options: {
            ...(pivot
              ? {
                  align: "center",
                  bold: !j || !k || numeric,
                  fontSize: flip && j === 1 && k ? 13.5 : pt,
                  color: !j ? red : black,
                  fill: {
                    color: !k
                      ? pigment(red, paper, 0.12)
                      : numeric
                        ? pigment(red, paper, 0.065)
                        : paper,
                  },
                  border: [
                    j ? 0 : 1.15,
                    k === 0 ? 0.7 : 0,
                    !j || j === grid.length - 1 ? 1.15 : 0,
                    0,
                  ].map((pt) => ({
                    type: "solid",
                    pt,
                    color: pt > 1 ? red : hair,
                  })),
                }
              : {
                  align: k ? "right" : "left",
                  bold: !j || numeric,
                  fill: { color: j ? paper : black },
                  color: j ? (numeric ? red : black) : paper,
                  border: ["top", "right", "bottom", "left"].map((edge) => ({
                    type: "solid",
                    pt: edge === "bottom" ? 0.62 : 0,
                    color: edge === "bottom" ? hair : j ? paper : black,
                  })),
                }),
          },
        };
      }),
    );
    track("table", {
      x,
      y,
      w,
      h: rowH * rows.length,
      register: layout,
      ordinal: pivot ? 1 : 0,
      rows: rows.length,
      columns,
    });
    slide.addTable(rows, {
      x,
      y,
      w,
      colW: widths,
      rowH,
      autoPage: false,
      ...target("reveal", "对照表"),
      fontSize: pt,
      fontFace: font,
      margin: [2, 5, 2, 5],
      valign: "middle",
      paraSpaceAfterPt: 0,
    });
  };
  const chart = (block, x, y, w, h) => {
    if (block?.type !== "chart") issue("数据解读首项需要图表");
    const spec = chartSpec(JSON.parse(block.text), input.assets);
    if (
      !["line", "bar"].includes(spec.type) ||
      spec.labels.length > 6 ||
      (spec.series?.length || 1) > 3
    )
      issue("研究图版支持六个类别以内、最多三组的柱图或折线图");
    const series = (
      spec.series || [
        { name: spec.title || spec.unit || "读数", values: spec.values },
      ]
    ).map((s) => ({ name: s.name, labels: spec.labels, values: s.values }));
    track("chart", { x, y, w, h });
    const curve = spec.type === "line";
    slide.addChart(ppt.ChartType[spec.type], series, {
      x,
      y,
      w,
      h,
      ...target(timing || curve ? "track" : "grow", spec.title || "研究图表"),
      barDir: timing ? "bar" : "col",
      barGrouping: "clustered",
      gapSizePct: 66,
      chartColors: timing
        ? spec.labels.map((_, i) =>
            i === spec.labels.length - 1 ? red : secondInk,
          )
        : [secondInk, red, "6D8890"],
      lineSize: 2.65,
      lineDataSymbol: "circle",
      lineDataSymbolSize: 6,
      lineSmooth: false,
      showTitle: !!spec.title,
      title: spec.title,
      titleFontSize: 12,
      titleColor: black,
      showBorder: false,
      showValue: !curve,
      dataLabelPosition: "outEnd",
      dataLabelColor: black,
      dataLabelFormatCode: labelNumberFormat(series.flatMap((s) => s.values)),
      dataLabelFormatBold: true,
      dataLabelFormatFontSize: 12,
      dataLabelFormatFontFace: font,
      catAxisLabelFontSize: 11.5,
      catAxisLabelFontFace: font,
      catAxisLabelColor: black,
      catAxisLineColor: hair,
      valAxisLabelFontSize: 10,
      valAxisLabelColor: detail,
      valAxisMinVal: 0,
      valAxisLineShow: false,
      valGridLine: { color: hair, size: 0.45, style: "solid" },
      catGridLine: { style: "none" },
      showLegend: series.length > 1,
      legendPos: "b",
      legendFontSize: 11.5,
      legendColor: black,
      legendFontFace: font,
      showCatName: false,
      showMarker: curve,
      showValAxisTitle: false,
    });
  };
  // Running title, source and folio are consistent across all seven layouts.
  const engineer = options.series === "VOICE";
  if (engineer) {
    shape(slide, 0, 0, 0.17, 7.5, dark ? "13455C" : "C9E8EE");
    shape(slide, 0, 0.18, 0.17, 0.64, dark ? "FE9853" : "BD4A14");
    shape(slide, 0, 6.18, W, 0.69, pigment(black, paper, 0.065));
    for (let tick = 0; tick < 9; tick++)
      shape(
        slide,
        W / 2 - 0.4 + tick * 0.092,
        0.17,
        0.033,
        0.085 + (4 - Math.abs(tick - 4)) * 0.046,
        tick === 4 ? (dark ? "FE9853" : "BD4A14") : red,
      );
  }
  const { chapter, chapterNames } = options;
  const journal = options.series === "ROBOTICS";
  if (chapter && chapterNames.length > 1 && chapterNames.length <= 7) {
    const width = 4.54,
      start = M + width,
      span = (W - M - start) / chapterNames.length;
    if (journal) {
      rule(M, 0.525, full, hair);
      shape(slide, M, 0.514, 0.61, 0.032, dark ? "BADFD6" : "12635C");
    } else {
      shape(slide, 0, 0, W, 0.494, pigment(black, paper, 0.075));
      shape(slide, 0, 0, 0.16, 0.494, red);
    }
    box(
      parts.section || input.note.title,
      M,
      0.111,
      width - 0.12,
      0.305,
      11.7,
      { color: black, bold: true },
    );
    chapterNames.forEach((name, i) => {
      const active = name === chapter;
      const x = start + span * i;
      if (active && journal)
        shape(
          slide,
          x + 0.08,
          0.51,
          span - 0.16,
          0.036,
          dark ? "FFBE80" : "AC4622",
        );
      if (active && !journal) shape(slide, x, 0, span, 0.494, red);
      box(name, x + 0.036, 0.105, span - 0.072, 0.32, 11.65, {
        bold: active,
        align: "center",
        color: active
          ? journal
            ? dark
              ? "FFBE80"
              : "AC4622"
            : paper
          : detail,
      });
    });
  } else {
    headline(
      input.note.title,
      M,
      0.19,
      full * (engineer ? 0.43 : 0.49),
      10.7,
      black,
      0.24,
    );
    box(
      parts.section || input.project.name,
      M + full * 0.5,
      0.18,
      full * 0.5,
      0.26,
      11,
      { align: "right", color: red, bold: true },
    );
    rule(M, 0.54, full);
  }
  rule(M, 6.92, full);
  const closeWidth = Math.max(
    1.3,
    Math.min(2.72, closingTitle.length * 0.204 + 0.46),
  );
  rule(M, 6.14, full, red);
  if (engineer)
    shape(slide, M, 6.13, closeWidth - 0.13, 0.03, dark ? "FE9853" : "BD4A14");
  beat = graph || pair ? 3 : open || triptych ? 3 : 4;
  headline(closingTitle, M, 6.34, closeWidth - 0.1, 14.4, red, 0.34);
  box(closing[0].runs, M + closeWidth, 6.315, full - closeWidth, 0.48, 15.2, {
    bold: true,
  });
  beat = 0;
  if (open) {
    if (first.blocks.length !== 2 || first.blocks[1].type !== "text")
      issue("开篇需要一幅实物图和一段说明");
    const w = 6.82,
      x = M + w + 0.36,
      side = full - w - 0.36;
    // Prefer a deliberate break at the clause boundary over a dangling word.
    const title = parts.title.replace(/^(.{2,7}，)(.{3,10})$/, "$1\n$2");
    const two = title.includes("\n") || lines(title, w, 37) > 1;
    headline(
      title,
      M,
      two ? 0.635 : 0.905,
      w,
      two ? 36.8 : 37,
      black,
      two ? 1.36 : 0.84,
    );
    explanation(
      intro[0].runs,
      M,
      two ? 2.135 : 1.96,
      w,
      two ? 0.94 : 1.04,
      two ? 17 : 19,
    );
    headline(second.name, M, 3.17, w, 14.3, red);
    commentary(second, M, 3.65, w, 6.03, 2);
    await figure(first.blocks[0], x, 0.77, side, 4.05);
    headline(first.name, x, 4.97, side, 16, red);
    caption(first.blocks[1].runs, x, 5.42, side, 0.62);
    return;
  }
  headline(parts.title, M, 0.713, full, 31.2, black, 0.63);
  explanation(intro[0].runs, M, 1.496, full, 0.5, 15.1);
  if (triptych) {
    const gap = 0.395,
      w = (full - gap * 2) / 3;
    for (const [k, s] of sections.entries()) {
      beat = k;
      const x = M + k * (w + gap);
      const [figureTitle, visual, explain] = s.blocks;
      if (
        s.blocks.length !== 3 ||
        figureTitle.heading !== 4 ||
        explain.type !== "text" ||
        explain.heading
      )
        issue("三栏图志的每栏依次放四级标题、图表或图片以及一段说明");
      rule(x, 2.095, w, k === 1 ? red : hair);
      headline(
        String(k + 1).padStart(2, "0") + "      " + s.name,
        x,
        2.221,
        w,
        14.3,
        k === 1 ? red : detail,
        0.34,
      );
      headline(
        plain(figureTitle.runs),
        x,
        2.65,
        w,
        29.5,
        k === 1 ? red : black,
        0.59,
      );
      if (visual.type === "chart") chart(visual, x, 3.42, w, 1.26);
      else await figure(visual, x, 3.415, w, 1.235);
      explanation(explain.runs, x, 4.935, w, 1.125, 14.3);
    }
    return;
  }
  if (profile) {
    if (first.blocks.length !== 2 || first.blocks[1].type !== "text")
      issue("专题左栏需要图表和说明");
    const width = 6.38,
      x = M + width + 0.425,
      side = full - width - 0.425;
    headline(first.name, M, 1.985, width, 17.2);
    const item = first.blocks[0];
    if (item.type === "table") table(item, M, 2.59, width, 2.41);
    else if (item.type === "chart") chart(item, M, 2.565, width, 2.426);
    else await figure(item, M, 2.47, width, 2.55);
    caption(first.blocks[1].runs, M, 5.254, width, 0.745);
    headline(second.name, x, 1.97, side, 17.5, red);
    commentary(second, x, 2.48, side, 6.07, 3);
    return;
  }
  if (graph || pair) {
    const left = pair ? (full - 0.44) / 2 : 6.15;
    for (const [i, s] of sections.entries()) {
      beat = i;
      const x = i ? M + left + 0.44 : M,
        w = i ? full - left - 0.44 : left;
      if (
        s.blocks.length !== 3 ||
        !s.blocks[1].heading ||
        s.blocks[2].type !== "text"
      )
        issue("每栏需要一张表或图、一项四级标题和一段解读");
      headline(s.name, x, 2.018, w, 15.8, i ? red : black);
      const baseline = timing && i ? 4.31 : 4.76;
      if (!i && graph) chart(s.blocks[0], x, 2.424, w, 2.24);
      else table(s.blocks[0], x, 2.51, w, baseline - 2.67, pair && i === 1);
      beat = 2;
      headline(
        plain(s.blocks[1].runs),
        x,
        baseline,
        w,
        18,
        i ? black : red,
        0.42,
      );
      explanation(
        s.blocks[2].runs,
        x,
        baseline + 0.48,
        w,
        5.99 - baseline - 0.48,
        13.7,
      );
    }
    return;
  }
  if (first.blocks.length !== 2 || first.blocks[1].type !== "text")
    issue("图版栏需要一幅图和一段图注");
  if (panorama) {
    const frameW = 8.45,
      x = M + frameW + 0.33,
      side = full - frameW - 0.33;
    await figure(first.blocks[0], M, 1.97, frameW, 2.34);
    headline(first.name, x, 2.01, side, 16.2);
    caption(first.blocks[1].runs, x, 2.48, side, 1.03);
    headline(second.name, x, 3.63, side, 16.3, red, 0.58);
    if (second.blocks.length !== 6) issue("全景图解读需要三组小标题与正文");
    const step = (full + 0.38) / 3;
    for (let k = 0; k < 3; k++) {
      beat = k + 1;
      const a = second.blocks[k * 2],
        b = second.blocks[k * 2 + 1],
        start = M + k * step;
      if (!a.heading || b.type !== "text")
        issue("全景图解读需要四级标题和正文");
      rule(start, 4.55, step - 0.38);
      headline(plain(a.runs), start, 4.69, step - 0.38, 15.6, red);
      explanation(b.runs, start, 5.13, step - 0.38, 0.94, 13.1);
    }
  } else {
    const frameW = review ? 6.4 : 6.31,
      x = M + frameW + 0.43,
      side = full - frameW - 0.43;
    if (review) {
      headline(first.name, M, 2.07, frameW, 16.4, red);
      await figure(first.blocks[0], M, 2.62, frameW, 1.88);
      explanation(first.blocks[1].runs, M, 4.85, frameW, 1.1, 15);
    } else {
      await figure(first.blocks[0], M, 1.96, frameW, 3.12);
      headline(first.name, M, 5.17, frameW, 12.6, red, 0.28);
      caption(first.blocks[1].runs, M, 5.51, frameW, 0.57);
    }
    headline(second.name, x, 1.952, side, 18.4, red, 0.41);
    commentary(second, x, 2.44, side, 6.1, 3);
  }
}
