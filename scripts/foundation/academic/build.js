// Materialize the 20 academic editions only. Do not touch a user project,
// generated gallery shots, or the archived templates.
import { readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { templateFacets } from "../../../shared/library-taxonomy.js";
import { json, printEditionVersion } from "./source.js";
import { arrival } from "../interactive/arrival.js";
import { signal } from "../interactive/signal.js";

if (process.argv.length !== 2)
  throw Error("Run without template filters to build the academic collection.");
for (const module of [
  "decks",
  "research",
  "compute",
  "studies",
  "exhibits",
  "logs",
  "parameters",
])
  await import("./" + module + ".js");
await arrival.publish();
await signal.publish();
const counts = { pdf: 0, pptx: 0, html: 0 };
for (const id of await readdir("templates")) {
  if (id.startsWith("_")) continue;
  const meta = await json("templates/" + id + "/template.json");
  if (templateFacets(meta).visualStyle !== "grid") continue;
  assert.equal(
    meta.version,
    meta.type === "html" ? "4.1.0" : printEditionVersion,
    id,
  );
  assert.equal(meta.exampleIsSynthetic, false, id);
  counts[meta.type]++;
}
assert.deepEqual(counts, { pdf: 10, pptx: 7, html: 3 });
console.log("Academic editions", counts);
