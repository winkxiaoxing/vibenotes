export function splitPages(source, type) {
  const lines = source.replace(/\r\n/g, "\n").split("\n"),
    parts = [];
  let block = [],
    fence = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i],
      m = l.match(/^ {0,3}(`{3,}|~{3,})/);
    if (m) {
      if (!fence) fence = { char: m[1][0], len: m[1].length };
      else if (m[1][0] === fence.char && m[1].length >= fence.len) fence = null;
    }
    if (
      !fence &&
      (type === "pptx"
        ? /^---\s*$/.test(l)
        : /^<!--\s*pagebreak\s*-->\s*$/.test(l))
    ) {
      parts.push({ source: block.join("\n"), line: i - block.length + 1 });
      block = [];
    } else block.push(l);
  }
  if (block.length || !parts.length)
    parts.push({
      source: block.join("\n"),
      line: lines.length - block.length + 1,
    });
  return parts;
}
export function hint(source) {
  let fence;
  for (const line of source.split("\n")) {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (mark) {
      if (!fence) fence = mark[1];
      else if (
        mark[1][0] === fence[0] &&
        mark[1].length >= fence.length &&
        !mark[2].trim()
      )
        fence = null;
      continue;
    }
    const value =
      !fence && line.match(/^ {0,3}<!--\s*layout:\s*([a-z-]+)\s*-->\s*$/);
    if (value) return value[1];
  }
  return null;
}
