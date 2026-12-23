import { chromium } from "playwright";
import fs from "node:fs/promises";
import { hash, fail } from "../core/utils.js";
import { loadDocumentFonts } from "./fonts.js";

let browser,
  launchPromise,
  closing = false;
export const browserPath = () =>
  process.env.CHROMIUM_PATH || "/usr/bin/google-chrome";
export async function getBrowser() {
  if (closing) fail("SERVICE_CLOSING", "渲染服务正在停止", 503);
  if (!browser?.isConnected()) {
    launchPromise ??= chromium.launch({
      executablePath: browserPath(),
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    try {
      browser = await launchPromise;
    } finally {
      launchPromise = null;
    }
    if (closing) {
      await browser.close();
      fail("SERVICE_CLOSING", "渲染服务正在停止", 503);
    }
  }
  return browser;
}
export async function closeBrowser() {
  closing = true;
  if (launchPromise) await launchPromise.catch(() => {});
  await browser?.close();
  browser = null;
}
export async function context(control) {
  control?.signal?.throwIfAborted();
  const b = await getBrowser(),
    c = await b.newContext({
      viewport: { width: 1440, height: 1080 },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      acceptDownloads: false,
    });
  if (control?.signal) {
    const stop = () => c.close().catch(() => {});
    control.resources?.add(c);
    control.signal.addEventListener("abort", stop, { once: true });
    c.once("close", () => {
      control.resources?.delete(c);
      control.signal.removeEventListener("abort", stop);
    });
    if (control.signal.aborted) {
      await c.close();
      control.signal.throwIfAborted();
    }
  }
  await c.route("**/*", (r) =>
    r.request().url().startsWith("data:") ? r.continue() : r.abort(),
  );
  return c;
}
const diagrams = new Map();
export async function diagram(source, control) {
  control?.signal?.throwIfAborted();
  const design = control?.design || {},
    theme = design.diagramThemes?.[hash(source)] || design.diagramTheme,
    themes = {
      blue: { accent: "#41758f", text: "#243b51", fill: "#e7f0f3" },
      mint: { accent: "#235b51", text: "#23342e", fill: "#e6efeb" },
      sand: { accent: "#9e6d31", text: "#43382b", fill: "#f4ecdf" },
      mono: { accent: "#505050", text: "#242424", fill: "#f0f0ed" },
      dark: { accent: "#62d2cd", text: "#edf4f6", fill: "#1d3851" },
    },
    selected = themes[theme],
    palette = selected ? null : control?.tokens?.color,
    dark = theme
      ? theme === "dark"
      : (palette?.dark ?? design.style === "meridian"),
    accent = selected?.accent || palette?.accent || design.accent || "#538c9c",
    ink = selected?.text || palette?.text || design.text || "#243b51",
    fill =
      selected?.fill ||
      palette?.wash ||
      (dark
        ? "#1d3851"
        : design.style === "prism"
          ? "#e6f0ed"
          : design.style === "clarity"
            ? "#f6eee7"
            : "#e7f0f3"),
    variables = {
      primaryColor: fill,
      primaryTextColor: ink,
      primaryBorderColor: accent,
      lineColor: accent,
      secondaryColor: fill,
      tertiaryColor: fill,
      actorBkg: fill,
      actorBorder: accent,
      actorTextColor: ink,
      signalColor: accent,
      signalTextColor: ink,
      labelTextColor: ink,
      edgeLabelBackground:
        palette?.background ?? (dark ? "#13243b" : "#ffffff"),
      fontSize: "18px",
      taskBkgColor: fill,
      taskBorderColor: accent,
      taskTextColor: ink,
      taskTextOutsideColor: ink,
      taskTextDarkColor: ink,
      taskTextLightColor: ink,
      activeTaskBkgColor: fill,
      activeTaskBorderColor: accent,
      doneTaskBkgColor: fill,
      doneTaskBorderColor: accent,
      sectionBkgColor: fill,
      sectionBkgColor2: fill,
    };
  const relation=source.match(/^%% vn-relation (technical|editorial|compact)\n/)?.[1];
  if(relation){
    variables.fontSize=relation==="compact"?"16px":"18px";
    variables.clusterBkg=variables.edgeLabelBackground;
    variables.clusterBorder=palette?.rule||accent;
    variables.titleColor=ink;
    variables.nodeBorder=accent;
    variables.textColor=ink;
    variables.noteBkgColor=fill;
    variables.noteTextColor=ink;
  }
  const key = hash(source + JSON.stringify(variables));
  if (diagrams.has(key)) return diagrams.get(key);
  const c = await context(control);
  try {
    const page = await c.newPage();
    await page.setContent(
      '<!doctype html><html><meta charset="utf-8"><body><div id="out"></div></body></html>',
    );
    await loadDocumentFonts(page, { text: source });
    await page.addScriptTag({ path: "web/vendor/mermaid.js" });
    const result = await page.evaluate(
      async ({ source, variables, relation }) => {
        const tight=relation==="compact",story=relation==="editorial";
        if(relation)source=source.slice(source.indexOf("\n")+1);
        try {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            fontFamily: "Noto Sans CJK SC, sans-serif",
            theme: "base",
            themeVariables: variables,
            flowchart: { htmlLabels: false, useMaxWidth: true,...(relation?{
              curve:story?"basis":"linear",nodeSpacing:tight?18:34,rankSpacing:tight?30:story?48:56,
              padding:tight?8:story?19:13,diagramPadding:13,wrappingWidth:180
            }:{}) },
            ...(relation?{sequence:{mirrorActors:false,showSequenceNumbers:true,actorMargin:tight?18:46,messageMargin:tight?27:42,actorFontSize:17,messageFontSize:17,diagramMarginX:16}}:{}),
            gantt: {
              fontSize: 22,
              sectionFontSize: 22,
              barHeight: 36,
              barGap: 14,
              leftPadding: 150,
              topPadding: 60,
            },
          });
          let svg = (await mermaid.render("diagram", source)).svg;
          const gantt = /^\s*gantt\b/.test(source),
            sequence = svg.includes('aria-roledescription="sequence"');
          if (gantt || sequence || relation) {
            const root = new DOMParser().parseFromString(
              svg,
              "image/svg+xml",
            ).documentElement;
            // SVG style elements can escape the child selector during print HTML serialization.
            for (const label of root.querySelectorAll("text.actor")) {
              label.style.fill = variables.actorTextColor;
              label.style.stroke = "none";
            }
            for (const text of root.querySelectorAll(
              ".grid .tick text, .titleText",
            )) {
              text.style.fontSize = text.classList.contains("titleText")
                ? "26px"
                : "20px";
              text.style.fill = variables.primaryTextColor;
            }
            if(relation){
              root.setAttribute("data-relation",relation);
              const {primaryBorderColor:accent,primaryColor:fill,edgeLabelBackground:paper,primaryTextColor:ink}=variables;
              for(const node of root.querySelectorAll(".node rect,.node polygon,.cluster rect"))node.style.setProperty("filter","none","important");
              for(const node of root.querySelectorAll(".node rect,.node polygon")){
                const bold=node.closest(".vnFocus");
                node.style.setProperty("fill",bold||tight?fill:paper,"important");
                node.style.setProperty("stroke",bold?accent:story?variables.clusterBorder:ink,"important");
                node.style.setProperty("stroke-width",bold?"2.4px":tight?"1px":"1.25px","important");
                if(story)node.style.setProperty("fill",bold?fill:paper,"important");
              }
              for(const line of root.querySelectorAll("path.flowchart-link")){
                line.style.stroke=accent;
                line.style.strokeWidth=story?"2.25px":"1.55px";
                line.style.strokeLinejoin="round";
              }
              for(const box of root.querySelectorAll(".cluster rect")){
                box.style.strokeDasharray=story?"none":"5 4";
                box.style.strokeWidth="1.1px";
              }
              for(const label of root.querySelectorAll(".vnFocus text,.cluster-label text"))label.style.fontWeight="700";
              for(const label of root.querySelectorAll(".edgeLabel text"))label.style.fontSize="17px";
            }
            svg = root.outerHTML;
          }
          return { svg };
        } catch (e) {
          return { error: e.message };
        }
      },
      { source, variables, relation },
    );
    if (result.error)
      fail("MERMAID_ERROR", result.error, 422, {
        suggestion: "检查 Mermaid 类型、节点和边语法",
      });
    diagrams.set(key, result.svg);
    if (diagrams.size > 128) diagrams.delete(diagrams.keys().next().value);
    return result.svg;
  } finally {
    await c.close();
  }
}
let mathCSSPromise;
export function katexCSS() {
  return (mathCSSPromise ||= readKatexCSS());
}
async function readKatexCSS() {
  const file = "node_modules/katex/dist/katex.min.css";
  let css = await fs.readFile(file, "utf8");
  const refs = [
    ...new Set([...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1])),
  ];
  for (const ref of refs) {
    const filename = ref.replace(/["']/g, ""),
      bytes = await fs.readFile("node_modules/katex/dist/" + filename);
    css = css.replaceAll(
      `url(${ref})`,
      `url(data:font/${filename.endsWith("woff2") ? "woff2" : filename.endsWith("woff") ? "woff" : "ttf"};base64,${bytes.toString("base64")})`,
    );
  }
  return css;
}
