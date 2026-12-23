// PptxGenJS only exposes ellipse and rectangle for image crops. Supply the
// other editable geometry in DrawingML while the export zip is already open.
// Width, height, colour stops and direction come from renderer constants.
function portal({ w, h, side }) {
  const x = Math.round(w * 10000),
    y = Math.round(h * 10000),
    r = Math.min(y / 2, x / 2);
  const d = 0.55228475 * r; // cubic approximation of a quarter arc
  const pt = (a, b) =>
    '<a:pt x="' +
    Math.round(a) +
    '" y="' +
    Math.round(side === "bottom" ? y - b : b) +
    '"/>';
  const arc = (a, b, c, d, e, f) =>
    "<a:cubicBezTo>" + pt(a, b) + pt(c, d) + pt(e, f) + "</a:cubicBezTo>";
  const line = (a, b) => "<a:lnTo>" + pt(a, b) + "</a:lnTo>";
  return (
    "<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>" +
    '<a:rect l="l" t="t" r="r" b="b"/><a:pathLst><a:path w="' +
    x +
    '" h="' +
    y +
    '">' +
    "<a:moveTo>" +
    pt(0, y) +
    "</a:moveTo>" +
    line(0, r) +
    arc(0, r - d, r - d, 0, r, 0) +
    line(x - r, 0) +
    arc(x - r + d, 0, x, r - d, x, r) +
    line(x, y) +
    "<a:close/></a:path></a:pathLst></a:custGeom>"
  );
}
function gradient(colors) {
  if (colors.length < 2 || colors.some((s) => !/^[0-9a-f]{6}$/i.test(s)))
    throw Error("渐变色值无效");
  return (
    "<a:gradFill><a:gsLst>" +
    colors
      .map(
        (s, i) =>
          '<a:gs pos="' +
          Math.round((100000 * i) / (colors.length - 1)) +
          '"><a:srgbClr val="' +
          s +
          '"/></a:gs>',
      )
      .join("") +
    '</a:gsLst><a:lin ang="5400000" scaled="1"/></a:gradFill>'
  );
}
export function pictureFrames(xml, frames) {
  const used = new Set();
  const output = xml.replace(/<p:(pic|sp)>[\s\S]*?<\/p:\1>/g, (part) => {
    const index = part.match(/<p:cNvPr\b[^>]*\bname="VN:frame:(\d+):/)?.[1];
    if (index === undefined) return part;
    const frame = frames[Number(index)];
    if (!frame || used.has(index)) throw Error("图框编号无效");
    used.add(index);
    let entry = part.replace(/\bname="VN:frame:\d+:/, 'name="');
    if (frame.side)
      entry = entry.replace(
        /<a:prstGeom\b[^>]*>[\s\S]*?<\/a:prstGeom>/,
        portal(frame),
      );
    if (frame.colors)
      entry = entry.replace(
        /<a:solidFill>[\s\S]*?<\/a:solidFill>/,
        gradient(frame.colors),
      );
    return entry;
  });
  if (used.size !== frames.length) throw Error("未写入全部图框");
  return output;
}
