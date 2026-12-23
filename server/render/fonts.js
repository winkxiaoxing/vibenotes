import fs from "node:fs/promises";
import { Worker } from "node:worker_threads";
import { hash } from "../core/utils.js";
const cache = new Map();
const originals = new Map();
const fontWorkers = new Map();
let nextRequest = 0;

function subset(file, characters, weight, targetFormat) {
  let slot = fontWorkers.get(weight);
  if (!slot) {
    const worker = new Worker(new URL("./font-worker.js", import.meta.url), {
      execArgv: [],
    });
    const pending = new Map();
    const failed = (error) => {
      if (fontWorkers.get(weight)?.worker === worker)
        fontWorkers.delete(weight);
      for (const request of pending.values()) request.reject(error);
      pending.clear();
    };
    worker.on("error", failed);
    worker.on("exit", (code) =>
      failed(new Error("Font worker exited: " + code)),
    );
    worker.on("message", ({ id, result, error }) => {
      const request = pending.get(id);
      if (!request) return;
      pending.delete(id);
      if (!pending.size) worker.unref();
      if (error) request.reject(new Error(error));
      else request.resolve(Buffer.from(result));
    });
    slot = { worker, pending };
    fontWorkers.set(weight, slot);
  }
  const { worker, pending } = slot;
  worker.ref();
  return new Promise((resolve, reject) => {
    const id = ++nextRequest;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, file, characters, targetFormat });
  });
}

export const fontFiles = ["Sans", "Serif"].flatMap((family) =>
  ["Regular", "Bold"].map((weight) => `Noto${family}CJKSC-${weight}.woff2`),
);
export async function fontManifest() {
  return Promise.all(
    fontFiles.map(async (file) => ({
      file,
      sha256: hash(await fs.readFile("vendor/fonts/" + file)),
    })),
  );
}
export async function documentFonts({ serif = false, sans = true, text, forLayout = false } = {}) {
  const decoded = String(text ?? "")
      .replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, value) => {
        const point =
          value[0].toLowerCase() === "x"
            ? parseInt(value.slice(1), 16)
            : Number(value);
        return point <= 0x10ffff ? String.fromCodePoint(point) : "";
      })
      .replace(
        /\\u\{([a-f0-9]{1,6})\}|\\u([a-f0-9]{4})/gi,
        (_, point, unit) => {
          const value = parseInt(point || unit, 16);
          return value <= 0x10ffff ? String.fromCodePoint(value) : "";
        },
      ),
    ascii = Array.from({ length: 224 }, (_, index) =>
      String.fromCodePoint(32 + index),
    ).join(""),
    characters = [...new Set(decoded + ascii + "中英阅读进度上一页下全量逐实际文件0123456789←→·—ζωₙ%℃°²³")]
      .sort()
      .join(""),
    full = text === undefined || characters.length > 20000,
    // Chromium consumes these bytes locally and produces its own embedded
    // glyphs. Recompressing subsets for the duration of print layout wastes
    // CPU. Keep large sets and every portable HTML document in WOFF2.
    raw = forLayout && !full && characters.length <= 4096,
    encoding = raw ? "sfnt" : "woff2",
    key = [sans, serif, encoding, full ? "full" : hash(characters)].join(":");
  if (!cache.has(key)) {
    const rules = [sans && "Sans", serif && "Serif"]
      .filter(Boolean)
      .flatMap((family) =>
        ["Regular", "Bold"].map(async (weight) => {
          const file = `vendor/fonts/Noto${family}CJKSC-${weight}.woff2`;
          if (full && !originals.has(file))
            originals.set(file, fs.readFile(file));
          const bytes = await (full
            ? originals.get(file)
            : subset(file, characters, weight, encoding));
          const mime = raw ? "otf" : "woff2", format = raw ? "opentype" : "woff2";
          return `@font-face{font-family:'Noto ${family} CJK SC';font-style:normal;font-weight:${weight === "Bold" ? 700 : 400};font-display:block;src:${full ? `local('Noto${family}CJKsc-${weight}'),` : ""}url(data:font/${mime};base64,${bytes.toString("base64")}) format('${format}')}`;
        }),
      );
    const entry = Promise.all(rules).then((parts) => parts.join("\n"));
    cache.set(key, entry);
    entry.catch(() => {
      if (cache.get(key) === entry) cache.delete(key);
    });
  }
  if (cache.size > 64) cache.delete(cache.keys().next().value);
  return cache.get(key);
}
export async function loadDocumentFonts(page, options) {
  const text =
    options?.text ??
    (await page.evaluate(() => document.body?.textContent || ""));
  await page.addStyleTag({
    content: await documentFonts({ ...options, text, forLayout: true }),
  });
  await page.evaluate(async ({ serif = false, sans = true }) => {
    await Promise.all(
      [sans && "Sans", serif && "Serif"]
        .filter(Boolean)
        .flatMap((family) =>
          [400, 700].map((weight) =>
            document.fonts.load(
              `${weight} 12px "Noto ${family} CJK SC"`,
              "中英 Mixed",
            ),
          ),
        ),
    );
  }, options || {});
}
