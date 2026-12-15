import sharp from "sharp";
import { fail, hash, name, textField, whitelist } from "./utils.js";
import { resolveDesign, themes } from "../render/design.js";
import {
  componentManifests,
  resolveExpression,
  motionPoster,
} from "../render/expressions.js";

// Never interpret a project asset as a Node module. SVG templates are text with
// bounded substitutions; geometry stays in the author's editable vector code.
export async function imageInfo(bytes) {
  try {
    const { width, height } = await sharp(bytes, {
      limitInputPixels: 40_000_000,
    }).metadata();
    if (
      width &&
      height &&
      width * height <= 40_000_000 &&
      Math.max(width, height) <= 20000
    )
      return { width, height };
  } catch {}
  fail(
    "ASSET_DIMENSIONS",
    "图片无法解码或尺寸超过 4000 万像素，请检查 SVG 的 viewBox。",
    415,
  );
}

// Dynamic sources use the same component adapters as document instances.
// Nothing from a project is imported as an executable module.
function parseCode(bytes) {
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    fail("ASSET_SOURCE", "请上传单个 UTF-8 JSON 对象作为动态源码", 422);
  }
}

async function resolveVisual(store, pid, source, design) {
  if (!source || typeof source !== "object" || Array.isArray(source))
    fail("ASSET_SOURCE", "需要包含 component、data 和可选 variant 的对象", 422);
  whitelist(source, ["component", "variant", "preset", "data"]);
  const definition = componentManifests.find((m) => m.id === source.component);
  if (!["scene", "motion"].includes(definition?.kind))
    fail("ASSET_SOURCE", "动态资产支持 asset-scene 和注册的动画组件", 422);
  const assets = [];
  const model = source.data?.model;
  if (definition.kind === "scene" && typeof model === "string") {
    const asset = store
      .listAssets(pid)
      .find((a) => a.reference === model || "assets/" + a.name === model);
    if (!asset || asset.mime !== "model/obj")
      fail("ASSET_MISSING", "请先上传项目内的 OBJ 模型", 422, { asset: model });
    assets.push({ ...asset, data: await store.assetBytes(pid, asset.id) });
  }
  // Request the static branch for a deterministic, script-free poster.
  const visual = await resolveExpression(source, {
    note: { type: "pdf", renderConfig: {} },
    assets,
    design,
  });
  const svg =
    visual.kind === "scene" ? visual.markup : motionPoster(visual.data);
  return { visual, poster: Buffer.from(svg) };
}

async function compileData(store, pid, code, design) {
  const source = parseCode(code);
  const { visual, poster } = await resolveVisual(store, pid, source, design);
  const info = await imageInfo(poster);
  const data =
    visual.kind === "scene"
      ? visual.data
      : {
          ...source.data,
          duration: visual.data.duration,
          fps: visual.data.fps,
          parameters: visual.data.parameters,
        };
  const bytes = Buffer.from(JSON.stringify(data, null, 2));
  if (bytes.length > 2 * 1024 * 1024)
    fail("ASSET_SOURCE", "组件数据超过 2 MiB", 422);
  return {
    bytes,
    info,
    diagnostics: [],
    builder: {
      renderer: "component-data/1",
      component: visual.component,
      variant: visual.variant,
    },
  };
}

