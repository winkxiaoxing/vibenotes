import {
  AssetProvenance,
  portableProvenance,
  transferPlan,
} from "../core/asset-graph.js";
// VNOTE V1. ZIP is a transport, never a filesystem overlay or a source of trusted code.
import fs from "node:fs/promises";
import { crc32, inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { inspectAsset } from "../core/asset-types.js";
import { motionSpec } from "../../shared/motion-spec.js";
import { parseHTML } from "linkedom";
import JSZip from "jszip";
import { z } from "zod";
import { hash, fail, name, encoded } from "../core/utils.js";
import { sceneRuntime, validateSceneConfig } from "./scenes.js";
import {compositionRuntime,validateComposition} from "./composition.js";
import { motionRuntime } from "./article-motion.js";
import { componentManifests } from "./expressions.js";

const scripts = new Map([
  ["runtime/scenes.js", sceneRuntime],
  [
    "runtime/motion.js",
    (await fs.readFile("web/vendor/motion.js", "utf8")).replace(
      /<\/script/gi,
      "<\\/script",
    ),
  ],
  ["runtime/timeline.js", motionRuntime],
]);
const trusted = new Map([...scripts].map(([p, js]) => [js, p]));
const scriptHashes = [...trusted.keys()].map(
  (js) => "'sha256-" + createHash("sha256").update(js).digest("base64") + "'",
);
export const vnoteCSP =
  "default-src 'none'; script-src " +
  scriptHashes.join(" ") +
  "; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
// Preserve the exact CSP for all pre-composition documents.
const programFile="runtime/composition.js",programVersion="1.1.0";
scripts.set(programFile,compositionRuntime);
trusted.set(compositionRuntime,programFile);
const programHash=createHash("sha256").update(compositionRuntime).digest("base64");
const programCSP=vnoteCSP.replace("script-src ","script-src 'sha256-"+programHash+"' ");
export function readerPolicy(html){
  return html.includes(programCSP)?programCSP:html.includes(vnoteCSP)?vnoteCSP:null;
}
// Reader compatibility is pinned to reviewed local script digests. Never
// derive an executable allowlist from hashes supplied in the document.
const runtimeVersion = "1.0.1";
const previousSceneHash =
  "2190bac3650b2b1591bf8801525963a1cbcdad83fd88e177449aefffca9fce7e";
function upgradeSceneRuntime(html, entries) {
  const path = "runtime/scenes.js";
  if (entries.has(path)) {
    const original = entries.get(path);
    check(hash(original) === previousSceneHash, "旧版场景运行时代码不匹配");
    const inline = "<script>" + decode(original) + "</script>";
    check(html.includes(inline), "旧版场景依赖不匹配");
    html = html.replace(inline, () => "<script>" + sceneRuntime + "</script>");
    entries.set(path, Buffer.from(sceneRuntime));
  }
  const oldCSP = vnoteCSP.replace(
    scriptHashes[0],
    "'sha256-" + Buffer.from(previousSceneHash, "hex").toString("base64") + "'",
  );
  return html.replace(oldCSP, () => vnoteCSP);
}
const MiB = 1024 * 1024;
const maxZip = 96 * MiB,
  maxExpanded = 128 * MiB,
  maxFile = 64 * MiB,
  maxCount = 256;
const mime = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  json: "application/json",
  txt: "text/plain",
  csv: "text/csv",
  obj: "model/obj",
  mp4: "video/mp4",
  webm: "video/webm",
  woff: "font/woff",
  woff2: "font/woff2",
  otf: "font/otf",
  ttf: "font/ttf",
};
const problem = (what) => fail("VNOTE_INVALID", what, 422);
const check = (ok, what) => {
  if (!ok) problem(what);
};
const within = (ok) => {
  if (!ok) fail("VNOTE_SIZE", "VNOTE 超过文件数、解包大小或资源限制", 413);
};
const decode = (bytes) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    problem("文件编码须为 UTF-8");
  }
};
const json = (bytes) => {
  try {
    return JSON.parse(decode(bytes));
  } catch {
    problem("JSON 文件无效");
  }
};
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const version = z.literal(1);
const kind = z.enum(["publication", "authoring"]);
const title = z.string().min(1).max(1024);
const record = z.strictObject({
  path: z.string().max(240),
  bytes: z.number().int().min(0).max(maxFile),
  sha256: digest,
});
const asset = z.strictObject({
  path: z.string().regex(/^assets\/[a-f0-9]{64}\.[a-z0-9]+$/),
  reference: z.string().min(8).max(700),
  mediaType: z.string().max(64),
  license: z.string().max(512).optional(),
  provenance: AssetProvenance.optional(),
});
const capabilities = z.enum(["svg", "pointer", "orthographic-3d", "timeline","composition"]);
export const VNoteManifest = z.strictObject({
  format: z.literal("vibenotes.document"),
  formatVersion: version,
  minReaderVersion: version,
  packageKind: kind,
  id: z.string().min(1).max(128),
  title,
  entry: z.literal("index.html"),
  document: z.literal("document/document.json"),
  preview: z.literal("preview/cover.png"),
  fallback: z.literal("preview/cover.png"),
  runtimeVersion: z.enum(["1.0.0", runtimeVersion,programVersion]),
  network: z.literal("none"),
  capabilities: z.array(capabilities).max(5),
  required: z.tuple([z.literal("html")]),
  files: z
    .array(record)
    .min(4)
    .max(maxCount - 1),
  assets: z.array(asset).max(maxCount),
});
export const VNoteDocument = z.strictObject({
  version,
  id: z.string().min(1).max(128),
  title,
  revision: z.number().int().positive(),
  sections: z.array(z.string().min(1)).max(80000),
  components: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(80),
        component: z.string().min(1).max(120),
        variant: z.string().min(1).max(120),
        dependencies: z.array(z.string().max(700)).max(maxCount),
      }),
    )
    .max(256),
  assets: z.array(z.string().max(700)).max(maxCount),
  runtime: z.array(z.string()).max(4),
});
const authorFiles = [
  "document/content.md",
  "sources/INSTRUCTIONS.md",
  "sources/FORMAT.md",
  "sources/render.json",
];
const validateManifest = (m) => {
  const parsed = VNoteManifest.safeParse(m);
  check(parsed.success, "不支持的 VNOTE 版本、运行时、能力或清单字段");
  return parsed.data;
};
const serialize = (x) => Buffer.from(JSON.stringify(x, null, 2));
async function checkCover(bytes) {
  check(
    bytes?.length >= 33 &&
      bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
      bytes.toString("ascii", 12, 16) === "IHDR" &&
      bytes.readUInt32BE(16) > 0 &&
      bytes.readUInt32BE(20) > 0 &&
      bytes.readUInt32BE(16) <= 4096 &&
      bytes.readUInt32BE(20) <= 4096,
    "预览必须是 4096 像素以内的 PNG",
  );
  try {
    await sharp(bytes, { limitInputPixels: 4096 * 4096, failOn: "warning" })
      .resize(8, 8)
      .raw()
      .toBuffer();
  } catch {
    problem("静态预览无法解码");
  }
}
async function validateAsset(a, bytes) {
  let filename;
  try {
    filename = name(decodeURIComponent(a.reference.slice(7)), true);
  } catch {
    problem("资产路径无效");
  }
  const ext = filename.split(".").pop().toLowerCase();
  check(
    a.reference === "assets/" + encoded(filename) &&
      Object.hasOwn(mime, ext) &&
      mime[ext] === a.mediaType &&
      bytes?.length &&
      a.path === "assets/" + hash(bytes) + "." + ext,
    "资产路径、类型、哈希或依赖无效",
  );
  try {
    check(
      (await inspectAsset(filename, bytes)) === a.mediaType,
      "资产类型不符",
    );
  } catch {
    problem("资产编码、签名、大小或内容不合法");
  }
}
function validateHTML(html) {
  within(Buffer.byteLength(html) <= maxFile);
  // Enforce the host policy before any untrusted markup. A digest in an
  // untrusted manifest cannot authorize a new script, CSP or network target.
  const { document } = parseHTML(html);
  const runtime = [];
  const csp=document.querySelector("[data-vn-program]")?programCSP:vnoteCSP;
  let countPrograms=0,scenes = 0,
    arms = 0,
    timelines = 0,
    count = 0;
  for (const el of document.querySelectorAll("*")) {
    within(++count <= 80000);
    const tag = el.localName.toLowerCase();
    check(
      ![
        "iframe",
        "frame",
        "frameset",
        "embed",
        "object",
        "base",
        "form",
        "link",
        "portal",
        "template",
        "noscript",
        "animate",
        "animatetransform",
        "animatemotion",
        "set",
        "handler",
      ].includes(tag),
      "禁止活动标签 " + tag,
    );
    if (tag === "meta" && el.hasAttribute("http-equiv")) {
      check(
        el.getAttribute("http-equiv").toLowerCase() ===
          "content-security-policy" && el.getAttribute("content") === csp,
        "页面安全策略不匹配",
      );
    }
    if (tag === "script") {
      const p = trusted.get(el.textContent);
      check(
        !el.attributes.length && p && !runtime.includes(p),
        "脚本与内置运行时不一致",
      );
      runtime.push(p);
    }
    if (el.hasAttribute("data-vn-scene")) {
      const type = el.getAttribute("data-vn-scene");
      check(
        ["vector", "arm"].includes(type) &&
          el.hasAttribute("data-scene-config"),
        "缺失场景参数",
      );
      within(
        ++scenes <= 24 &&
          el.getAttribute("data-scene-config").length < 128 * 1024,
      );
      validateSceneConfig(el.getAttribute("data-scene-config"), type);
      if (type === "arm") arms++;
    }
    if (el.hasAttribute("data-vn-program")){
      const raw=el.getAttribute("data-vn-program");
      within(++countPrograms<=10&&raw.length<=65536);
      try{
        const d=validateComposition(JSON.parse(raw));
        check(d.background&&d.palette,"缺少画面配色");
      }catch{problem("动态画面参数或公式无效")}
    }
    if (el.hasAttribute("data-vn-timeline")) {
      const raw = el.getAttribute("data-vn-timeline");
      within(++timelines <= 12 && raw.length < 128 * 1024);
      try {
        motionSpec(JSON.parse(raw));
      } catch {
        problem("无效的动画参数");
      }
    }
    if (tag === "style" || el.hasAttribute("style")) {
      const css = tag === "style" ? el.textContent : el.getAttribute("style");
      check(
        !/@import|url\s*\(\s*["']?\s*(?:https?:|file:|\/\/)/i.test(css),
        "样式不允许外部依赖",
      );
    }
    for (const { name, value } of el.attributes) {
      const key = name.toLowerCase();
      check(
        !key.startsWith("on") &&
          ![
            "formaction",
            "srcdoc",
            "srcset",
            "ping",
            "action",
            "target",
            "download",
            "autofocus",
          ].includes(key),
        "禁止活动属性 " + name,
      );
      if (
        key === "href" ||
        key.endsWith(":href") ||
        key === "src" ||
        key === "poster"
      )
        check(
          value.startsWith("#") ||
            (key === "src" &&
              tag === "video" &&
              /^data:video\/(mp4|webm);base64,/i.test(value)) ||
            (["img", "image"].includes(tag) &&
              /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,/i.test(value)),
          "仅允许内部锚点和内嵌图像",
        );
    }
  }
  check(runtime.includes(programFile)===Boolean(countPrograms),"画面与运行时不匹配");
  within(countPrograms+scenes<=24);
  check(!scenes || runtime.includes("runtime/scenes.js"), "缺少场景运行时");
  check(
    !timelines ||
      (runtime.includes("runtime/motion.js") &&
        runtime.indexOf("runtime/timeline.js") >
          runtime.indexOf("runtime/motion.js")),
    "缺少时间轴依赖",
  );
  return {
    runtime,
    capabilities: [
      "svg",
      ...(scenes || countPrograms ? ["pointer"] : []),
      ...(arms ? ["orthographic-3d"] : []),
      ...(timelines ? ["timeline"] : []),
      ...(countPrograms?["composition"]:[]),
    ],
  };
}
export const vnotePolicy =
  '<meta http-equiv="Content-Security-Policy" content="' + vnoteCSP + '">';
export const compositionPolicy=vnotePolicy.replace(vnoteCSP,programCSP);
function protectedHTML(html) {
  const policy=html.includes(compositionRuntime)?compositionPolicy:vnotePolicy;
  // The first bytes are fixed by the reader. Do not rely on CSP in the ZIP.
  const prefix = '<!doctype html><meta charset="utf-8">' + policy;
  if (html.startsWith(prefix)) return html;
  // Add the policy at the beginning of head to preserve lang, :root and fonts.
  const start =
    /^(?:\s*<!doctype html>)?\s*<html(?: lang="[a-zA-Z0-9-]+")?>\s*<head>/i.exec(
      html,
    );
  if (start && html.startsWith(policy, start[0].length)) return html;
  return start
    ? start[0] + policy + html.slice(start[0].length)
    : prefix + html;
}

export async function buildVNote({
  input,
  html,
  cover,
  packageKind = "publication",
}) {
  if (Buffer.isBuffer(html)) html = decode(html);
  const { runtime, capabilities } = validateHTML(html);
  const { note, documentModel: model } = input;
  const title = model?.metadata?.title || note.title;
  await checkCover(cover);
  const entries = new Map();
  const add = (p, b) => entries.set(p, Buffer.isBuffer(b) ? b : Buffer.from(b));
  add("index.html", protectedHTML(html));
  add("preview/cover.png", cover);
  add(
    "document/render.json",
    serialize(input.design ?? note.renderConfig ?? {}),
  );
  const assets = [];
  const refs = model?.assets ? new Set(model.assets) : null;
  for (const a of input.assets || []) {
    if (refs && !refs.has(a.reference)) continue;
    const ext = a.name.split(".").pop().toLowerCase();
    const ref = {
      reference: a.reference,
      mediaType: a.mime,
      path: "assets/" + hash(a.data) + "." + ext,
    };
    if (a.license) ref.license = a.license;
    if (packageKind === "authoring") ref.provenance = portableProvenance(a);
    await validateAsset(ref, a.data);
    assets.push(ref);
    add(ref.path, a.data);
  }
  check(!refs || refs.size === assets.length, "缺少语义文档引用的资产");
  // Do not serialize the frozen input, its workspace, the markdown source,
  // private instructions, source spans or intermediate renderer data here.
  add(
    "document/document.json",
    serialize({
      version: 1,
      id: note.id,
      title,
      revision: note.revision ?? 1,
      sections: (model?.nodes || [])
        .filter((n) => n.kind === "heading")
        .map((n) => n.id),
      components: (model?.nodes || [])
        .filter((n) => n.component)
        .map(({ id, component, variant, dependencies }) => ({
          id,
          component,
          variant,
          dependencies,
        })),
      assets: assets.map((a) => a.reference),
      runtime,
    }),
  );
  for (const p of runtime) add(p, scripts.get(p));
  if (packageKind === "authoring") {
    add(authorFiles[0], note.content);
    add(authorFiles[1], note.instructions || "");
    add(authorFiles[2], note.format || "");
    add(authorFiles[3], serialize(note.renderConfig ?? {}));
  }
  const manifest = validateManifest({
    format: "vibenotes.document",
    formatVersion: 1,
    minReaderVersion: 1,
    id: note.id,
    title,
    packageKind,
    entry: "index.html",
    document: "document/document.json",
    preview: "preview/cover.png",
    fallback: "preview/cover.png",
    runtimeVersion:runtime.includes(programFile)?programVersion:runtimeVersion,
    network: "none",
    capabilities,
    required: ["html"],
    assets,
    files: [...entries].map(([path, b]) => ({
      path,
      bytes: b.length,
      sha256: hash(b),
    })),
  });
  add("manifest.json", serialize(manifest));
  within(
    entries.size <= maxCount &&
      [...entries.values()].reduce((n, b) => n + b.length, 0) <= maxExpanded,
  );
  const zip = new JSZip();
  for (const [p, b] of entries) zip.file(p, b, { createFolders: false });
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    platform: "UNIX",
    compression: "DEFLATE",
    compressionOptions: { level: 5 },
  });
  within(bytes.length <= maxZip);
  return bytes;
}

