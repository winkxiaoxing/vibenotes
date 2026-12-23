import fs from "node:fs/promises";
import { hash, escape } from "../core/utils.js";
import path from "node:path";
import fonts from "../../vendor/lettering/manifest.json" with { type: "json" };

async function readFace(font) {
  const bytes = await fs.readFile("vendor/lettering/" + font.file);
  if (hash(bytes) !== font.sha256)
    throw Error("题签字体文件已改变 " + font.family);
  return bytes;
}
// Headless LibreOffice on Linux can ignore embedded PowerPoint fonts.
// Isolate the exact same TrueType data in the disposable preview profile.
export async function letteringEnvironment(profile, used) {
  if (process.platform !== "linux" || !used.size) return process.env;
  const dir = path.join(profile, "lettering");
  await fs.mkdir(dir);
  for (const font of fonts.filter((f) => used.has(f.family))) {
    const eot = await readFace(font);
    await fs.writeFile(
      path.join(dir, font.family + ".ttf"),
      eot.subarray(-eot.readUInt32LE(4)),
    );
  }
  const config = path.join(profile, "fonts.conf");
  const original = process.env.FONTCONFIG_FILE || "/etc/fonts/fonts.conf";
  await fs.writeFile(
    config,
    "<fontconfig><include>" +
      escape(original) +
      "</include><dir>" +
      escape(dir) +
      "</dir></fontconfig>",
  );
  return { ...process.env, FONTCONFIG_FILE: config };
}
// Only the packaged, reviewed OFL faces can enter this path. Document
// content cannot name files or supply binary font parts.
export async function embedLettering(zip, used) {
  const chosen = fonts.filter((font) => used.has(font.family));
  if (!chosen.length) return;
  const presentation = "ppt/presentation.xml";
  const rels = "ppt/_rels/presentation.xml.rels";
  const types = "[Content_Types].xml";
  const read = (name) => zip.file(name).async("string");
  let links = await read(rels);
  let tags = "";
  for (const [i, font] of chosen.entries()) {
    const bytes = await readFace(font);
    const id = "rIdLettering" + i;
    zip.file("ppt/fonts/" + font.file, bytes);
    links = links.replace(
      "</Relationships>",
      '<Relationship Id="' +
        id +
        '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/' +
        font.file +
        '"/></Relationships>',
    );
    tags +=
      '<p:embeddedFont><p:font typeface="' +
      font.family +
      '" pitchFamily="34" charset="0"/><p:regular r:id="' +
      id +
      '"/></p:embeddedFont>';
  }
  zip.file(rels, links);
  const content = await read(types);
  if (!content.includes('Extension="fntdata"'))
    zip.file(
      types,
      content.replace(
        "</Types>",
        '<Default Extension="fntdata" ContentType="application/x-fontdata"/></Types>',
      ),
    );
  zip.file(
    presentation,
    (await read(presentation))
      .replace(
        'saveSubsetFonts="1"',
        'embedTrueTypeFonts="1" saveSubsetFonts="0"',
      )
      .replace(
        "<p:defaultTextStyle>",
        "<p:embeddedFontLst>" +
          tags +
          "</p:embeddedFontLst><p:defaultTextStyle>",
      ),
  );
}
