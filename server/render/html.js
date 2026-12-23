import { embedCompositions } from "./html-compositions.js";
import { embedComponents } from "./html-components.js";
import { createHash } from "node:crypto";
import { readerPolicy } from "./vnote.js";
import { isArticle } from "../core/contracts.js";
import { readingControlsCSS } from "./design.js";
import { articleHTML } from "./article.js";
import fs from "node:fs/promises";
import { parseHTML } from "linkedom";
import {
  previewSelectionRuntime,
  previewWheelRuntime,
  readingRuntime,
} from "./html-runtime.js";
import { createTextLocator } from "../../web/text-locator.js";
import { context, katexCSS } from "./browser.js";
import { escape, fail, hash } from "../core/utils.js";
import { documentFonts } from "./fonts.js";
import { resourceImports } from "./imports.js";
import { appearanceCSS, appearanceRuntime, mix } from "./theme.js";
export const artifactCSP =
  "default-src 'none'; script-src 'unsafe-inline' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data:; connect-src data: blob:; media-src data: blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
const previewWheelScript = `(${previewWheelRuntime.toString()})();`;
const previewSelectionScript = `(${previewSelectionRuntime.toString()})(${createTextLocator.toString()});`;
export const workspacePreviewVersion = hash(
  previewWheelScript + previewSelectionScript,
).slice(0, 12);

export function withWorkspacePreview(html) {
  // A workspace-only selection bridge has a distinct hash. Portable files
  // must retain the original sealed CSP and contain no workspace listeners.
  const vnoteCSP=readerPolicy(html);
  if (vnoteCSP) {
    const bridge = previewWheelScript + previewSelectionScript;
    const digest = createHash("sha256").update(bridge).digest("base64");
    html = html.replace(
      vnoteCSP,
      vnoteCSP.replace("script-src ", "script-src 'sha256-" + digest + "' "),
    );
  }
  const end = html.toLowerCase().lastIndexOf("</body>");
  const runtime =
    (html.includes(previewWheelScript) ? "" : previewWheelScript) +
    previewSelectionScript;
  return end < 0
    ? html
    : html.slice(0, end) + `<script>${runtime}</script>` + html.slice(end);
}
const fontCSS = await katexCSS();
// Authored HTML can have its own canvas. Scope flow rules to an ordinary
// reading main, or to the canvas explicitly configured by the author.
function flowStyles(document, design) {
  if (design?.target !== "html") return "";
  const {
    tokens: { semantic: v },
    sources,
    config,
  } = design;
  const customized = Object.keys(sources).some(
    (k) =>
      /^(flow|interaction|type|code|graphic|color\.(selected|disabled))\b/.test(
        k,
      ) && ["template", "document"].includes(sources[k]),
  );
  if (config.style && config.style !== "default" && !customized) return "";
  if (!document.querySelector('meta[name="viewport"]')) {
    const viewport = document.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width,initial-scale=1";
    document.head.append(viewport);
  }
  const main = document.querySelector("main") || document.body;
  main.classList.add("vn-raw-flow");
  if (v["flow.footer"]) {
    const footer = document.createElement("footer");
    footer.textContent = v["flow.footer"];
    main.append(footer);
  }
  const desktop = v["flow.breakpoint.desktop"],
    tablet = v["flow.breakpoint.tablet"];
  return `
  .vn-raw-flow{box-sizing:content-box;--vn-gutter:${v["flow.padding.desktop"]}px;
    margin-inline:auto;max-width:${v["flow.readingWidth"]}px;padding-inline:var(--vn-gutter);
    font-size:${v["type.size.body"]}px;line-height:${v["type.lineHeight.body"]};overflow-wrap:anywhere}
  .vn-raw-flow :is(p,blockquote,ul,ol){max-width:${v["type.measure"]}ch}
  .vn-raw-flow :is(img,svg,video,canvas){max-width:100%;object-fit:contain}
  .vn-raw-flow pre{white-space:${v["code.wrap"] ? "pre-wrap" : "pre"};overflow:auto}
  .vn-raw-flow :is(header,footer,[data-vn-width="full"]){column-span:all}
  ${readingControlsCSS(".vn-raw-flow", v)}
  .vn-raw-flow :is(label,[role=group],div:has(>button)){gap:${v["interaction.controls.gap"]}px}
  @media screen and (min-width:${desktop}px){
    .vn-raw-flow{column-count:${v["flow.columns"]};column-gap:var(--vn-gutter)}
    .vn-raw-flow>[data-vn-width="full"]{width:min(${v["flow.visualWidth"]}px,100vw - 2 * var(--vn-gutter));
      margin-inline:calc((100% - min(${v["flow.visualWidth"]}px,100vw - 2 * var(--vn-gutter))) / 2)}}
  @media(max-width:${desktop - 1}px){.vn-raw-flow{--vn-gutter:${v["flow.padding.tablet"]}px}}
  @media(max-width:${tablet - 1}px){.vn-raw-flow{--vn-gutter:${v["flow.padding.mobile"]}px}.vn-raw-flow table{display:block;overflow:auto}}
  @media print{.vn-raw-flow{max-width:none;padding:0}.vn-raw-flow pre{white-space:pre-wrap}.vn-raw-flow table{display:table}.vn-raw-flow tr{break-inside:avoid}}
  `;
}

