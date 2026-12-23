import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import records from "../vendor/fonts/manifest.json" with { type: "json" };
import { hash } from "../server/core/utils.js";
import { decodedFont } from "../server/render/font-source.js";
import { documentFonts } from "../server/render/fonts.js";

test("Decoded print fonts require the reviewed source and cache digests", async (t) => {
  const cacheDir = await fs.mkdtemp(path.join(os.tmpdir(), "vn-font-test-"));
  t.after(() => fs.rm(cacheDir, { recursive: true, force: true }));
  const record = records.find((r) => r.file === "NotoSansCJKSC-Regular.woff2");
  const source = path.join("vendor/fonts", record.file);
  const cache = path.join(cacheDir, record.sfntSha256 + ".sfnt");
  const check = async (build) => {
    const data = await decodedFont(source, { cacheDir, build });
    assert.equal(data.length, record.sfntBytes);
    assert.equal(hash(data), record.sfntSha256);
  };
  await check(true);
  assert.equal(hash(await fs.readFile(cache)), record.sfntSha256);
  await check(false);
  const damaged = await fs.readFile(cache);
  damaged[damaged.length - 1] ^= 1;
  await fs.writeFile(cache, damaged);
  await check(false);
  // Reading at runtime may fall back to decoding but must not modify the cache.
  assert.equal(hash(await fs.readFile(cache)), hash(damaged));
  await check(true);
  assert.equal(hash(await fs.readFile(cache)), record.sfntSha256);
  // A different WOFF2 with the same basename cannot reuse the old decode.
  const alternative = path.join(cacheDir, record.file);
  const bold = records.find((r) => r.file === "NotoSansCJKSC-Bold.woff2");
  await fs.copyFile(path.join("vendor/fonts", bold.file), alternative);
  assert.equal(
    hash(await decodedFont(alternative, { cacheDir })),
    bold.sfntSha256,
  );
});

test("Print layout and portable HTML never share font encodings for the same text", async () => {
  const options = { text: "学术报告 · X² &#19968; 上海", serif: true };
  const print = await documentFonts({ ...options, forLayout: true });
  const html = await documentFonts(options);
  function check(markup, mime, signature) {
    const faces = [...markup.matchAll(/data:font\/(\w+);base64,([^)]+)/g)];
    assert.equal(faces.length, 4);
    for (const [, format, encoded] of faces) {
      assert.equal(format, mime);
      assert.equal(
        Buffer.from(encoded, "base64").toString("ascii", 0, 4),
        signature,
      );
    }
  }
  check(print, "otf", "OTTO");
  check(html, "woff2", "wOF2");
  assert.equal(await documentFonts({ ...options, forLayout: true }), print);
  assert.equal(await documentFonts(options), html);
});
