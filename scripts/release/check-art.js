import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { hash } from "../../server/core/utils.js";

// Reproduce the artwork from local publication scripts. Use a separate cwd
// so a source check can never replace an artist's originals or live samples.
const root = process.cwd(),
  art = "templates/_assets";
const scratch = await fs.mkdtemp(path.join(os.tmpdir(), "vn-art-check-"));
const matches = {};
try {
  await fs.mkdir(path.join(scratch, "web"));
  for (const item of [
    "templates",
    "web/vibenotes-mark.svg",
    "examples/research-studio",
    "shared",
  ]) {
    await fs.cp(item, path.join(scratch, item), {
      recursive: true,
      filter: (name) => !name.startsWith(art + "/"),
    });
  }
  process.chdir(scratch);
  const before = new Set();
  for (const file of [
    "../../examples/foundation/plates",
    "figures",
    "voice-plates",
    "interior-figures",
    "studio-figures",
    "evidence-plates",
    "print-art",
    "academic/build",
    "../build-motion",
  ]) {
    const module = await import("../foundation/" + file + ".js");
    if (file === "../build-motion") await module.buildMotionCatalog();
    for (const name of (await fs.readdir(art)).sort()) {
      if (
        before.has(name) ||
        !/(?:\.svg|^wall-(?:sonic|voyager)\.webp)$/.test(name)
      )
        continue;
      before.add(name);
      const current = await fs
        .readFile(path.join(root, art, name))
        .catch(() => null);
      const generated = await fs.readFile(path.join(art, name));
      if (current && current.equals(generated))
        matches[name] = {
          sha256: hash(generated),
          generator: path.posix.normalize("scripts/foundation/" + file + ".js"),
        };
      else console.log("Unmatched file", name);
    }
  }
  // Five retired studies use older placement inputs and design presets.
  // Re-run the same renderer in scratch with those exact archived sources.
  const classic = path.join(root, "examples/foundation/classic");
  const legacy = JSON.parse(
    await fs.readFile(path.join(classic, "motion-placements.json"), "utf8"),
  );
  const subset = {};
  for (const id of [
    "style-field",
    "style-prism",
    "style-monograph",
    "style-paper",
    "style-brief",
  ]) {
    const dir = ["style-field", "style-prism"].includes(id)
      ? path.join(root, "templates/_archive", id)
      : path.join(classic, id);
    await fs.cp(dir, path.join("templates", id), { recursive: true });
    subset[id] = legacy[id];
  }
  await fs.writeFile("shared/motion-placements.json", JSON.stringify(subset));
  const { buildMotionCatalog } = await import("../build-motion.js");
  await buildMotionCatalog();
  for (const [id, studies] of Object.entries(subset)) {
    for (const { scene } of studies) {
      const name = "motion-" + scene + "-" + id.slice(6) + ".svg";
      const generated = await fs.readFile(path.join(art, name));
      if (generated.equals(await fs.readFile(path.join(root, art, name))))
        matches[name] = {
          sha256: hash(generated),
          generator: "scripts/release/check-art.js",
        };
    }
  }
} finally {
  process.chdir(root);
  await fs.rm(scratch, { recursive: true, force: true });
}
const unknown = (await fs.readdir(art)).filter(
  (f) => f.endsWith(".svg") && !matches[f],
);
console.log(
  "Recreated",
  Object.keys(matches).length,
  "byte-identical illustrations. Other SVGs:",
  unknown,
);
await fs.mkdir("docs/release", { recursive: true });
await fs.writeFile(
  "docs/release/artwork.json",
  JSON.stringify(Object.fromEntries(Object.entries(matches).sort()), null, 2) +
    "\n",
);
