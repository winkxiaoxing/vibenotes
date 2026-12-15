import fs from "node:fs/promises";
import { capabilities } from "../server/render/index.js";
import { fontManifest } from "../server/render/fonts.js";
const caps = await capabilities();
console.log(JSON.stringify(caps, null, 2));
console.log(
  "Bundled CJK fonts:",
  (await fontManifest()).map((font) => font.file).join(", "),
);
await fs.access("vendor/fonts/LICENSE-Noto-CJK.txt");
for (const f of [
  "web/editor.bundle.js",
  "web/vendor/motion.js",
  "web/vendor/mermaid.js",
  "web/vendor/pdf.mjs",
])
  try {
    await fs.access(f);
  } catch {
    console.error("Missing build asset:", f, "; run npm run build");
    process.exitCode = 1;
  }
if (!caps.pdf || !caps.html) {
  console.error(
    "Chromium missing: run npm run setup:browser and configure CHROMIUM_PATH.",
  );
  process.exitCode = 1;
}
if (!caps.officePreview)
  console.warn(
    "LibreOffice missing. PPTX generation works; actual PPTX preview needs SOFFICE_PATH.",
  );
