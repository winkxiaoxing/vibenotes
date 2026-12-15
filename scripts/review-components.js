import fs from "node:fs/promises";
import sharp from "sharp";
import { escape, hash } from "../server/core/utils.js";

const components = JSON.parse(
    await fs.readFile("shared/components.json", "utf8"),
  ),
  dest = "qa/review/components",
  sheets = [];
await fs.mkdir(dest, { recursive: true });
for (const group of ["base", "shared", "pdf", "pptx", "html", "advanced"]) {
  const entries = components.filter((component) => component.group === group);
  for (let start = 0; start < entries.length; start += 12) {
    const items = entries.slice(start, start + 12),
      width = 360,
      height = 270,
      columns = 4,
      composite = [],
      evidence = [];
    for (const [i, component] of items.entries()) {
      const format = component.formats[0],
        dir = `qa/components/${component.id}/${format}`,
        bytes = await fs.readFile(dir + "/thumbnail.png"),
        meta = JSON.parse(await fs.readFile(dir + "/meta.json", "utf8"));
      composite.push({
        input: await sharp(bytes)
          .resize({
            width: width - 18,
            height: height - 65,
            fit: "contain",
            withoutEnlargement: true,
            background: "#ffffff",
          })
          .png()
          .toBuffer(),
        left: (i % columns) * width + 9,
        top: Math.floor(i / columns) * height + 55,
      });
      composite.push({
        input: Buffer.from(
          `<svg width="350" height="48"><text x="9" y="18" font-size="14" font-family="Noto Sans CJK SC,sans-serif" fill="#20364a">${escape(component.name)}</text><text x="9" y="38" font-size="11" font-family="sans-serif" fill="#61748a">${escape(component.id)} · ${format.toUpperCase()}</text></svg>`,
        ),
        left: (i % columns) * width,
        top: Math.floor(i / columns) * height,
      });
      evidence.push({
        id: component.id,
        format,
        sha256: hash(bytes),
        engine: meta.engine.sourceHash,
        crop: meta.thumbnailCrop,
      });
    }
    const file = `${dest}/${group}-${1 + start / 12}.png`;
    await sharp({
      create: {
        width: width * columns,
        height: height * Math.ceil(items.length / columns),
        channels: 3,
        background: "#eef1f4",
      },
    })
      .composite(composite)
      .png()
      .toFile(file);
    sheets.push({ group, file, components: evidence });
    console.log(file, items.length);
  }
}
await fs.writeFile(dest + "/index.json", JSON.stringify(sheets, null, 2));
