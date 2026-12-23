import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { atomic, hash } from "../core/utils.js";
import records from "../../vendor/fonts/manifest.json" with { type: "json" };

const require = createRequire(import.meta.resolve("subset-font"));

// Cache only the four public, unmodified font sources. User text and subsets
// never enter the disk cache. The bundled WOFF2 remains authoritative.
export async function decodedFont(file, {cacheDir = ".cache/fonts", build = false} = {}) {
  const original = await fs.readFile(file);
  const record = records.find(r => r.file === path.basename(file));
  const known = record?.sha256 === hash(original);
  const cache = known && path.join(cacheDir, record.sfntSha256 + ".sfnt");
  if (cache) {
    try {
      const info = await fs.lstat(cache);
      if (info.isFile() && info.size === record.sfntBytes) {
        const data = await fs.readFile(cache);
        if (hash(data) === record.sfntSha256) return data;
      }
    } catch {
      // A missing, read-only or interrupted local cache cannot block printing.
    }
  }
  const data = await require("fontverter").convert(original, "sfnt");
  if (build && cache && hash(data) === record.sfntSha256) {
    try {
      await atomic(cache, data);
    } catch (error) {
      console.warn("无法缓存本机字库，将按需解码", record.file, error.code);
    }
  }
  return data;
}
