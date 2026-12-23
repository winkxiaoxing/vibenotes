// S04. First apply bounded adaptations in the measured DOM. Then use Chromium's
// actual print fragments to verify physical page and caption placement.
import { PDFDocument, PDFName } from "pdf-lib";
import { randomUUID } from "node:crypto";
import { fail } from "../core/utils.js";

export async function fitPaper(page, design, reserve, diagnostics) {
  const { top, bottom } = design.layout.marginMm;
  const report = await page.evaluate(
    ({ height, minimum }) => {
      const issues = [];
      const note = (
        el,
        code,
        message,
        suggestion,
        actual,
        severity = "warning",
      ) => {
        issues.push({
          code,
          rule: code === "LAYOUT_TYPE_SIZE" ? "S02-R04" : "S04-R07",
          severity,
          nodeId:
            el.closest("[data-vn-node]")?.dataset.vnNode ||
            el.closest("[id]")?.id ||
            el.closest("article")?.querySelector("h1")?.id,
          line:
            Number(el.closest("[data-vn-line]")?.dataset.vnLine) || undefined,
          message,
          suggestion,
          actual,
        });
      };
      const texts = document.querySelectorAll(".m-paper-title>h1");
      for (const title of texts) {
        if (
          title.clientHeight >
          Number.parseFloat(getComputedStyle(title).lineHeight) * 2.2
        )
          title.style.setProperty("text-wrap", "pretty");
      }
      const blocks = [...document.querySelectorAll(".m-paper-body>*")];
      for (const block of blocks) {
        const display = block.querySelector(".katex-display");
        const wrapped =
          display &&
          display.offsetHeight >
            parseFloat(getComputedStyle(display).fontSize) * 2.6;
        if (
          block.closest(".m-columns") &&
          (wrapped ||
            block.scrollWidth > block.clientWidth + 2 ||
            block.querySelector(".katex-display")?.scrollWidth >
              block.clientWidth + 2)
        )
          block.classList.add("vn-full");
      }
      // KaTeX groups indivisible expressions into .base spans. When the
      // equation is still too wide even after spanning, allow breaks only
      // between these atoms. Keep the number on its own line if necessary.
      for (const el of document.querySelectorAll(".vn-equation")) {
        const eq = el.querySelector("eqn"),
          math = eq?.querySelector(".katex-html");
        if (!math || eq.scrollWidth <= eq.clientWidth + 2) continue;
        math.style.whiteSpace = "normal";
        for (const atom of math.querySelectorAll(
          ":scope > .base:not(:last-child)",
        ))
          atom.after(document.createElement("wbr"));
        if (
          eq.scrollWidth > eq.clientWidth + 2 &&
          el.querySelector(".vn-equation-number")
        ) {
          el.style.flexWrap = "wrap";
          eq.style.flex = "1 0 100%";
          el.querySelector(".vn-equation-number").style.marginInlineStart =
            "auto";
        }
        if (eq.scrollWidth <= eq.clientWidth + 2)
          note(
            el,
            "EQUATION_REFLOW",
            "长公式已按数学项断行",
            "无需修改",
            { width: eq.clientWidth },
            "info",
          );
      }
      for (const el of document.querySelectorAll(".m-paper-body table")) {
        // Keep small tables with a few rows together. Larger tables are split
        // between rows, with an actual thead repeated in print.
        if (el.rows.length <= 7 && el.offsetHeight < height * 0.25)
          el.classList.add("vn-keep");
        for (const row of el.rows) {
          if (row.offsetHeight + (el.tHead?.offsetHeight || 0) > height)
            note(
              el,
              "LAYOUT_ROW_HEIGHT",
              "单行与重复表头超过一页",
              "拆分表格行或精简文字",
              { height: row.offsetHeight, available: height },
              "error",
            );
        }
      }
      for (const el of document.querySelectorAll(
        "figure,.m-paper-title,.vn-equation",
      )) {
        if (el.offsetHeight > height - 2)
          note(
            el,
            "LAYOUT_BLOCK_HEIGHT",
            "图文块或标题超过可用页高",
            "分解为多个图版或精简说明",
            { height: el.offsetHeight, available: height },
            "error",
          );
      }
      for (const el of document.querySelectorAll("figure svg")) {
        const labels = [...el.querySelectorAll("text,.nodeLabel")].filter((t) =>
          t.textContent.trim(),
        );
        let smallest = Infinity;
        for (const label of labels) {
          const matrix = label.getScreenCTM?.() ?? el.getScreenCTM();
          if (!matrix) continue;
          const scale = Math.hypot(matrix.a, matrix.b);
          if (scale)
            smallest = Math.min(
              smallest,
              parseFloat(getComputedStyle(label).fontSize) * scale * 0.75,
            );
        }
        if (smallest < minimum - 0.05)
          note(
            el,
            "LAYOUT_TYPE_SIZE",
            "图中标签低于建议字号",
            "减少节点或拆分图版",
            { smallestPt: +smallest.toFixed(2), minimumPt: minimum },
          );
      }
      for (const el of document.querySelectorAll(
        ".m-paper-body>*,.m-paper-title,eqn,.vn-equation,.m-paper-body .katex-display",
      )) {
        if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3)
          note(
            el,
            "CONTENT_WIDTH",
            "内容超出实际排版宽度",
            "将公式按等号或运算符分行，宽表按列拆分",
            { width: el.scrollWidth, available: el.clientWidth },
            "error",
          );
      }
      return {
        issues: issues.slice(0, 100),
        error: issues.find((issue) => issue.severity === "error"),
      };
    },
    {
      height: ((design.layout.heightMm - top - bottom - reserve) * 96) / 25.4,
      minimum: design.tokens.typography.minLabelPt,
    },
  );
  if (report.error)
    fail(report.error.code, report.error.message, 422, report.error);
  diagnostics.push(...report.issues);
}

