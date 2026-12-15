import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { brotliDecompress } from "node:zlib";
import { promisify } from "node:util";
import { hash } from "./core/utils.js";
import { engineInfo } from "./render/index.js";
import { thumbnailVersion } from "./library-thumbnails.js";

const decompress = promisify(brotliDecompress);
export const previewPackRoot = path.resolve("library-previews");

export async function builtinAssetVersion(templatesDir) {
  const dir = path.join(templatesDir, "_assets");
  const names = (await fs.readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort();
  const version = createHash("sha256");
  for (const name of names) {
    version.update(name);
    version.update(hash(await fs.readFile(path.join(dir, name))));
  }
  return version.digest("hex");
}

export function libraryDigest(item, format, starter, assetVersion) {
  return hash(
    JSON.stringify([
      item,
      format,
      starter,
      engineInfo.sourceHash,
      thumbnailVersion,
      assetVersion,
    ]),
  ).slice(0, 24);
}

export async function loadPreviewPack() {
  try {
    const index = JSON.parse(
      await fs.readFile(path.join(previewPackRoot, "index.json"), "utf8"),
    );
    if (index.schema === 1 && index.engine === engineInfo.sourceHash)
      return index.entries;
  } catch {
    // Builds without the optional preview pack use the ordinary renderer.
  }
  return {};
}

// Reuse at build time and report only content-addressed, intact assets.
// Keep hashing off the interactive GET path.
export async function verifyPackedPreview(entry) {
  if (
    !entry?.cover ||
    !entry.preview ||
    (entry.format === "pptx" && !entry.artifact)
  )
    return false;
  for (const asset of [
    entry.cover,
    entry.preview,
    entry.animation,
    entry.artifact,
  ]) {
    if (!asset) continue;
    const match = /^([a-f0-9]{64})\.(webp|pdf|pptx|html\.br)$/.exec(asset.file);
    if (!match || match[1] !== asset.sha256) return false;
    const data = await fs
      .readFile(path.join(previewPackRoot, asset.file))
      .catch(() => null);
    if (!data || data.length !== asset.bytes || hash(data) !== asset.sha256)
      return false;
  }
  return true;
}

export async function servePackedPreview(req, res, entry, variant, sendHTML) {
  const asset = entry?.[variant];
  if (!asset || !/^[a-f0-9]{64}\.(webp|pdf|pptx|html\.br)$/.test(asset.file))
    return false;
  const file = path.join(previewPackRoot, asset.file);
  try {
    await fs.access(file);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  if (sendHTML && asset.file.endsWith(".html.br")) {
    await sendHTML(
      res,
      fs
        .readFile(file)
        .then(decompress)
        .then((bytes) => bytes.toString("utf8")),
    );
    return true;
  }
  const html = asset.file.endsWith(".br"),
    compressed = html && req.acceptsEncodings("br");
  if (html) res.vary("Accept-Encoding");
  if (compressed) res.set("Content-Encoding", "br");
  const tag = `"${asset.sha256}${compressed ? "-br" : ""}"`;
  res.set("Cache-Control", "private, no-cache").set("ETag", tag);
  res.type(html ? "html" : path.extname(asset.file));
  if (req.fresh) res.status(304).end();
  else if (html && !compressed)
    res.send(await decompress(await fs.readFile(file)));
  else res.sendFile(asset.file, { root: previewPackRoot, cacheControl: false });
  return true;
}
