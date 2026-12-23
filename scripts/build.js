import fs from "node:fs/promises";
import { build } from "esbuild";
import { buildMotionCatalog } from "./build-motion.js";
import { decodedFont } from "../server/render/font-source.js";
import { fontFiles } from "../server/render/fonts.js";
import { readComponentCatalog } from "../server/component-catalog.js";
await fs.mkdir("web/vendor", { recursive: true });
await build({
  entryPoints: ["web/motion.js"],
  bundle: true,
  minify: true,
  format: "iife",
  outfile: "web/vendor/motion.js",
  banner: {
    js:
      "/*! Anatomy geometry, pinned source: https://github.com/wheresryan22/anatomy/tree/1482e8469b0a9e0d8cc18ea2740a01423d29ae80\n" +
      (await fs.readFile("third_party/anatomy/LICENSE", "utf8")) +
      " */",
  },
});
await buildMotionCatalog();
await build({
  entryPoints: ["web/editor.js"],
  bundle: true,
  minify: true,
  format: "iife",
  outfile: "web/editor.bundle.js",
});
await build({
  stdin: {
    contents: "import mermaid from 'mermaid';window.mermaid=mermaid;",
    resolveDir: process.cwd(),
  },
  bundle: true,
  minify: true,
  format: "iife",
  outfile: "web/vendor/mermaid.js",
});
await fs.copyFile(
  "node_modules/pdfjs-dist/legacy/build/pdf.mjs",
  "web/vendor/pdf.mjs",
);
await fs.copyFile(
  "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
  "web/vendor/pdf.worker.mjs",
);
await fs.cp("node_modules/pdfjs-dist/cmaps", "web/vendor/cmaps", {
  recursive: true,
});
await fs.cp(
  "node_modules/pdfjs-dist/standard_fonts",
  "web/vendor/standard_fonts",
  { recursive: true },
);
const { records: components, families } = await readComponentCatalog();
const counts = Object.fromEntries(
  ["base", "shared", "pdf", "pptx", "html", "advanced"].map((g) => [
    g,
    components.filter((c) => c.group === g).length,
  ]),
);
await fs.writeFile(
  "shared/catalog.json",
  JSON.stringify(
    {
      families,
      components: components.map((c) => ({
        id: c.id,
        name: c.name,
        group: c.group,
        formats: c.formats,
      })),
      counts,
    },
    null,
    2,
  ),
);
// The optional preview pack is machine-generated. A fresh source tree must
// still provide the offline SVG reader and archive on its first launch.
try {
  await Promise.all(["index.html", "graphics.zip"].map(f => fs.access("library-previews/plates/" + f)));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  await import("./foundation/plates.js");
}
for (const file of fontFiles) await decodedFont("vendor/fonts/" + file, {build:true});
console.log("Built local editor, Mermaid, PDF.js; components:", counts);
