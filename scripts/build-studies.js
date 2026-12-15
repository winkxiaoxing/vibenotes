import fs from "node:fs/promises";
import {
  studies,
  studyDocument,
  studySection,
} from "../shared/studies/catalog.js";

export async function buildStudies() {
  const css = await fs.readFile("shared/studies/sheet.css", "utf8"),
    placements = [
      {
        path: "templates/style-kinetic/example.html",
        anchor: "</main>",
        ids: ["lab-normalization"],
        chapter: "model",
      },
      {
        path: "templates/style-signal/example.html",
        anchor: "</main>",
        ids: ["lab-threshold"],
        chapter: "explore",
      },
    ],
    references = new Map(studies.map((study) => [study.id, study]));
  const inject = (source, marker, markup, before) => {
    const opening = `<!-- study-${marker}:start -->`,
      closing = `<!-- study-${marker}:end -->`,
      generated = opening + "\n" + markup + "\n" + closing,
      start = source.indexOf(opening);
    if (start >= 0) {
      const end = source.indexOf(closing, start);
      if (end < 0) throw new Error("Missing closing marker for " + marker);
      return (
        source.slice(0, start) + generated + source.slice(end + closing.length)
      );
    }
    if (before < 0)
      throw new Error("Missing study insertion point for " + marker);
    return source.slice(0, before) + generated + "\n" + source.slice(before);
  };
  for (const { path, anchor, ids, chapter } of placements) {
    let source = await fs.readFile(path, "utf8");
    const chapterStart = source.indexOf(`<section id="${chapter}"`),
      end = source.indexOf("</section>", chapterStart);
    if (chapterStart < 0 || end < 0 || !source.includes(anchor))
      throw new Error("Invalid template chapter for " + path);
    source = inject(
      source,
      "sheet",
      ids.map((id) => studySection(references.get(id))).join("\n"),
      end,
    );
    source = inject(
      source,
      "css",
      "<style>" + css + "</style>",
      source.indexOf("</head>"),
    );
    await fs.writeFile(path, source);
    const metadataFile = path.replace("example.html", "template.json"),
      template = JSON.parse(await fs.readFile(metadataFile, "utf8"));
    template.studyExamples = ids.map((id) => ({
      componentId: id,
      title: references.get(id).name,
    }));
    await fs.writeFile(metadataFile, JSON.stringify(template, null, 2) + "\n");
  }
  const chapters = studies
    .map(
      (
        study,
        i,
      ) => `<section id="${study.id}" data-vn-page="${study.id}" data-vn-title="${study.name}">
    <div class="chapter-head"><span>0${i + 1}</span><p>${study.detail}</p></div>
    ${studySection(study)}
  </section>`,
    )
    .join("\n");
  const atlas = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>训练与推理互动图谱</title>
<style>
*{box-sizing:border-box}html{scroll-padding-top:16px}
body{margin:0;background:#eef2f6;color:#243550;font:15px/1.65 "Noto Sans CJK SC",system-ui,sans-serif}
main{max-width:1080px;margin:auto;padding:clamp(16px,4vw,42px)}
.hero{border-top:4px solid #27476b;padding:18px 0 20px}
.hero h1{font-size:clamp(27px,4.5vw,44px);margin:6px 0 0;letter-spacing:-.035em}
.hero p{margin:7px 0 0;max-width:64ch;color:#4c607a}
nav.atlas-nav{display:flex;flex-wrap:wrap;gap:6px 12px;border-block:1px solid #c6d4e1;padding:9px 0}
nav.atlas-nav a{color:#214b74;text-decoration:none;padding:3px 1px}
nav.atlas-nav a:hover{text-decoration:underline}
main>section{margin:20px 0 28px}
.chapter-head{display:grid;grid-template-columns:auto 1fr;gap:10px;color:#415875;align-items:baseline;margin-bottom:8px}
.chapter-head span{width:2em;color:#234f7b;font-weight:700}
.chapter-head p{margin:0}
${css}</style></head>
<body><main><header class="hero"><h1>训练与推理互动图谱</h1><p>一次只改一个条件，更容易看出数值为什么变。先看分类阈值怎样影响误报，再对照训练的更新规则、归一化统计组和推理时的槽位安排。</p></header>
<nav class="atlas-nav" aria-label="章节导航">${studies.map((study) => `<a href="#${study.id}">${study.name}</a>`).join("")}</nav>
${chapters}
</main></body></html>`;
  await fs.mkdir("examples/research-studio", {recursive:true});
  await fs.writeFile("examples/research-studio/learning-atlas.html", atlas);
  return studies.map((study) => ({
    id: study.id,
    name: study.name,
    title: study.name,
    group: "advanced",
    category: "计算实验",
    description: study.description,
    tone: study.tone,
    formats: ["html"],
    supportedFormats: ["html"],
    version: "1.0.0",
    notes: study.boundary,
    exampleIsSynthetic: true,
    assets: [],
    snippets: { html: studyDocument(study, css) },
    parameters: study.parameters,
    provenance: "VibeNotes model",
    coverDemo: { control: study.control, mode: study.mode || "range" },
  }));
}
