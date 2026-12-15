import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { harness } from "../tests/harness.js";
import { importPackage, readPackage } from "../server/core/packages.js";
import { hash } from "../server/core/utils.js";
import { engineInfo } from "../server/render/index.js";

const file = process.argv[2];
if (!file)
  throw new Error(
    "Usage: node scripts/benchmark-formal.js <research-project.zip>",
  );
const input = await readPackage(await fs.readFile(file));
const time = () => performance.now();
const duration = (start) => Math.round(time() - start);
const h = await harness();
try {
  const { project } = await importPackage(h.store, input, {
    sha256: input.sha256,
  });
  const authorization = "Bearer " + h.store.adminToken;
  const results = [];
  for (const prefix of ["Depth Anything", "NeRF｜从光线", "成像实验室"]) {
    const note = h.store
      .listNotes(project.id)
      .find((n) => n.title.startsWith(prefix));
    assert.ok(note, prefix);
    const start = time();
    const rendered = await h.renderer.render(project.id, note.id, {
      expectedRevision: note.revision,
    });
    const renderMs = duration(start);
    assert.equal(rendered.previewStatus, "ready");
    const expected = hash(
      await fs.readFile(path.join(h.dir, rendered.preview)),
    );
    const preview = h.url + rendered.previewUrl;
    async function deliver() {
      const start = time();
      const response = await fetch(preview, {
        headers: { authorization, "accept-encoding": "br" },
      });
      assert.equal(response.status, 200);
      const decoded = Buffer.from(await response.arrayBuffer());
      const ms = duration(start);
      assert.equal(hash(decoded), expected);
      return {
        ms,
        transferredBytes: Number(response.headers.get("content-length")),
        encoding: response.headers.get("content-encoding") || "identity",
        etag: response.headers.get("etag"),
      };
    }
    const first = await deliver(),
      repeat = await deliver();
    const revalidate = await fetch(preview, {
      cache: "force-cache",
      headers: {
        authorization,
        "accept-encoding": "br",
        "if-none-match": repeat.etag,
        "cache-control": "max-age=0",
      },
    });
    await revalidate.arrayBuffer();
    assert.equal(revalidate.status, 304, note.title);
    results.push({
      title: note.title,
      type: note.type,
      pages: rendered.pages,
      renderMs,
      deliveryMs: first.ms,
      warmDeliveryMs: repeat.ms,
      deliveredBytes: first.transferredBytes,
      encoding: first.encoding,
      bytes: rendered.size,
      revalidated: revalidate.status,
      shaVerified: true,
    });
  }
  console.log(
    JSON.stringify(
      {
        engine: engineInfo.sourceHash,
        inputSha256: input.sha256,
        node: process.version,
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
