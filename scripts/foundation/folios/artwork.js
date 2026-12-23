// Run once on the four-up, full bleed artwork sheets. Rebuilding the
// templates only needs the individual local photographs, never this script
// or a network connection.
import sharp from "sharp";
import path from "node:path";
const dir = process.argv[2];
if (!dir) throw Error("请指定原始四联图目录");
for (const name of [
  "boundary",
  "atlas",
  "form",
  "revival",
  "graphic",
  "hush",
  "vow",
  "stage",
]) {
  const input = path.join(dir, name + ".png");
  const { width, height } = await sharp(input).metadata();
  if (!width || width !== height || width < 1000)
    throw Error("需要正方形四联图 " + name);
  const size = Math.floor(width / 2);
  for (let i = 0; i < 4; i++) {
    const trim = 5;
    await sharp(input)
      .extract({
        left: (i % 2) * size + trim,
        top: Math.floor(i / 2) * size + trim,
        width: size - trim * 2,
        height: size - trim * 2,
      })
      .jpeg({ quality: 95, chromaSubsampling: "4:4:4", mozjpeg: true })
      .toFile("templates/_assets/folio-" + name + "-" + (i + 1) + ".jpg");
  }
}
