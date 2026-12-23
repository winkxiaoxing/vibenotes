import fs from "node:fs/promises";
import os from "node:os";
import { execFile } from "node:child_process";
import path from "node:path";
import { brotliCompress, constants } from "node:zlib";
import { promisify } from "node:util";
import sharp from "sharp";
import { createApp } from "../server/app.js";
import { folioFocus } from "./foundation/folios/focus.js";
import { focusPages } from "./foundation/academic/reading-list.js";
import { buildRehearsal } from "./foundation/slide-rehearsal.js";
import { atomic, hash } from "../server/core/utils.js";
import { engineInfo } from "../server/render/index.js";
import { closeBrowser, getBrowser } from "../server/render/browser.js";
import {
  libraryDigest,
  loadPreviewPack,
  previewPackRoot,
  verifyPackedPreview,
} from "../server/library-preview-pack.js";
import { componentCardHTML } from "../server/library-cards.js";
import { caseById } from "../server/foundation-catalog.js";
import { readComponentCatalog } from "../server/component-catalog.js";

const compress = promisify(brotliCompress),
  settings = { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } },
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-preview-pack-"));
await fs.mkdir(previewPackRoot, { recursive: true });
const entries = {};
const flags = new Set(process.argv.slice(2)),
  collection = flags.has("--collection"),
  foundationOnly = flags.has("--foundation") || collection,
  catalogOnly = flags.has("--catalog"),
  reuse = flags.has("--reuse"),
  primary = flags.has("--primary");
if (
  (catalogOnly && foundationOnly) || [...flags].some(
    (flag) =>
      !["--reuse", "--primary", "--verified", "--foundation", "--catalog", "--collection"].includes(flag),
  )
)
  throw new Error(
    "Usage: npm run build:previews [-- --reuse] [--primary] [--verified] [--foundation|--catalog|--collection]",
  );
let h;

// Keep the original pixels for each partial cover, even when the temporary
// publication directory is removed. Reuse the QA original if it still matches.
const cropEvidence = [];
async function checkCatalogCrop(record, dir) {
  if (!catalogOnly || !record.crop) return true;
  const { left, top, width, height, sourceSha256 } = record.crop;
  const region = { left, top, width, height };
  const archive = path.join("qa/performance/catalog-sources", sourceSha256 + ".png");
  let source, filename;
  for (const candidate of [
    path.join("qa/components", record.id, record.format, "thumbnail-full.png"),
    archive,
    ...(dir ? [path.join(dir, "thumbnail-full.png")] : []),
  ]) {
    const bytes = await fs.readFile(candidate).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (bytes && hash(bytes) === sourceSha256) {
      source = bytes;
      filename = candidate;
      break;
    }
  }
  if (!source) return false;
  const crop = await sharp(source).extract(region).png().toBuffer();
  if (hash(crop) !== record.originalThumbnailSha256)
    throw Error("Cover does not match the published pixels for " + record.id);
  if (dir && filename === path.join(dir, "thumbnail-full.png") && filename !== archive) {
    await fs.mkdir(path.dirname(archive), { recursive: true });
    await fs.writeFile(archive, source);
    filename = archive;
  }
  cropEvidence.push({
    id: record.id, format: record.format, source: filename,
    sourceSha256, ...region, cropSha256: hash(crop),
  });
  return true;
}

// Share a single cold render between verification and gallery packing.
// Old or modified inputs fall back to the production renderer.
const verified = new Map();
if (flags.has("--verified")) {
  const rows = JSON.parse(
    await fs.readFile("qa/components/results.json", "utf8"),
  );
  for (const row of rows)
    if (row.status === "passed" && row.hashes) verified.set(row.digest, row);
}
async function checkedPreview(item, format, digest) {
  const record = verified.get(digest);
  if (record?.id !== item.id || record.format !== format) return;
  const dir = path.join("qa/components", item.id, format);
  const file = "document." + format;
  const preview = format === "pptx" ? "preview/document.pdf" : file;
  const bytes = new Map();
  for (const name of new Set(["meta.json", "thumbnail.png", file, preview])) {
    const data = await fs.readFile(path.join(dir, name)).catch(() => null);
    if (!data || hash(data) !== record.hashes[name]) return;
    bytes.set(name, data);
  }
  const meta = JSON.parse(bytes.get("meta.json").toString("utf8"));
  if (
    meta.engine?.sourceHash !== engineInfo.sourceHash ||
    meta.file !== file ||
    meta.preview !== preview
  )
    return;
  return { ...meta, digest, dir };
}

