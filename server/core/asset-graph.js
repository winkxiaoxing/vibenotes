// S06. Persist portable provenance by reference and digest. Local asset IDs
// are resolved again on import and never supplied by the sharing package.
import { z } from "zod";
import { fail, hash, encoded } from "./utils.js";

const digest = z.string().regex(/^[0-9a-f]{64}$/);
const reference = z.string().min(8).max(700).startsWith("assets/");
export const AssetRef = z.strictObject({
  reference,
  sha256: digest,
});
export const AssetProvenance = z.strictObject({
  origin: z.enum(["upload", "agent", "generated"]),
  revision: z.number().int().positive().max(1000000),
  license: z.string().max(512).optional(),
  source: AssetRef.optional(),
  previousSha256: digest.optional(),
  build: z
    .strictObject({
      renderer: z.enum(["svg-template/1", "component-data/1"]),
      component: z
        .string()
        .regex(/^[a-z][a-z0-9-]{0,100}$/)
        .optional(),
      variant: z
        .string()
        .regex(/^[a-z][a-z0-9-]{0,100}$/)
        .optional(),
      theme: z.string().regex(/^[a-z-]{1,80}$/),
      designVersion: z.literal("2.0.0"),
      sha256: digest,
    })
    .optional(),
});
export function portableProvenance(a) {
  const {
    origin = "upload",
    license,
    revision = 1,
    source,
    build,
    previous,
  } = a;
  return AssetProvenance.parse({
    origin,
    revision,
    license,
    source: source && { reference: source.reference, sha256: source.sha256 },
    previousSha256: previous?.sha256,
    build: build && {
      renderer: build.renderer,
      ...(build.component
        ? { component: build.component, variant: build.variant }
        : {}),
      theme: build.theme,
      designVersion: build.designVersion,
      sha256: build.sha256,
    },
  });
}
export function hasAssetReference(text, a) {
  // Preserve both historic unescaped filenames and URL-encoded references.
  for (const ref of new Set([a.reference, "assets/" + a.name])) {
    if (!ref) continue;
    let start = 0;
    while ((start = text.indexOf(ref, start)) >= 0) {
      start += ref.length;
      if (!/[\w.%/-]/u.test(text[start] || "")) return true;
    }
  }
  return false;
}
export function transferPlan(files) {
  const entries = new Map(files.map((a) => ["assets/" + encoded(a.name), a]));
  const plan = [];
  for (const file of files) {
    const parsed = AssetProvenance.safeParse(
      file.provenance ?? { origin: "upload", revision: 1 },
    );
    if (!parsed.success)
      fail("ASSET_PROVENANCE", "资产来源或版本信息无效", 422, {
        asset: file.name,
      });
    const { source, build, previousSha256, ...meta } = parsed.data;
    if (source) {
      const src = entries.get(source.reference);
      if (
        !src ||
        src.sha256 !== source.sha256 ||
        !/\.txt$/i.test(src.name) ||
        !(build?.renderer === "component-data/1"
          ? build.component && build.variant && /\.json$/i.test(file.name)
          : !build?.component &&
            !build?.variant &&
            /\.svg$/i.test(file.name)) ||
        meta.origin !== "generated" ||
        !build ||
        build.sha256 !== file.sha256
      )
        fail("ASSET_PROVENANCE", "构建资产及其源文件的关联无效", 422, {
          asset: file.name,
        });
    } else if (build || meta.origin === "generated")
      fail("ASSET_PROVENANCE", "缺少资产创建源码", 422);
    plan.push({ file, source, build, previousSha256, meta });
  }
  return plan.sort((a, b) => Number(!!a.source) - Number(!!b.source));
}
export async function transferAssets(
  store,
  pid,
  files,
  getBytes,
  mapping = new Map(),
) {
  const imported = new Map();
  const existing = new Map(store.listAssets(pid).map((a) => [a.name, a]));
  const digests = new Map();
  for (const { file, meta, source, build, previousSha256 } of transferPlan(
    files,
  )) {
    const name = mapping.get(file.name) ?? file.name;
    const data = await getBytes(file);
    const sha256 = hash(data);
    if (source) {
      const src = imported.get(source.reference);
      meta.source = {
        id: src.id,
        reference: src.reference,
        sha256: src.sha256,
      };
      meta.build = { ...build, sha256 };
    }
    if (previousSha256) {
      const prev = digests.get(previousSha256);
      meta.previous = prev
        ? { id: prev.id, sha256: prev.sha256 }
        : { sha256: previousSha256 };
    }
    const local = existing.get(name);
    if (local && local.sha256 !== sha256)
      fail("ASSET_NAME_CONFLICT", "目标项目存在不同内容的同名资产", 409, {
        asset: name,
      });
    const result = local ?? (await store.uploadAsset(pid, name, data, meta));
    imported.set("assets/" + encoded(file.name), result);
    digests.set(file.sha256, result);
  }
  return Array.from(imported.values());
}
