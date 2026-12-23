// S01 → S07. Only markup emitted by the semantic adapters joins the offline entry.
import fs from "node:fs/promises";
import { parseHTML } from "linkedom";
import { escape, fail } from "../core/utils.js";
import { markdown } from "./markdown.js";
import { publication } from "./publication.js";
import { metadataMarkup } from "./block-layout.js";
import { articleCSS } from "./design.js";
import { documentFonts } from "./fonts.js";
import { katexCSS } from "./browser.js";
import { sceneRuntime } from "./scenes.js";
import { motionRuntime } from "./article-motion.js";
import { compositionRuntime } from "./composition.js";
import { vnotePolicy,compositionPolicy } from "./vnote.js";

export async function articleHTML(input, ctx) {
  const { note, design } = input;
  const title = input.documentModel?.metadata?.title || note.title;
  ctx.design = design.config;
  ctx.tokens = design.tokens;
  const body = await markdown(note.content, input, ctx);
  const source =
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escape(title) +
    '</title></head><body><main class="vn-article"><div class="m-paper-body">' +
    body +
    "</div></main></body></html>";
  const v = design.tokens.semantic;
  const { html } = publication(source, design.config, input.documentModel, v);
  const { document } = parseHTML(html);
  const meta = input.documentModel?.metadata || {};
  document.documentElement.lang = meta.language || "zh-CN";
  const main = document.querySelector("main");
  const heading = main.querySelector("h1");
  const header = document.createElement("header");
  if (heading) {
    heading.before(header);
    header.append(heading);
  } else {
    const titleNode = document.createElement("h1");
    titleNode.textContent = title;
    header.append(titleNode);
    main.firstElementChild.prepend(header);
  }
  header.insertAdjacentHTML("beforeend", metadataMarkup(meta));
  if (v["flow.footer"]) {
    const footer = document.createElement("footer");
    footer.textContent = v["flow.footer"];
    main.append(footer);
  }
  for (const el of document.querySelectorAll("table,eqn,.m-diagram")) {
    el.tabIndex = 0;
    el.setAttribute(
      "aria-label",
      el.querySelector("caption,figcaption")?.textContent ||
        "宽幅内容，可横向滚动",
    );
  }
  for (const el of document.querySelectorAll("[data-vn-scene] output"))
    el.setAttribute("aria-live", "polite");
  const scripts = [];
  const hasProgram=!!document.querySelector("[data-vn-program]");
  if(hasProgram)scripts.push(compositionRuntime);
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
  const headings = [
    ...document.querySelectorAll("h2[id],h3[id],h4[id],h5[id],h6[id]"),
  ].filter(
    (h) =>
      h.dataset.vnToc !== "false" &&
      Number(h.localName[1]) <= v["nav.toc.depth"] + 1,
  );
  if (
    v["nav.toc.enabled"] &&
    headings.length >
      (design.sources["nav.toc.enabled"] === "document" ? 0 : 1) &&
    !document.querySelector(".vn-inline-toc")
  ) {
    const toc = document.createElement("details");
    toc.className = "vn-index";
    toc.innerHTML =
      "<summary>目录</summary>" +
      headings
        .map(
          (h) =>
            '<a style="padding-inline-start:' +
            (Number(h.localName[1]) - 2) +
            'em" href="#' +
            escape(encodeURIComponent(h.id)) +
            '">' +
            escape(h.textContent) +
            "</a>",
        )
        .join("");
    header.after(toc);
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
    (document.querySelector(".katex") ? await katexCSS() : "") +
    (await documentFonts({
      serif:
        design.config.font === "serif" ||
        design.tokens.typography.headingRole === "serif",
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
    .replace("<head>", "<head>" + (hasProgram?compositionPolicy:vnotePolicy))
    .replace(
      /<\/body>/i,
      () =>
        scripts.map((s) => "<script>" + s + "</script>").join("") + "</body>",
    );
}
