import { batch, publish } from "./publish.js";
import fs from "node:fs/promises";
const requested = process.argv.slice(2);
const jobs = [];
for (const name of await fs.readdir("templates")) {
  if (name.startsWith("_")) continue;
  const meta = JSON.parse(
    await fs
      .readFile("templates/" + name + "/template.json", "utf8")
      .catch(() => "{}"),
  );
  const info = meta.foundation || meta.showcase;
  if (
    !info ||
    (requested.length &&
      !requested.includes(name) &&
      !requested.includes(info.code))
  )
    continue;
  jobs.push([
    info.code,
    async (h, p) => {
      await publish(
        h,
        p,
        "works",
        info.code,
        { templateId: meta.id, title: info.title },
        { pack: true },
      );
    },
  ]);
}
await batch(jobs.sort(([a], [b]) => a.localeCompare(b)));
