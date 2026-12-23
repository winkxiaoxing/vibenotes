// Publish the gallery templates without a separate T/P/D publication code.
import { batch, publish } from "./publish.js";
import fs from "node:fs/promises";
const titles = process.argv.slice(2),
  work = [];
for (const name of await fs.readdir("templates")) {
  if (name.startsWith("_") || (titles.length && !titles.includes(name)))
    continue;
  const t = JSON.parse(
    await fs.readFile("templates/" + name + "/template.json"),
  );
  if (t.foundation || t.showcase) continue;
  work.push([
    name,
    async (h, p) =>
      publish(
        h,
        p,
        "professional",
        name,
        { templateId: name, title: t.name },
        { pack: true },
      ),
  ]);
}
await batch(work);
