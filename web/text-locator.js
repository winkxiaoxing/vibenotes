// Preserve UTF-16 offsets while comparing what survives markup and line wrapping.
// This factory also runs inside the isolated HTML preview.
export function createTextLocator() {
  const limit = 1200;
  function index(raw, format) {
    const starts = [], ends = [], chunks = [];
    const markup = format === "html"
      ? /<!--[\s\S]*?-->|<(head|script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>|<![^>]*>|<\/?[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^'">])*>/gi
      : format === "markdown"
        ? /<!--[\s\S]*?-->|!\[[^\]\n]*\]\([^\n)]*\)|(?<=\])\((?:\\.|[^()\n]|\([^()\n]*\))*\)|^\s*(`{3,}|~{3,})[\w-]*[ \t]*$|^\s*\[[^\]\n]+\]:[ \t]*/gm
        : null;
    const entities = format && /&(?:#x[\da-f]+|#\d+|[a-z][a-z0-9]{1,30});/gi;
    let decoder;
    const append = (value, from, to) => {
      const plain = value.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}\p{S}]/gu, "");
      if (!plain) return;
      chunks.push(plain);
      for (let i = 0; i < plain.length; i++) {
        starts.push(from);
        ends.push(to);
      }
    };
    const run = (from, to) => {
      const value = raw.slice(from, to);
      let next = 0;
      const literal = (end) => {
        for (const c of value.slice(next, end)) {
          append(c, from + next, from + next + c.length);
          next += c.length;
        }
      };
      if (entities) for (const entity of value.matchAll(entities)) {
        literal(entity.index);
        decoder ??= document.createElement("textarea");
        decoder.innerHTML = entity[0];
        append(decoder.value, from + next, from + next + entity[0].length);
        next += entity[0].length;
      }
      literal(value.length);
    };
    let at = 0;
    if (markup) for (const match of raw.matchAll(markup)) {
      run(at, match.index);
      at = match.index + match[0].length;
    }
    run(at, raw.length);
    return { text: chunks.join(""), starts, ends };
  }
  function lowerBound(array, value) {
    let lo = 0, hi = array.length;
    while (lo < hi) {
      const middle = (lo + hi) >>> 1;
      if (array[middle] < value) lo = middle + 1;
      else hi = middle;
    }
    return lo;
  }
  function anchor(data, from, to) {
    const start = lowerBound(data.ends, from + 1);
    const end = lowerBound(data.starts, to);
    if (end <= start) return null;
    const stop = Math.min(end, start + limit);
    return {
      text: data.text.slice(start, stop),
      before: data.text.slice(Math.max(start - 52, 0), start),
      after: data.text.slice(stop, stop + 52),
    };
  }
  function valid(query) {
    return query && typeof query.text === "string" && query.text.length > 0 && query.text.length <= limit &&
      typeof query.before === "string" && query.before.length <= 52 &&
      typeof query.after === "string" && query.after.length <= 52;
  }
  function match(data, query) {
    if (!valid(query)) return null;
    const { text, before, after } = query;
    let best = null, count = 0, tied = false, at = -1;
    while ((at = data.text.indexOf(text, at + 1)) >= 0) {
      count++;
      const end = at + text.length;
      let left = 0, right = 0;
      while (left < before.length && data.text[at - 1 - left] === before[before.length - 1 - left]) left++;
      while (right < after.length && data.text[end + right] === after[right]) right++;
      const score = left + right;
      if (!best || score > best.score) {
        best = { from: data.starts[at], to: data.ends[end - 1], score };
        tied = false;
      } else if (score === best.score) tied = true;
    }
    return best && { ...best, tied, count };
  }
  function domIndex(nodes) {
    const positions = new Map();
    const chunks = [];
    let length = 0;
    for (const node of nodes) {
      if (!node?.length) continue;
      positions.set(node, length);
      chunks.push(node.data);
      length += node.length;
    }
    return { ...index(chunks.join("")), positions, nodes: [...positions.keys()], offsets: [...positions.values()] };
  }
  function domRange(data, from, to) {
    const start = lowerBound(data.offsets, from + 1) - 1;
    const end = lowerBound(data.offsets, to) - 1;
    if (start < 0 || end < start) return null;
    const range = document.createRange();
    range.setStart(data.nodes[start], from - data.offsets[start]);
    range.setEnd(data.nodes[end], to - data.offsets[end]);
    return range;
  }
  function domAnchor(data, range) {
    const from = data.positions.get(range.startContainer);
    const to = data.positions.get(range.endContainer);
    if (from !== undefined && to !== undefined)
      return anchor(data, from + range.startOffset, to + range.endOffset);
    const excerpt = range.toString().slice(0, 16000);
    return anchor(index(excerpt), 0, excerpt.length);
  }
  return { index, anchor, valid, match, domIndex, domRange, domAnchor };
}
