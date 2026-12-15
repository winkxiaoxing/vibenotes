import fs from "node:fs/promises";
import { createRequire } from "node:module";
import { parentPort } from "node:worker_threads";
import subsetFont from "subset-font";

const { convert } = createRequire(import.meta.resolve("subset-font"))(
  "fontverter",
);
const decoded = new Map();
const preserveNameIds = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

parentPort.on("message", async ({ id, file, characters }) => {
  try {
    let source = decoded.get(file);
    if (!source) {
      source = fs.readFile(file).then((bytes) => convert(bytes, "sfnt"));
      decoded.set(file, source);
      source.catch(() => decoded.delete(file));
    }
    const result = await subsetFont(await source, characters, {
      targetFormat: "woff2",
      preserveNameIds,
    });
    parentPort.postMessage({ id, result });
  } catch (error) {
    parentPort.postMessage({ id, error: error.message });
  }
});
