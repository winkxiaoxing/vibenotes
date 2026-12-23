import qrcode from "qrcode-generator";

// Generate only from a link the author explicitly put in the final paragraph.
// No HTTP or redirect resolution. The four-module quiet zone travels with the art.
export function posterCode(href, [x, y, mm = 21]) {
  if (!href || !/^https:\/\//i.test(href) || href.length > 240 || !URL.canParse(href)) return null;
  const url = new URL(href);
  if (url.username || url.password || url.href.length > 240) return null;
  const code = qrcode(0, "M");
  code.addData(url.href, "Byte");
  code.make();
  const n = code.getModuleCount();
  let path = "";
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; ) {
      if (!code.isDark(row, col)) { col++; continue; }
      const start = col;
      while (col < n && code.isDark(row, col)) col++;
      path += `M${start + 4} ${row + 4}h${col - start}v1H${start + 4}Z`;
    }
  }
  return { x, y, mm, href: url.href, side: n + 8, path };
}
