import JSZip from "jszip";
import { readVNote } from "../render/vnote.js";
import { prepareInput } from "../render/pipeline.js";
import { isArticle } from "./contracts.js";
import { config, fail, hash, name, textField } from "./utils.js";

// Convert a verified authoring package to the existing staged Note importer.
// Never restore executable HTML, runtime files, identities, tokens or history.
// Do not materialize sources on the read-only /vnote/open path.
export async function authoringImport(bytes, expected) {
  const sha256 = hash(bytes);
  if (expected !== sha256)
    fail("PACKAGE_CHANGED", "请重新打开要导入的创作包", 409);
  const { manifest } = await readVNote(bytes);
  if (manifest.packageKind !== "authoring")
    fail(
      "VNOTE_READ_ONLY",
      "发布包仅支持阅读。继续编辑请使用创作包或原项目分享包。",
      422,
    );
  // readVNote has already checked ZIP entries, bounds, types and SHA-256.
  // Read only the allowlisted authoring entries, never paths from the host.
  const zip = await JSZip.loadAsync(bytes);
  const digests = new Map(manifest.files.map((e) => [e.path, e.sha256]));
  const read = async (path) => {
    const data = await zip.file(path)?.async("nodebuffer");
    if (!data || hash(data) !== digests.get(path))
      fail("VNOTE_INVALID", "创作包依赖无法复原", 422);
    return data;
  };
  const source = async (path) => textField((await read(path)).toString("utf8"));
  const note = {
    type: "html",
    title: manifest.title,
    content: await source("document/content.md"),
    instructions: await source("sources/INSTRUCTIONS.md"),
    format: await source("sources/FORMAT.md"),
    renderConfig: config(JSON.parse(await source("sources/render.json"))),
  };
  if (!isArticle(note) || !note.renderConfig.designVersion)
    fail("VNOTE_INVALID", "创作包仅接受有版本的 Markdown 设计契约", 422);
  const files = new Map(),
    assets = [],
    names = new Set(),
    inputs = [];
  for (const asset of manifest.assets) {
    const filename = name(decodeURIComponent(asset.reference.slice(7)), true);
    const key = filename.toLowerCase();
    if (names.has(key))
      fail("VNOTE_INVALID", "创作包中存在大小写冲突的资产", 422);
    names.add(key);
    const data = files.get(asset.path) ?? (await read(asset.path));
    files.set(asset.path, data);
    const record = {
      name: filename,
      file: asset.path,
      sha256: digests.get(asset.path),
      bytes: data.length,
      provenance: asset.provenance,
    };
    assets.push(record);
    inputs.push({
      ...record,
      reference: asset.reference,
      mime: asset.mediaType,
      data,
    });
  }
  const project = {
    name: "VNOTE 创作副本",
    description: "从创作包恢复的独立副本",
    instructions: "复核来源说明、数据与授权后再发布。",
  };
  const diagnostics = [];
  const prepared = await prepareInput(
    { note, assets: inputs, project },
    diagnostics,
  );
  if (
    !prepared.documentModel ||
    diagnostics.some((d) => d.severity === "error")
  )
    fail("VNOTE_INVALID", "正文与设计契约未通过导入检查", 422, { diagnostics });
  return {
    sha256,
    manifest,
    files,
    payload: {
      kind: "note",
      project,
      workspaceRules: "",
      notes: [note],
      assets,
    },
  };
}