async function compileVector(store, file, code, colors) {
  const svg = code.replace(/\{\{([^{}]*)\}\}/g, (_, key) => {
    if (
      !["accent", "background", "text", "rule", "wash", "muted"].includes(key)
    )
      fail("ASSET_TOKEN", "未知主题变量 " + key, 422);
    return colors[key];
  });
  const bytes = Buffer.from(svg);
  await store.checkAsset(file, bytes);
  const info = await imageInfo(bytes);
  if (Math.min(info.width, info.height) < 16)
    fail("ASSET_DIMENSIONS", "绘图区过小", 422);
  const diagnostics = [];
  for (const match of svg.matchAll(/font-size\s*[:=]\s*["']?([\d.]+)/gi)) {
    const px = Number(match[1]);
    if (px < 12)
      diagnostics.push({
        rule: "S02-R04",
        code: "SVG_LABEL_SIZE",
        severity: "warning",
        actual: px,
        message: "标注小于 12 个绘图单位，请检查最终缩放比例。",
      });
    if (diagnostics.length >= 16) break;
  }

  return { bytes, info, diagnostics, builder: { renderer: "svg-template/1" } };
}

export async function buildVisual(store, pid, args) {
  whitelist(args, [
    "kind",
    "noteId",
    "expectedRevision",
    "expectedContext",
    "sourceId",
    "sourceHash",
    "name",
    "previousId",
    "license",
  ]);
  const file = name(args.name, true);
  const dynamic = args.kind === "component";
  if (args.kind !== undefined && !dynamic && args.kind !== "svg")
    fail("ASSET_SOURCE", "构建类型应为 svg 或 component", 422);
  const ext = dynamic ? ".json" : ".svg";
  if (!file.toLowerCase().endsWith(ext))
    fail("ASSET_BUILD_NAME", "目标文件应为 " + ext, 422);
  return store.serial.run("workspace", () =>
    store.serial.run(pid, async () => {
      const note = store.note(pid, args.noteId);
      store.assertAgentContext(pid, note.id, args.expectedContext);
      if (note.revision !== args.expectedRevision)
        fail("REVISION_CONFLICT", "请重新读取当前设计", 409);
      const source = store.asset(pid, args.sourceId);
      if (source.mime !== "text/plain" || source.size > 2 * 1024 * 1024)
        fail("ASSET_SOURCE", "请上传不超过 2 MiB 的 UTF-8 .txt 源码", 422);
      if (source.sha256 !== args.sourceHash)
        fail("ASSET_CHANGED", "请重新读取源资产散列", 409);
      const design = resolveDesign(note.renderConfig, note.type);
      if (!design.tokens) fail("ASSET_DESIGN", "请先选择版本化主题", 422);
      const colors = design.tokens.color;
      const previous = args.previousId
        ? store.asset(pid, args.previousId)
        : null;
      if (
        previous &&
        previous.mime !== (dynamic ? "application/json" : "image/svg+xml")
      )
        fail("ASSET_PREVIOUS", "前一版须为同类型资产", 422);
      const code = (await store.assetBytes(pid, source.id)).toString("utf8");
      const { bytes, info, diagnostics, builder } = dynamic
        ? await compileData(store, pid, code, design)
        : await compileVector(store, file, code, colors);
      if (previous && previous.build?.component !== builder.component)
        fail("ASSET_PREVIOUS", "前一版必须使用相同组件", 422);
      const asset = await store.uploadAssetLocked(pid, file, bytes, {
        origin: "generated",
        license: textField(args.license ?? source.license ?? "", 512),
        revision: (previous?.revision ?? (previous ? 1 : 0)) + 1,
        ...(previous
          ? { previous: { id: previous.id, sha256: previous.sha256 } }
          : {}),
        source: {
          id: source.id,
          reference: source.reference,
          sha256: source.sha256,
        },
        build: {
          ...builder,
          theme: design.theme.id,
          designVersion: design.version,
          colors,
          sha256: hash(bytes),
        },
      });
      return {
        ...asset,
        diagnostics,
        ...(dynamic
          ? {
              declaration: {
                component: builder.component,
                variant: builder.variant,
                source: asset.reference,
              },
            }
          : {}),
      };
    }),
  );
}
export async function previewAsset(store, pid, aid) {
  const a = store.asset(pid, aid);
  let bytes = await store.assetBytes(pid, aid);
  await store.checkAsset(a.name, bytes);
  if (a.build?.renderer === "component-data/1" || a.mime === "model/obj") {
    const source =
      a.mime === "model/obj"
        ? {
            component: "asset-scene",
            data: { kind: "arm", model: a.reference },
          }
        : {
            component: a.build.component,
            variant: a.build.variant,
            data: parseCode(bytes),
          };
    const color =
      a.build?.colors ?? themes[a.build?.theme ?? "scientific"]?.tokens.color;
    ({ poster: bytes } = await resolveVisual(store, pid, source, {
      tokens: { color },
    }));
  } else if (!a.mime.startsWith("image/"))
    fail("ASSET_PREVIEW", "此类资产请在引用它的场景或组件中预览", 422);
  return sharp(bytes, { limitInputPixels: 40_000_000 })
    .resize({
      width: 1280,
      height: 960,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
}
