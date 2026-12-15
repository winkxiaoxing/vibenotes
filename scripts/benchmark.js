import fs from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { harness } from "../tests/harness.js";
const h = await harness();
try {
  const project = await h.store.createProject({ name: "性能验证临时项目" });
  for (let i = 0; i < 80; i++)
    await h.store.createNote(project.id, {
      title: "性能文档 " + i,
      type: "pdf",
      content: "# 性能验证\n\n" + "业务内容与变更查询分离。".repeat(500),
    });
  const headers = { Authorization: "Bearer " + h.store.adminToken },
    output = {
      environment: { node: process.version, platform: process.platform },
      workload: { notes: 80, synthetic: true },
    };
  const measure = async (route, extra = {}) => {
    const samples = [];
    let bytes, status;
    for (let i = 0; i < 25; i++) {
      const start = performance.now(),
        response = await fetch(h.url + route, {
          headers: { ...headers, ...extra },
        }),
        body = await response.arrayBuffer();
      samples.push(performance.now() - start);
      bytes = body.byteLength;
      status = response.status;
    }
    samples.sort((a, b) => a - b);
    return {
      status,
      bytes,
      p50ms: +samples[12].toFixed(2),
      p95ms: +samples[23].toFixed(2),
    };
  };
  output.snapshot = await measure("/api/snapshot");
  const initial = await fetch(h.url + "/api/changes", { headers }),
    etag = initial.headers.get("etag");
  await initial.text();
  output.changes = await measure("/api/changes");
  output.unchanged = await measure("/api/changes", { "If-None-Match": etag });
  output.payloadReductionPercent = +(
    100 *
    (1 - output.changes.bytes / output.snapshot.bytes)
  ).toFixed(2);
  await fs.mkdir("qa/performance", { recursive: true });
  await fs.writeFile(
    "qa/performance/results.json",
    JSON.stringify(output, null, 2),
  );
  console.log(JSON.stringify(output, null, 2));
} finally {
  await h.close();
}
