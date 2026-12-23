import { studioLayouts } from "./studio-layouts.js";
import { worklogLayouts, articleLayouts } from "./worklog.js";
import { researchLayouts } from "./research-layouts.js";
import { renderBindings } from "./bindings.js";
import MarkdownIt from "markdown-it";
import texmath from "markdown-it-texmath";
import footnote from "markdown-it-footnote";
import anchor from "markdown-it-anchor";
import katex from "katex";
import hljs from "highlight.js";
import { parseHTML } from "linkedom";
import { chartSpec } from "./charts.js";
import {
  displayChart,
  expressionMarkup,
  timelineMarkup,
} from "./expressions.js";
import { motionSpec } from "../../shared/motion-spec.js";
import { escape, fail, hash } from "../core/utils.js";
import { motionMarkup, assetMotion } from "./motion-export.js";
import { tableSpec, tableMarkup } from "./tables.js";
import { RenderCache } from "./render-cache.js";

export const layouts = new Set([
  ...worklogLayouts,
  ...articleLayouts,
  "article",
  "journal",
  "book-cover",
  "toc",
  "research",
  "research-wide",
  "executive",
  "cover",
  "statement",
  "metrics",
  "comparison",
  "architecture",
  "process",
  "timeline",
  "evidence",
  "showcase",
  "summary",
  "content",
  "section",
  "columns",
  "two-column",
  "three-column",
  "visual",
  "image-text",
  "preface",
  "appendix",
  "references",
  "chart",
  "briefing",
  "briefing-flow",
  "briefing-thesis",
  "briefing-figure",
  "briefing-lanes",
  "briefing-results",
  ...researchLayouts,
  ...studioLayouts,
]);
import { splitPages, hint } from "./page-sections.js";
export { splitPages, hint };
export function parser() {
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: false,
    highlight: (code, lang) => {
      try {
        return lang && hljs.getLanguage(lang)
          ? hljs.highlight(code, { language: lang }).value
          : escape(code);
      } catch {
        return escape(code);
      }
    },
  });
  md.use(texmath, {
    engine: katex,
    delimiters: "dollars",
    katexOptions: {
      trust: false,
      throwOnError: true,
      maxExpand: 1000,
      strict: "error",
    },
  })
    .use(footnote)
    .use(anchor, { permalink: false, slugify: (s) => s.replace(/\s+/g, "-") });
  md.block.ruler.before(
    "html_block",
    "layout_comment",
    (state, start, end, silent) => {
      const s = state.src.slice(
        state.bMarks[start] + state.tShift[start],
        state.eMarks[start],
      );
      if (
        !/^<!--\s*(?:layout:\s*[a-z-]+|vn-instance:[A-Za-z][\w.-]{0,79}|pagebreak|(?:notes|section|chapter|citation|motion|block|group):[\s\S]*|\/group|toc)\s*-->\s*$/.test(
          s,
        )
      )
        return false;
      if (!silent) {
        const t = state.push("vn_comment", "", 0);
        t.content = s;
        t.map = [start, start + 1];
        state.line = start + 1;
      }
      return true;
    },
  );
  md.renderer.rules.vn_comment = () => "";
  return md;
}
export const md = parser();
// Infer only unambiguous measurements; explicit Markdown alignment wins.
export function tableAlignments(rows, explicit = []) {
  const missing = /^(?:|[-–—]|n\/?a|null|无|缺失)$/i;
  const numeric =
    /^[+−-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?(?:\s*(?:%|‰|[a-zA-ZμµΩ°]+(?:\/[a-zA-ZμµΩ°]+)?|毫秒|秒|分钟|小时|天|次|个|项|元|万元|亿元|人|页|倍))?$/;
  return (rows[0] || []).map((_, column) => {
    if (["left", "center", "right"].includes(explicit[column]))
      return explicit[column];
    const values = rows
      .slice(1)
      .map((row) =>
        String(row[column] ?? "")
          .normalize("NFKC")
          .trim(),
      )
      .filter((value) => !missing.test(value));
    return values.length && values.every((value) => numeric.test(value))
      ? "right"
      : "left";
  });
}
const sections = new RenderCache(24 * 1024 * 1024);
const assetContexts = new WeakMap();
export async function markdown(source, input, ctx) {
  ctx.signal?.throwIfAborted();
  let assets = assetContexts.get(input);
  if (!assets) {
    assets = {
      key: hash(
        JSON.stringify(
          input.assets.map(({ id, name, reference, sha256, data }) => [
            id,
            name,
            reference,
            sha256 ?? hash(data),
          ]),
        ),
      ),
      hasSVG: input.assets.some((asset) => asset.mime === "image/svg+xml"),
    };
    assetContexts.set(input, assets);
  }
  let body;
  if (
    source.includes("{{value:") ||
    source.includes("vn-instance:") ||
    (assets.hasSVG && source.includes("![")) ||
    /(?:`{3,}|~{3,})[ \t]*motion\b/.test(source)
  ) {
    // Placement IDs belong to this export and are allocated as the document flows.
    body = await compileMarkdown(source, input, ctx);
  } else {
    const key = hash(
      JSON.stringify([
        source,
        assets.key,
        input.note.type,
        input.note.renderConfig,
        ctx.design,
        ctx.startLine,
        input.locations && [...input.locations],
      ]),
    );
    let part = sections.get(key);
    if (!part) {
      const local = { ...ctx, diagnostics: [], used: new Set() };
      const html = await compileMarkdown(source, input, local);
      ctx.signal?.throwIfAborted();
      part = { html, diagnostics: local.diagnostics, assets: [...local.used] };
      sections.set(
        key,
        part,
        Buffer.byteLength(html) +
          Buffer.byteLength(JSON.stringify(local.diagnostics)),
      );
    }
    ctx.diagnostics.push(...part.diagnostics.map((d) => ({ ...d })));
    for (const id of part.assets) ctx.used.add(id);
    body = part.html;
  }
  const fragment = (ctx.markdownFragment = (ctx.markdownFragment || 0) + 1);
  return body.replace(
    /(id="|href="#)(fn(?:ref)?\d+(?::\d+)?)/g,
    (_, prefix, id) => prefix + "vn-" + fragment + "-" + id,
  );
}

async function compileMarkdown(source, input, ctx) {
  const tokens = md.parse(source, {}),
    diags = ctx.diagnostics;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    const instanceId =
      token.type === "vn_comment" &&
      token.content.match(/^<!-- vn-instance:([\w.-]+) -->$/)?.[1];
    if (instanceId) {
      const instance = input.instances?.get(instanceId);
      if (!instance) fail("COMPONENT_INVALID", "无效的内部组件标记", 422);
      try {
        token.type = "html_block";
        token.content = await expressionMarkup(instance, input, ctx, (s) =>
          md.renderInline(s),
        );
      } catch (e) {
        fail(e.code || "COMPONENT_INVALID", e.message, 422, {
          nodeId: instance.id,
          line: instance.line,
          file: "content.md",
          ...e.details,
        });
      }
      continue;
    }
    if (
      token.type === "vn_comment" &&
      /^<!--\s*toc\s*-->$/.test(token.content)
    ) {
      token.type = "html_block";
      token.content = '<nav class="vn-inline-toc"></nav>';
      continue;
    }
    // A standalone animated image is a block. Emitting a figure inside an
    // inline paragraph makes the HTML parser manufacture empty paragraphs;
    // those can force otherwise empty physical continuation pages.
    if (
      token.type === "inline" &&
      token.children?.length === 1 &&
      token.children[0].type === "image" &&
      tokens[index - 1]?.type === "paragraph_open" &&
      tokens[index + 1]?.type === "paragraph_close"
    ) {
      const ref = token.children[0].attrGet("src"),
        asset = input.assets.find(
          (a) => a.reference === ref || "assets/" + a.name === ref,
        ),
        motion = assetMotion(asset);
      if (
        asset?.mime.startsWith("video/") &&
        input.note.renderConfig.syntax === "markdown"
      ) {
        const caption = escape(token.children[0].content);
        ctx.used.add(asset.id);
        token.type = "html_block";
        token.content =
          '<figure><video controls playsinline preload="metadata" style="display:block;width:100%;max-height:75vh" src="data:' +
          asset.mime +
          ";base64," +
          asset.data.toString("base64") +
          '">' +
          caption +
          "</video><figcaption>" +
          caption +
          "</figcaption></figure>";
        token.children = [];
        tokens[index - 1].hidden = tokens[index + 1].hidden = true;
        continue;
      }
      if (motion) {
        ctx.used.add(asset.id);
        token.type = "html_block";
        token.content =
          input.note.type === "html"
            ? "<figure>" + timelineMarkup(motion, true) + "</figure>"
            : motionMarkup(motion, input, ctx);
        token.children = [];
        tokens[index - 1].hidden = tokens[index + 1].hidden = true;
        continue;
      }
    }
    if (token.type === "fence" && token.info.trim() === "chart") {
      try {
        const c = chartSpec(JSON.parse(token.content), input.assets);
        if (!c.source)
          diags.push({
            code: "SOURCE_MISSING",
            severity: "warning",
            message: "图表缺少来源",
            line: (token.map?.[0] || 0) + 1,
            suggestion: "添加 source 字段",
          });
        token.type = "html_block";
        token.content = displayChart(c, input);
      } catch (e) {
        fail(e.code || "CHART_INVALID", e.message, 422, {
          line: (token.map?.[0] || 0) + 1,
          suggestion: "检查 chart JSON 数据长度、数值与来源",
        });
      }
    } else if (token.type === "fence" && token.info.trim() === "table") {
      token.type = "html_block";
      token.content = tableMarkup(tableSpec(token.content), (s) =>
        md.renderInline(s),
      );
    } else if (token.type === "fence" && token.info.trim() === "motion") {
      token.type = "html_block";
      token.content =
        input.note.type === "html"
          ? "<figure>" +
            timelineMarkup(motionSpec(token.content), true) +
            "</figure>"
          : motionMarkup(token.content, input, ctx);
    } else if (token.type === "fence" && token.info.trim() === "mermaid") {
      const svg = await ctx.diagram(token.content);
      token.type = "html_block";
      token.content = `<figure class="m-diagram">${svg}<figcaption>技术图示 · Mermaid 源码</figcaption></figure>`;
    }
    const check = (child) => {
      if (
        input.instances &&
        child.type === "text" &&
        child.content.includes("{{value:")
      ) {
        const live = input.note.type === "html";
        child.content = renderBindings(child.content, input.instances, live);
        if (live) child.type = "html_inline";
      }
      if (child.type === "image") {
        const src = child.attrGet("src"),
          a = input.assets.find(
            (a) => a.reference === src || "assets/" + a.name === src,
          );
        if (a) {
          ctx.used.add(a.id);
          child.attrSet(
            "src",
            `data:${a.mime};base64,${a.data.toString("base64")}`,
          );
          child.attrSet(
            "class",
            /^motion-[a-z-]+\.svg$/.test(a.name)
              ? "p1-asset-image vn-motion-snapshot"
              : "p1-asset-image",
          );
        } else if (!/^data:image\/(?:png|jpeg|webp|gif);base64,/.test(src))
          fail(
            src.startsWith("assets/") ? "ASSET_MISSING" : "RESOURCE_DENIED",
            "图片仅允许本项目资产或内联图像",
            422,
            { asset: src, line: (token.map?.[0] || 0) + 1 },
          );
      }
      if (child.type.startsWith("math")) {
        try {
          katex.renderToString(child.content, {
            displayMode: child.type.includes("block"),
            throwOnError: true,
            trust: false,
            maxExpand: 1000,
          });
        } catch (e) {
          fail("KATEX_ERROR", e.message, 422, {
            line: (token.map?.[0] || 0) + 1,
            suggestion: "修正数学公式语法",
          });
        }
      }
      for (const c of child.children || []) check(c);
    };
    check(token);
  }
  if (input.locations && input.design?.tokens && input.note.type !== "pptx") {
    const placed = new Set();
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.level || !t.map) continue;
      const id = input.locations.get((ctx.startLine || 1) + t.map[0]);
      if (!id || placed.has(id)) continue;
      const marker = new t.constructor("html_block", "", 0);
      marker.content = '<vn-source data-node="' + escape(id) + '"></vn-source>';
      tokens.splice(i++, 0, marker);
      placed.add(id);
    }
  }
  return md.renderer
    .render(tokens, md.options, {})
    .replace(/<table>/g, '<table class="m-table">')
    .replace(/<pre>/g, '<pre class="m-code">');
}
export function transformBody(html, layout) {
  const { document } = parseHTML(
      "<html><body><main>" + html + "</main></body></html>",
    ),
    root = document.querySelector("main"),
    table = root.querySelector("table");
  for (const quote of root.querySelectorAll("blockquote")) {
    const paragraph = quote.querySelector("p"),
      first = paragraph?.firstChild;
    if (first?.nodeType !== 3 || !/^\[!NOTE\](?:\s|$)/.test(first.textContent))
      continue;
    first.textContent = first.textContent.replace(/^\[!NOTE\]\s*/, "");
    if (!paragraph.textContent.trim() && paragraph.children.length === 0)
      paragraph.remove();
    const aside = document.createElement("aside");
    aside.className = "vn-side-note";
    aside.setAttribute("role", "note");
    aside.innerHTML =
      '<strong class="vn-side-note-label">旁注</strong>' + quote.innerHTML;
    quote.replaceWith(aside);
  }
  const tableLabels = table
    ? [...table.querySelectorAll("th")].map((h) => h.innerHTML).join(" / ")
    : "";
  const label = tableLabels
    ? `<div class="m-table-label" style="font-size:10px;color:var(--m-accent);margin:6px 0">${tableLabels}</div>`
    : "";
  // These compositions have exactly three content slots. Keep other tables
  // intact rather than silently dropping columns, captions or empty headers.
  const heads = table ? [...table.querySelectorAll("thead th")] : [],
    rows = table ? [...table.querySelectorAll("tbody tr")] : [],
    compactTable =
      table &&
      heads.length === 3 &&
      rows.length > 0 &&
      !table.querySelector("caption,tfoot,[rowspan],[colspan]") &&
      rows.every((row) => row.children.length === 3);
  if (compactTable && ["metrics", "executive", "journal"].includes(layout)) {
    table.outerHTML =
      label +
      '<div class="m-metrics">' +
      rows
        .map((r) => {
          const c = [...r.querySelectorAll("td")].map((x) => x.innerHTML);
          return `<div><span>${c[0] || ""}</span><strong>${c[1] || ""}</strong><small>${c[2] || ""}</small></div>`;
        })
        .join("") +
      "</div>";
  }
  if (compactTable && layout === "comparison") {
    table.outerHTML =
      label +
      '<div class="m-compare">' +
      [1, 2]
        .map(
          (j) =>
            `<section><small>${j === 1 ? "01 / BASELINE" : "02 / PROPOSED"}</small><h3>${heads[j].innerHTML}</h3>${rows
              .map((r) => {
                const c = r.querySelectorAll("td");
                return `<div><span>${c[0]?.innerHTML || ""}</span><b>${c[j]?.innerHTML || ""}</b></div>`;
              })
              .join("")}</section>`,
        )
        .join("") +
      "</div>";
  }
  if (compactTable && ["timeline", "summary"].includes(layout))
    table.outerHTML =
      label +
      '<div class="m-timeline">' +
      rows
        .map((r, i) => {
          const c = r.querySelectorAll("td");
          return `<div><b>0${i + 1}</b><small>${c[0]?.innerHTML || ""}</small><strong>${c[1]?.innerHTML || ""}</strong><p>${c[2]?.innerHTML || ""}</p></div>`;
        })
        .join("") +
      "</div>";
  return root.innerHTML;
}
export function bodyTitle(html, selector = "h1") {
  const { document } = parseHTML(
      "<html><body><main>" + html + "</main></body></html>",
    ),
    root = document.querySelector("main"),
    h = root.querySelector(selector),
    title = h?.innerHTML || "",
    plain = h?.textContent || "";
  const marker = h?.previousElementSibling;
  const sourceId =
    marker?.localName === "vn-source" ? marker.getAttribute("data-node") : null;
  if (sourceId) marker.remove();
  h?.remove();
  return { title, plain, body: root.innerHTML, sourceId };
}
