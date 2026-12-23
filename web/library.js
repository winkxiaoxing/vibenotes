/* Library and portable sharing views. The document workbench keeps its original shell. */
(() => {
  const lib = {
    kind: "templates",
    category: "all",
    componentFacet: "foundation",
    query: "",
    tab: "formatRules",
    galleryTop: 0,
    format: "pdf",
  };
  const libraryTemplate = id => templates.find(item=>item.id===id&&!item.sample);
  const componentFacets={foundation:"基础组件",creative:"创意编程",catalog:"原有分类"};
  const coreMode=()=>lib.componentFacet==="foundation";
  const creativeMode=()=>lib.kind==="components"&&lib.componentFacet==="creative";
  const creativeItems=()=>vn.foundation.flatMap(f=>f.cases.filter(c=>c.collection).map(c=>({...c,cases:[c],variants:[],expressionType:c.collection,category:c.collection})));
  const families=()=>creativeMode()?creativeItems():coreMode()?vn.foundation:vn.componentFamilies;
  const facetLabels = (field) =>
    vn.libraryTaxonomy[
      field === "purpose" ? "templatePurposes" : "templateStyles"
    ];
  const stop = () => VNComponentCovers.stopAll();
  const type = (t) =>
    t.type || { ppt: "pptx", dashboard: "html" }[presentation(t)] || "pdf";
  let disposeStudio;
  const clean = () => {
    disposeStudio?.();
    disposeStudio=null;
    stop();
    sampleStream?.dispose();
    sampleStream = null;
    clearArtifactTasks($("#main"));
    closeModal();
  };
  const matches = (item, query) =>
    [
      item.name,
      item.english,
      item.desc,
      item.description,
      item.exampleTitle,
      item.code,item.expressionId,item.foundation?.code,item.foundation?.title,item.foundation?.summary,item.foundation?.previousName,item.foundation?.scenarios?.join(" "),item.foundation?.components?.join(" "),item.audience,
      ...(item.cases||[]).map(c=>c.name),
      ...(item.capabilities || []),
      item.exampleStyle,
      item.category,
      item.id,
      item.type,
      facetLabels("purpose")[item.purpose],
      facetLabels("visualStyle")[item.visualStyle],
      vn.libraryTaxonomy.componentTypes[item.expressionType],
      ...(item.formats || []),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  const searchVariant = (family, query = lib.query.trim().toLowerCase()) =>
    query && family.variants.find((item) => matches(item, query));
  const gallery = createTemplateGallery({ matches, labels:facetLabels, open:id=>previewTemplate(id) });
  function sections() {
    const labels = creativeMode()
      ? Object.fromEntries(creativeItems().map(c=>[c.collection,c.collection]))
      : coreMode() ? Object.fromEntries(vn.foundation.map(f=>[f.expressionType,f.category])) : vn.libraryTaxonomy.componentTypes;
    const sections=Object.entries(labels).map(([id,title])=>({id,title,items:[]}));
    const byId=new Map(sections.map(section=>[section.id,section]));
    const query=lib.query.trim().toLowerCase();
    for(const item of families()){
      if(query && !matches(item,query) && !searchVariant(item,query))continue;
      byId.get(item.expressionType)?.items.push(item);
    }
    return sections;
  }
  function rail(groups) {
    const rows = [
        ["all","全部组件", groups.reduce((n, group) => n + group.items.length, 0)],
        ...groups.map(({ id, title, items }) => [id, title, items.length]),
      ];
    return `<nav class="vn-lib-rail" aria-label="组件分类">${rows.map(([id, title, count]) =>
      `<button type="button" data-category="${id}" class="${lib.category === id ? "active" : ""}" ${lib.category === id ? 'aria-current="location"' : ""} ${id !== "all" && !count ? "disabled" : ""} onclick="VNLibrary.category('${id}')"><span>${esc(title)}</span><small>${count}</small></button>`).join("")}</nav>`;
  }
  function coverKind(t) {
    if(t.foundation)return t.code==="C12"?"native":t.code==="C02"?"plot":["C09","C10"].includes(t.code)?"diagram":"passage";
    if (t.motion) return "model";
    if (t.group === "html" || t.group === "advanced") return "native";
    if (t.id.startsWith("chart-")) return "plot";
    if (t.id.startsWith("diagram-") || t.id.startsWith("style-"))
      return "diagram";
    if (t.group === "pdf") return "paper";
    if (t.group === "pptx") return "slide";
    return "passage";
  }
  function componentCover(member, format) {
    return member.motion
      ? `/api/components/${member.id}/cover?v=${encodeURIComponent(member.version)}`
      : libraryCover("components", member.id, format);
  }
  function cards(groups) {
    const total = groups.reduce((n, group) => n + group.items.length, 0);
    const contents = groups.filter((group) => group.items.length).map((group) =>
      `<section class="vn-lib-category" data-section="${group.id}" aria-labelledby="vn-category-${group.id}"><h2 id="vn-category-${group.id}">${esc(group.title)}</h2><div class="vn-lib-grid">${group.items
        .map((t) => {
          const member = vn.componentById.get(searchVariant(t)?.id || t.id),
            f = member.formats[0], displayName=t.name, description=t.description, code=t.code,
            caption=creativeMode()?"HTML":t.foundation?t.category:member.exampleStyle || vn.libraryTaxonomy.componentTypes[t.expressionType],
            cover=coverKind(member), img=componentCover(member,f), count=t.variants.length+1, unit=" 个样例";
          return `<article class="vn-lib-card" data-foundation="${esc(code||"")}" data-tone="${t.tone || ""}"><button class="vn-lib-image" aria-label="预览 ${esc(displayName)}" data-key="${member.id}" data-cover="${cover}" data-motion="${member.motion || ""}" data-format="${f}" onpointerenter="VNComponentCovers.play(this,event)" onpointerleave="VNComponentCovers.stop(this)" onfocus="VNComponentCovers.play(this)" onblur="VNComponentCovers.stop(this)" onclick="VNLibrary.open('${member.id}')"><img src="${img}" alt="" loading="lazy" decoding="async" onload="this.dataset.ready='true'" onerror="this.dataset.failed='true'"><span class="vn-lib-peek">${cover === "model" || cover === "native" ? "查看交互样例" : "查看样例"}</span></button><div class="vn-lib-card-copy"><div><h3><button tabindex="-1" onclick="VNLibrary.open('${member.id}')">${esc(displayName)}</button></h3><span>${esc(caption)}</span></div><p>${esc(description)}</p>${creativeMode()?`<small>可编辑图层 · ${esc(t.id)}</small>`:code?`<small><b>${code}</b> · ${esc(t.expressionId)} · ${count}${unit}</small>`: count ? `<small>${count}${unit}</small>` : ""}</div></article>`;
        })
        .join("")}</div></section>`).join("");
    return `<div class="vn-lib-results-label" role="status">${total} 项组件</div>${contents || '<p class="vn-lib-empty">没有匹配项。可以调整搜索词。</p>'}`;
  }
  function grid() {
    clean();
    if (lib.kind==="templates") return gallery.mount($("#main"), lib.galleryTop);
    const groups = sections(), current=lib.componentFacet,
      facetPicker = `<div class="vn-lib-formats" role="group" aria-label="组件分类方式">${Object.entries(componentFacets)
            .map(
              ([k, label]) =>
                `<button class="${current === k ? "active" : ""}" aria-pressed="${current === k}" onclick="VNLibrary.facet('${k}')">${label}</button>`,
            )
            .join("")}</div>`;
    $("#main").innerHTML =
      `<section class="vn-library vn-gallery" data-collection="${current}"><header class="vn-lib-head"><div><h1>表达组件 <small>${families().length}</small></h1></div><div>${creativeMode()?'<a class="btn vn-plate-link" href="/api/plates/reader" target="_blank" rel="noopener">视觉图册 ↗</a><a class="btn vn-plate-link" href="/api/plates/archive" download="VibeNotes-SVG.zip">下载 SVG 图包</a>':""}<button class="btn" onclick="VNLibrary.advanced()">浏览高级组件</button></div></header><div class="vn-lib-toolbar">${facetPicker}<input aria-label="搜索组件" type="search" placeholder="搜索名称、用途或组件标识" value="${esc(lib.query)}" oninput="VNLibrary.search(this.value)"></div><div class="vn-lib-body">${rail(groups)}<div class="vn-lib-results" id="vnLibraryResults">${cards(groups)}</div></div></section>`;
    $(".vn-library").scrollTop = lib.galleryTop;
  }
  function templateFacetEditor(t) {
    return Object.entries({ visualStyle: "创作领域", purpose: "使用场景" })
      .map(([field, label]) => {
        const labels = field==="visualStyle" ? facetLabels(field) : Object.fromEntries(
          vn.libraryTaxonomy.purposesByStyle[t.visualStyle].map(key=>[key,facetLabels(field)[key]])),
          current = t[field] || (field === "purpose" ? "daily" : "grid");
        return `<label class="vn-lib-description">${label}<select aria-label="${label}" onchange="VNLibrary.draftFacet('${field}',this.value)">${Object.entries(
          labels,
        )
          .map(
            ([key, value]) =>
              `<option value="${key}" ${field === "visualStyle" && ((key === "posters" && t.type !== "pdf") || (key === "pptx" && t.type !== "pptx")) ? "disabled" : ""} ${current === key ? "selected" : ""}>${esc(value)}</option>`,
          )
          .join("")}</select></label>`;
      })
      .join("");
  }
  const initialPreviewZoom = (kind) => kind === "templates" ? 50 : 100;
  function artifact(kind, t, f) {
    const zoom = initialPreviewZoom(kind);
    const entry = libraryPreview(kind, t.id, f);
    const version = entry ? "&v=" + entry.preview : "";
    const cover = kind === "templates" && entry && f !== "html"
      ? `data-cover-url="${esc(libraryCover(kind, t.id, f))}"` : "";
    return `<div class="vn-artifact" ${cover} data-format="${f}" data-size="${entry?.bytes || 0}" data-url="/api/${kind}/${t.id}/preview?format=${f}${version}" data-mime="${f === "html" ? "text/html" : "application/pdf"}" data-zoom="${zoom}" data-default-zoom="${zoom}"></div>`;
  }
  // Use addressable links so readers can compare a live page and an example
  // without losing the current scroll position, frame or editor state.
  function relatedLibraryEntries(entry, templateView, folded = false) {
    const section = templateView ? "相关组件" : "相关作品";
    const entries = templateView
      ? vn.foundation.filter(f => entry.foundation.components.includes(f.code))
        .map(f => [f.code, f.name])
      : gallery.all().filter(t => t.builtin && t.foundation?.components.includes(entry.code))
        .map(t => [t.foundation.code, t.foundation.title]);
    if (!entries.length) return "";
    const route = code => templateView ? "view=components&amp;collection=foundation" :
      "view=templates";
    const links = entries.map(([code, name]) =>
      `<a href="/?${route(code)}&amp;item=${encodeURIComponent(code)}" target="_blank" rel="noopener" title="在新标签页打开${esc(name)}"><b>${esc(code)}</b><span>${esc(name)}</span><i aria-hidden="true">↗</i></a>`
    ).join("");
    const nav = `<nav class="vn-lib-crosslinks" aria-label="${section}">${links}</nav>`;
    return folded
      ? `<details class="vn-lib-crossindex"><summary>${section} · ${entries.length}</summary>${nav}</details>`
      : `<h4>${section}</h4>${nav}`;
  }
  // Only link the explicitly cited, built-in references. Nothing is fetched
  // when the library opens, and the reader never receives a project URL.
  function evidencePanel(evidence, builtin) {
    const section = document.createElement("section");
    section.className = "vn-template-sources";
    const heading = document.createElement("h2");
    heading.textContent = builtin ? "样例依据" : "模板作者提供的资料";
    section.append(heading);
    for (const line of evidence.trim().split(/\n+/)) {
      const row = document.createElement("p");
      const link = /^- \[([^\]]+)\]\((https:\/\/[^\s)]+)\)(.*)$/.exec(line);
      if (builtin && link && URL.canParse(link[2]) && !new URL(link[2]).username && !new URL(link[2]).password) {
        const anchor = document.createElement("a");
        anchor.href = link[2];
        anchor.rel = "noopener noreferrer";
        anchor.target = "_blank";
        anchor.textContent = link[1];
        const cite = document.createElement("small");
        cite.textContent = anchor.hostname + link[3];
        row.append(anchor, cite);
      } else row.textContent = line.replace(/^- /, "");
      section.append(row);
    }
    return section.outerHTML;
  }
  function relatedStudies(template) {
    const studies = [
      ...(template.motionExamples || []),
      ...(template.studyExamples || []),
    ].filter((study) => vn.componentById.has(study.componentId));
    if (!studies.length) return "";
    return `<div class="vn-lib-study-links"><strong>模板使用的高级组件</strong><div class="vn-lib-reuse">${studies.map((s) => `<button class="btn small" onclick="p1ShowComp('${s.componentId}')">${esc(s.title)}</button>`).join("")}</div></div>`;
  }
  const exampleTitle = (member) => member.exampleTitle || member.name;
  const sampleFormat = (member) => member.formats.includes(lib.format) ? lib.format : member.formats[0];
  const componentFormatButtons = (family) => `<div class="vn-lib-formats" role="group" aria-label="样例格式">${family.formats.map((format) =>
    `<button data-format-choice="${format}" class="${format === lib.format ? "active" : ""}" aria-pressed="${format === lib.format}" onclick="VNLibrary.componentFormat('${format}')">${format.toUpperCase()}</button>`).join("")}</div>`;
  const sampleNavigation = (members) => `<nav class="vn-lib-sample-nav" aria-label="组件样例"><p class="vn-lib-sample-count">样例 <span>${members.length}</span></p><div class="vn-lib-examples">${members.map((member) =>
    `<button type="button" data-example="${member.id}" aria-pressed="${member.id === p1Selected}" onclick="VNLibrary.variant('${member.id}')"><span>${esc(exampleTitle(member))}</span><small>${sampleFormat(member).toUpperCase()}</small></button>`).join("")}</div></nav>`;
  const sampleSections = (members) => members.map((member) => {
    const format = sampleFormat(member);
    return `<section class="vn-sample-entry" data-sample-section="${member.id}" aria-labelledby="vn-sample-${member.id}">
      <h2 id="vn-sample-${member.id}">${esc(exampleTitle(member))} <small>${format.toUpperCase()}</small></h2>
      <div class="vn-sample-slot" data-format="${format}" data-page-layout="${member.group === "pdf"}"></div>
      <p class="vn-sample-description">${esc(member.exampleUse || member.description || member.notes)}</p>
    </section>`;
  }).join("");

  function scrollToBlock(scroll, target, inset) {
    const distance = target.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    scroll.scrollTop += distance - inset;
  }

  function bindInspectorResize(body, kind) {
    const grip = body.querySelector(".vn-lib-resize");
    const inspector = body.querySelector(".vn-lib-inspector");
    const key = "vn-library-inspector:" + kind, standard = 330, minimum = 230;
    const maximum = () => Math.max(minimum, Math.min(560, body.clientWidth - (kind === "components" ? 540 : 385)));
    let width = Number(localStorage.getItem(key)) || standard;
    let drag, frame = 0, target;
    function apply(value) {
      width = Math.max(minimum, Math.min(maximum(), Math.round(value)));
      body.style.setProperty("--vn-inspector-width", width + "px");
      grip.setAttribute("aria-valuemax", maximum());
      grip.setAttribute("aria-valuenow", width);
    }
    const save = () => localStorage.setItem(key, String(width));
    grip.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, width: inspector.offsetWidth };
      grip.setPointerCapture(event.pointerId);
      grip.classList.add("dragging");
      grip.focus({ preventScroll: true });
      event.preventDefault();
    });
    grip.addEventListener("pointermove", (event) => {
      if (!drag || !grip.hasPointerCapture(event.pointerId)) return;
      target = drag.width + drag.x - event.clientX;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; apply(target); });
    });
    grip.addEventListener("lostpointercapture", () => {
      if (frame) { cancelAnimationFrame(frame); frame = 0; apply(target); }
      drag = null;
      grip.classList.remove("dragging");
      save();
    });
    grip.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 50 : 16;
      const current = inspector.offsetWidth;
      const value = { ArrowLeft: current + step, ArrowRight: current - step, Home: minimum, End: maximum() }[event.key];
      if (value === undefined) return;
      event.preventDefault();
      apply(value);
      save();
    });
    grip.addEventListener("dblclick", () => { apply(standard); save(); });
    apply(width);
    // A percent limit in CSS also clamps the panel if the window is resized.
  }

  let showInspectorTab, sampleStream;
  function mountSampleStream(members, onActive) {
    const scroll = $("#tplInlinePreview"), area = scroll.closest(".vn-lib-preview");
    const pageSlot = area.querySelector(".vn-page-slot");
    const zoomLabel = area.querySelector(".vn-lib-preview-zoom output");
    const nav = area.closest(".vn-lib-detail-body").querySelector(".vn-lib-examples");
    const rows = members.map((member, index) => {
      const element = scroll.children[index];
      return { member, element, slot: element.querySelector(".vn-sample-slot"), button: nav.children[index], readings: new Map() };
    });
    const byElement = new Map(rows.map((row) => [row.slot, row]));
    const byId = new Map(rows.map((row) => [row.member.id, row]));
    const near = new Set();
    const events = new AbortController();
    const loadMargin = 160, retainMargin = 480, jumpInset = 16;
    let active, jumpPosition, frame = 0;
    function updateToolbar() {
      pageSlot.replaceChildren();
      const host = active?.host;
      if (host) showPDFPagination(host);
      zoomLabel.value = (host?.dataset.zoom || active?.readings.get(sampleFormat(active.member))?.zoom || 100) + "%";
    }
    function select(row) {
      if (!row || row === active) return;
      active?.button.setAttribute("aria-pressed", "false");
      active = row;
      p1Selected = row.member.id;
      p1Format = sampleFormat(row.member);
      row.button.setAttribute("aria-pressed", "true");
      updateToolbar();
      onActive();
    }
    // A newly rasterized cross-process preview may receive a click intended
    // for a dialog above it. Reuse the gallery's existing virtualization and
    // reserved dimensions until the dialog closes. Note frames stay mounted.
    const modalRoot = $("#modalroot");
    const paused = () => !!modalRoot.querySelector(".modal");
    const modalObserver = new MutationObserver(() => {
      if (!scroll.isConnected) return;
      if (paused()) {
        for (const row of rows)
          if (row.host?.dataset.format === "html") unmount(row);
      } else {
        if (active) mount(active);
        for (const row of near) mount(row);
      }
    });
    modalObserver.observe(modalRoot, { childList: true });
    function mount(row) {
      if (row.host || (sampleFormat(row.member) === "html" && paused())) return;
      const format = sampleFormat(row.member);
      const saved = row.readings.get(format);
      const element = document.createElement("template");
      element.innerHTML = artifact("components", row.member, format);
      const host = element.content.firstElementChild;
      host.dataset.sample = row.member.id;
      if (format !== "html") host.dataset.mode = "single";
      host.dataset.page = saved?.page || 0;
      host.dataset.zoom = saved?.zoom || 100;
      if (format !== "pptx") host.dataset.url += "&inline=true";
      row.host = host;
      row.slot.append(host);
      mountArtifacts(row.slot);
    }
    function unmount(row) {
      if (!row.host) return;
      const { page, zoom, format } = row.host.dataset;
      row.readings.set(format, { page, zoom });
      if (row.host.dataset.layoutReady || format === "html") {
        const { height } = row.host.getBoundingClientRect();
        if (height) row.slot.style.setProperty("--vn-sample-reserve", height + "px");
      }
      clearArtifactTasks(row.slot);
      row.slot.replaceChildren();
      row.host = null;
    }
    function unmountDistant(row) {
      if (!row?.host || row === active) return;
      const port = scroll.getBoundingClientRect(), slot = row.slot.getBoundingClientRect();
      if (slot.bottom < port.top - retainMargin || slot.top > port.bottom + retainMargin) unmount(row);
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const row = byElement.get(entry.target);
        if (entry.isIntersecting) {
          near.add(row);
          mount(row);
        } else {
          near.delete(row);
        }
      }
    }, { root: scroll, rootMargin: `${loadMargin}px 0px` });
    // Keep a wider band of already loaded samples so small scrolls never reload them.
    const retention = new IntersectionObserver((entries) => {
      for (const entry of entries) if (!entry.isIntersecting) unmountDistant(byElement.get(entry.target));
    }, { root: scroll, rootMargin: `${retainMargin}px 0px` });
    function alignJump() {
      if (!jumpPosition) return;
      scrollToBlock(scroll, active.element, jumpPosition.inset);
      jumpPosition.top = scroll.scrollTop;
    }
    function followJump(inset) {
      jumpPosition = { inset };
      scroll.dataset.sampleJump = "";
      alignJump();
    }
    function finishJump() {
      if (!jumpPosition) return;
      jumpPosition = null;
      delete scroll.dataset.sampleJump;
    }
    // A preceding sample can grow after its real page dimensions arrive.
    const layout = new ResizeObserver(alignJump);
    layout.observe(scroll);
    for (const row of rows) {
      observer.observe(row.slot);
      retention.observe(row.slot);
      layout.observe(row.slot);
    }

    function readScrollPosition() {
      frame = 0;
      const max = scroll.scrollHeight - scroll.clientHeight;
      if (jumpPosition) {
        if (Math.abs(scroll.scrollTop - Math.min(max, jumpPosition.top)) <= 1) return;
        finishJump();
      }
      const box = scroll.getBoundingClientRect(), line = box.top + Math.min(82, box.height / 3);
      const row = max > 0 && max - scroll.scrollTop <= 1 ? rows.at(-1) : rows.find(({ element }) => {
        const rect = element.getBoundingClientRect();
        return rect.top <= line && rect.bottom > line;
      });
      if (!row || row === active) return;
      const previous = active;
      select(row);
      unmountDistant(previous);
      mount(row);
    }
    scroll.addEventListener("scroll", () => {
      if (!frame) frame = requestAnimationFrame(readScrollPosition);
    }, { passive: true, signal: events.signal });
    for (const event of ["wheel", "pointerdown", "touchstart", "keydown"])
      scroll.addEventListener(event, finishJump, { passive: true, signal: events.signal });
    function jump(id) {
      const row = byId.get(id);
      if (!row) return;
      const previous = active;
      select(row);
      mount(row);
      followJump(jumpInset);
      unmountDistant(previous);
    }
    return {
      jump,
      updateFormat() {
        const distance = active.element.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
        for (const row of rows) {
          const format = sampleFormat(row.member);
          if (row.slot.dataset.format === format) continue;
          unmount(row);
          row.slot.dataset.format = format;
          row.slot.style.removeProperty("--vn-sample-reserve");
          row.element.querySelector("h2 small").textContent = format.toUpperCase();
          row.button.querySelector("small").textContent = format.toUpperCase();
        }
        if (!active.member.formats.includes(lib.format)) {
          jump(rows.find((row) => row.member.formats.includes(lib.format)).member.id);
        } else {
          p1Format = sampleFormat(active.member);
          updateToolbar();
          onActive();
          mount(active);
          followJump(Math.max(jumpInset, distance));
        }
        const port = scroll.getBoundingClientRect();
        for (const row of near) {
          const box = row.slot.getBoundingClientRect();
          if (box.bottom > port.top - loadMargin && box.top < port.bottom + loadMargin) mount(row);
        }
      },
      zoom(step) {
        if (active?.host) changeLibraryPreviewZoom(active.host, step);
      },
      dispose() {
        events.abort();
        observer.disconnect();
        retention.disconnect();
        modalObserver.disconnect();
        layout.disconnect();
        cancelAnimationFrame(frame);
      },
    };
  }

  function detail() {
    clean();
    const templateView = lib.kind === "templates";
    const t = templateView ? tplEditing ? tplDraft : libraryTemplate(tplSelected) : vn.componentById.get(p1Selected);
    if (!t) return grid();
    const editing = templateView && tplEditing;
    const f = templateView ? type(t) : p1Format;
    const family = templateView ? null : vn.familyByComponent.get(t.id);
    const members = family ? [family.id, ...family.variants.map((member) => member.id)]
      .map((id) => vn.componentById.get(id)) : [];
    const evidence = templateView && !editing && t.rules?.split(/^## 样例依据\s*$/m)[1]?.split(/^## /m)[0]?.trim();
    const tabs = templateView
      ? { formatRules: "格式规范", ...(evidence ? {evidence: "资料来源"} : {}), rules: "编写规则", starterBody: "起稿正文", body: "预览源码", renderConfig: "外观配置" }
      : { overview: "组件说明", ...(members.some(v=>window.VNStudy?.canTune(v)) ? {tune:"调校"} : {}), source: "实际源码", parameters: "参数" };
    function inspector(tab) {
      if (templateView) {
        if (tab === "evidence" && evidence) return evidencePanel(evidence, t.builtin);
        const value = tab === "renderConfig" ? t.renderJSON || JSON.stringify(t.renderConfig || {}, null, 2) : t[tab] || "";
        if(tab==="formatRules"&&t.foundation&&!editing){
          const {code,title,boundary,scenarios}=t.foundation;
          return `<div class="vn-core-guide"><small>${esc(code)}　${esc(t.audience || "")}</small><h3>${esc(title)}</h3><p>${esc(scenarios.join(" · "))}</p><p class="vn-lib-boundary">${esc(boundary)}</p>${relatedLibraryEntries(t, true)}</div>`+formatGuidanceMarkup(value)+(t.effectiveDesign?`<details><summary>公共规范与生效值</summary>${markdown(t.effectiveDesign)}</details>`:"");
        }
        if (tab === "formatRules" && !editing)
          return (t.effectiveDesign ? markdown(t.effectiveDesign) + "<hr>" : "") + formatGuidanceMarkup(value);
        if (editing)
          return `<textarea aria-label="${tabs[tab]}" spellcheck="false" oninput="${tab === "renderConfig" ? "tplDraft.renderJSON=this.value" : `tplDraft['${tab}']=this.value`}">${esc(value)}</textarea>`;
        if (tab === "body" && t.foundation)
          return relatedLibraryEntries(t, true, true) + `<pre>${esc(value)}</pre>`;
        return ["body", "starterBody", "renderConfig"].includes(tab) ? `<pre>${esc(value)}</pre>` : markdown(value);
      }
      const active = vn.componentById.get(p1Selected);
      if(tab==="tune")return window.VNStudy?.canTune(active)?"":'<p class="hint">选择带有创意编程图层的案例进行调校。</p>';
      if (tab === "source" && window.VNStudy?.canTune(active)) return `<button class="btn small" onclick="copyText(VNStudy.html(vn.componentById.get(p1Selected)))">复制 HTML 嵌入声明</button><h4>Markdown · 组件源码</h4><pre>${esc(VNStudy.serialize(active,p1Format))}</pre>`;
      if (tab === "source") return `<pre>${esc(window.VNStudy?.serialize(active,p1Format)??active.snippets[p1Format])}</pre>`;
      const declaration=vn.registry?.components.find(c=>c.id===(family.expressionId||family.id));
      if(family.foundation&&tab==="overview"){
        const styles=declaration.presets.map(p=>`<li><code>${esc(p.id)}</code>　${esc(p.name)}</li>`).join("");
        return `<div class="vn-core-guide"><small>${esc(family.code)}　${esc(family.category)}</small><h3>${esc(exampleTitle(active))}</h3><p>${esc(active.description)}</p><h4>适用场景</h4><p>${esc(family.description)}</p><p class="vn-lib-boundary">${esc(family.boundary)}</p>${relatedLibraryEntries(family, false)}${active.collection?`<h4>改写这幅画面</h4><p>在源码的 layers 调整图层，palette 设定用色，duration 控制时长，density 改变采样。暂停后打开「记录当前帧」，复制 state 到 data 便可保存选中的时刻。</p>`:""}<h4>预设</h4><ul>${styles}</ul><h4>输出方式</h4>${Object.entries(family.media).map(([f,s])=>`<p><b>${f.toUpperCase()}</b>　${esc(s)}</p>`).join("")}<p class="hint">沿用当前主题。可在参数页查看可选值和范围。</p></div>`;
      }
      const schema=declaration?`<p><strong>Markdown · component</strong><br><code>component: ${esc(declaration.id)}</code><br>变体 ${esc(declaration.variants.join(" / "))}</p><p class="hint">用 describe_expression 查询参数。完整样例保留在实际源码中。</p><div data-expression-example="${esc(active.id)}" aria-live="polite">正在读取声明…</div>`:"";
      if (tab === "parameters")
        return `${schema}${declaration?.schema?.description?`<p>${esc(declaration.schema.description)}</p>`:""}${(active.parameters || []).map((p) => `<p><strong>${esc(p.name)}</strong> <small>${esc(p.type)}</small><br>${esc(p.description)}</p>`).join("")}<p class="vn-lib-boundary">${esc(active.notes)}</p>`;
      return `<h3>${esc(exampleTitle(active))}</h3><p>${esc(active.exampleUse || active.description)}</p><p class="vn-lib-boundary">${esc(active.notes)}</p>`;
    }
    if (!tabs[lib.tab]) lib.tab = templateView ? "formatRules" : "overview";

    const destinations = templateView ? [
        f.toUpperCase(),
        t.english,
        !editing && facetLabels("visualStyle")[t.visualStyle],
        !editing && facetLabels("purpose")[t.purpose],
      ].filter(Boolean).join(" · ") : "";
    const title = editing
      ? `<input aria-label="模板名称" value="${esc(t.name)}" placeholder="模板名称" oninput="tplDraft.name=this.value">`
      : `<h1>${esc(family?.name || t.name)}</h1>`;
    const actions = !templateView
      ? `${componentFormatButtons(family)}<button class="btn" onclick="p1CopyComponent()">复制源码</button><button class="btn primary" data-insert-example onclick="p1InsertComp()">${f === "html" ? "创建交互文档" : "插入文档"}</button>`
      : editing
        ? `<select aria-label="模板格式" ${["posters", "pptx"].includes(t.visualStyle) ? "disabled" : ""} onchange="VNLibrary.editType(this.value)">${["pdf", "pptx", "html"].map((format) => `<option value="${format}" ${format === f ? "selected" : ""}>${format.toUpperCase()}</option>`).join("")}</select><button class="btn" onclick="VNLibrary.back()">取消</button><button class="btn primary" onclick="guard(saveTemplate)">保存模板</button>`
        : `<button class="btn" onclick="vnDownloadTemplate('${t.id}')">导出模板</button><button class="btn" onclick="vnCloneTemplate('${t.id}')">创建副本</button><button class="btn primary" onclick="VNLibrary.use('${t.id}')">使用模板</button>${!t.builtin ? `<button class="btn" onclick="editTemplate('${t.id}')">编辑</button>` : ""}`;
    const hasBuilds = templateView && f === "pptx" && t.capabilities?.includes("原生动效");
    const play = hasBuilds && t.builtin && !editing ? '<button type="button" class="vn-try-deck" hidden>试放</button>' : "";
    const download = templateView && !editing ? `<button type="button" class="vn-download-edition">${ic("download")}${hasBuilds ? "下载放映稿" : "下载 " + f.toUpperCase()}</button>` : "";
    const controls = editing ? "" : `<div class="vn-lib-preview-tools"><div class="vn-page-slot"></div>
      <div class="vn-lib-preview-zoom" aria-label="预览缩放"><button type="button" aria-label="缩小预览" onclick="VNLibrary.zoom(-10)">−</button><button type="button" aria-label="重置预览缩放" onclick="VNLibrary.zoom(0)"><output>${initialPreviewZoom(lib.kind)}%</output></button><button type="button" aria-label="放大预览" onclick="VNLibrary.zoom(10)">+</button></div></div>`;
    const preview = editing ? '<p class="vn-lib-empty">保存后预览实际成品。</p>'
      : templateView ? artifact("templates", t, f) : sampleSections(members);
    $("#main").innerHTML = `<section class="vn-library vn-lib-detail vn-gallery">
      <header class="vn-lib-detail-head"><button class="btn small" onclick="VNLibrary.back()">← ${templateView ? "模板库" : "组件库"}</button>
        <div class="vn-lib-detail-title">${title}${destinations ? `<span class="vn-lib-title-divider" aria-hidden="true">|</span><small>${esc(destinations)}</small>` : ""}</div>
        <div class="vn-lib-detail-actions">${actions}</div>
      </header>
      <div class="vn-lib-detail-body${templateView ? "" : " vn-lib-component-detail"}">
        ${templateView ? "" : sampleNavigation(members)}
        <section class="vn-lib-preview">
          <div class="vn-lib-preview-label"><span class="vn-lib-preview-name">${templateView ? (hasBuilds ? "静态预览" : "实际成品预览") : esc(exampleTitle(t))}</span>${play}${download}${controls}</div>
          <div class="tpl-preview-scroll${templateView ? "" : " vn-sample-stream"}" id="tplInlinePreview">${preview}</div>
        </section>
        <div class="vn-lib-resize" role="separator" tabindex="0" aria-orientation="vertical" aria-label="调整预览与详情宽度" aria-controls="vnLibraryInspector" aria-valuemin="230" title="拖动调整宽度，双击恢复"></div>
        <aside class="vn-lib-inspector" id="vnLibraryInspector">${editing ? `<label class="vn-lib-description">用途说明<input aria-label="用途说明" value="${esc(t.desc || "")}" oninput="tplDraft.desc=this.value"></label>${templateFacetEditor(t)}` : ""}
          <div class="vn-lib-tabs">${Object.entries(tabs).map(([key, label]) =>
            `<button data-inspector-tab="${key}" class="${lib.tab === key ? "active" : ""}" onclick="VNLibrary.tab('${key}')">${label}</button>`).join("")}</div>
          <div class="vn-lib-read">${inspector(lib.tab)}</div>${templateView && !editing ? relatedStudies(t) : ""}
        </aside>
      </div></section>`;
    const panel = $(".vn-lib-read"), body = $(".vn-lib-detail-body");
    if (play) window.VNSlideRehearsal(body.querySelector(".vn-try-deck"), t);
    body.querySelector(".vn-download-edition")?.addEventListener("click", () => {
      const detail = hasBuilds
        ? "在 PowerPoint 中进入放映模式。单击可逐步展示本页内容，也可以在“动画窗格”里调整对象和顺序。"
        : "保存当前预览的范稿。要继续在 VibeNotes 里创作，请选用「使用模板」。";
      vnDownload(`/api/templates/${encodeURIComponent(t.id)}/artifact?format=${f}`, t.name + "." + f, detail);
    });
    bindInspectorResize(body, lib.kind);
    async function showDeclaration() {
      const slot = panel.querySelector("[data-expression-example]");
      if (!slot) return;
      try {
        const manifest = await api("/api/expressions/" + encodeURIComponent(slot.dataset.expressionExample));
        if (!slot.isConnected) return;
        const source = manifest.exampleDeclaration;
        const snippet = source && ["```component", JSON.stringify(source, null, 2), "```"].join("\n");
        const formats = Object.entries(manifest.output).map(([k,v]) => k.toUpperCase() + " · " + v);
        slot.innerHTML = (snippet
          ? `<button class="btn">复制组件声明</button><pre>${esc(snippet)}</pre>`
          : '<p class="hint">这是复合样例。请保留其结构标记，按实际源码插入。</p>') +
          `<details><summary>调用参数与输出</summary><p>${esc(formats.join(" / "))}</p><pre>${esc(JSON.stringify(manifest.schema, null, 2))}</pre></details>`;
        if (snippet) slot.querySelector("button").onclick = () => copyText(snippet);
      } catch (error) {
        slot.textContent = "无法获取调用声明。" + error.message;
      }
    }
    function studio(){
      disposeStudio?.();
      disposeStudio=null;
      if(templateView||!window.VNStudy)return;
      const active=vn.componentById.get(p1Selected);
      if(!VNStudy.canTune(active))return;
      const slot=body.querySelector('[data-sample-section="'+active.id+'"] .vn-sample-slot');
      disposeStudio=VNStudy.attach(active,slot,panel,p1Format,lib.tab==="tune");
    }
    function paintInspector() {
      panel.innerHTML = inspector(lib.tab);
      panel.scrollTop = 0;
      studio();
      showDeclaration();
    }
    showDeclaration();
    showInspectorTab = (key) => {
      if (!panel.isConnected || !tabs[key] || lib.tab === key) return;
      lib.tab = key;
      paintInspector();
      body.querySelectorAll("[data-inspector-tab]").forEach((button) =>
        button.classList.toggle("active", button.dataset.inspectorTab === key));
    };
    if (templateView) {
      if (!editing) mountArtifacts($("#tplInlinePreview"));
    } else {
      sampleStream = mountSampleStream(members, () => {
        $(".vn-lib-preview-name").textContent = exampleTitle(vn.componentById.get(p1Selected));
        $("[data-insert-example]").textContent = p1Format === "html" ? "创建交互文档" : "插入文档";
        paintInspector();
      });
      sampleStream.jump(p1Selected);
      studio();
    }
  }
  window.VNLibrary = {
    restore(kind, facet, id) {
      if (!["templates", "components"].includes(kind)) return false;
      setLibrary(kind);
      state.view = kind;
      const tpl = kind === "templates";
      if(tpl)gallery.restore(facet,new URLSearchParams(location.search));
      else if (Object.hasOwn(componentFacets, facet)) lib.componentFacet=facet;
      const collection = tpl ? gallery.all() : families();
      const entry = id && collection.find(item => item.id === id || (item.code || item.foundation?.code) === id)
        || (!tpl && collection.flatMap(item => item.variants || []).find(member => member.id === id));
      if (entry) this.open(entry.id);
      else render();
      return true;
    },
    category(id) {
      const gallery = $(".vn-library:not(.vn-lib-detail)");
      const section = gallery?.querySelector(`[data-section="${CSS.escape(id)}"]`);
      if (!gallery || id !== "all" && !section) return;
      lib.category = id;
      gallery.querySelectorAll("[data-category]").forEach((button) => {
        const selected = button.dataset.category === id;
        button.classList.toggle("active", selected);
        if (selected) button.setAttribute("aria-current", "location");
        else button.removeAttribute("aria-current");
      });
      if (section) scrollToBlock(gallery, section, 12);
      else gallery.scrollTop = 0;
      lib.galleryTop = gallery.scrollTop;
    },
    facet(field) {
      if (lib.kind!=="components" || !Object.hasOwn(componentFacets,field)) return;
      lib.componentFacet=field;
      lib.query="";
      lib.category = "all";
      lib.galleryTop = 0;
      grid();
    },
    search(q) {
      lib.query = q;
      lib.category = "all";
      lib.galleryTop = 0;
      stop();
      const groups = sections();
      const results = $("#vnLibraryResults");
      const updated = document.createElement("template");
      updated.innerHTML = cards(groups);
      // A search may pick a different variant of the same family. Keep only
      // the covers whose actual member and source both survived the filter.
      const covers = new Map(
        [...results.querySelectorAll(".vn-lib-image")].map((button) =>
          [button.dataset.key, button.querySelector("img")]),
      );
      for (const button of updated.content.querySelectorAll(".vn-lib-image")) {
        const saved = covers.get(button.dataset.key);
        const image = button.querySelector("img");
        if (saved?.dataset.ready && saved.getAttribute("src") === image.getAttribute("src"))
          image.replaceWith(saved);
      }
      results.replaceChildren(updated.content);
      $(".vn-lib-rail").outerHTML = rail(groups);
      $(".vn-library").scrollTop = 0;
    },
    advanced() {
      if(coreMode()||creativeMode())this.facet("catalog");
      if (lib.query) {
        $(".vn-lib-toolbar input").value = "";
        this.search("");
      }
      this.category("advanced");
    },
    zoom(step) {
      if (sampleStream) return sampleStream.zoom(step);
      const host = $("#tplInlinePreview .vn-artifact");
      if (host) changeLibraryPreviewZoom(host, step);
    },
    tab(k) {
      showInspectorTab?.(k);
    },
    componentFormat(format) {
      const family = vn.familyByComponent.get(p1Selected);
      if (!sampleStream || !family?.formats.includes(format) || lib.format === format && p1Format === format) return;
      lib.format = format;
      for (const button of document.querySelectorAll("[data-format-choice]")) {
        const selected = button.dataset.formatChoice === format;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", selected);
      }
      sampleStream.updateFormat();
    },
    variant(id) {
      sampleStream?.jump(id);
    },
    open(id) {
      lib.kind === "templates" ? previewTemplate(id) : p1ShowComp(id);
    },
    back() {
      if (tplEditing && !confirm("放弃未保存的模板修改？")) return;
      tplEditing = false;
      tplDraft = null;
      vnGalleryDetail = false;
      p1Selected = null;
      grid();
    },
    draftFacet(field,value){
      tplDraft[field]=value;
      if(field==="visualStyle"){
        const type=document.querySelector('select[aria-label="模板格式"]');
        if(type) type.disabled=value==="posters" || value==="pptx";
        const uses=vn.libraryTaxonomy.purposesByStyle[value];
        if(!uses.includes(tplDraft.purpose))tplDraft.purpose=uses[0];
        const target=document.querySelector('.vn-lib-description select[aria-label="使用场景"]');
        target.replaceChildren(...uses.map(key=>new Option(facetLabels("purpose")[key],key)));
        target.value=tplDraft.purpose;
      }
    },
    editType(f) {
      tplDraft.type = f;
      tplDraft.presentation =
        f === "html" ? "dashboard" : f === "pptx" ? "ppt" : "pdf";
      tplDraft.renderConfig = {};
      tplDraft.renderJSON = "";
      detail();
    },
    use(id) {
      if (!projects.length) {
        modal(
          "使用模板创建项目",
          '<div class="field"><label>项目名称</label><input id="vnTemplateProjectName" placeholder="为新项目命名"></div>',
          `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(()=>VNLibrary.createProject('${id}'))">创建并继续</button>`,
        );
        return;
      }
      openNew(state.project || projects[0]?.id, id);
    },
    async createProject(id) {
      const p = await api("/api/projects", {
        method: "POST",
        body: { name: $("#vnTemplateProjectName").value },
      });
      acceptProject(p);
      state.project = p.id;
      state.expanded.add(p.id);
      closeModal();
      VNLibrary.use(id);
    },
  };
  function setLibrary(kind) {
    if (lib.kind !== kind) {
      lib.kind = kind;
      lib.category = "all";
      lib.query = "";
      lib.galleryTop = 0;
    }
  }
  function rememberGallery(kind) {
    if (lib.kind !== kind) return setLibrary(kind);
    const gallery = $(".vn-library:not(.vn-lib-detail)");
    if (gallery) lib.galleryTop = gallery.scrollTop;
  }
  renderTemplateWorkspace = function () {
    setLibrary("templates");
    if (vnGalleryDetail || tplEditing) detail();
    else grid();
  };
  p1RenderComponents = function () {
    setLibrary("components");
    if (p1Selected) detail();
    else grid();
  };
  previewTemplate = function (id) {
    rememberGallery("templates");
    const selected = libraryTemplate(id);
    if (selected) gallery.reveal(selected);
    tplSelected = id;
    tplEditing = false;
    tplDraft = null;
    vnGalleryDetail = true;
    lib.tab = "formatRules";
    state.view = "templates";
    closeModal();
    render();
  };
  p1ShowComp = function (id) {
    const c = vn.componentById.get(id);
    if (!c) return;
    rememberGallery("components");
    if(!c.foundation&&(coreMode()||creativeMode()))lib.componentFacet="catalog";
    if(c.foundation&&!(creativeMode()&&c.collection))lib.componentFacet="foundation";
    p1Selected = id;
    lib.format = p1Format = c.group === "advanced" && c.formats.includes("html") ? "html" : c.formats[0];
    lib.tab = c.collection && window.VNStudy?.canTune(c) ? "tune" : "overview";
    state.view = "components";
    render();
  };
  vnBack = () => VNLibrary.back();
  tplSetTab = (k) => VNLibrary.tab(k);
  editTemplate = function (id) {
    rememberGallery("templates");
    const original = id ? libraryTemplate(id) : null;
    tplDraft = original
      ? { ...structuredClone(original), copySourceId: original.id }
      : {
          ...gallery.draft(),
          id: "",
          name: "",
          desc: "",
          starterBody: "# 文档标题\n\n",
          body: "# 文档标题\n\n填写有据可查的正文，并给出出处。",
          rules: "在正文中区分实测、复算和示意。\n\n## 样例依据\n\n请填写资料名称、出处与核验日期。",
          formatRules: "保持清晰的层级和留白。",
          renderConfig: {},
        };
    if (original?.builtin) {
      tplDraft.id = "";
      tplDraft.builtin = false;
      tplDraft.name += " 副本";
    }
    tplEditing = true;
    vnGalleryDetail = true;
    state.view = "templates";
    lib.tab = "formatRules";
    render();
  };
  vnCloneTemplate = function (id) {
    editTemplate(id);
    if (tplDraft.id) {
      tplDraft.id = "";
      tplDraft.name += " 副本";
    }
    tplDraft.builtin = false;
    detail();
  };
  const oldSidebar = renderSidebar;
  renderSidebar = function () {
    oldSidebar();
    const componentCount = $(
      "#sidebar button[onclick=\"go('components')\"] .num",
    );
    if (componentCount)
      componentCount.textContent = vn.foundation.length || vn.componentFamilies.length;
    const entry = [...$("#sidebar").querySelectorAll(".navrow")].find((el) =>
      el.getAttribute("onclick")?.includes("go('templates')"),
    );
    if (entry) {
      const num = entry.querySelector(".num") || document.createElement("span");
      num.className = "num";
      num.textContent=gallery.all().length;
      num.title=`内置模板 ${gallery.all().filter(t=>t.builtin).length} · 我的模板 ${gallery.all().filter(t=>!t.builtin).length}`;
      if (!num.isConnected) entry.append(num);
    }
  };
  const shellRender = render;
  const baseNavigate = navigate;
  navigate = function (fn) {
    if (
      state.view === "templates" &&
      tplEditing &&
      !confirm("离开会放弃未保存的模板修改，是否继续？")
    )
      return;
    baseNavigate(fn);
  };
  render = function () {
    stop();
    if (state.view !== "components" && sampleStream) {
      disposeStudio?.();
      disposeStudio=null;
      sampleStream.dispose();
      sampleStream = null;
    }
    shellRender();
  };
})();
