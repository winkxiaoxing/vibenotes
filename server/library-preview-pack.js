import fs from "node:fs/promises";
import path from "node:path";
import { brotliDecompress } from "node:zlib";
import { promisify } from "node:util";
import { encoded, hash } from "./core/utils.js";
import { hasAssetReference } from "./core/asset-graph.js";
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
  const files = [];
  for (let i = 0; i < names.length; i += 6) {
    files.push(...await Promise.all(names.slice(i, i + 6).map(async name => {
      const bytes = await fs.readFile(path.join(dir, name));
      return { name, reference: "assets/" + encoded(name), sha256: hash(bytes),
        text: /\.(?:js|css|csv|json|txt)$/i.test(name) ? bytes.toString("utf8") : "" };
    })));
  }
  // Mirror Store.templateAssetFiles, including nested local references.
  // Changing the artwork for one poster must not evict unrelated previews.
  return source => {
    if (!source?.includes("assets/")) return [];
    const used = new Set(), queue = [source];
    for (const text of queue) {
      for (const file of files) {
        if (used.has(file) || !hasAssetReference(text, file)) continue;
        used.add(file);
        if (file.text.includes("assets/")) queue.push(file.text);
      }
    }
    return [...used].map(file => [file.name, file.sha256]);
  };
}

export function libraryDigest(item, format, starter, assetVersion) {
  return hash(
    JSON.stringify([
      item,
      format,
      starter,
      engineInfo.sourceHash,
      thumbnailVersion,
      // Custom templates and research samples already include their asset hashes.
      (!item.snippets && (item.assets || item.sampleAssets)) ? null :
        assetVersion(item.snippets?.[format] ?? (starter ? item.starter : item.example)),
    ]),
  ).slice(0, 24);
}

export async function loadPreviewPack() {
  const entries = {};
  // A focused edition can ship independently of the larger legacy pack.
  // Every key includes the source, full item, thumbnail and asset digests.
  for (const name of ["index.json", "foundation.json", "catalog.json"]) {
    try {
      const index = JSON.parse(
        await fs.readFile(path.join(previewPackRoot, name), "utf8"),
      );
      if (index.schema === 1 && index.engine === engineInfo.sourceHash)
        Object.assign(entries, index.entries);
    } catch {
      // Missing packs use the ordinary renderer.
    }
  }
  return entries;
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
    entry.inside,
    entry.preview,
    entry.animation,
    entry.artifact,
    ...(entry.rehearsal || []).map((page) => page.strip),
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
      () => fs
        .readFile(file)
        .then(decompress)
        .then((bytes) => bytes.toString("utf8")),
      asset.sha256,
    );
    return true;
  }
  const html = asset.file.endsWith(".br"),
    compressed = html && req.acceptsEncodings("br");
  if (html) res.vary("Accept-Encoding");
  if (compressed) res.set("Content-Encoding", "br");
  const tag = `"${asset.sha256}${compressed ? "-br" : ""}"`;
  const cache = req.query.v === asset.sha256 && variant !== "artifact"
    ? "private, max-age=86400, immutable" : "private, no-cache";
  res.set("Cache-Control", cache).set("ETag", tag);
  res.type(html ? "html" : path.extname(asset.file));
  if (req.get("If-None-Match") === tag || req.fresh) res.status(304).end();
  else if (html && !compressed)
    res.send(await decompress(await fs.readFile(file)));
  else res.sendFile(asset.file, { root: previewPackRoot, cacheControl: false });
  return true;
}
