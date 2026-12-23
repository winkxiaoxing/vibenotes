import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { hash } from "./core/utils.js";
import { admin } from "./core/auth.js";

const compress = promisify(gzip);

// Only shipped, immutable data belongs here. Project content, bindings and
// custom templates always come from the current workspace snapshot.
export async function catalogHandler(catalog) {
  const plain = Buffer.from(JSON.stringify(catalog));
  const compressed = await compress(plain, { level: 3 });
  const tag = hash(plain);
  return (req, res) => {
    admin(req);
    const zipped = req.acceptsEncodings("gzip", "identity") === "gzip";
    const etag = '"' + tag + (zipped ? '-gz"' : '"');
    res
      .type("json")
      .vary("Accept-Encoding")
      .set("Cache-Control", "private, no-cache")
      .set("ETag", etag);
    if (req.get("If-None-Match") === etag || req.fresh)
      return res.status(304).end();
    if (zipped) res.set("Content-Encoding", "gzip");
    res.send(zipped ? compressed : plain);
  };
}

// Never cache private manuscripts. Compress long responses off the JS thread.
export async function sendSnapshot(req, res, snapshot) {
  const json = JSON.stringify(snapshot);
  res
    .type("json")
    .vary("Accept-Encoding")
    .set("Cache-Control", "private, no-store");
  if (
    json.length < 65536 ||
    req.acceptsEncodings("gzip", "identity") !== "gzip"
  )
    return res.send(json);
  const data = await compress(json, { level: 1 });
  res.set("Content-Encoding", "gzip").send(data);
}

export function exportSummary(e) {
  const {
    id,
    noteId,
    projectId,
    revision,
    createdAt,
    format,
    url,
    previewUrl,
    previewMime,
    previewStatus,
    size,
    pages,
    vnote,
    thumbnail,
    reviewUrl,
  } = e;
  return {
    id,
    noteId,
    projectId,
    revision,
    createdAt,
    format,
    url,
    previewUrl,
    previewMime,
    previewStatus,
    size,
    pages,
    vnote,
    thumbnail,
    reviewUrl,
  };
}

export function noteSummary(n) {
  const {
    id,
    projectId,
    title,
    type,
    revision,
    createdAt,
    updatedAt,
    templateId,
    templateVersion,
    isExample,
    deletedAt,
  } = n;
  return {
    id,
    projectId,
    title,
    type,
    revision,
    createdAt,
    updatedAt,
    templateId,
    templateVersion,
    isExample,
    deletedAt,
    syntax: n.renderConfig?.syntax,
  };
}

export function templateSummary(t) {
  const {
    id,
    name,
    english,
    type,
    description,
    purpose,
    visualStyle,
    category,
    builtin,
    version,
    revision,
    examplePages,
    capabilities,
    sample,
  } = t;
  return {
    id,
    name,
    english,
    type,
    description,
    purpose,
    visualStyle,
    category,
    builtin,
    version,
    revision,
    examplePages,
    capabilities,
    sample,
    syntax: t.renderConfig?.syntax,
  };
}