const pdfKey = PDFName.of;
export async function inspectPrint(
  page,
  options,
  design,
  reserve,
  diagnostics,
) {
  // The proof is never served. Only it contains these non-navigation markers,
  // absolutely positioned to avoid changing line or page breaks.
  const prefix = "https://" + randomUUID() + ".invalid/";
  const nodes = await page.evaluate((prefix) => {
    const nodes = [];
    function mark(host, index, corner) {
      if (!host) return;
      if (getComputedStyle(host).position === "static") {
        host.setAttribute("data-vn-probe-position", host.style.position);
        host.style.position = "relative";
      }
      const marker = document.createElement("a");
      marker.href = prefix + index + "/" + corner;
      marker.dataset.vnProbe = "";
      marker.style.cssText =
        "position:absolute;width:2px;height:2px;padding:0;margin:0;line-height:0;" +
        (corner ? "right:0;bottom:0" : "left:0;top:0");
      host.append(marker);
    }
    const articles = [...document.querySelectorAll("article.m-paper")];
    for (const [group, article] of articles.entries()) {
      const blocks = article.querySelectorAll(
        ".m-paper-title>h1,.m-paper-body>:is(h1,h2,h3,h4,h5,h6,p,figure,blockquote,ul,ol,pre,table,section,div,eqn,aside,nav),.vn-group>:is(h1,h2,h3,h4,h5,h6,figure,table)",
      );
      for (const block of blocks) {
        if (!block.offsetHeight) continue;
        const index = nodes.length;
        const node = {
          nodeId:
            block.dataset.vnNode ||
            block.id ||
            "section-" + (group + 1) + "-" + index,
          line: Number(block.dataset.vnLine) || undefined,
          anchor: block.id || undefined,
          group,
          tag: block.localName,
          layout: article.dataset.layout,
        };
        nodes.push(node);
        if (block instanceof HTMLTableElement) {
          if(block.dataset.tablePreset)node.reference=block.dataset.vnReference;
          mark(block.rows[0]?.cells[0], index, 0);
          // Chromium repeats THEAD anchors on continuation pages. Also
          // measure each actual row instead of inferring its page by height.
          for (const row of block.rows) mark(row.lastElementChild, index, 2);
          mark([...block.rows].at(-1)?.lastElementChild, index, 1);
        } else {
          mark(block, index, 0);
          mark(block, index, 1);
        }
      }
    }
    return nodes;
  }, prefix);
  let proof;
  try {
    proof = await PDFDocument.load(await page.pdf(options));
  } finally {
    await page.evaluate(() => {
      document.querySelectorAll("[data-vn-probe]").forEach((e) => e.remove());
      for (const host of document.querySelectorAll(
        "[data-vn-probe-position]",
      )) {
        host.style.position = host.getAttribute("data-vn-probe-position");
        host.removeAttribute("data-vn-probe-position");
      }
    });
  }
  const mm = 72 / 25.4,
    { left, right, top, bottom } = design.layout.marginMm;
  const fragments = [];
  const pages = proof.getPages().map((sheet, i) => {
    const marks = sheet.node.Annots(),
      page = i + 1,
      { width, height } = sheet.getSize();
    for (let j = 0; j < (marks?.size() || 0); j++) {
      const a = marks.lookup(j),
        uri = a.lookup(pdfKey("A"))?.lookup(pdfKey("URI"))?.decodeText();
      if (!uri?.startsWith(prefix)) continue;
      const [index, corner] = uri.slice(prefix.length).split("/");
      const rect = a.lookup(pdfKey("Rect"));
      const x = rect.lookup(corner === "0" ? 0 : 2).asNumber();
      const y = height - rect.lookup(corner === "0" ? 3 : 1).asNumber();
      const point = { page, x: +x.toFixed(2), y: +y.toFixed(2) };
      if (corner === "2") fragments.push({ index, point });
      else if (corner === "0") nodes[index].start ??= point;
      else nodes[index].end = point;
    }
    return { page, width, height, contentBottom: 0 };
  });
  const issues = [];
  const issue = (n, code, rule, message, suggestion, severity = "warning") =>
    issues.push({
      code,
      rule,
      severity,
      message,
      suggestion,
      nodeId: n.nodeId,
      line: n.line,
      page: n.start?.page,
      actual: { start: n.start, end: n.end },
    });
  for (const { index, point } of fragments) {
    const sheet = pages[point.page - 1];
    sheet.contentBottom = Math.max(sheet.contentBottom, point.y);
    sheet.tableRows = (sheet.tableRows || 0) + 1;
    if (
      point.x > sheet.width - right * mm + 3 ||
      point.y > sheet.height - (bottom + reserve) * mm + 3
    )
      issue(
        nodes[index],
        "LAYOUT_BOUNDARY",
        "S04-R07",
        "表格行超出页面安全区",
        "检查表格内容和合并单元格",
        "error",
      );
  }
  for (const [i, node] of nodes.entries()) {
    const { start, end, tag } = node;
    if (!start || !end) {
      issue(
        node,
        "LAYOUT_UNMEASURED",
        "S04-R07",
        "未获取完整的印刷边界",
        "审阅该块实际成品",
      );
      continue;
    }
    for (const p of [start, end]) {
      const sheet = pages[p.page - 1];
      sheet.contentBottom = Math.max(sheet.contentBottom, p.y);
      if (
        p.x < left * mm - 3 ||
        p.x > sheet.width - right * mm + 3 ||
        p.y < top * mm - 3 ||
        p.y > sheet.height - (bottom + reserve) * mm + 3
      )
        issue(
          node,
          "LAYOUT_BOUNDARY",
          "S04-R07",
          "印刷块超出安全区",
          "检查宽表、公式或图文高度",
          "error",
        );
    }
    if (start.page < end.page) {
      for (let n = start.page; n < end.page; n++) {
        const continuing = pages[n - 1];
        continuing.continues = true;
        if(tag==="table"&&node.reference)(pages[n].continuedTables??=[]).push(node.reference);
      }
    }
    if (start.page !== end.page && tag === "figure")
      issue(
        node,
        "LAYOUT_CAPTION",
        "S04-R03",
        "图形与图注分离",
        "精简图注或分为多图",
        "error",
      );
    const next = nodes[i + 1];
    if (
      next?.group === node.group &&
      /^h[1-4]$/.test(tag) &&
      next.start?.page > end.page
    )
      issue(
        node,
        "LAYOUT_ORPHAN",
        "S04-R02",
        "标题与后续块不同页",
        "缩短标题或调整其后的长块",
      );
  }
  const groupEnds = new Set(
    nodes
      .filter((n, i) => nodes[i + 1]?.group !== n.group)
      .map((n) => n.end?.page),
  );
  for (const page of pages) {
    const used =
      (page.contentBottom - top * mm) /
      (page.height - (top + bottom + reserve) * mm);
    // Multi-page paragraphs and code have no intermediate DOM anchor.
    // Distinguish an unmeasured continuation from an actual empty page.
    page.occupancy =
      page.continues && !page.contentBottom
        ? null
        : +Math.max(0, Math.min(1, used)).toFixed(3);
    if (
      !page.continues &&
      !page.contentBottom &&
      nodes.length &&
      nodes.every((node) => node.start && node.end)
    )
      issues.push({
        code: "LAYOUT_BLANK",
        rule: "S04-R06",
        severity: "error",
        page: page.page,
        actual: 0,
        message: "实际打印中出现无正文的物理页",
        suggestion: "检查连续分页、页尾脚注和过长的跨栏内容",
      });
    if (
      page.contentBottom &&
      !page.continues &&
      !groupEnds.has(page.page) &&
      page.occupancy < 0.4
    )
      issues.push({
        code: "LAYOUT_WHITESPACE",
        rule: "S04-R06",
        severity: "warning",
        page: page.page,
        actual: page.occupancy,
        message: "非章节末页的正文占用偏低",
        suggestion: "检查后续长图表是否适合重排",
      });
  }
  const error = issues.find((i) => i.severity === "error");
  if (error) fail(error.code, error.message, 422, error);
  diagnostics.push(...issues.slice(0, 40));
  return { units: "pt", pages, nodes };
}
