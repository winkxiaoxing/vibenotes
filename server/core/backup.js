import fs from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import {
  hash,
  fail,
  atomic,
  safeId,
  name,
  config,
  encoded,
  textField,
} from "./utils.js";
const crcTable = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++)
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});
const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};
export async function readEntry(entry) {
  let bytes;
  try {
    bytes = await new Promise((resolve, reject) => {
      const chunks = [],
        stream = entry.internalStream("nodebuffer"),
        expected = entry._data.uncompressedSize;
      let size = 0,
        failed = false;
      stream
        .on("data", (chunk) => {
          if (failed) return;
          size += chunk.length;
          if (size > expected || size > 512 * 1024 * 1024) {
            failed = true;
            stream.pause();
            reject(new Error("Decompression budget exceeded"));
            return;
          }
          chunks.push(chunk);
        })
        .on("error", reject)
        .on("end", () => {
          if (!failed) resolve(Buffer.concat(chunks, size));
        })
        .resume();
    });
  } catch {
    fail("BACKUP_INVALID", "备份文件解压失败", 422);
  }
  if (crc32(bytes) !== entry._data.crc32 >>> 0)
    fail("BACKUP_INVALID", "备份文件 CRC 校验失败", 422);
  return bytes;
}
export async function restoreBackup(bytes, destination) {
  const stat = await fs
    .readdir(destination)
    .catch((e) => (e.code === "ENOENT" ? [] : Promise.reject(e)));
  if (stat.length) fail("RESTORE_NOT_EMPTY", "恢复目标目录必须为空", 409);
  let zip;
  try {
    zip = await JSZip.loadAsync(bytes, { checkCRC32: false });
  } catch {
    fail("BACKUP_INVALID", "无效 ZIP 备份", 422);
  }
  let advertised = 0,
    fileCount = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    fileCount++;
    advertised += entry._data?.uncompressedSize || 0;
    if (fileCount > 10001 || advertised > 512 * 1024 * 1024)
      fail("BACKUP_SIZE", "备份解包元数据超过 512 MiB 或 10000 文件预算", 413);
  }
  const manifestFile = zip.file("backup-manifest.json");
  if (!manifestFile) fail("BACKUP_INVALID", "缺少备份清单", 422);
  if (manifestFile._data.uncompressedSize > 16 * 1024 * 1024)
    fail("BACKUP_SIZE", "备份清单过大", 413);
  let manifest;
  try {
    manifest = JSON.parse((await readEntry(manifestFile)).toString("utf8"));
  } catch {
    fail("BACKUP_INVALID", "备份清单无效", 422);
  }
  if (manifest.schemaVersion !== 1 || !manifest.files)
    fail("BACKUP_SCHEMA", "不支持此备份版本或缺少哈希清单", 422);
  let budget = 0;
  const pending = [];
  for (const [filename, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    const original = entry.unsafeOriginalName || filename;
    if (filename === "backup-manifest.json") continue;
    if (
      original !== filename ||
      path.posix.isAbsolute(filename) ||
      filename.includes("\\") ||
      filename.split("/").some((x) => !x || x === ".." || x === ".") ||
      [
        "auth-token",
        "server.lock",
        "bindings",
        "workspaces",
        "workspaces.json",
        "active-workspace.json",
        ".imports",
      ].includes(filename.split("/")[0]) ||
      (entry.unixPermissions & 0o170000) === 0o120000
    )
      fail("BACKUP_PATH_DENIED", "备份含非法路径、秘密或符号链接", 422);
    if (
      entry._data?.uncompressedSize > 512 * 1024 * 1024 ||
      pending.length > 10000
    )
      fail("BACKUP_SIZE", "备份文件超过容量或数量限制", 413);
    const data = await readEntry(entry);
    budget += data.length;
    if (budget > 512 * 1024 * 1024)
      fail("BACKUP_SIZE", "解包内容超过 512 MiB", 413);
    if (hash(data) !== manifest.files[filename])
      fail("BACKUP_HASH_MISMATCH", "备份文件哈希不一致", 422, {
        file: filename,
      });
    pending.push([filename, data]);
  }
  const workspace = pending.find(([f]) => f === "workspace.json");
  if (!workspace) fail("BACKUP_INVALID", "缺少 workspace.json", 422);
  let w;
  try {
    w = JSON.parse(workspace[1].toString("utf8"));
  } catch {
    fail("BACKUP_SCHEMA", "工作空间 JSON 无效", 422);
  }
  if (w.schemaVersion !== 1) fail("BACKUP_SCHEMA", "工作空间版本无效", 422);
  safeId(w.id, "w");
  name(w.name);
  textField(w.rules);
  const payload = new Map(pending);
  for (const [filename, data] of pending) {
    if (filename.startsWith("library/"))
      fail("BACKUP_PATH_DENIED", "备份不能恢复派生缓存", 422);
    if (!filename.endsWith(".json")) continue;
    let json;
    try {
      json = JSON.parse(data.toString("utf8"));
    } catch {
      fail("BACKUP_SCHEMA", "JSON 文件无效", 422, { file: filename });
    }
    if (/^projects\/p_[a-f0-9]{24}\/project.json$/.test(filename)) {
      safeId(json.id, "p");
      if (filename.split("/")[1] !== json.id)
        fail("BACKUP_SCHEMA", "项目标识与路径不一致", 422);
      name(json.name);
      textField(json.instructions);
    }
    if (/^custom-templates\/t_[a-f0-9]{24}\/template\.json$/.test(filename)) {
      safeId(json.id, "t");
      if (
        filename !== `custom-templates/${json.id}/template.json` ||
        json.builtin !== false ||
        !["pdf", "pptx", "html"].includes(json.type)
      )
        fail("BACKUP_SCHEMA", "自定义模板标识、类型或路径无效", 422);
      name(json.name);
      for (const k of ["starter", "example", "instructions", "format"])
        textField(json[k]);
      config(json.renderConfig);
    }
    if (
      /\/notes\/n_[a-f0-9]{24}\/(?:note|history\/\d+)\.json$/.test(filename)
    ) {
      safeId(json.id, "n");
      safeId(json.projectId, "p");
      const parts = filename.split("/");
      if (
        (!filename.includes("/history/") && parts[1] !== json.projectId) ||
        parts[3] !== json.id
      )
        fail("BACKUP_SCHEMA", "文档标识与项目/文档路径不一致", 422);
      if (
        !["pdf", "pptx", "html"].includes(json.type) ||
        !Number.isInteger(json.revision) ||
        json.revision < 1
      )
        fail("BACKUP_SCHEMA", "文档类型或版本无效", 422);
      for (const k of ["content", "instructions", "format"]) textField(json[k]);
      config(json.renderConfig);
      name(json.title);
    }
    if (/^exports\/e_[a-f0-9]{24}\/export.json$/.test(filename)) {
      safeId(json.id, "e");
      safeId(json.projectId, "p");
      safeId(json.noteId, "n");
      const prefix = "exports/" + json.id + "/";
      if (
        filename !== prefix + "export.json" ||
        !["pdf", "pptx", "html"].includes(json.format) ||
        json.file !== prefix + "document." + json.format ||
        (json.preview &&
          !["document.pdf", "document.html", "preview/document.pdf"].some(
            (f) => json.preview === prefix + f,
          ))
      )
        fail("BACKUP_PATH_DENIED", "成品索引路径无效", 422);
      if (
        json.vnote &&
        (json.vnote.url !== "/api/exports/" + json.id + "/vnote" ||
          hash(payload.get(prefix + "document.vnote") || Buffer.alloc(0)) !==
            json.vnote.sha256)
      )
        fail("BACKUP_HASH_MISMATCH", "VNOTE 成品哈希不一致", 422);
      if (hash(payload.get(json.file) || Buffer.alloc(0)) !== json.sha256)
        fail("BACKUP_HASH_MISMATCH", "成品哈希不一致", 422);
    }
    if (/^projects\/p_[a-f0-9]{24}\/assets.json$/.test(filename)) {
      if (!Array.isArray(json)) fail("BACKUP_SCHEMA", "资产索引无效", 422);
      for (const asset of json) {
        safeId(asset.id, "a");
        safeId(asset.projectId, "p");
        name(asset.name, true);
        if (asset.reference !== "assets/" + encoded(asset.name))
          fail("BACKUP_SCHEMA", "资产引用无效", 422);
        const base = "projects/" + asset.projectId + "/",
          file =
            base +
            (asset.deletedAt ? "trash/assets/" + asset.id + "/" : "assets/") +
            asset.name;
        if (hash(payload.get(file) || Buffer.alloc(0)) !== asset.sha256)
          fail("BACKUP_HASH_MISMATCH", "资产字节与索引不一致", 422);
      }
    }
  }
  if (Object.keys(manifest.files).some((f) => !pending.some(([p]) => p === f)))
    fail("BACKUP_MISSING", "备份缺少清单中的文件", 422);
  for (const [filename, data] of pending)
    await atomic(path.join(destination, filename), data);
  return w;
}
