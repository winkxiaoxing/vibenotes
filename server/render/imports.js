import { build } from "esbuild";
import { hash, fail } from "../core/utils.js";
const cache = new Map();
// Parse actual language imports; comments, JSON values and help strings are not module graphs.
export async function resourceImports(source, loader) {
  const key = hash(loader + source);
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    result = await build({
      stdin: { contents: source, loader },
      bundle: false,
      write: false,
      metafile: true,
      logLevel: "silent",
    });
  } catch (error) {
    fail(
      "HTML_RESOURCE_SYNTAX",
      error.errors?.[0]?.text || error.message,
      422,
      {
        line: error.errors?.[0]?.location?.line,
        suggestion: "修复引用资产的语法后重新生成",
      },
    );
  }
  const imports = Object.values(result.metafile.outputs)
    .flatMap((output) => output.imports)
    .map((entry) => ({
      ...entry,
      path: entry.path.startsWith("data:") ? "data:" : entry.path,
    }));
  cache.set(key, imports);
  if (cache.size > 96) cache.delete(cache.keys().next().value);
  return imports;
}