export async function packageHTML(input, ctx) {
  if (isArticle(input.note)) return articleHTML(input, ctx);
  let motionScript = "";
  let source = input.note.content;
  if (
    /<\s*(?:iframe|object|embed|base)\b|http-equiv\s*=\s*["']?refresh/i.test(
      source,
    )
  )
    fail(
      "HTML_RESOURCE_DENIED",
      "HTML 不允许框架、嵌入对象、base 或刷新跳转",
      422,
    );
  if (!/<html\b/i.test(source))
    source =
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"></head><body>' +
      source +
      "</body></html>";
  const { document } = parseHTML(source);
  if (!document.head || !document.body)
    fail("HTML_INVALID", "需要完整 HTML 文档结构", 422);
  if (
    [...document.querySelectorAll("[id]")].some((element) =>
      element.id.startsWith("vn-document-"),
    )
  )
    fail(
      "HTML_RESERVED_ID",
      "vn-document- 为阅读控件保留命名空间，请为正文元素使用其它 ID",
      422,
    );
  const sections = [
    ...document.querySelectorAll("[data-vn-page],section[data-page]"),
  ];
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    if (section.parentElement.closest("[data-vn-page],section[data-page]"))
      fail("HTML_PAGE_NESTING", "章节不能嵌套", 422);
    const key =
      section.getAttribute("data-vn-page") ||
      section.getAttribute("data-page") ||
      section.id ||
      "vn-section-" + (i + 1);
    section.setAttribute("data-vn-page", key);
    if (!section.id) section.id = key;
  }
  for (const s of [...document.querySelectorAll("meta[http-equiv],meta[charset]")])
    s.remove();
  for (const el of [...document.querySelectorAll("[src],[href]")]) {
    const attr = el.hasAttribute("src") ? "src" : "href",
      value = el.getAttribute(attr);
    if (value.startsWith("vibenotes:")) {
      const alias = value.slice(10);
      if (!["echarts", "mermaid", "katex", "motion"].includes(alias))
        fail("HTML_DEPENDENCY_UNKNOWN", "未知本地依赖 " + alias, 422);
      if (el.localName !== "script")
        fail("HTML_DEPENDENCY_UNKNOWN", "依赖别名只能用于 script", 422);
      const code = await fs.readFile(
        alias === "echarts"
          ? "node_modules/echarts/dist/echarts.min.js"
          : alias === "katex"
            ? "node_modules/katex/dist/katex.min.js"
            : alias === "motion"
              ? "web/vendor/motion.js"
              : "web/vendor/mermaid.js",
        "utf8",
      );
      if (alias === "motion") motionScript = code;
      el.removeAttribute("src");
      el.textContent = code.replace(/<\/script/gi, "<\\/script");
      if (alias === "katex") {
        const style = document.createElement("style");
        style.textContent = fontCSS;
        document.head.appendChild(style);
      }
      continue;
    }
    if (
      el.localName === "a" &&
      (value.startsWith("#") || /^https?:\/\//.test(value))
    )
      continue;
    if (/^(data:|blob:|#)/.test(value)) continue;
    if (!value.startsWith("assets/"))
      fail("HTML_RESOURCE_DENIED", "仅允许项目共享资产或锁定本地依赖", 422, {
        asset: value,
      });
  }
  const config = input.note.renderConfig,
    declarations = [];
  for (const [key, variable] of [
    ["accent", "accent"],
    ["background", "bg"],
    ["text", "ink"],
  ])
    if (config[key])
      declarations.push(`--${variable}:${config[key]}!important`);
  const graphics = embedCompositions(document,config) +
    await embedComponents(document, input, ctx);
  const configuredCSS =
    flowStyles(document, input.design) +
    appearanceCSS(config, input.design?.tokens?.color) +
    (declarations.length || config.font
      ? `:root{${declarations.join(";")}}body{${config.background ? "background:" + config.background + "!important;" : ""}${config.text ? "color:" + config.text + "!important;" : ""}${config.font ? `font-family:'Noto ${config.font === "serif" ? "Serif" : "Sans"} CJK SC',${config.font === "serif" ? "serif" : "sans-serif"}!important;` : ""}}`
      : "");
  if (configuredCSS) {
    const configuredStyle = document.createElement("style");
    configuredStyle.textContent = configuredCSS;
    document.head.append(configuredStyle);
  }
  let html = document.toString();
  const seen = new Set();
  const inline = async (a, depth = 0) => {
    if (depth > 16 || seen.has(a.id))
      fail("HTML_RESOURCE_CYCLE", "资源依赖循环或过深", 422, {
        asset: a.reference,
      });
    ctx.used.add(a.id);
    if (/^(text\/|application\/json)/.test(a.mime)) {
      seen.add(a.id);
      let text = a.data.toString("utf8");
      if (["text/css", "text/javascript"].includes(a.mime)) {
        const imports = await resourceImports(
          text,
          a.mime === "text/css" ? "css" : "js",
        );
        if (imports.some((entry) => entry.kind !== "url-token"))
          fail(
            "HTML_RESOURCE_DENIED",
            "资源不支持 CSS @import 或 JavaScript 模块图；请使用独立的经典脚本资产",
            422,
            { asset: a.reference },
          );
      }
      for (const b of input.assets)
        if (text.includes(b.reference) || text.includes("assets/" + b.name)) {
          const uri = await inline(b, depth + 1);
          text = text
            .replaceAll(b.reference, uri)
            .replaceAll("assets/" + b.name, uri);
        }
      seen.delete(a.id);
      return (
        "data:" + a.mime + ";base64," + Buffer.from(text).toString("base64")
      );
    }
    return "data:" + a.mime + ";base64," + a.data.toString("base64");
  };
  for (const a of input.assets)
    if (html.includes(a.reference) || html.includes("assets/" + a.name)) {
      const uri = await inline(a);
      html = html
        .replaceAll(a.reference, uri)
        .replaceAll("assets/" + a.name, uri);
    }
  if (
    /(?:src|href)\s*=\s*["']assets\/|url\(\s*["']?assets\/|(?:fetch\s*\(\s*['"]assets\/)/i.test(
      html,
    )
  )
    fail("ASSET_MISSING", "HTML 引用了缺失的项目资产", 422);
  const checkedCSS = parseHTML(html).document;
  const cssTexts = [...checkedCSS.querySelectorAll("style")]
    .map((e) => e.textContent)
    .concat(
      [...checkedCSS.querySelectorAll("[style]")].map(
        (e) => ":root{" + e.getAttribute("style") + "}",
      ),
    )
    .join("\n");
  const cssImports = await resourceImports(cssTexts, "css");
  if (
    cssImports.some(
      (entry) =>
        entry.kind !== "url-token" || !/^(?:data:|blob:|#)/i.test(entry.path),
    )
  )
    fail("HTML_RESOURCE_DENIED", "不允许远程 CSS 资源或 @import", 422);
  const ch = input.note.renderConfig.chrome || {},
    mode = input.note.renderConfig.html?.mode || "scroll";
  const fontSources = [
    input.note.content,
    ...input.assets
      .filter(
        (asset) =>
          ctx.used.has(asset.id) &&
          /^(text\/|application\/json|image\/svg\+xml)/.test(asset.mime),
      )
      .map((asset) => asset.data.toString("utf8")),
  ];
  const fullFonts = config.html?.fonts === "full",
    bundledFontRules = await documentFonts({
      serif:
        config.font === "serif" ||
        fontSources.some((source) => source.includes("Noto Serif CJK SC")),
      text: fullFonts
        ? undefined
        : [
            ...fontSources,
            motionScript,
            graphics,
            input.project.name,
            input.note.title,
            JSON.stringify(ch),
          ].join("\n"),
    });
  ctx.diagnostics.push({
    code: "HTML_FONT_BUNDLE",
    severity: "info",
    message: fullFonts
      ? "离线文件包含完整 CJK 字库"
      : "离线字体按正文、脚本与静态资产文本生成子集；未知动态输入可使用系统后备字体，或将 html.fonts 配置为 full",
    bytes: Buffer.byteLength(bundledFontRules),
  });
  const csp = `<meta http-equiv="Content-Security-Policy" content="${escape(artifactCSP)}">`;
  // A downloaded file has no HTTP charset. Keep the UTF-8 declaration
  // ahead of the CSP and embedded fonts, within the first 1024 bytes.
  html = html.replace(
    /<head\b[^>]*>/i,
    (m) => m + '<meta charset="utf-8">' + csp + "<style>" + bundledFontRules + "</style>",
  );
  const options = {
    mode,
    chrome: ch,
    project: input.project.name,
    title: input.note.title,
  };
  const theme = {
    accent: config.accent || "#246d75",
    background: config.background || "#ffffff",
    text: config.text || "#24354a",
    font: config.font === "serif" ? "Noto Serif CJK SC" : "Noto Sans CJK SC",
  };
  theme.muted =
    input.design?.tokens?.color.muted ?? mix(theme.text, theme.background, 0.7);
  theme.rule =
    input.design?.tokens?.color.rule ?? mix(theme.text, theme.background, 0.18);
  const runtime = graphics +
    (config.appearance === "custom"
      ? `(${appearanceRuntime.toString()})(${JSON.stringify(theme)});`
      : "") +
    `(${readingRuntime.toString()})(${JSON.stringify(options).replaceAll("<", "\\u003c")});` +
    previewWheelScript;
  const bodyEnd = html.toLowerCase().lastIndexOf("</body>");
  html =
    html.slice(0, bodyEnd) +
    "<script>" +
    runtime +
    "</script>" +
    html.slice(bodyEnd);

  return html;
}
export async function renderHTML(input, outDir, ctx) {
  const html = await packageHTML(input, ctx),
    c = await context(ctx),
    errors = [];
  try {
    const page = await c.newPage();
    if (html.includes("data-vn-program=")) await page.emulateMedia({ reducedMotion:"reduce" });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent(html, { waitUntil: "load" });
    try {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.resolve(window.__VIBENOTES_READY__);
        await Promise.all(
          [...document.images].map((i) => i.decode().catch(() => {})),
        );
      });
    } catch (e) {
      fail("HTML_SCRIPT_ERROR", "HTML 初始化异常", 422, {
        errors: [e.message],
      });
    }
    const result = await page.evaluate(() => {
      const pages = [
        ...document.querySelectorAll("[data-vn-page],section[data-page]"),
      ];
      return {
        pages: pages.filter(
          (e) => !e.parentElement.closest("[data-vn-page],section[data-page]"),
        ).length,
        ids: pages.map((e) => e.dataset.vnPage || e.dataset.page || e.id),
        broken: [...document.images].filter(
          (i) => !i.complete || i.naturalWidth === 0,
        ).length,
        overflow: document.documentElement.scrollWidth > innerWidth + 4,
      };
    });
    if (errors.length)
      fail("HTML_SCRIPT_ERROR", "HTML 脚本异常", 422, {
        errors,
        suggestion: "修复脚本后重新生成",
      });
    if (result.broken) fail("ASSET_MISSING", "HTML 有无法读取的图片", 422);
    if (new Set(result.ids).size !== result.ids.length)
      fail("HTML_PAGE_IDS", "HTML 章节标识重复", 422);
    if (result.overflow)
      fail("HTML_OVERFLOW", "HTML 在 1440px 视口存在横向溢出", 422, {
        code: "HTML_OVERFLOW",
        severity: "error",
        message: "HTML 在 1440px 视口存在横向溢出",
        suggestion: "检查固定宽度、表格和移动端布局",
      });
    if (isArticle(input.note)) {
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        const actual = await page.evaluate(
          () => document.documentElement.scrollWidth,
        );
        if (actual > width + 2)
          fail("HTML_OVERFLOW", "交互文档超出窄屏阅读范围", 422, {
            rule: "S04-R07",
            width,
            actual,
          });
      }
      await page.setViewportSize({ width: 1440, height: 1080 });
    }
    const file = outDir + "/document.html";
    await fs.writeFile(file, html);
    let thumbnailFrame;
    if(isArticle(input.note)&&html.includes("data-vn-program=")){
      thumbnailFrame=await page.evaluate(async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const frames=document.querySelectorAll("[data-vn-program] [data-frame]");
        if(frames.length!==1)return;
        const {left,top,right,bottom}=frames[0].getBoundingClientRect();
        if(left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight)
          return {left:Math.ceil(left),top:Math.ceil(top),width:Math.floor(right)-Math.ceil(left),height:Math.floor(bottom)-Math.ceil(top)};
      });
    }
    await page.screenshot({ path: outDir + "/thumbnail.png" });
    return {
      filePath: file,
      previewPath: file,
      mime: "text/html",
      previewMime: "text/html",
      previewStatus: "ready",
      extension: "html",
      pages: result.pages || 1,
      thumbnailFrame,
    };
  } finally {
    await c.close();
  }
}
