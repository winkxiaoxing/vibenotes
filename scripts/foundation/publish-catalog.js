// Build actual documents in an isolated temporary workspace. No live user files.
import fs from "node:fs/promises";
import { batch, publish } from "./publish.js";
const selectors = process.argv.slice(2);
const ids = (await fs.readdir("templates", { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
  .map((d) => d.name)
  .filter(
    (id) =>
      !selectors.length ||
      selectors.some((s) =>
        s.endsWith("*") ? id.startsWith(s.slice(0, -1)) : s === id,
      ),
  )
  .sort();
if (!ids.length) throw new Error("没有匹配的模板");
await batch(
  ids.map((id) => [
    id,
    async (h, p) => {
      const item = h.store.template(id);
      const { result } = await publish(
        h,
        p,
        "verified",
        id,
        { templateId: id, type: item.type },
        { pack: true },
      );
      if (
        (item.type !== "html" && item.examplePages !== result.pages) ||
        result.diagnostics.some(
          (d) => d.code === "EDITION_REFLOW" || d.severity === "error",
        )
      ) {
        console.error(
          id,
          "检查页数和回流",
          item.examplePages,
          result.pages,
          result.diagnostics.map((d) => [d.code, d.actual]),
        );
        process.exitCode = 1;
      }
    },
  ]),
);
