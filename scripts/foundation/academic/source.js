// Author the same local files as the template editor. No project documents
// or previews are read when building the catalogue.
import fs from "node:fs/promises";
import { withSources } from "./provenance.js";

export const printEditionVersion = "5.1.0";
export const read = (path) => fs.readFile(path, "utf8");
export const json = async (path) => JSON.parse(await read(path));
export const save = (path, object) =>
  fs.writeFile(path, JSON.stringify(object, null, 2) + "\n");

export async function writeEdition({
  id,
  type,
  name,
  english,
  description,
  pages,
  capabilities,
  order,
  audience,
  example,
  starter = example,
  instructions,
  format,
  render,
  synthetic = true,
  editionTitle = name,
  version = "3.1.0",
  foundation,
}) {
  const dir = "templates/" + id;
  const ext = type === "html" ? ".html" : ".md";
  await fs.mkdir(dir, { recursive: true });
  await save(dir + "/template.json", {
    id,
    name,
    english,
    type,
    description,
    version,
    category: foundation ? "legacy" : type,
    ...(foundation ? { foundation } : {}),
    builtin: true,
    exampleIsSynthetic: synthetic,
    examplePages: pages,
    ...(type === "html" ? { exampleSections: pages } : {}),
    capabilities,
    order,
    audience,
    targets: [type],
    editionTitle,
  });
  await save(dir + "/render.json", render);
  for (const [file, content] of Object.entries({
    ["example" + ext]: example,
    ["starter" + ext]: starter,
    "INSTRUCTIONS.md": withSources(id, instructions),
    "FORMAT.md": format,
  }))
    await fs.writeFile(dir + "/" + file, content.trimEnd() + "\n");
}