// Reuse real publications without creating a second stream of previews.
// The report belongs to the exact item, engine and asset set being packed.
async function publishedWork(kind, item, format, digest) {
  const template = kind === "templates";
  const sample = template && item.sample;
  const edition = template && !sample && !collection && (item.foundation || item.showcase);
  const id = edition ? edition.code : item.id;
  if (!/^(?:[TPD]\d\d|[a-z][a-z0-9-]*)$/.test(id))
    throw Error("Unknown publication");
  const folder = template ? (collection ? "verified" : edition ? "works" : "professional") : "cases";
  const dir = sample
    ? path.join("qa/showcase", id)
    : path.join("qa/foundation", folder);
  const read = (name) => fs.readFile(path.join(dir, name));
  const meta = JSON.parse(
    await read(sample ? "report.json" : id + ".report.json"),
  );
  const file = (sample ? "document" : id) + "." + format,
    thumbnail = sample ? "cover.png" : id + "-cover.png";
  const preview =
    format === "pptx" ? (sample ? "slides.pdf" : id + "-preview.pdf") : file;
  if (
    meta.id !== id ||
    meta.digest !== digest ||
    meta.engine !== engineInfo.sourceHash ||
    (meta.type || meta.format) !== format ||
    meta.pages < 1 ||
    (template &&
      (meta.template !== item.id ||
        meta.sourceHash !== hash(item.example) ||
        meta.preview !== "ready")) ||
    hash(await read(file)) !== meta.sha256 ||
    hash(await read(thumbnail)) !== meta.thumbnail ||
    (format === "pptx" && hash(await read(preview)) !== meta.previewHash)
  )
    throw Error(
      "Refresh publication with node scripts/" +
        (sample
          ? "research/publish"
          : folder === "verified"
            ? "foundation/publish-catalog"
            : "foundation/" + folder) +
        ".js " +
        id,
    );
  return {
    dir,
    digest,
    file,
    thumbnail,
    preview,
    pages: meta.pages,
    inside: template && format === "html"
      ? { name: sample ? "section-2.png" : id + "-inside.png", hash: meta.inside }
      : null,
    thumbnailCrop: meta.crop,
    previewStatus: "ready",
    previewMime: format === "html" ? "text/html" : "application/pdf",
  };
}

// Rasterize an actual page of the same PDF used by the reader. Use the
// curated inside page for academic and PPTX editions and page two for other works.
// Standalone HTML uses a captured reading viewport from the publisher.
async function insidePreview(result, format, page = 2) {
  let pixels;
  if (format === "html") {
    if (result.inside) {
      pixels = await fs.readFile(path.join(result.dir, result.inside.name));
      if (result.inside.hash && hash(pixels) !== result.inside.hash)
        throw Error("内页截图与出版记录不符");
    } else if (result.pages > 1) {
      const reader = await (await getBrowser()).newPage({
        viewport: {width: 1152, height: 648}, reducedMotion: "reduce", offline: true,
      });
      try {
        await reader.setContent(await fs.readFile(path.join(result.dir, result.preview), "utf8"));
        const target = reader.locator("[data-vn-page]").nth(page - 1);
        if (!await target.count()) return;
        await reader.evaluate(() => document.fonts.ready);
        await target.evaluate(el => el.scrollIntoView({behavior: "instant"}));
        pixels = await reader.screenshot({animations: "disabled"});
      } finally {
        await reader.close();
      }
    }
  } else if (result.pages > 1) {
    if (!Number.isInteger(page) || page < 2 || page > result.pages)
      throw Error("内页页码超出成品范围 " + result.preview + " " + page);
    const { stdout } = await promisify(execFile)(process.env.PDFTOPPM_PATH || "/usr/bin/pdftoppm", [
      "-f", String(page), "-l", String(page), "-singlefile", "-scale-to", "960", "-png", path.join(result.dir, result.preview),
    ], {encoding:"buffer",maxBuffer:8*1024*1024});
    pixels = stdout;
  }
  if (!pixels) return;
  const asset = await writeAsset(await sharp(pixels)
    .resize(760,800,{fit:"inside",withoutEnlargement:true}).webp({quality:91}).toBuffer(),"webp");
  if (format !== "html") asset.page = page;
  return asset;
}

