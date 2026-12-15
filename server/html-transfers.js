import fs from "node:fs/promises";
import { brotliCompress, constants } from "node:zlib";
import { promisify } from "node:util";
import { withWorkspacePreview, workspacePreviewVersion } from "./render/html.js";

const compress = promisify(brotliCompress);
const variants = new Map();
const maxFile = 24 * 1024 * 1024;
const maxCache = 24 * 1024 * 1024;
const maxPendingBytes = 48 * 1024 * 1024;
let cachedBytes = 0,
  pendingBytes = 0,
  pending = 0;

export async function sendHtmlVariant(
  req,
  res,
  file,
  receipt,
  workspace = false,
) {
  const read = () =>
    workspace
      ? fs
          .readFile(file, "utf8")
          .then((html) => Buffer.from(withWorkspacePreview(html)))
      : fs.readFile(file);
  const key = receipt.sha256 + (workspace ? "-workspace-" + workspacePreviewVersion : "");
  const identity = async () => {
    if (!workspace) return false;
    res.set("Cache-Control", "private, no-cache").set("ETag", `"${key}"`);
    if (req.fresh) res.status(304).end();
    else res.send(await read());
    return true;
  };
  if (receipt.size < 96 * 1024 || receipt.size > maxFile) return identity();
  res.vary("Accept-Encoding");
  if (req.headers.range || req.acceptsEncodings("br", "identity") !== "br")
    return identity();
  let entry = variants.get(key);
  if (!entry) {
    if (pending >= 4 || pendingBytes + receipt.size > maxPendingBytes)
      return identity();
    pending++;
    pendingBytes += receipt.size;
    entry = { size: 0 };
    entry.data = read()
      .then((body) =>
        compress(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 3 } }),
      )
      .then((bytes) => {
        entry.size = bytes.length;
        cachedBytes += entry.size;
        while (cachedBytes > maxCache || variants.size > 12) {
          const oldest = [...variants].find(([, row]) => row.size > 0);
          if (!oldest) break;
          variants.delete(oldest[0]);
          cachedBytes -= oldest[1].size;
        }
        return bytes;
      })
      .catch(() => {
        variants.delete(key);
        return null;
      })
      .finally(() => {
        pendingBytes -= receipt.size;
        pending--;
      });
    variants.set(key, entry);
  } else {
    variants.delete(key);
    variants.set(key, entry);
  }
  const bytes = await entry.data;
  if (!bytes) return identity();
  res
    .set("Cache-Control", "private, no-cache")
    .set("ETag", `"${key}-br"`)
    .set("Content-Encoding", "br");
  if (req.fresh) res.status(304).end();
  else res.send(bytes);
  return true;
}
