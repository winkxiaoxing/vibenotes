// Preserve the displaced print and slide templates. Resolve their assets
// through Core so a reimported copy needs no access to the original project.
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { Store } from "../../server/core/store.js";
import { exportPackage } from "../../server/core/packages.js";
import { hash } from "../../server/core/utils.js";
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "vn-template-archive-"));
const store = new Store(temp);
try {
  await store.init();
  const zip = new JSZip(),
    sums = [];
  const intro = [
    "VibeNotes　/　往期模板",
    "",
    "本包保留上一版中移出常用目录的印刷稿和演示稿。已有文档仍可打开。",
    "解压外层后，在「文档模板」点「导入模板」，选择需要的单个 ZIP 文件。",
    "导入的模板会归入「我的模板」。示范数据只供练习。",
    "",
  ];
  for (const [id, t] of store.archivedTemplates) {
    assert.ok(!store.templates.has(id) && !store.samples.has(id));
    assert.ok(["pdf", "pptx"].includes(t.type));
    const { bytes } = await exportPackage(store, "template", id);
    const target = t.type.toUpperCase() + "/" + t.name + " · " + id + ".zip";
    zip.file(target, bytes);
    sums.push(hash(bytes) + "  " + target);
    intro.push(
      t.name + "　/　" + t.type.toUpperCase() + "　　" + t.description,
    );
  }
  assert.equal(sums.length, 11);
  zip.file("使用说明.txt", "\uFEFF" + intro.join("\r\n") + "\r\n");
  zip.file("SHA256SUMS", sums.sort().join("\n") + "\n");
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "STORE",
  });
  const file = "qa/foundation/VibeNotes-往期模板.zip";
  await fs.writeFile(file, bytes);
  console.log(file, sums.length, "templates", bytes.length, "bytes");
} finally {
  await store.close();
  await fs.rm(temp, { recursive: true, force: true });
}
