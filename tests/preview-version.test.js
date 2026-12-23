import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import {
  builtinAssetVersion,
  libraryDigest,
} from "../server/library-preview-pack.js";
import { encoded } from "../server/core/utils.js";

test("preview fingerprints follow the selected body, encoded filenames, transitive assets and cycles", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vn-preview-hash-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const root = path.join(dir, "_assets");
  await fs.mkdir(root);
  const put = (name, bytes) => fs.writeFile(path.join(root, name), bytes);
  await put("a.js", "assets/b.css");
  await put("b.css", "assets/a.js assets/" + encoded("资料 1.svg"));
  await put("资料 1.svg", "one");
  await put("a.js.map", "unrelated");
  await put("draft.svg", "starter");
  const item = { example: "assets/a.js", starter: "assets/draft.svg" };
  async function versions() {
    const resolve = await builtinAssetVersion(dir);
    assert.deepEqual(
      resolve(item.example).map(([name]) => name),
      ["a.js", "b.css", "资料 1.svg"],
    );
    assert.deepEqual(resolve("no linked files"), []);
    return [
      libraryDigest(item, "html", false, resolve),
      libraryDigest(item, "html", true, resolve),
      libraryDigest(
        { snippets: { html: item.example } },
        "html",
        false,
        resolve,
      ),
    ];
  }
  const first = await versions();
  await put("a.js.map", "different");
  assert.deepEqual(await versions(), first);
  await put("资料 1.svg", "two");
  const second = await versions();
  assert.notEqual(second[0], first[0]);
  assert.equal(second[1], first[1]);
  assert.notEqual(second[2], first[2]);
  await put("draft.svg", "updated");
  const third = await versions();
  assert.equal(third[0], second[0]);
  assert.notEqual(third[1], second[1]);
});
