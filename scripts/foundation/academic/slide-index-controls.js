// Everything except external citations is local, even on a file: URL.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { decks, refs, labels, scAbstract, data, stats } = JSON.parse(
    $("archive").textContent,
  );
  const el = (name, str = "") => {
    const item = document.createElement(name);
    item.textContent = str;
    return item;
  };
  const btn = (label, action) => {
    const button = el("button", label);
    button.type = "button";
    button.addEventListener("click", action);
    return button;
  };
  const two = (n) => String(n).padStart(2, "0");
  const option = (n, label) => new Option(two(n + 1) + "　" + label, String(n));
  const activate = (list, pos) => {
    Array.from($(list).children).forEach((b, i) => {
      if (pos === i) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  };
  function source(key, compact = false) {
    const [by, title, year, url, detail] = refs[key];
    const a = el(
      "a",
      compact ? labels[key] + " ↗" : labels[key] + "　" + by + " · " + year,
    );
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = title + " · " + detail;
    a.setAttribute(
      "aria-label",
      by + " " + year + " " + title + "，在新窗口打开原文",
    );
    if (!compact) a.className = "ref";
    return a;
  }
  const numeric = /^[+\-−]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?%?$/;
  const field = (x) => {
    let v = String(x).trim();
    // Remove display-only signs on positive numbers. Keep actual negatives numeric.
    if (numeric.test(v))
      v = v.replace(/^−/, "-").replace(/^\+/, "").replaceAll(",", "");
    else if (/^[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  function asCsv(rows, caption, citation, urls) {
    return (
      "\uFEFF" +
      rows
        .map((r, i) =>
          [
            ...r,
            ...(i
              ? [caption, citation, urls]
              : ["演示页", "页脚定位", "文献链接"]),
          ]
            .map(field)
            .join(","),
        )
        .join("\r\n") +
      "\r\n"
    );
  }
  const nativeNote = "PPTX 中的可编辑表格。保留演示页的单位、取整和行列顺序。";
  const bookNote =
    "从此图内嵌的 Excel 工作簿读取。数值保留单元格精度，图中标签可能已取整。";
  const leave = () =>
    [$("viewer"), $("finder"), $("screen")].forEach((d) => {
      if (d.open) d.close();
    });
  const badge = (type, j, n) => type + (n > 1 ? " " + (j + 1) : "");
  function sheets(page) {
    return [
      ...page.tables.map((rows, i) => ({
        kind: "native",
        tag: badge("表格", i, page.tables.length),
        name: page.names[i],
        rows,
        note: nativeNote,
      })),
      ...page.books.map((b, i) => ({
        kind: "chart",
        tag: badge("图表", i, page.books.length),
        ...b,
        note: bookNote,
      })),
      ...page.data.map((id, i) => {
        const v = data[id];
        return {
          kind: "paper",
          id,
          tag: badge("资料", i, page.data.length),
          name: v.title,
          rows: [v.header, ...v.rows],
          note: v.description,
          original: v,
        };
      }),
    ];
  }
  let deckIndex = -1,
    pageIndex = -1;
  const scrollArea = $("viewer").querySelector(".scroll");
  function scrollHint() {
    $("panHint").hidden = scrollArea.scrollWidth <= scrollArea.clientWidth + 1;
  }
  new ResizeObserver(scrollHint).observe(scrollArea);
  function showData(which) {
    const deck = decks[deckIndex],
      page = deck.pages[pageIndex];
    const all = sheets(page),
      item = all[which];
    const { rows, original } = item;
    const [header, ...body] = rows;
    const base = deck.subject + " · 第 " + (pageIndex + 1) + " 页";
    $("parent").textContent = base + "　/　" + page.title;
    $("tabletitle").textContent = item.name;
    $("context").textContent = item.note;
    if (!$("viewer").open) {
      $("switch").replaceChildren(
        ...all.map((v, i) => {
          const b = btn(v.tag, () => showData(i));
          b.title = v.name;
          b.setAttribute("aria-label", v.tag + "　" + v.name);
          return b;
        }),
      );
    }
    for (const [i, b] of Array.from($("switch").children).entries()) {
      b.setAttribute("aria-pressed", String(i === which));
    }
    const t = $("viewer").querySelector("table");
    t.replaceChildren();
    const col = t.createTHead().insertRow();
    const numericCols = header.map((title, i) => {
      const th = el("th", title);
      th.scope = "col";
      const right =
        i > 0 &&
        body.filter((r) => numeric.test(r[i])).length >= body.length / 2;
      if (right) th.className = "num";
      col.append(th);
      return right;
    });
    const tbody = t.createTBody();
    for (const row of body) {
      const tr = tbody.insertRow();
      row.forEach((v, i) => {
        const cell = tr.insertCell();
        cell.textContent = v;
        if (numericCols[i] || (i && numeric.test(v))) {
          cell.className = "num";
          if (/^[−-]\d/.test(v)) cell.classList.add("down");
          if (/^\+\d/.test(v)) cell.classList.add("up");
        }
      });
    }
    const links = original ? [original.key] : page.keys;
    const sourceText = original ? original.locator : page.citation;
    $("origin").replaceChildren(
      el("span", sourceText),
      ...links.map((k) => source(k, true)),
    );
    const csv = original
      ? original.csv
      : asCsv(
          rows,
          base + " · " + item.tag + " · " + item.name,
          page.citation,
          links.map((k) => refs[k][3]).join(" "),
        );
    $("save").href = "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
    $("save").download = original
      ? original.id + ".csv"
      : deck.short +
        "-" +
        two(pageIndex + 1) +
        "-" +
        item.tag.replaceAll(" ", "") +
        ".csv";
    if (!$("viewer").open) $("viewer").showModal();
    scrollArea.scrollTo(0, 0);
    scrollHint();
    $("switch").children[which].scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }
  function full() {
    const d = decks[deckIndex],
      page = d.pages[pageIndex];
    $("full").src = page.src;
    $("full").alt = page.title;
    $("position").textContent =
      d.short + "　" + two(pageIndex + 1) + " / " + two(d.pages.length);
    $("fit").classList.remove("zoom");
    $("fit").scrollTo(0, 0);
    if (!$("screen").open) $("screen").showModal();
  }
  const hashFor = (di, pi) => "#" + decks[di].id + "/" + (pi + 1);
  function show(di, pi) {
    const deck = decks[di],
      page = deck?.pages[pi];
    if (!page) return;
    if (deckIndex !== di) {
      $("compact").value = String(di);
      activate("shelf", di);
      $("pages").replaceChildren(
        ...deck.pages.map((p, i) => {
          const b = btn(i + 1, () => show(di, i));
          b.title = p.title;
          b.setAttribute("aria-label", "第 " + (i + 1) + " 页　" + p.title);
          return b;
        }),
      );
      $("jump").replaceChildren(
        ...deck.pages.map((p, i) => option(i, p.title)),
      );
    }
    deckIndex = di;
    pageIndex = pi;
    $("jump").value = String(pi);
    activate("pages", pi);
    $("prev").disabled = $("prior").disabled = pi === 0;
    $("next").disabled = $("after").disabled = pi === deck.pages.length - 1;
    $("genre").textContent = deck.genre;
    $("subject").textContent = deck.subject;
    $("chapter").textContent = page.chapter;
    $("slide").src = page.src;
    $("slide").alt = page.title;
    $("caption").textContent =
      "第 " + (pi + 1) + " 页，共 " + deck.pages.length + " 页。" + page.title;
    $("talk").textContent = page.talk;
    $("locator").textContent = page.citation;
    $("refsList").replaceChildren(...page.keys.map((k) => source(k)));
    $("alternate").hidden = !page.keys.includes("sc");
    $("alternate").href = scAbstract;
    const tables = sheets(page);
    $("readings").hidden = !tables.length;
    $("tableCount").textContent = two(tables.length);
    $("openTables").replaceChildren(
      ...tables.map((s, i) => {
        const b = btn("", () => showData(i));
        b.dataset.kind = s.kind;
        b.title = s.note + " 共 " + (s.rows.length - 1) + " 行数据。";
        b.setAttribute("aria-haspopup", "dialog");
        b.append(el("b", s.tag), el("strong", s.name));
        return b;
      }),
    );
    if ($("screen").open) full();
    document.title =
      deck.short + " · 第 " + (pi + 1) + " 页　" + page.title + " | 按页查数";
    const next = hashFor(di, pi);
    if (location.hash !== next) {
      try {
        history.replaceState(null, "", next);
      } catch {
        location.hash = next;
      }
    }
  }
  const openLocation = () => {
    const [id, num] = location.hash.slice(1).split("/");
    const di = Math.max(
      0,
      decks.findIndex((d) => d.id === id),
    );
    const deck = decks[di];
    leave();
    show(
      di,
      /^\d+$/.test(num) && deck.pages[num - 1] ? num - 1 : deck.focus - 1,
    );
  };
  $("inventory").textContent =
    stats.decks + " 份演示稿　/　" + stats.pages + " 页";
  for (const [di, d] of decks.entries()) {
    const b = btn("", () => show(di, d.focus - 1));
    b.append(el("span", two(di + 1)), d.short);
    b.title = d.name + " · " + d.pages.length + " 页";
    $("shelf").append(b);
    $("compact").append(option(di, d.genre + " · " + d.subject));
  }
  $("compact").onchange = (e) =>
    show(+e.target.value, decks[e.target.value].focus - 1);
  $("jump").onchange = (e) => show(deckIndex, +e.target.value);
  $("prev").onclick = $("prior").onclick = () => show(deckIndex, pageIndex - 1);
  $("next").onclick = $("after").onclick = () => show(deckIndex, pageIndex + 1);
  $("enlarge").onclick = $("expand").onclick = full;
  $("fit").onclick = (e) => {
    const stage = $("fit"),
      r = $("full").getBoundingClientRect();
    const scale = Math.min(r.width / 1320, r.height / 743);
    const ratio = (axis, start, len, px) =>
      e.detail
        ? Math.min(
            1,
            Math.max(0, (axis - start - (len - px * scale) / 2) / (px * scale)),
          )
        : 0.5;
    const x = ratio(e.clientX, r.x, r.width, 1320),
      y = ratio(e.clientY, r.y, r.height, 743);
    const zoom = stage.classList.toggle("zoom");
    if (zoom)
      stage.scrollTo(
        x * stage.scrollWidth - stage.clientWidth / 2,
        y * stage.scrollHeight - stage.clientHeight / 2,
      );
    else stage.scrollTo(0, 0);
  };
  $("screen").onclose = () => $("full").removeAttribute("src");
  window.addEventListener("hashchange", openLocation);
  for (const dlg of document.querySelectorAll("dialog")) {
    dlg.querySelector(".close").onclick = () => dlg.close();
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) {
        const { left, right, top, bottom } = dlg.getBoundingClientRect();
        if (
          e.clientX < left ||
          e.clientX > right ||
          e.clientY < top ||
          e.clientY > bottom
        )
          dlg.close();
      }
    });
  }

  const clean = (s) =>
    String(s)
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[−–—]/g, "-")
      .replace(/\s+/g, "");
  const list = decks.flatMap((d, di) =>
    d.pages.map((p, pi) => ({
      di,
      pi,
      page: p,
      text: clean(
        [
          d.name,
          d.genre,
          d.subject,
          d.short,
          p.chapter,
          p.title,
          p.text,
          p.talk,
          p.citation,
          ...p.names,
          ...p.books.flatMap((b) => [b.name, ...b.rows.flat()]),
          ...p.keys.flatMap((k) => [labels[k], ...refs[k].slice(0, 3)]),
          ...p.data.map((id) => data[id].title),
        ].join("\n"),
      ),
    })),
  );
  function find() {
    const q = $("query").value.trim();
    const pageNo = /^(?:第\s*)?(\d{1,2})\s*页?$/.exec(q);
    const terms = q.split(/\s+/).map(clean);
    const exactPage =
      pageNo && (/第|页/.test(q) || decks.some((d) => d.pages[+pageNo[1] - 1]));
    const hits = list.filter((r) =>
      exactPage
        ? r.pi + 1 === +pageNo[1]
        : terms.every((t) => r.text.includes(t)),
    );
    $("hits").textContent = hits.length
      ? "共 " + hits.length + " 页" + (q ? "　·　按回车打开第一项" : "")
      : "没有匹配的页面。请尝试其他任务名或指标。";
    $("results").replaceChildren(
      ...hits.map(({ di, pi, page }) => {
        const item = btn("", () => {
          $("finder").close();
          show(di, pi);
          $("enlarge").focus({ preventScroll: true });
          window.scrollTo(0, 0);
        });
        item.append(
          el(
            "span",
            decks[di].short +
              "　" +
              two(pi + 1) +
              " / " +
              two(decks[di].pages.length),
          ),
          page.title,
        );
        return item;
      }),
    );
    $("results").scrollTo(0, 0);
  }
  $("query").oninput = find;
  $("query").onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      e.preventDefault();
      $("finder").close();
      return;
    }
    if (e.key === "Enter") $("results").firstElementChild?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      $("results").firstElementChild?.focus();
    }
  };
  $("results").onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (e.key === "ArrowDown") e.target.nextElementSibling?.focus();
      else (e.target.previousElementSibling || $("query")).focus();
    }
  };
  $("search").onclick = () => {
    find();
    $("finder").showModal();
    $("query").focus();
    $("query").select();
  };
  document.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing ||
      e.target.matches("input,select,textarea") ||
      $("finder").open ||
      $("viewer").open
    )
      return;
    switch (e.key.toLowerCase()) {
      case "arrowright":
      case "pagedown":
        show(deckIndex, pageIndex + 1);
        break;
      case "arrowleft":
      case "pageup":
        show(deckIndex, pageIndex - 1);
        break;
      case "home":
        show(deckIndex, 0);
        break;
      case "end":
        show(deckIndex, decks[deckIndex].pages.length - 1);
        break;
      case "f":
        $("screen").open ? $("screen").close() : full();
        break;
      case "/":
        if (!$("screen").open) $("search").click();
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  openLocation();
})();