// V1 deliberately uses a small ZIP profile. Inspect central AND local names
// before decoding. JSZip's name normalization alone can hide duplicate paths.
function unpack(buf) {
  const zipError = "ZIP 记录、压缩方式或校验无效";
  within(buf.length <= maxZip);
  const end = buf.length - 22;
  const u16 = (i) => buf.readUInt16LE(i),
    u32 = (i) => buf.readUInt32LE(i);
  check(
    end >= 0 &&
      u32(end) === 0x06054b50 &&
      !u32(end + 4) &&
      u16(end + 8) === u16(end + 10) &&
      !u16(end + 20),
    zipError,
  );
  const count = u16(end + 10),
    offset = u32(end + 16);
  within(count > 0 && count <= maxCount);
  check(offset + u32(end + 12) === end, zipError);
  let pos = offset,
    local = 0,
    total = 0;
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    check(pos + 46 <= end && u32(pos) === 0x02014b50, zipError);
    const len = u16(pos + 28),
      compression = u16(pos + 10),
      crc = u32(pos + 16),
      compressed = u32(pos + 20),
      size = u32(pos + 24);
    const type = (u32(pos + 38) >>> 16) & 0o170000;
    check(
      !u16(pos + 8) &&
        [0, 8].includes(compression) &&
        [0, 0o100000].includes(type) &&
        !u16(pos + 30) &&
        !u16(pos + 32) &&
        !u16(pos + 34) &&
        !(u32(pos + 38) & 0x10) &&
        u32(pos + 42) === local &&
        pos + 46 + len <= end,
      zipError,
    );
    const filename = decode(buf.subarray(pos + 46, pos + 46 + len));
    check(
      /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-z]+[0-9]*$/.test(filename) &&
        len < 240 &&
        !entries.has(filename),
      "不安全或重复路径",
    );
    const start = local + 30 + len;
    check(
      start + compressed <= offset &&
        u32(local) === 0x04034b50 &&
        !u16(local + 6) &&
        u16(local + 8) === compression &&
        u32(local + 14) === crc &&
        u32(local + 18) === compressed &&
        u32(local + 22) === size &&
        u16(local + 26) === len &&
        !u16(local + 28) &&
        buf
          .subarray(pos + 46, pos + 46 + len)
          .equals(buf.subarray(local + 30, start)),
      zipError,
    );
    total += size;
    within(
      total <= maxExpanded &&
        size <= maxFile &&
        (filename !== "manifest.json" || size <= MiB),
    );
    const payload = buf.subarray(start, start + compressed);
    let data;
    try {
      data = compression
        ? inflateRawSync(payload, { maxOutputLength: Math.max(1, size) })
        : payload;
    } catch {
      problem(zipError);
    }
    check(data.length === size && crc32(data) === crc, zipError);
    entries.set(filename, data);
    pos += 46 + len;
    local = start + compressed;
  }
  check(
    pos === end && local === offset && entries.has("manifest.json"),
    zipError,
  );
  return entries;
}
export async function readVNote(bytes) {
  const entries = unpack(Buffer.from(bytes));
  const manifest = validateManifest(json(entries.get("manifest.json")));
  const { files, assets, entry, preview, packageKind } = manifest;
  const names = new Set(files.map((f) => f.path));
  check(
    names.size === files.length &&
      names.size === entries.size - 1 &&
      !names.has("manifest.json"),
    "重复或未登记文件",
  );
  for (const f of files) {
    const b = entries.get(f.path);
    check(
      b?.length === f.bytes && hash(b) === f.sha256,
      "缺少依赖或 SHA-256 不符：" + f.path,
    );
  }
  const cover = entries.get(preview);
  await checkCover(cover);
  let html = decode(entries.get(entry));
  if (manifest.runtimeVersion === "1.0.0")
    html = upgradeSceneRuntime(html, entries);
  const { runtime, capabilities } = validateHTML(html);
  check((manifest.runtimeVersion===programVersion)===runtime.includes(programFile),"动态阅读器与版本不匹配");
  check(
    manifest.capabilities.join(",") === capabilities.join(","),
    "能力声明不符",
  );
  const expected = new Set([
    entry,
    preview,
    manifest.document,
    "document/render.json",
    ...runtime,
    ...assets.map((a) => a.path),
    ...(packageKind === "authoring" ? authorFiles : []),
  ]);
  check(
    names.size === expected.size && [...names].every((p) => expected.has(p)),
    "含未授权文件或缺失依赖",
  );
  for (const p of runtime)
    check(decode(entries.get(p)) === scripts.get(p), "运行时版本或内容不匹配");
  const description = VNoteDocument.safeParse(
    json(entries.get(manifest.document)),
  );
  check(description.success, "文档描述字段无效");
  const document = description.data;
  const seen = new Set(document.sections);
  check(seen.size === document.sections.length, "重复的章节 ID");
  const available = new Set(document.assets);
  for (const component of document.components) {
    const definition = componentManifests.find(
      (item) => item.id === component.component,
    );
    check(
      definition?.targets.includes("vnote") &&
        definition.variants.includes(component.variant),
      "容器声明了未知、不可用的组件或变体：" + component.id,
    );
    check(
      !seen.has(component.id) &&
        new Set(component.dependencies).size ===
          component.dependencies.length &&
        component.dependencies.every((a) => available.has(a)),
      "组件重复或引用了清单之外的资源",
    );
    seen.add(component.id);
  }
  check(
    document?.version === 1 &&
      document.id === manifest.id &&
      document.title === manifest.title &&
      JSON.stringify(document.runtime) === JSON.stringify(runtime) &&
      JSON.stringify(document.assets) ===
        JSON.stringify(assets.map((a) => a.reference)) &&
      available.size === assets.length,
    "文档与依赖不匹配",
  );
  const render = json(entries.get("document/render.json"));
  check(
    render && typeof render === "object" && !Array.isArray(render),
    "无效的设计快照",
  );
  for (const a of assets) await validateAsset(a, entries.get(a.path));
  if (packageKind === "publication")
    check(
      assets.every((a) => !a.provenance),
      "发布包不能携带创作来源图",
    );
  if (packageKind === "authoring") {
    try {
      transferPlan(
        assets.map((a) => ({
          name: decodeURIComponent(a.reference.slice(7)),
          sha256: hash(entries.get(a.path)),
          provenance: a.provenance,
        })),
      );
    } catch {
      problem("创作包的源文件依赖不完整");
    }
    for (const p of authorFiles) decode(entries.get(p));
    json(entries.get(authorFiles[3]));
  }
  return { manifest, html: protectedHTML(html), cover };
}
