// Source of the portable HTML templates. Images are asset references,
// not remote links. Templates remain plain editable documents after import.
import fs from "node:fs/promises";
import { reader, style } from "./interactive/frame.js";
const selected = process.argv.slice(2);
for (const name of [
  "signal",
  "arrival",
  "forecast",
  "campaign",
  "specimen",
  "pavilion",
  "product",
  "audio",
  "paper",
]) {
  if (selected.length && !selected.includes(name)) continue;
  const { [name]: book } = await import("./interactive/" + name + ".js");
  if (book.publish) {
    await book.publish();
    continue;
  }
  const dir = "templates/" + book.id + "/";
  await fs.mkdir(dir, { recursive: true });
  const write = (file, value) => fs.writeFile(dir + file, value.trim() + "\n");
  const json = (key, value) =>
    write(key + ".json", JSON.stringify(value, null, 2));
  const css = `<style data-publication="${name}">\n${style}\n${book.css}\n</style>`;
  const program = book.run.toString().replace(/^run\s*\(/, "function (");
  const js = `<script data-publication="${name}">\n(${reader.toString()})(${program},${JSON.stringify(book.data || {})});\n</script>`;
  for (const sample of [true, false]) {
    const file = sample ? "example.html" : "starter.html";
    const title = sample ? book.title : book.draft;
    const plates = book.html(title, sample);
    await write(
      file,
      `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · VibeNotes</title>
${css}
</head><body>
<main>
${plates.trim()}
</main>
${js}
</body></html>`,
    );
  }
  await json("template", {
    id: book.id,
    name: book.name,
    english: book.english,
    type: "html",
    description: book.description,
    version: book.evidence ? "4.0.0" : "3.0.0",
    category: "html",
    builtin: true,
    exampleIsSynthetic: !book.evidence,
    examplePages: book.pages || 2,
    exampleSections: book.pages || 2,
    capabilities: book.features,
    order: book.order,
    audience: book.audience,
    targets: ["html"],
    editionTitle: book.title,
  });
  await json("render", {
    style: book.style,
    revision: 5,
    designVersion: "2.0.0",
    themeId: "style-" + book.style,
    layoutId: "interactive",
    mode: "creative",
  });
  await write(
    "INSTRUCTIONS.md",
    `# ${book.name} · 编写说明

${book.guide}

替换作品标题、图像替代文字和阅读提示。将模型初值与图注一同改写，注明资料来源与授权范围。文末脚本的最后一个参数保存本稿数据。保留键盘可操作的控件和动态开关。
${book.evidence ? "\n## 样例依据\n\n"+book.evidence : ""}
`,
  );
  await write(
    "FORMAT.md",
    `# ${book.name} · 版式

首屏呈现「${book.chapter}」，第二屏呈现「${book.detail}」。${book.final ? "第三屏呈现「"+book.final+"」。":""}宽屏按 16∶9 连页，窄屏依次阅读。保留所有 data-vn-page、稳定锚点和段落间链接。

替换本地图片时同步更新 assets/ 引用与 alt。文档用原生 HTML、CSS 和浏览器绘图。交互和图像随成品离线交付。停止动态后仍可用控件复查内容。
`,
  );
}
