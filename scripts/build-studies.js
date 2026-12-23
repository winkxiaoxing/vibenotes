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
        path: "templates/style-signal/example.html",
        anchor: "</main>",
        ids: ["lab-scheduling"],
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
