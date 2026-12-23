import fs from "node:fs/promises";
import path from "node:path";
import { config, hash, name } from "./utils.js";
import { templateContract } from "./contracts.js";
import { templateFacets } from "../../shared/library-taxonomy.js";

// Samples share the normal authoring and publication pipeline. They never
// acquire a custom template's authority, nor do they auto-create projects.
const root = path.resolve("examples/research-studio");
export const sampleArt = path.join(root, "figures");
export async function researchSamples(templates) {
  const manifest = await fs.readFile(path.join(root, "manifest.json"), "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const samples = new Map();
  if (manifest === null) return samples;
  const data = JSON.parse(manifest);
  const files = new Map();
  for (const entry of data.notes) {
    const {
      id,
      templateId,
      title,
      assets,
      source,
      code,
      description,
      layout,
      kind,
      components,
    } = entry;
    const parent = templates.get(templateId);
    if (
      !parent?.builtin ||
      !/^[a-z][a-z0-9-]*$/.test(id) ||
      samples.has(id) ||
      templates.has(id)
    )
      throw Error("无效的内置样例 " + id);
    const sampleAssets = [];
    for (const asset of assets) {
      const filename = name(asset, true);
      if (!files.has(filename))
        files.set(
          filename,
          hash(await fs.readFile(path.join(sampleArt, filename))),
        );
      sampleAssets.push({ name: filename, sha256: files.get(filename) });
    }
    const example = await fs.readFile(
      path.join(root, name(source, true)),
      "utf8",
    );
    const paper = parent.type === "pdf";
    const sample = templateContract({
      id,
      name: entry.name,
      version: entry.version,
      type: parent.type,
      english: kind,
      description,
      ...templateFacets({ id }),
      builtin: true,
      sample: true,
      sampleAssets,
      parentTemplateId: templateId,
      exampleIsSynthetic: false,
      category: parent.category,
      examplePages: entry.pages,
      ...(parent.type === "html" ? { exampleSections: entry.pages } : {}),
      example,
      starter: parent.starter,
      instructions: data.instructions,
      format: entry.format,
      renderConfig: config(layout),
      audience: paper
        ? "研究者、技术评审与论文作者"
        : "机器人研究团队与技术决策者",
      foundation: {
        code,
        title,
        summary: description,
        scenarios: [kind, "机器人策略"],
        components,
        section: paper ? "writing" : "delivery",
        recommendedFormat: parent.type,
        boundary: paper
          ? "保留原作署名和实验条件。复排仅供研读，投稿请遵循目标刊会规范。"
          : "比较各自试验的读数，避免跨任务、跨设备直接排名。",
      },
    });
    samples.set(id, sample);
  }
  return samples;
}
