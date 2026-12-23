// Capture only the isolated example. Do not navigate to the user's running app.
import { harness } from "../../tests/harness.js";
import { getBrowser } from "../../server/render/browser.js";
import fs from "node:fs/promises";
import assert from "node:assert/strict";

const h = await harness();
try {
  const p = await h.store.createProject({ name: "产品文档" });
  const templates = [...h.store.templates.values()].filter(t=>t.builtin);
  const formats = ["pdf","pptx","html"].map(f=>templates.filter(t=>t.type===f).length);
  const posters = templates.filter(t=>t.visualStyle==="posters").length;
  assert.deepEqual([...formats,posters], [33,14,10,16]);
  const n=await h.store.createNote(p.id,{
    title:"模板库更新说明", type:"pdf", templateId:"blank",
    content:`# 模板库更新说明

本次增加 8 款海报。按内置模板目录统计，现有 **${templates.length} 套**，其中海报 ${posters} 套。

## 交付格式

| 格式 | 数量 | 用途 |
|---|---:|---|
| PDF | ${formats[0]} | 阅读与印刷 |
| PPTX | ${formats[1]} | 现场讲解 |
| HTML | ${formats[2]} | 交互阅读 |

## 核对范围

- 同一模板只按主格式计一次。
- 海报计入 PDF。
- 未计入归档模板与个人模板。
`,
  });
  const receipt=await h.renderer.render(p.id,n.id,{expectedRevision:n.revision});
  const page=await (await getBrowser()).newPage({viewport:{width:1540,height:926},deviceScaleFactor:1.25});
  await page.goto(h.url);
  await page.waitForFunction(()=>document.documentElement.dataset.ready==="true");
  await page.evaluate(id=>{groups[0].layout="both";openNote(id,0)},n.id);
  await page.locator(".cm-content").first().waitFor({timeout:8000});
  await page.locator(`[data-eid="${receipt.id}"] canvas[data-ready=true]`).first().waitFor({timeout:10000});
  await page.evaluate(()=>document.fonts.ready);
  await page.mouse.move(1,1);
  await page.screenshot({path:"templates/_assets/studio-release-screen.png",animations:"disabled"});
  await page.evaluate(()=>{go("components");VNLibrary.facet("catalog")});
  await page.locator('.vn-lib-image[data-key="text-headings"] img').first().waitFor({timeout:9000});
  await page.evaluate(()=>Promise.all([...document.querySelectorAll(".vn-lib-image img")].filter(img=>img.getBoundingClientRect().top<innerHeight).map(img=>img.decode())));
  await page.screenshot({path:"templates/_assets/studio-catalog-screen.png",animations:"disabled"});
  await page.close();
} finally {
  await h.close();
  await fs.rm(h.dir,{recursive:true,force:true});
}
