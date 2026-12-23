// This function runs in Chromium, after the assets and document fonts have loaded.
// All blocks are moved from the publication DOM. In particular a word boundary
// can never cut through an equation, footnote anchor or inline code.
export async function composeJournal({ double, ink, accent, title, chrome }) {
  const el = (tag, cn = "", value) => {
    const n = document.createElement(tag);
    if (cn) n.className = cn;
    if (value != null) n.textContent = value;
    return n;
  };
  const rect = (n) => n.getBoundingClientRect();
  const px = (n) => parseFloat(n) || 0;
  const height = (n) =>
    rect(n).height +
    px(getComputedStyle(n).marginTop) +
    px(getComputedStyle(n).marginBottom);
  const all = (n, s) => Array.from(n.querySelectorAll(s));
  const blocks = [],
    notes = new Map(),
    divisions = [0];
  const pageRoot = el("main", "j-edition" + (double ? " double" : ""));
  pageRoot.style.setProperty("--ink", ink);
  pageRoot.style.setProperty("--sig", accent);
  pageRoot.style.setProperty("--size", double ? "9.75pt" : "10.5pt");
  pageRoot.style.setProperty("--lead", double ? "1.175" : "1.205");
  const refIds = (n) =>
    Array.from(
      new Set(
        all(n, 'sup.footnote-ref a[href^="#"]').map((a) => a.hash.slice(1)),
      ),
    );
  for (const item of all(document, "li.footnote-item")) {
    const a = el("aside"),
      content = el("div");
    for (const link of all(item, ".footnote-backref")) link.remove();
    a.id = item.id;
    a.append(
      el(
        "b",
        "",
        "[" + (item.id.match(/fn(\d+)$/)?.[1] || notes.size + 1) + "]",
      ),
      content,
    );
    content.append(...item.childNodes);
    notes.set(item.id, a);
  }
  const bodies = all(document, ".m-paper-body");
  const source = all(document, ".m-paper-title>h1,.m-paper-body>*").filter(
    (n) => !n.matches(".footnotes,.footnotes-sep,.m-table-label"),
  );
  if (!bodies.length || !source.length) return { error: "未找到论文正文。" };
  // A continuous reading edition includes inline, lettered calculations.
  // Older standalone supplements and ordinary journal submissions keep their
  // original measure. No document ID or user path is involved.
  const reading = source.some(
    (n) =>
      n.matches("figure") &&
      n.querySelector('img[title="wide-timing"],img[title="tallies"]'),
  );
  if (reading) {
    pageRoot.classList.add("j-reading");
    pageRoot.style.setProperty("--size", double ? "9.5pt" : "10.3pt");
    pageRoot.style.setProperty("--lead", double ? "1.165" : "1.19");
  }
  // Accommodate source files that put a table between a figure and its label.
  const unlabelled = source.filter((n) =>
    n.matches("figure:not(:has(figcaption))"),
  );
  for (const n of source)
    if (
      n.matches("p") &&
      /^Figure\s+(?:\d+|[A-Z])\./i.test(n.innerText.trim()) &&
      unlabelled.length
    ) {
      const f = unlabelled.shift(),
        label = el("figcaption");
      label.append(...n.childNodes);
      f.append(label);
    }
  let references = false,
    abstract = false,
    byline = true;
  let opening = 0;
  const put = (n, settings = {}) => {
    if (divisions.length > 1) n.classList.add("j-companion");
    blocks.push({ n, ...settings });
  };
  for (const [i, n] of source.entries()) {
    if (n.matches("p") && !n.textContent.trim() && !n.children.length) continue;
    if (n.matches("h1")) {
      // An explicitly separated, titled wide article can follow a journal
      // excerpt. Scope the opening plate and the float queue to that article.
      if (
        i &&
        n.closest('article[data-layout="research-wide"] .m-paper-title')
      ) {
        divisions.push(blocks.length);
        opening = i;
        abstract = references = false;
        byline = true;
      }
      n.classList.add("j-title");
      put(n, { span: true, opening: i === opening });
      continue;
    }
    if (byline && n.matches("p") && i === opening + 1) {
      n.classList.add("j-byline");
      put(n, { span: true, opening: true });
      byline = false;
      continue;
    }
    if (n.matches("h2")) {
      references = /^(references|bibliography|参考文献)$/i.test(
        n.textContent.trim(),
      );
      abstract = /^abstract$/i.test(n.textContent.trim());
      if (abstract) n.classList.add("j-headline");
    }
    if (n.matches("p")) {
      if (abstract) n.classList.add("j-lead");
      if (references) n.classList.add("j-ref");
    }
    if (n.matches("figure")) {
      const img = n.querySelector("img"),
        count = n.querySelectorAll("img").length;
      const hint = img?.getAttribute("title") || "";
      const span = double && (hint === "wide" || hint.startsWith("wide-"));
      if (reading && /^[a-z-]+$/.test(hint)) n.dataset.plate = hint;
      if (count > 1) n.classList.add("pair");
      else if (
        !double &&
        img &&
        img.naturalWidth / img.naturalHeight < 1.85 &&
        n.querySelector("figcaption")
      )
        n.classList.add("aside-figure");
      put(n, { span, float: true, opening: span && i <= opening + 2 });
      continue;
    }
    if (n.matches("ul,ol") && n.children.length > 1) {
      const items = [...n.children],
        start = n.start || 1;
      for (const [i, item] of items.entries()) {
        const list = n.cloneNode(false);
        if (i) list.removeAttribute("id");
        if (n.matches("ol")) list.start = start + i;
        list.append(item);
        put(list);
      }
      continue;
    }
    if (n.matches("table")) {
      n.classList.remove("m-table");
      const prev = blocks.at(-1);
      const label =
        n.caption ||
        (prev?.n.matches("p") &&
        /^Table\s+(?:\d+|[A-Z])\./i.test(prev.n.textContent.trim())
          ? blocks.pop().n
          : null);
      const wrap = (body, continuation = false) => {
        const box = el("div", "j-data"),
          cap = el("div", "j-caption");
        if (label || continuation) {
          if (continuation)
            cap.append(el("strong", "", (number || "Table") + " (continued)"));
          else cap.append(...label.childNodes);
          box.append(cap);
        }
        box.append(body);
        return box;
      };
      const number = label?.textContent.match(/^Table\s+(?:\d+|[A-Z])/i)?.[0];
      if (reading && number) n.dataset.register = number.slice(6);
      if (n.caption) n.caption.remove();
      const rows = all(n, "tbody tr"),
        cols = n.tHead?.rows[0]?.cells.length;
      const part = (from, to, head = true) => {
        const table = n.cloneNode(false);
        table.removeAttribute("id");
        if (head && n.tHead) table.append(n.tHead.cloneNode(true));
        const body = el("tbody");
        body.append(...rows.slice(from, to));
        table.append(body);
        return table;
      };
      if (
        rows.length >= 18 &&
        rows.length <= 25 &&
        cols === 3 &&
        !n.querySelector("[rowspan]")
      ) {
        // A mirrored index is easier to scan when the two groups start on
        // the same row. Fall back to even halves for ordinary registers.
        const labels = rows.map((r) => r.cells[2]?.textContent.trim() || "");
        const anchor = labels[0].match(/^(right|left)\s+(.+)$/i);
        const boundary = anchor
          ? labels.findIndex(
              (t, i) =>
                i > 0 &&
                t.toLowerCase() ===
                  (anchor[1].toLowerCase() === "right" ? "left " : "right ") +
                    anchor[2].toLowerCase(),
            )
          : -1;
        const cut =
          Math.abs(boundary - rows.length / 2) <= rows.length * 0.18
            ? boundary
            : Math.ceil(rows.length / 2);
        const pair = el("div", "j-pair j-index");
        pair.append(part(0, cut), part(cut, rows.length));
        const box = wrap(pair);
        box.id = n.id;
        put(box, { float: true, span: double });
      } else if (
        rows.length > 25 &&
        cols <= 3 &&
        n.dataset.compact !== "true" &&
        !n.querySelector("[rowspan]")
      ) {
        const chunks = Math.ceil(rows.length / 30),
          chunk = Math.ceil(rows.length / chunks);
        for (let start = 0; start < rows.length; start += chunk) {
          const end = Math.min(rows.length, start + chunk),
            pair = el("div", "j-pair"),
            half = Math.ceil((start + end) / 2);
          pair.append(part(start, half), part(half));
          const box = wrap(pair, start > 0);
          if (!start) box.id = n.id;

          put(box, { float: true, span: double });
        }
      } else if (
        n.dataset.compact === "true" &&
        rows.length > (reading ? 30 : 18)
      ) {
        const splits = rows
          .map((r, k) => (r.querySelector("th") ? k : 0))
          .filter((k) => k > 4 && k < rows.length - 4);
        const boundary = splits.sort(
          (a, b) =>
            Math.abs(a - rows.length / 2) - Math.abs(b - rows.length / 2),
        )[0];
        if (boundary) {
          const a = wrap(part(0, boundary));
          a.id = n.id;
          put(a, { float: true, span: double });
          const b = wrap(part(boundary, rows.length, false), true);

          put(b, { float: true, span: double });
        } else put(wrap(n), { float: true, span: double });
      } else put(wrap(n), { float: true, span: double && cols >= 5 });
      continue;
    }
    put(n, {
      heading: n.matches("h2,h3,h4,h5,h6"),
      canSplit: n.matches("p:not(.j-ref)"),
    });
  }
  document.body.replaceChildren(pageRoot);
  function sheet() {
    const paper = el("article", "j-page"),
      head = el("header", "j-head"),
      foot = el("footer", "j-folio"),
      matter = el("section", "j-matter"),
      strip = el("div", "j-strip"),
      cols = el("div", "j-cols"),
      tracks = Array.from({ length: double ? 2 : 1 }, () => el("div", "j-col")),
      bottom = el("div", "j-notes");
    paper.append(head, matter, foot);
    matter.append(strip, cols, bottom);
    cols.append(...tracks);
    pageRoot.append(paper);
    return { paper, head, foot, matter, strip, cols, tracks, bottom };
  }
  const gauge = sheet(),
    col = gauge.tracks[0];
  for (const b of blocks) (b.span ? gauge.strip : col).append(b.n);
  gauge.bottom.append(...notes.values());
  await document.fonts.ready;
  await Promise.all(
    all(gauge.paper, "img").map((im) => im.decode().catch(() => {})),
  );
  // Wide display mathematics stays inside the measure, in both column modes.
  for (const m of all(gauge.paper, ".katex-display,section:has(eqn)")) {
    for (let i = 0; i < 3 && m.scrollWidth > m.clientWidth + 1; i++)
      m.style.fontSize =
        Math.max(
          8,
          ((px(getComputedStyle(m).fontSize) * m.clientWidth) / m.scrollWidth) *
            0.99,
        ) + "px";
  }
  const prepare = (b) => ({ ...b, h: height(b.n), refs: refIds(b.n) });
  const measured = blocks.map((b, i) => prepare({ ...b, order: i })),
    capacity = rect(gauge.matter).height - 1;
  const noteSize = new Map([...notes].map(([id, n]) => [id, height(n)]));
  gauge.bottom.replaceChildren();
  gauge.strip.replaceChildren();
  col.replaceChildren();
  const sizeOf = (set) =>
    set.size ? [...set].reduce((a, k) => a + (noteSize.get(k) || 0), 15) : 0;
  function split(b, room) {
    if (!b.canSplit || room < 43 || b.h < 76) return;
    const walker = document.createTreeWalker(b.n, NodeFilter.SHOW_TEXT),
      stops = [];
    for (let t; (t = walker.nextNode());) {
      if (t.parentElement.closest(".katex,code,sup,sub,math,svg")) continue;
      for (const m of t.data.matchAll(/\S+\s+|[\u3400-\u9fff]/gu))
        stops.push([t, m.index + m[0].length]);
    }
    if (stops.length < 4) return;
    const part = (at, first) => {
      const cut = document.createRange(),
        p = b.n.cloneNode(false);
      cut.selectNodeContents(b.n);
      if (first) cut.setEnd(...stops[at]);
      else cut.setStart(...stops[at]);
      p.append(cut.cloneContents());
      p.classList.add(first ? "j-fragment" : "j-continued");
      if (!first) p.removeAttribute("id");
      col.replaceChildren(p);
      const seg = prepare({ ...b, n: p });
      p.remove();
      return seg;
    };
    let lo = 0,
      hi = stops.length - 2,
      fits;
    while (lo <= hi) {
      const at = (lo + hi) >> 1,
        a = part(at, true);
      if (a.h <= room && a.h <= b.h - 28) {
        fits = at;
        lo = at + 1;
      } else hi = at - 1;
    }
    if (fits === undefined) return;
    const a = part(fits, true),
      z = part(fits, false);
    if (a.h < 36 || z.h < 30 || !z.n.textContent.trim()) return;
    return [a, z];
  }

  // Balance each independent article on its own. A short appendix should
  // never move a figure in the preceding paper or mix the two at a page turn.
  function paginate(story) {
    function flow(target, from = 0) {
      const floats = [];
      const queue = story.slice(),
        issued = new Set(),
        sheets = [];
      let section = "";
      while (queue.length || floats.length) {
        const limit = sheets.length < from ? capacity : target;
        const current = {
          strip: [],
          tracks: double ? [[], []] : [[]],
          used: double ? [0, 0] : [0],
          top: 0,
          notes: new Set(),
          section,
        };
        const { strip, tracks, used } = current;
        const nextNotes = (b) =>
          new Set([
            ...current.notes,
            ...b.refs.filter((id) => notes.has(id) && !issued.has(id)),
          ]);
        const room = (b, idx) =>
          limit -
          current.top -
          sizeOf(nextNotes(b)) -
          (idx === -1 ? 0 : used[idx]);
        const append = (b, idx) => {
          current.notes = nextNotes(b);
          if (idx < 0) {
            strip.push(b);
            current.top += b.h;
          } else {
            tracks[idx].push(b);
            used[idx] += b.h;
          }
          if (b.n.matches("h2:not(.j-headline)")) {
            const heading = b.n.cloneNode(true);
            for (const n of all(heading, ".katex-mathml")) n.remove();
            section = heading.textContent.trim();
            if (!current.section || used[idx] < 100) current.section = section;
          }
        };
        let wide = false;
        while (queue[0]?.opening) append(queue.shift(), -1);
        if (sheets.length && floats[0]?.span) queue.unshift(floats.shift());
        if (
          queue[0]?.span &&
          !floats.length &&
          queue[0].h < room(queue[0], -1) - 75
        ) {
          append(queue.shift(), -1);
          wide = true;
        }
        const carry = floats.splice(0);
        queue.unshift(...carry);
        if (!wide && !strip.length && queue[0]?.span) append(queue.shift(), -1);
        for (const [idx, track] of tracks.entries()) {
          if (idx && floats.length && !floats[0].span)
            queue.unshift(...floats.splice(0));
          while (queue.length) {
            const b = queue[0],
              remaining = room(b, idx),
              prior = Math.max(...used);
            const noteConflict =
              prior > limit - current.top - sizeOf(nextNotes(b)) + 0.01;
            const need = b.heading ? Math.min(queue[1]?.h || 0, 62) : 0;
            if (!double && floats.length && b.heading && queue.length < 10)
              break;
            if (
              b.float &&
              (b.span || floats.length || b.h > remaining || noteConflict)
            ) {
              floats.push(queue.shift());
              continue;
            }
            if (b.span) break;
            if (!noteConflict && b.h + need <= remaining) {
              append(queue.shift(), idx);
              continue;
            }
            const pair = !noteConflict && split(b, remaining);
            if (pair) {
              append(pair[0], idx);
              queue[0] = pair[1];
            }
            break;
          }
        }
        if (!strip.length && !used.some(Boolean)) {
          const b = floats[0] || queue[0];
          throw Error(
            "单个内容块超过栏高，请拆分。" +
              b?.h +
              " " +
              b?.n.querySelectorAll("tr").length +
              " " +
              b?.n.textContent.trim().slice(0, 65),
          );
        }
        current.notes.forEach((k) => issued.add(k));
        current.cover = used.map(
          (h) => (h + current.top + sizeOf(current.notes)) / capacity,
        );
        sheets.push(current);
        if (sheets.length > 500) throw Error("正文超出长文编排页数上限。");
        if (floats.length) queue.unshift(...floats.splice(0));
      }
      return sheets;
    }
    // Distribute an unusually short final column across the signature, without
    // deleting source material or adding an elastic illustration to fill a page.
    function score(s) {
      const cover = s.flatMap((p) => p.cover);
      return (
        Math.min(...cover) * 2 +
        cover.reduce((a, b) => a + b, 0) / cover.length -
        s.length * 0.018
      );
    }
    let pages = flow(capacity);
    if (pages.length > 1 && Math.min(...pages.at(-1).cover) < 0.89) {
      const fraction =
        pages.flatMap((p) => p.cover).reduce((a, c) => a + c, 0) /
        (double ? 2 : 1) /
        pages.length;
      for (const r of [fraction + 0.014, fraction - 0.002, fraction + 0.024]) {
        if (r < 0.82 || r >= 0.998) continue;
        const attempt = flow(capacity * r);
        if (score(attempt) > score(pages)) pages = attempt;
      }
      if (!double && pages.at(-1).cover[0] < 0.88) {
        // Leave a nearby heading with its evidence when the appendix ends in a
        // run of plates. Vary only the final gathering, keeping the book stable.
        const from = Math.max(0, pages.length - 6);
        for (const proportion of [0.945, 0.91, 0.877, 0.845]) {
          const attempt = flow(capacity * proportion, from);
          if (score(attempt) > score(pages)) pages = attempt;
          if (pages.at(-1).cover[0] > 0.91) break;
        }
      }
    }
    return pages;
  }
  const pages = divisions.flatMap((start, i) =>
    paginate(measured.slice(start, divisions[i + 1])),
  );
  gauge.paper.remove();
  const result = {
    pages: [],
    notes: [],
    nodes: [],
    columns: double ? 2 : 1,
    stock: "Letter",
  };
  for (const [i, plan] of pages.entries()) {
    const view = sheet(),
      index = i + 1;
    const pageNumber = (n) => String(n).padStart(2, "0");
    const vars = (s) =>
      s?.replace(
        /\{(title|page|pages)\}/g,
        (_, k) => ({ title, page: index, pages: pages.length })[k],
      ) || "";
    if (chrome.header?.enabled !== false)
      view.head.append(
        el("strong", "", vars(chrome.header?.left) || title),
        el("span", "", plan.section),
        el("em", "", vars(chrome.header?.right)),
      );
    if (chrome.footer?.enabled !== false)
      view.foot.append(
        el("span", "", vars(chrome.footer?.left)),
        el("span", "", vars(chrome.footer?.right)),
      );
    if (chrome.pageNumbers?.enabled !== false)
      view.foot.append(
        el("strong", "", pageNumber(index)),
        el("i", "", "/  " + pageNumber(pages.length)),
      );
    view.strip.append(...plan.strip.map((b) => b.n));
    for (const id of plan.notes) {
      view.bottom.append(notes.get(id));
      result.notes.push({ id, page: index });
    }
    const fields = plan.tracks.map((track, k) => {
      const column = view.tracks[k];
      column.append(...track.map((b) => b.n));
      return column;
    });
    const usable =
      rect(view.matter).height -
      rect(view.strip).height -
      height(view.bottom) -
      1;
    for (const column of fields) {
      const free = () => usable - rect(column).height;
      if (free() > 12 && column.children.length) {
        const prose = all(column, ":scope>p:not(.j-ref,.j-lead)");
        let lines = 0;
        for (const p of prose)
          lines += rect(p).height / px(getComputedStyle(p).lineHeight);
        if (lines > 6) {
          const base = px(getComputedStyle(column).lineHeight);
          column.style.lineHeight =
            base + Math.min(base * 0.086, (free() * 0.74) / lines) + "px";
          if (free() < 0) column.style.lineHeight = "";
        }
        if (column.children.length > 1)
          column.style.gap =
            Math.min(
              10,
              Math.max(0, free() - 0.5) / (column.children.length - 1),
            ) + "px";
      }
    }
    const measure = rect(view.matter);
    const fills = fields.map(
      (field) =>
        +(1 - (usable - rect(field).height) / measure.height).toFixed(3),
    );
    const floatBoxes = all(view.matter, "figure,.j-data").map((n) => {
      const r = rect(n);
      return {
        name: (
          n.querySelector("figcaption,.j-caption")?.textContent || n.id
        ).slice(0, 28),
        ...(reading
          ? {
              plate:
                n.dataset.plate ||
                (n.classList.contains("pair") ? "pair" : undefined),
              register: n.querySelector("table")?.dataset.register,
              pictures: n.querySelectorAll("img").length,
            }
          : {}),
        area: +((r.width * r.height) / measure.width / measure.height).toFixed(
          3,
        ),
        height: +(r.height / measure.height).toFixed(3),
        top: +((r.top - measure.top) * 0.75).toFixed(2),
        bottom: +((r.bottom - measure.top) * 0.75).toFixed(2),
        column: fields.indexOf(n.parentElement),
      };
    });
    const overflow = all(
      view.matter,
      ".j-col>*,.j-strip>*,.j-data table,.katex-display",
    )
      .filter(
        (n) =>
          rect(n).right > measure.right + 2 ||
          rect(n).left < measure.left - 2 ||
          n.scrollWidth > n.clientWidth + 3,
      )
      .map((n) => [
        n.localName,
        n.scrollWidth - n.clientWidth,
        n.textContent.slice(0, 48),
      ]);
    const fragments = plan.tracks.flatMap((track) =>
      track
        .filter((b) => b.n.matches(".j-fragment,.j-continued"))
        .map((b) => {
          const r = rect(b.n),
            origin = rect(view.paper);
          return {
            order: b.order,
            x: (r.left - origin.left) * 0.75,
            y: (r.top - origin.top) * 0.75,
            w: r.width * 0.75,
            h: r.height * 0.75,
          };
        }),
    );
    result.pages.push({
      page: index,
      section: plan.section,
      fill: fills,
      fragments,
      footnotes: [...plan.notes],
      noteHeight: height(view.bottom) * 0.75,
      floats: floatBoxes,
      overflow,
    });
    if (Math.max(...fills) > 1.003 || !Math.max(...fills))
      return {
        error: "第 " + index + " 页栏高超限。",
        detail: result.pages.at(-1),
      };
  }
  return result;
}