async function writeAsset(data, extension) {
  const sha256 = hash(data),
    file = `${sha256}.${extension}`;
  const destination = path.join(previewPackRoot, file);
  try {
    await fs.writeFile(destination, data, { flag: "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    if (hash(await fs.readFile(destination)) !== sha256)
      await atomic(destination, data);
  }
  return { file, sha256, bytes: data.length };
}

// Building a deck involves rendering both its click states and isolated
// transparent drawings. Checkpoint just those verified sheets on interrupted
// offline builds. The server only ever reads the complete published index.
const rehearsalVersion = 3;
const progressFile = path.join(previewPackRoot, ".rehearsals-in-progress.json");
const resume = foundationOnly && reuse;
const progress = resume ? await fs.readFile(progressFile,"utf8").then(JSON.parse).catch(()=>({})) : {};
try {
  h = await createApp({ dataDir });
  const { records: components, families, byId } = await readComponentCatalog();
  const library = h.app.locals.library,
    previous = await loadPreviewPack(),
    assetVersion = h.app.locals.builtinAssetVersion,
    featuredIds = new Set(
      families.flatMap((family) => [
        family.id,
        ...family.variants
          .filter(
            (example) => example.exampleTitle || family.id === "text-image",
          )
          .map((example) => example.id),
      ]),
    ),
    streamFormats = new Map(
      families.flatMap((family) => {
        const member = byId.get(family.id);
        const preferred =
          member.group === "advanced" && member.formats.includes("html")
            ? "html"
            : member.formats[0];
        return family.variants.map(({ id, formats }) => [
          id,
          formats.includes(preferred) ? preferred : formats[0],
        ]);
      }),
    ),
    sources = [
      [
        "templates",
        [...h.store.templates.values(), ...h.store.samples.values()].filter(
          (item) => item.builtin,
        ),
      ],
      ["components", [...components, ...caseById.values()]],
    ];
  for (const [kind, items] of sources)
    for (const item of items)
      for (const format of item.formats || [item.type]) {
        const isCase = kind === "components" && caseById.has(item.id);
        // Build just the original gallery's covers and default reading stream.
        // Leave separately published templates, cases and filmstrips untouched.
        if (catalogOnly) {
          if (kind !== "components" || isCase) continue;
          const preferred = item.group === "advanced" && item.formats.includes("html")
            ? "html" : item.formats[0];
          if (format !== preferred && format !== streamFormats.get(item.id) &&
              !(format === item.formats[0] && !item.motion)) continue;
        }
        if (
          foundationOnly &&
          kind === "components" &&
          (!isCase || format !== item.formats[0])
        )
          continue;
        if (primary && isCase && format !== item.formats[0]) continue;
        if (
          primary &&
          !isCase &&
          kind === "components" &&
          !featuredIds.has(item.id) &&
          streamFormats.get(item.id) !== format
        )
          continue;
        const digest = libraryDigest(item, format, false, assetVersion);
        const existing = previous[digest];
        const focus = kind === "templates" && format !== "html"
          ? (folioFocus.get(item.id) ?? focusPages.get(item.id))
          : undefined;
        const rehearse = kind === "templates" && format === "pptx" &&
          item.capabilities?.includes("原生动效");
        if (
          reuse && (!rehearse || (existing?.rehearsal && existing.rehearsalVersion === rehearsalVersion)) &&
          existing?.id === item.id &&
          existing.format === format &&
          (!focus || focus === 1 || existing.inside?.page === focus) &&
          (await verifyPackedPreview(existing)) &&
          (await checkCatalogCrop(existing))
        ) {
          entries[digest] = existing;
          continue;
        }
        const checked = collection && (kind === "components" || item.sample)
          ? null
          : foundationOnly
          ? await publishedWork(kind, item, format, digest)
          : kind === "components" &&
            (await checkedPreview(item, format, digest));
        const result = checked || (await library(kind, item.id, format));
        if (result.previewStatus !== "ready")
          throw new Error(`${kind}/${item.id}/${format} has no actual preview`);
        const thumbnail = await fs.readFile(
            path.join(result.dir, result.thumbnail || "thumbnail.png"),
          ),
          cover = await sharp(thumbnail)
            .resize(...(kind==="templates" ? [760,800] : [600,480]), { fit: "inside", withoutEnlargement: true })
            .webp({ quality: 88 })
            .toBuffer(),
          preview = await fs.readFile(path.join(result.dir, result.preview)),
          html = result.previewMime === "text/html";
        const record = {
          kind,
          id: item.id,
          format,
          pages: result.pages,
          crop: result.thumbnailCrop,
          originalThumbnailSha256: hash(thumbnail),
          artifactSha256: hash(preview),
          cover: await writeAsset(cover, "webp"),
          inside: kind==="templates" ? await insidePreview(result, format, focus) : undefined,
          preview: await writeAsset(
            html ? await compress(preview, settings) : preview,
            html ? "html.br" : "pdf",
          ),
        };
        if (html && kind === "components") {
          const animation = componentCardHTML(item, preview.toString("utf8"));
          if (animation)
            record.animation = await writeAsset(
              await compress(animation, settings),
              "html.br",
            );
        }
        if (format === "pptx")
          record.artifact = await writeAsset(
            await fs.readFile(path.join(result.dir, result.file)),
            "pptx",
          );
        if (rehearse) {
          // Never attach an old filmstrip to a refreshed PPTX.
          const recent = progress[digest] || existing;
          const same = recent?.artifact?.sha256 === record.artifact.sha256 &&
            recent.artifactSha256 === record.artifactSha256 &&
            recent.rehearsalVersion === rehearsalVersion &&
            recent.rehearsal?.length === result.pages;
          record.rehearsal = same && await verifyPackedPreview(recent)
            ? recent.rehearsal
            : await buildRehearsal(result, writeAsset);
          record.rehearsalVersion = rehearsalVersion;
          if (resume) {
            progress[digest] = record;
            await atomic(progressFile, progress);
          }
        }
        if (!await checkCatalogCrop(record, result.dir))
          throw Error("Missing original thumbnail for " + item.id);
        entries[result.digest] = record;
        console.log(
          kind,
          item.id,
          format,
          result.pages,
          record.cover.bytes,
          record.preview.bytes,
        );
      }
  if (catalogOnly) await atomic("qa/performance/catalog-crops.json", cropEvidence);
  await atomic(
    path.join(
      previewPackRoot,
      foundationOnly ? "foundation.json" : catalogOnly ? "catalog.json" : "index.json",
    ),
    {
      schema: 1,
      engine: engineInfo.sourceHash,
      generatedAt: new Date().toISOString(),
      entries,
    },
  );
  if (resume) await fs.rm(progressFile, { force:true });
  const files = new Set(
    Object.values(entries).flatMap((row) =>
      [
        row.cover.file,
        row.inside?.file,
        row.preview.file,
        row.animation?.file,
        row.artifact?.file,
        ...(row.rehearsal || []).map((s) => s.strip.file),
      ].filter(Boolean),
    ),
  );
  if (!foundationOnly && !catalogOnly)
    await fs
      .unlink(path.join(previewPackRoot, "foundation.json"))
      .catch((error) => {
        if (error.code !== "ENOENT") throw error;
      });
  if (!foundationOnly && !catalogOnly) {
    await fs.rm(path.join(previewPackRoot, "catalog.json"), { force: true });
    for (const file of await fs.readdir(previewPackRoot))
      if (
        /^[a-f0-9]{64}\.(webp|pdf|pptx|html\.br)$/.test(file) &&
        !files.has(file)
      )
        await fs.unlink(path.join(previewPackRoot, file));
  }
  console.log(
    JSON.stringify({ entries: Object.keys(entries).length, files: files.size }),
  );
} finally {
  await closeBrowser();
  await h?.store.close();
  await fs.rm(dataDir, { recursive: true, force: true });
}
