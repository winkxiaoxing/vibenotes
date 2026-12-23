/* The four research editions are independent templates. Never enumerate projects. */
window.createTemplateGallery = function ({ matches, open, labels }) {
  const defaults = {
    style: "all",
    purpose: "all",
    format: "all",
    source: "all",
    query: "",
    side: "cover",
  };
  const pick = { ...defaults };
  const formats = {
    all: "全部格式",
    pdf: "PDF",
    pptx: "PPTX",
    html: "HTML",
  };
  const sources = { all: "全部来源", builtin: "内置模板", mine: "我的模板" };
  const featured = ["paper-pi", "study-spectral", "research-board"];
  const academic = [
    "paper-rdt",
    "edition-methods",
    "style-paper",
    "research-briefing",
    "slides",
    "role-service",
    "role-curator",
    "annual-city",
    "annual-network",
    "study-acoustics",
    "study-robot",
    "daily",
    "record",
    "test",
    "style-brief",
    "study-sound",
    "style-signal",
  ];
  const wall = [
    "poster-wave",
    "poster-palace",
    "poster-ocean",
    "poster-sonic",
    "poster-blender",
    "poster-alice",
    "poster-voyager",
    "poster-merlin",

    "poster-court",
    "poster-dance",
    "poster-pear",
    "poster-crane",
    "poster-type",
    "poster-orbit",
    "poster-climb",
    "poster-synth",
  ];
  function rank(t) {
    if (!t.builtin) return 100;
    if (t.visualStyle === "grid" && !featured.includes(t.id))
      return 30 + academic.indexOf(t.id);
    if (t.visualStyle === "posters") return 10 + wall.indexOf(t.id);
    return Object.keys(labels("visualStyle")).indexOf(t.visualStyle);
  }
  const symbols = {
    pptx: '<path fill-rule="evenodd" d="M2 3h20v14h-9v2h4v2H7v-2h4v-2H2zM5 6v8h14V6zm5 1 5 3-5 3z"/>',
    all: '<path d="M2 2h8v8H2zm12 0h8v8h-8zM2 14h8v8H2zm12 0h8v8h-8z"/>',
    grid: '<path d="M1 1h10v10H1zm12 0h10v3H13zm0 6h10v4H13zM1 13h10v3H1zm0 6h10v4H1zm12-6h10v10H13z"/>',
    business: '<path d="M2 15h5v7H2zm7-6h5v13H9zm7-7h6v20h-6z"/>',
    posters:
      '<path fill-rule="evenodd" d="M4 1h16v22H4zm2 2h12v18H6zm1 13 10-9v10H7zm0 2h10v2H7z"/>',
    poster: '<path d="M8 2h6L7 22H1zm10 0h5l-7 20h-5z"/>',
    graphic:
      '<path d="M2 2h9v9H2zm0 20 5-10 5 10z"/><circle cx="17.5" cy="6.5" r="5"/><path d="m17 12 6 5-6 6-5-6z" opacity=".72"/>',
    architecture:
      '<path d="M1 20V7l13-6v21zM16 4l7 4v13l-7 1z"/><path d="M5 10l5-2v12l-5-.7z" fill="var(--paper)"/>',
    product:
      '<path d="M1 7 12 1l11 6-11 6zM1 9l10 5.5v9L1 18zm22 0-10 5.5v9L23 18z"/>',
    engineering:
      '<path d="M1 10h3v4H1zm5-6h3v16H6zm5-3h3v22h-3zm5 4h3v14h-3zm5 4h2v6h-2z"/>',
    art: '<path d="M2 16Q-1 10 6 6Q12 1 18 2T20 13Q20 23 12 22T2 16Z"/><path d="M6 13Q14 2 18 9Q13 8 9 18Z" fill="var(--paper)"/>',
  };
  const icon = (key) =>
    `<svg class="vn-mark" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${symbols[key] || symbols.all}</svg>`;
  const uses = (style) => {
    const names = labels("purpose");
    return style === "all"
      ? names
      : Object.fromEntries(
          vn.libraryTaxonomy.purposesByStyle[style].map((id) => [
            id,
            names[id],
          ]),
        );
  };
  const all = () => templates.filter((t) => !t.sample && !isVNote(t));
  const format = (t) => t.type;
  const posterView = () => pick.style === "posters";
  const shelfFormat = (key = pick.style) =>
    key === "posters" ? "pdf" : key === "pptx" ? "pptx" : null;
  function formatOptions() {
    const key = shelfFormat();
    return key ? { [key]: formats[key] } : formats;
  }
  function limitFormat() {
    if (shelfFormat()) pick.format = shelfFormat();
  }
  const source = (t) => (t.builtin ? "builtin" : "mine");
  const matchesSource = (t) =>
    pick.source === "all" || source(t) === pick.source;
  const matchBase = (t) =>
    matchesSource(t) &&
    (shelfFormat() ||
      shelfFormat(t.visualStyle) ||
      pick.format === "all" ||
      format(t) === pick.format) &&
    (!pick.query.trim() ||
      pick.query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every(
          (word) =>
            matches(t, word) ||
            sources[source(t)].includes(word) ||
            format(t).includes(word) ||
            t.editionTitle?.toLowerCase().includes(word) ||
            (t.visualStyle === "grid" &&
              ["学术网格", "理性网格", "学术排印"].some((s) =>
                s.includes(word),
              )) ||
            (t.purpose === "defense" && "答辩汇报 答辨汇报".includes(word)) ||
            (t.purpose === "research" && "论文写作".includes(word)),
        ));
  function list() {
    const candidates = all().filter(matchBase);
    const base = candidates.filter(
      (t) => shelfFormat() || pick.format === "all" || t.type === pick.format,
    );
    const works = base.filter(
      (t) =>
        (pick.style === "all" || t.visualStyle === pick.style) &&
        (pick.purpose === "all" || t.purpose === pick.purpose),
    );
    works.sort((a, b) => rank(a) - rank(b));
    return { base, works, candidates };
  }
  function nav({ base, candidates }) {
    const purposes = uses(pick.style),
      styles = labels("visualStyle");
    const row = (key, title, count, children = "") => {
      const active = pick.style === key;
      return `<div class="vn-style-row" data-style="${key}">
        <button type="button" data-style-choice="${key}" class="${active ? "active" : ""}" aria-pressed="${active}" ${key === "all" ? "" : `aria-expanded="${active}"`} ${!count && key !== "all" && !active ? "disabled" : ""}>
        ${icon(key)}<span>${title}</span><small>${count}</small>${key === "all" ? "" : '<i aria-hidden="true"></i>'}</button>${active ? children : ""}</div>`;
    };
    const children = (works) =>
      Object.entries(purposes)
        .map(([id, name]) => {
          const n = works.filter((t) => t.purpose === id).length;
          if (!n && pick.purpose !== id) return "";
          return `<button type="button" data-purpose-choice="${id}" aria-pressed="${pick.purpose === id}"><span>${name}</span><small>${n}</small></button>`;
        })
        .join("");
    return (
      row("all", "全部领域", base.length) +
      Object.entries(styles)
        .map(([key, title]) => {
          const selected = (shelfFormat(key) ? candidates : base).filter(
            (t) => t.visualStyle === key,
          );
          const count = selected.length;
          return row(
            key,
            title,
            count,
            `<div class="vn-style-uses" role="group" aria-label="${title}的用途">${children(selected)}</div>`,
          );
        })
        .join("")
    );
  }
  function card(t) {
    const title = t.name;
    const kind = format(t),
      units = { pdf: "页", pptx: "页", html: "节" };
    const n = t.exampleSections || t.matureCount || t.examplePages;
    const code = t.builtin ? t.foundation?.code : null;
    const summary = t.desc || t.english || t.name;
    const meta = [
      labels("visualStyle")[t.visualStyle],
      labels("purpose")[t.purpose],
      t.capabilities?.includes("对象动画") ? "对象动画" : t.capabilities?.includes("原生动效") ? "原生动效" : "",
      !t.builtin ? "我的模板" : "",
      n ? n + units[kind] : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const inside =
      !posterView() && pick.side === "inside" && t.builtin && n > 1;
    const live = kind === "html" && !inside && t.builtin && t.editionTitle;
    const motion = live
      ? 'data-cover="template" onpointerenter="VNComponentCovers.play(this,event)" onpointerleave="VNComponentCovers.stop(this)" onfocus="VNComponentCovers.play(this)" onblur="VNComponentCovers.stop(this)"'
      : "";
    return `<article class="vn-lib-card vn-sheet" data-medium="${kind}" data-foundation="${esc(code || "")}" data-style="${t.visualStyle}" data-purpose="${t.purpose}">
      <button type="button" class="vn-lib-image" ${motion} aria-label="预览 ${esc(title)}" data-key="${esc(t.id)}" data-format="${t.type}" title="${esc(summary)}">
        <img loading="lazy" decoding="async" src="${esc(libraryCover("templates", t.id, t.type, inside))}" alt="" onload="this.dataset.ready='true'" onerror="this.dataset.failed='true'">
        ${!posterView() && pick.side === "inside" && !inside ? `<span class="vn-side-label">${n === 1 ? "单页" : "封面"}</span>` : ""}
        <span class="vn-lib-peek">${kind === "html" ? "进入交互" : "打开预览"} ↗</span></button>
      <div class="vn-sheet-caption"><div><h3><button type="button" data-key="${esc(t.id)}" tabindex="-1" title="${esc(title)}">${esc(title)}</button></h3><small>${formats[kind]}</small></div>
        <p title="${esc(t.desc || summary)}">${esc(meta)}</p></div></article>`;
  }
  function renderResults({ works }) {
    const filtered = Object.keys(defaults).some(
      (k) => k !== "side" && pick[k] !== defaults[k],
    );
    const heading =
      [labels("visualStyle")[pick.style], labels("purpose")[pick.purpose]]
        .filter(Boolean)
        .join("　/　") || "全部模板";
    const result = `<div class="vn-current-list"><div role="status"><b>${heading}</b> <span>${works.length} 份</span>
      ${filtered ? '<button type="button" data-clear>清除筛选</button>' : ""}</div>
      <div class="vn-switch-side" role="group" aria-label="预览位置" ${posterView() ? "hidden" : ""}>${[
        "cover",
        "inside",
      ]
        .map(
          (id, i) =>
            `<button type="button" aria-pressed="${pick.side === id}" data-side="${id}">${i ? "内页" : "封面"}</button>`,
        )
        .join("")}</div></div>`;
    if (!works.length)
      return (
        result +
        '<p class="vn-lib-empty">没有符合当前条件的模板。<button type="button" data-clear>查看全部模板</button></p>'
      );
    // Portrait documents occupy their own rows. A style's two landscape
    // singles can share a baseline without making either cover grow.
    const media = { pdf: "出版文档", pptx: "演示文稿", html: "交互演示" };
    if (pick.style === "grid" && pick.purpose === "all") {
      // Pair like uses so a reader compares layout and content in context.
      const order = [
        "research",
        "defense",
        "role",
        "annual",
        "daily",
        "exhibit",
        "outreach",
      ];
      const sections = order
        .flatMap((use) =>
          Object.keys(media).map((kind) => {
            const batch = works.filter(
              (t) => t.purpose === use && t.type === kind,
            );
            if (!batch.length) return "";
            const label = labels("purpose")[use];
            return `<section class="vn-medium" data-format="${kind}" data-use="${use}" aria-label="${label} ${formats[kind]}">
          <h2><b>${label}</b>${formats[kind]}<small>${batch.length}</small></h2>
          <div class="vn-lib-grid vn-sheets" data-count="${batch.length}">${batch.map(card).join("")}</div></section>`;
          }),
        )
        .join("");
      return result + `<div class="vn-shelves vn-academic">${sections}</div>`;
    }
    if (posterView())
      return (
        result +
        `<div class="vn-shelves vn-poster-wall"><section class="vn-medium" data-format="pdf" aria-label="PDF 海报">
      <div class="vn-lib-grid vn-sheets" data-count="${works.length}">${works.map(card).join("")}</div></section></div>`
      );
    const groups = Object.keys(media)
      .map((type) => ({ type, items: works.filter((t) => t.type === type) }))
      .filter((group) => group.items.length);
    const pair = ["pptx", "html"].every((type) =>
      groups.some((group) => group.type === type && group.items.length === 1),
    );
    const sections = groups.map(
      ({ type, items }) =>
        `<section class="vn-medium" data-format="${type}" aria-label="${formats[type]} ${media[type]}">
        <h2><b>${formats[type]}</b>${media[type]}<small>${items.length}</small></h2>
        <div class="vn-lib-grid vn-sheets" data-count="${items.length}">${items.map(card).join("")}</div>
      </section>`,
    );
    return (
      result +
      `<div class="vn-shelves" data-pair="${pair}" data-trio="${pair && works.length === 3 && groups.length === 3}">${sections.join("")}</div>`
    );
  }
  const select = (field, name, options) =>
    `<select data-filter="${field}" aria-label="${name}">${Object.entries(
      options,
    )
      .map(
        ([key, label]) =>
          `<option value="${key}" ${pick[field] === key ? "selected" : ""}>${label}</option>`,
      )
      .join("")}</select>`;
  function mount(main, top) {
    limitFormat();
    const set = list();
    main.innerHTML = `<section class="vn-library vn-gallery vn-templates" data-collection="${pick.source}" data-preview-side="${posterView() ? "cover" : pick.side}">
      <header class="vn-lib-head"><div><h1>文档模板</h1></div>
        <div><button class="btn" onclick="VNShare.pick(null,'template')">导入模板</button><button class="btn primary" onclick="editTemplate()">新建模板</button></div></header>
      <div class="vn-lib-body"><aside class="vn-style-aside"><div class="vn-style-label">创作领域</div>
        <nav class="vn-lib-rail" aria-label="创作领域与用途">${nav(set)}</nav></aside>
        <section class="vn-lib-results"><div class="vn-lib-toolbar">
          <label class="vn-search-box">${ic("search")}<input type="search" aria-label="搜索模板" placeholder="搜索模板、领域或用途" value="${esc(pick.query)}"></label>
          ${select("purpose", "用途", { all: "全部用途", ...uses(pick.style) })}
          ${select("format", "格式", formatOptions())}
          ${select("source", "来源", sources)}</div>
          <div id="vnLibraryResults">${renderResults(set)}</div></section></div></section>`;
    const root = main.querySelector(".vn-templates");
    root.scrollTop = top;
    const refresh = (focus, scroll = true) => {
      VNComponentCovers.stopAll();
      limitFormat();
      const set = list();
      const formatSelect = root.querySelector('[data-filter="format"]');
      formatSelect.replaceChildren(
        ...Object.entries(formatOptions()).map(([k, v]) => new Option(v, k)),
      );
      root.dataset.collection = pick.source;
      root.querySelector(".vn-lib-rail").innerHTML = nav(set);
      const results = root.querySelector("#vnLibraryResults");
      const updated = document.createElement("template");
      updated.innerHTML = renderResults(set);
      const visibleSide = posterView() ? "cover" : pick.side;
      if (root.dataset.previewSide === visibleSide) {
        // Keep decoded covers in place while refining a search.
        const existing = new Map(
          [...results.querySelectorAll(".vn-lib-image")].map((el) => [
            el.dataset.key,
            el.closest(".vn-sheet"),
          ]),
        );
        for (const image of updated.content.querySelectorAll(".vn-lib-image")) {
          const saved = existing.get(image.dataset.key);
          if (saved) image.closest(".vn-sheet").replaceWith(saved);
        }
      }
      root.dataset.previewSide = visibleSide;
      results.replaceChildren(updated.content);
      const useSelect = root.querySelector('[data-filter="purpose"]');
      useSelect.replaceChildren(
        ...Object.entries({ all: "全部用途", ...uses(pick.style) }).map(
          ([key, label]) => new Option(label, key),
        ),
      );
      root
        .querySelectorAll("[data-filter]")
        .forEach((el) => (el.value = pick[el.dataset.filter]));
      if (scroll) root.scrollTop = 0;
      if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
    };
    root.addEventListener("input", (e) => {
      if (e.target.type !== "search") return;
      pick.query = e.target.value;
      refresh();
    });
    root.addEventListener("change", (e) => {
      const field = e.target.dataset.filter;
      if (!field) return;
      pick[field] = e.target.value;
      if (field === "purpose" && pick.purpose !== "all" && pick.style === "all")
        pick.style =
          Object.keys(labels("visualStyle")).find((style) =>
            Object.hasOwn(uses(style), pick.purpose),
          ) || "all";
      refresh(`[data-filter="${field}"]`);
    });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.key) return open(d.key);
      if (d.styleChoice) {
        // Selecting a style exposes its real uses, clicking the active parent
        // clears its child (or folds it back to the complete catalogue).
        const same = pick.style === d.styleChoice;
        if (shelfFormat()) pick.format = "all";
        if (!same || pick.purpose === "all")
          pick.style = same ? "all" : d.styleChoice;
        pick.purpose = "all";
        refresh(`[data-style-choice="${d.styleChoice}"]`);
      } else if (d.purposeChoice) {
        pick.purpose =
          pick.purpose === d.purposeChoice ? "all" : d.purposeChoice;
        refresh(`[data-purpose-choice="${d.purposeChoice}"]`);
      } else if (d.side) {
        if (d.side === pick.side) return;
        pick.side = d.side;
        refresh(`[data-side="${pick.side}"]`, false);
      } else if ("clear" in d) {
        Object.assign(pick, defaults, { side: pick.side });
        root.querySelector("input").value = "";
        refresh('[data-style-choice="all"]');
      }
    });
  }
  function restore(collection, params) {
    Object.assign(pick, defaults);
    if (Object.hasOwn(sources, collection)) pick.source = collection;
    const choice = (name, options) =>
      Object.hasOwn(options, params.get(name)) ? params.get(name) : "all";
    pick.style = choice("style", labels("visualStyle"));
    pick.purpose = choice("purpose", uses(pick.style));
    if (pick.style === "all" && pick.purpose !== "all")
      pick.style =
        Object.keys(labels("visualStyle")).find((style) =>
          Object.hasOwn(uses(style), pick.purpose),
        ) || "all";
    pick.format = choice("format", formats);
    pick.side = params.get("side") === "inside" ? "inside" : "cover";
    pick.query = params.get("q") || "";
  }
  return {
    all,
    mount,
    restore,
    reveal(t) {
      if (!list().works.some((w) => w.id === t.id))
        Object.assign(pick, defaults, { source: source(t) });
    },
    draft() {
      const visualStyle = pick.style === "all" ? "grid" : pick.style;
      return {
        purpose:
          pick.purpose === "all"
            ? Object.keys(uses(visualStyle))[0]
            : pick.purpose,
        visualStyle,
        type: shelfFormat() || "pdf",
        presentation: shelfFormat() || "pdf",
      };
    },
  };
};
