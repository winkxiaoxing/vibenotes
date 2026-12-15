// S01 → S07. Only markup emitted by the semantic adapters joins the offline entry.
import fs from "node:fs/promises";
import { parseHTML } from "linkedom";
import { escape, fail } from "../core/utils.js";
import { markdown } from "./markdown.js";
import { publication } from "./publication.js";
import { articleCSS } from "./design.js";
import { documentFonts } from "./fonts.js";
import { katexCSS } from "./browser.js";
import { sceneRuntime } from "./scenes.js";
import { motionRuntime } from "./article-motion.js";
import { vnotePolicy } from "./vnote.js";

export async function articleHTML(input, ctx) {
  const { note, design } = input;
  const title = input.documentModel?.metadata?.title || note.title;
  ctx.design = design.config;
  const body = await markdown(note.content, input, ctx);
  const source =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escape(title) +
    '</title></head><body><main class="vn-article"><div class="m-paper-body">' +
    body +
    "</div></main></body></html>";
  const { html } = publication(source, design.config);
  const { document } = parseHTML(html);
  const meta = input.documentModel?.metadata || {};
  const byline = [meta.author, meta.date, meta.version]
    .filter((v) => v !== undefined)
    .map((v) => (Array.isArray(v) ? v.join("、") : String(v)));
  if (byline.length) {
    const line = document.createElement("p");
    line.className = "vn-byline";
    line.textContent = byline.join("　·　");
    document.querySelector("h1")?.after(line);
  }
  const scripts = [];
  if (document.querySelector("[data-vn-scene]")) scripts.push(sceneRuntime);
  if (document.querySelector("[data-vn-timeline]")) {
    scripts.push(
      (await fs.readFile("web/vendor/motion.js", "utf8")).replace(
        /<\/script/gi,
        "<\\/script",
      ),
      motionRuntime,
    );
  }
  const headings = [...document.querySelectorAll("h2[id]")];
  if (headings.length > 1 && !document.querySelector(".vn-inline-toc")) {
    const toc = document.createElement("details");
    toc.className = "vn-index";
    toc.innerHTML =
      "<summary>目录</summary>" +
      headings
        .map(
          (h) =>
            '<a href="#' +
            escape(encodeURIComponent(h.id)) +
            '">' +
            escape(h.textContent) +
            "</a>",
        )
        .join("");
    (
      document.querySelector(".vn-byline") ||
      document.querySelector("h1") ||
      document.querySelector("main").firstElementChild
    ).after(toc);
  }
  // Offline editions keep visible citations but never follow remote links.
  for (const a of document.querySelectorAll("a[href]"))
    if (!a.getAttribute("href").startsWith("#")) {
      a.setAttribute("title", a.getAttribute("href"));
      a.removeAttribute("href");
    }
  if (document.querySelector("script,iframe,object,embed,base,form"))
    fail("ARTICLE_ACTIVE", "正文不能嵌入活动内容", 422);
  const css =
    articleCSS(design) +
    ".vn-index{border-block:1px solid var(--m-rule);padding:.6em 0;margin:1.5em 0}.vn-index summary{cursor:pointer}.vn-index a{display:block;padding:.25em}" +
    (document.querySelector(".katex") ? await katexCSS() : "") +
    (await documentFonts({
      serif: design.config.font === "serif",
      text:
        design.config.html?.fonts === "full"
          ? undefined
          : title + "目录" + document.body.textContent + scripts.join(""),
    }));
  const licenseFiles = [
    "vendor/fonts/LICENSE-Noto-CJK.txt",
    ...(document.querySelector(".katex") ? ["node_modules/katex/LICENSE"] : []),
  ];
  const licenses = await Promise.all(
    licenseFiles.map((file) => fs.readFile(file, "utf8")),
  );
  const styles = document.createElement("style");
  styles.textContent =
    css + "\n/*! " + licenses.join("\n").replaceAll("*/", "* /") + " */";
  document.head.append(styles);
  return document
    .toString()
    .replace("<head>", "<head>" + vnotePolicy)
    .replace(
      /<\/body>/i,
      () =>
        scripts.map((s) => "<script>" + s + "</script>").join("") + "</body>",
    );
}
