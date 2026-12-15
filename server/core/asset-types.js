import path from "node:path";
import { fileTypeFromBuffer } from "file-type";
import { fail } from "./utils.js";

// The project uploader and the offline reader use the same static SVG,
// encoding and media type checks, including for assets not shown on screen.
export async function inspectAsset(filename, bytes) {
  const ext = path.extname(filename).toLowerCase();
  const mimes = {
    ".svg": "image/svg+xml",
    ".obj": "model/obj",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".json": "application/json",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".css": "text/css",
    ".js": "text/javascript",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
  };
  if (!mimes[ext]) fail("ASSET_TYPE_DENIED", "不支持此资产类型", 415);
  if (!bytes.length || bytes.length > 20 * 1024 * 1024)
    fail("ASSET_SIZE", "单文件应为 1 字节至 20 MiB", 413);
  if (ext === ".svg") {
    let text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      fail("ASSET_ENCODING", "矢量图须为 UTF-8", 415);
    }
    if (
      !/^\s*(?:<\?xml\s+[^?]*\?>\s*)?<svg\b/i.test(text) ||
      /<\?xml-stylesheet|<\s*(?:[\w-]+:|animate\w*\b|set\b|style\b|audio\b|video\b)|\\|&#(?:x[\da-f]+|\d+);/i.test(
        text.replaceAll("&#39;", "'"),
      ) ||
      /<!DOCTYPE|<!ENTITY|<\s*(?:script|foreignObject|iframe|object|embed|a|image|use)\b|\bon\w+\s*=|(?:href|src)\s*=|url\s*\((?!#[a-zA-Z_][\w.-]*\))|@import/i.test(
        text,
      )
    )
      fail("SVG_UNSAFE", "SVG 含活动内容、实体或外部引用", 415);
  } else if ([".obj", ".json", ".txt", ".css", ".js", ".csv"].includes(ext)) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      fail("ASSET_ENCODING", "文本资产须为 UTF-8", 415);
    }
    if (
      ext === ".obj" &&
      (!/^v\s+[-.\d]/m.test(bytes.toString()) ||
        !/^f\s+\d/m.test(bytes.toString()) ||
        /^\s*(?:mtllib|call|csh)\b/im.test(bytes.toString()))
    )
      fail("ASSET_OBJ_INVALID", "请上传不含外部依赖的 OBJ 顶点和面", 415);
    if (ext === ".json") {
      try {
        JSON.parse(bytes.toString("utf8"));
      } catch {
        fail("ASSET_JSON_INVALID", "JSON 资产语法错误", 415);
      }
    }
  } else {
    const actual = await fileTypeFromBuffer(bytes).catch(() => undefined);
    if (
      !actual ||
      (actual.mime !== mimes[ext] &&
        !(ext === ".ttf" && actual.ext === "ttf") &&
        !(ext === ".otf" && actual.ext === "otf"))
    )
      fail("ASSET_SIGNATURE", "文件扩展名与实际内容不一致", 415);
  }
  return mimes[ext];
}
