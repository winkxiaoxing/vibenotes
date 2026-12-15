import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { brotliCompress, constants } from "node:zlib";
import { promisify } from "node:util";
import sharp from "sharp";
import { createApp } from "../server/app.js";
import { atomic, hash } from "../server/core/utils.js";
import { engineInfo } from "../server/render/index.js";
import { closeBrowser } from "../server/render/browser.js";
import {
  builtinAssetVersion,
  libraryDigest,
  loadPreviewPack,
  previewPackRoot,
  verifyPackedPreview,
} from "../server/library-preview-pack.js";
import { componentCardHTML } from "../server/library-cards.js";
import { readComponentCatalog } from "../server/component-catalog.js";

const compress = promisify(brotliCompress),
  settings = { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } },
  dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-preview-pack-"));
await fs.mkdir(previewPackRoot, { recursive: true });
const entries = {};
const flags = new Set(process.argv.slice(2)),
  reuse = flags.has("--reuse"),
  primary = flags.has("--primary");
if (
  [...flags].some(
    (flag) => !["--reuse", "--primary", "--verified"].includes(flag),
  )
)
  throw new Error(
    "Usage: npm run build:previews [-- --reuse] [--primary] [--verified]",
  );
let h;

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

try {
  h = await createApp({ dataDir });
  const { records: components, families, byId } = await readComponentCatalog();
  const library = h.app.locals.library,
    previous = reuse ? await loadPreviewPack() : {},
    assetVersion = await builtinAssetVersion(h.store.templatesDir),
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
        [...h.store.templates.values()].filter((item) => item.builtin),
      ],
      ["components", components],
    ];
  for (const [kind, items] of sources)
    for (const item of items)
      for (const format of item.formats || [item.type]) {
        if (
          primary &&
          kind === "components" &&
          !featuredIds.has(item.id) &&
          streamFormats.get(item.id) !== format
        )
          continue;
        const digest = libraryDigest(item, format, false, assetVersion);
        const existing = previous[digest];
        if (
          existing?.id === item.id &&
          existing.format === format &&
          (await verifyPackedPreview(existing))
        ) {
          entries[digest] = existing;
          continue;
        }
        const checked =
          kind === "components" && (await checkedPreview(item, format, digest));
        const result = checked || (await library(kind, item.id, format));
        if (result.previewStatus !== "ready")
          throw new Error(`${kind}/${item.id}/${format} has no actual preview`);
        const thumbnail = await fs.readFile(
            path.join(result.dir, "thumbnail.png"),
          ),
          cover = await sharp(thumbnail)
            .resize(600, 480, { fit: "inside", withoutEnlargement: true })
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
  await atomic(path.join(previewPackRoot, "index.json"), {
    schema: 1,
    engine: engineInfo.sourceHash,
    generatedAt: new Date().toISOString(),
    entries,
  });
  const files = new Set(
    Object.values(entries).flatMap((row) =>
      [
        row.cover.file,
        row.preview.file,
        row.animation?.file,
        row.artifact?.file,
      ].filter(Boolean),
    ),
  );
  for (const file of await fs.readdir(previewPackRoot))
    if (
      /^[a-f0-9]{64}\.(webp|pdf|pptx|html\.br)$/.test(file) &&
      !files.has(file)
    )
      await fs.unlink(path.join(previewPackRoot, file));
  console.log(
    JSON.stringify({ entries: Object.keys(entries).length, files: files.size }),
  );
} finally {
  await closeBrowser();
  await h?.store.close();
  await fs.rm(dataDir, { recursive: true, force: true });
}
