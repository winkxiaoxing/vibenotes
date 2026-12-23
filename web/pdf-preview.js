/* Visible PDF surfaces and text layers. A pane owns its own viewport and jobs. */
const pdfHighlights = new Map();
function paintPDFHighlight(host, range) {
  if (range) pdfHighlights.set(host, range);
  else pdfHighlights.delete(host);
  if (!CSS.highlights) return;
  if (pdfHighlights.size)
    CSS.highlights.set("vn-preview-selection", new Highlight(...pdfHighlights.values()));
  else CSS.highlights.delete("vn-preview-selection");
}

function showPDFPagination(host) {
  const controls = host.vnPageControls;
  if (!controls) return;
  const slot = host.closest(".vn-actual")?.querySelector(".vn-page-slot") ||
    host.closest(".vn-lib-preview")?.querySelector(".vn-page-slot");
  if (host.dataset.sample && host.dataset.sample !== p1Selected) return;
  if (slot) slot.replaceChildren(controls);
  else host.prepend(controls);
}

function pdfFragment(header, viewport) {
  const bounds = header?.split(",").map(Number);
  if (bounds?.length !== 4 || !bounds.every(Number.isFinite)) return null;
  const density = 900 / Math.max(viewport.width, viewport.height);
  const [x, y, width, height] = bounds.map((n) => n / density);
  if (x < 0 || y < 0 || x >= viewport.width || y >= viewport.height || width < 1 || height < 1 ||
      x + width > viewport.width + 2 || y + height > viewport.height + 2) return null;
  return { x, y, width: Math.min(width, viewport.width - x), height: Math.min(height, viewport.height - y) };
}

// Reuse only fully loaded, immutable documents on short back/forward trips.
// A mounted pane always owns its own task, observers, text and canvas layers.
const idlePDFs = new Map();
// One reusable parser per workspace. PDF.js isolates each loading task by
// document ID. Extra editor panes may still parse large documents in parallel.
let previewWorker;
const closingPDFs = new Set();
function sharedPDFWorker(pdfjs) {
  if (!previewWorker || previewWorker.destroyed) {
    const worker = previewWorker = new pdfjs.PDFWorker();
    worker.promise.catch(() => {
      if (previewWorker === worker) previewWorker = null;
    });
  }
  return previewWorker;
}
function destroyPDFTask(task) {
  const closing = task.destroy().catch(() => {});
  closingPDFs.add(closing);
  closing.then(() => closingPDFs.delete(closing));
}
function discardPDFWorkspace() {
  for (const url of idlePDFs.keys()) dropIdlePDF(url);
  const worker = previewWorker;
  previewWorker = null;
  // Let PDF.js terminate the task channels before releasing their shared port.
  if (worker) Promise.allSettled([...closingPDFs, worker.promise]).then(() => worker.destroy());
}
function dropIdlePDF(url) {
  const entry = idlePDFs.get(url);
  if (!entry) return;
  idlePDFs.delete(url);
  clearTimeout(entry.timer);
  destroyPDFTask(entry.task);
}
function releasePDF(host, task) {
  task.vnCleanup?.();
  delete task.vnCleanup;
  const url = host.dataset.url;
  const bytes = Number(host.dataset.size);
  const immutable = host.dataset.eid || /[?&]v=[a-f0-9]{64}(&|$)/.test(url);
  if (!immutable || !task.vnPainted || !bytes || bytes > 32 * 1024 * 1024) {
    destroyPDFTask(task);
    return;
  }
  dropIdlePDF(url);
  const timer = setTimeout(() => dropIdlePDF(url), 20000);
  idlePDFs.set(url, { task, timer, bytes });
  let total = [...idlePDFs.values()].reduce((sum, entry) => sum + entry.bytes, 0);
  while (idlePDFs.size > 4 || total > 32 * 1024 * 1024) {
    const [key, entry] = idlePDFs.entries().next().value;
    total -= entry.bytes;
    dropIdlePDF(key);
  }
}

async function drawPDF(host, url, { mode = "all", page = 0, signal } = {}) {
  if (!url) {
    host.innerHTML = '<p class="vn-render-empty">缺少 LibreOffice 转换预览，可下载原生 PPTX。请检查设置中的依赖状态。</p>';
    return;
  }
  host.innerHTML = '<span class="hint">读取实际 PDF…</span>';
  const inline = Boolean(host.dataset.sample);
  // Single-page snippets also need the server's X-VibeNotes-Crop header.
  const large = !inline && Number(host.dataset.size) >= 2 * 1024 * 1024;
  const idle = idlePDFs.get(url);
  let task, pdfjs;
  if (idle) {
    idlePDFs.delete(url);
    clearTimeout(idle.timer);
    task = idle.task;
    pdfjs = pdfModule;
  } else {
    const [module, data] = await Promise.all([pdfJS(), large ? null : vnReadPDF(url, signal)]);
    if (signal?.aborted || !host.isConnected) return;
    pdfjs = module;
    task = pdfjs.getDocument({
      ...(data ? { data: data.bytes } : {
        url, rangeChunkSize: 256 * 1024, disableStream: true, disableAutoFetch: true,
      }),
      worker: inline || !vn.pdfTasks?.size ? sharedPDFWorker(pdfjs) : undefined,
      cMapUrl: "/vendor/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/vendor/standard_fonts/",
    });
    task.vnCrop = data?.crop;
  }
  (vn.pdfTasks ??= new Map()).set(host, task);
  const doc = await task.promise;
  if (!host.isConnected || signal?.aborted) return;
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  if (!host.isConnected || signal?.aborted) return;
  const fragment = inline && doc.numPages === 1 ? pdfFragment(task.vnCrop, first) : null;

  const controller = new AbortController(), lifecycle = controller.signal;
  const controls = document.createElement("div"), pages = document.createElement("div");
  controls.className = "vn-page-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "成品翻页");
  pages.className = "vn-pdf-pages";
  const previous = pdfButton("←", "实际文件上一页"),
    next = pdfButton("→", "实际文件下一页"),
    toggle = document.createElement("button"),
    input = document.createElement("input");
  toggle.type = "button";
  toggle.title = "切换逐页与连续阅读";
  input.type = "number";
  input.min = "1";
  input.max = String(doc.numPages);
  input.setAttribute("aria-label", "实际页码");
  const total = document.createElement("span");
  total.textContent = " / " + doc.numPages;
  controls.append(previous, input, total, next);
  if (!inline) controls.append(toggle);
  host.replaceChildren(pages);
  host.vnPageControls = controls;
  showPDFPagination(host);
  const scrollport = host.closest(".preview-content,.tpl-preview-scroll") || host;
  const boundedPage = (index) => Math.min(doc.numPages, Math.max(1, Number.isFinite(index) ? Math.trunc(index) : 1));
  let single = inline || mode === "single", current = boundedPage(page + 1),
    scale = 0, redrawTimer = 0, selectionTimer = 0, selectionId = 0, pumpFrame = 0,
    readingFrame = 0, readingTimer = 0;
  let drawing = null, pinned = null, animationByPage = new Map();
  const rows = new Map(), textPages = new Map();
  const near = new Set();
  const viewFactor = () => Math.min(devicePixelRatio || 1, 2);
  const gone = () => !host.isConnected || lifecycle.aborted;
  const textFor = (row) => row.textContent ??= row.page.getTextContent();
  function pageText(number) {
    let promise = textPages.get(number);
    if (!promise) {
      const row = rows.get(number);
      const contents = row?.page ? textFor(row) : doc.getPage(number).then((p) => p.getTextContent());
      promise = Promise.all([vnTextLocator(), contents]).then(([locator, content]) =>
        locator.index(content.items.map((item) => item.str || "").join("")));
      textPages.set(number, promise);
      if (textPages.size > 48) textPages.delete(textPages.keys().next().value);
    }
    return promise;
  }
  function sizeRow(row) {
    const { width, height } = fragment || row.base;
    row.sheet.style.width = width * scale + "px";
    row.sheet.style.height = height * scale + "px";
    if (row.textShell) row.textShell.style.transform = textTransform();
    if (row.motionSpace) {
      row.motionSpace.style.width = row.base.width * scale + "px";
      row.motionSpace.style.height = row.base.height * scale + "px";
      row.motionSpace.style.left = -fragment.x * scale + "px";
      row.motionSpace.style.top = -fragment.y * scale + "px";
    }
  }
  function textTransform() {
    const position = fragment ? `translate(${-fragment.x * scale}px, ${-fragment.y * scale}px) ` : "";
    return position + `scale(${scale})`;
  }
  function rowFor(number) {
    if (rows.has(number)) return rows.get(number);
    const sheet = document.createElement("div");
    sheet.className = "vn-pdf-sheet";
    sheet.dataset.page = String(number);
    if (fragment) sheet.dataset.fragment = "true";
    const row = { number, sheet, base: first, touched: 0 };
    rows.set(number, row);
    sizeRow(row);
    return row;
  }
  function remember(defer = false) {
    host.dataset.mode = single ? "single" : "all";
    host.dataset.page = String(current - 1);
    input.value = current;
    previous.disabled = current === 1;
    next.disabled = current === doc.numPages;
    toggle.textContent = single ? "全量" : "逐页";
    const group = groups[Number(host.closest(".doc-group")?.dataset.group)];
    if (!group?.active) return;
    group.previewOptions ??= {};
    group.previewOptions[group.active] = { mode: host.dataset.mode, page: current - 1 };
    clearTimeout(readingTimer);
    if (defer) readingTimer = setTimeout(saveUISession, 160);
    else saveUISession();
  }
  function trackReading() {
    if (single || readingFrame) return;
    readingFrame = requestAnimationFrame(() => {
      readingFrame = 0;
      if (single || gone()) return;
      const bounds = scrollport.getBoundingClientRect();
      const line = bounds.top + Math.min(110, bounds.height * .25);
      const row = [...near].find(({ sheet }) => {
        const rect = sheet.getBoundingClientRect();
        return rect.top <= line && rect.bottom > line;
      });
      if (row && row.number !== current) {
        current = row.number;
        remember(true);
      }
    });
  }
  function distance(row, box = scrollport.getBoundingClientRect()) {
    const rect = row.sheet.getBoundingClientRect();
    if (!row.sheet.isConnected || !rect.height) return Infinity;
    return Math.max(0, rect.top - box.bottom, box.top - rect.bottom);
  }
  function keepNearby() {
    const keep = [...rows.values()].filter((row) => row.canvas || row.textShell);
    const spare = keep.filter((row) => !near.has(row) && row !== pinned)
      .sort((a, b) => b.touched - a.touched);
    let pixels = keep.reduce((sum, row) => sum + (row.canvas?.width * row.canvas?.height || 0), 0);
    while (spare.length && (keep.length > 7 || pixels > 21e6)) {
      const row = spare.pop();
      keep.splice(keep.indexOf(row), 1);
      pixels -= row.canvas?.width * row.canvas?.height || 0;
      release(row);
    }
  }
  function release(row) {
    row.render?.cancel();
    row.textLayer?.cancel();
    row.motionCleanup?.();
    if (pdfHighlights.has(host) && row.sheet.contains(pdfHighlights.get(host).startContainer))
      paintPDFHighlight(host, null);
    if (row.canvas) row.canvas.width = row.canvas.height = 0;
    row.sheet.replaceChildren();
    for (const key of ["canvas", "pixels", "textShell", "textLayer", "textDOM", "textReady", "motionCleanup", "motionSpace", "textContent"])
      delete row[key];
  }
  function populate(target) {
    for (const el of [...pages.children]) {
      if (target && +el.dataset.page === target) continue;
      observer.unobserve(el);
      el.remove();
      near.delete(rows.get(+el.dataset.page));
    }
    const add = target ? [rowFor(target)] : Array.from({ length: doc.numPages }, (_, i) => rowFor(i + 1));
    for (let i = 0; i < add.length; i++) {
      const row = add[i];
      if (pages.children[i] !== row.sheet) pages.insertBefore(row.sheet, pages.children[i] || null);
      observer.observe(row.sheet);
    }
    if (drawing && !drawing.sheet.isConnected) drawing.render?.cancel();
    keepNearby();
  }
  function schedule() {
    if (!pumpFrame && !gone()) pumpFrame = requestAnimationFrame(pump);
  }
  function dimensions(row) {
    const { width, height } = fragment || row.base;
    const area = width * height * scale * scale;
    const ratio = Math.min(viewFactor(), Math.sqrt(5e6 / area));
    return [Math.ceil(width * scale * ratio), Math.ceil(height * scale * ratio), ratio];
  }
  function fit(initial = false) {
    if (gone() || !host.clientWidth) return;
    const occupied = (controls.parentElement === host ? controls.offsetHeight : 0) +
      (host.closest(".vn-actual")?.firstElementChild?.offsetHeight || 0) + 52;
    const width = Math.max(24, host.clientWidth - 4) / (fragment || first).width,
      height = Math.max(80, scrollport.clientHeight - occupied) / first.height,
      fitScale = inline ? Math.min(width, 1.28) : host.dataset.format === "pptx" ? Math.min(width, height) : width;
    const nextScale = fitScale * ((Number(host.dataset.zoom) || 100) / 100);
    if (Math.abs(nextScale - scale) <= .0001) return;
    const anchor = !single && scrollport.scrollTop > 0 ? [...near]
      .filter((row) => row.sheet.getBoundingClientRect().bottom > scrollport.getBoundingClientRect().top)
      .sort((a, b) => a.number - b.number)[0] : null;
    const offset = anchor?.sheet.getBoundingClientRect().top;
    const oldScale = scale;
    scale = nextScale;
    for (const row of rows.values()) sizeRow(row);
    if (anchor && oldScale) {
      const bottomOffset = (offset - scrollport.getBoundingClientRect().top) * scale / oldScale;
      scrollport.scrollTop += anchor.sheet.getBoundingClientRect().top - scrollport.getBoundingClientRect().top - bottomOffset;
    }
    clearTimeout(redrawTimer);
    if (initial) schedule();
    else redrawTimer = setTimeout(() => {
      redrawTimer = 0;
      drawing?.render?.cancel();
      schedule();
    }, 110);
  }
  function selectPage(number, nextMode = true) {
    const newPage = boundedPage(number);
    if (single !== nextMode || nextMode && current !== newPage) {
      single = nextMode;
      populate(single ? newPage : null);
    }
    current = newPage;
    if (single) {
      if (!inline) scrollport.scrollTop = 0;
    } else {
      const row = rowFor(current);
      const offset = row.sheet.getBoundingClientRect().top - scrollport.getBoundingClientRect().top;
      scrollport.scrollTop += offset - 10;
    }
    remember();
    schedule();
  }
  const observer = new IntersectionObserver((entries) => {
    if (gone()) return;
    for (const entry of entries) {
      const row = rows.get(+entry.target.dataset.page);
      if (entry.isIntersecting && row.sheet.isConnected) near.add(row);
      else near.delete(row);
    }
    if (drawing && !near.has(drawing) && drawing !== pinned && distance(drawing) > 280)
      drawing.render?.cancel();
    keepNearby();
    trackReading();
    schedule();
  }, { root: scrollport, rootMargin: "180px" });
  scrollport.addEventListener("scroll", trackReading, { passive: true, signal: lifecycle });
  const resized = new ResizeObserver(() => fit());
  resized.observe(host);
  if (scrollport !== host) resized.observe(scrollport);

  async function loadRow(row) {
    row.page ??= await doc.getPage(row.number);
    if (gone() || !row.sheet.isConnected) return false;
    const base = row.page.getViewport({ scale: 1 });
    if (row.base.width !== base.width || row.base.height !== base.height) {
      row.base = base;
      sizeRow(row);
    } else row.base = base;
    return true;
  }
  async function textLayer(row) {
    if (row.textReady) return row.textReady;
    row.textReady = (async () => {
      const [content, locator] = await Promise.all([textFor(row), vnTextLocator()]);
      if (gone() || !row.sheet.isConnected) return;
      const shell = document.createElement("div"), layer = document.createElement("div");
      shell.className = "vn-pdf-text-scale";
      layer.className = "vn-pdf-text-layer";
      layer.style.setProperty("--total-scale-factor", row.base.userUnit || 1);
      layer.title = host.dataset.eid ? "拖选文字同步到源码，双击定位" : "选择 PDF 文字";
      shell.style.transform = textTransform();
      shell.append(layer);
      row.sheet.append(shell);
      row.textShell = shell;
      const renderer = row.textLayer = new pdfjs.TextLayer({ textContentSource: content, container: layer, viewport: row.base });
      await renderer.render();
      if (shell.isConnected) {
        row.textDOM = locator.domIndex(renderer.textDivs.map((span) => span.firstChild));
        layer.dataset.ready = "true";
      }
    })().catch((error) => {
      if (!gone() && error.name !== "AbortException") console.warn("PDF 文字层：", error.message);
    });
    return row.textReady;
  }
  async function paint(row) {
    if (!await loadRow(row) || gone()) return;
    const [width, height, ratio] = dimensions(row);
    const pixels = width + ":" + height;
    row.touched = performance.now();
    if (row.pixels === pixels) return;
    const canvas = document.createElement("canvas");
    canvas.className = "vn-pdf-page";
    canvas.width = width;
    canvas.height = height;
    canvas.dataset.page = String(row.number);
    canvas.setAttribute("aria-label", "实际 PDF 第 " + row.number + " 页");
    const viewport = row.page.getViewport({ scale });
    const x = fragment ? -fragment.x * scale * ratio : 0;
    const y = fragment ? -fragment.y * scale * ratio : 0;
    row.render = row.page.render({ canvas, viewport, transform: [ratio, 0, 0, ratio, x, y] });
    try {
      await row.render.promise;
      if (gone() || !row.sheet.isConnected) return;
      canvas.dataset.ready = "true";
      task.vnPainted = true;
      row.cover?.remove();
      row.cover = null;
      if (row.canvas) {
        row.canvas.replaceWith(canvas);
        row.canvas.width = row.canvas.height = 0;
      } else row.sheet.prepend(canvas);
      row.canvas = canvas;
      row.pixels = pixels;
      mountMotion(row);
      void textLayer(row);
    } finally { row.render = null; }
  }
  function pump() {
    pumpFrame = 0;
    if (gone() || drawing || redrawTimer || !scale || !host.clientWidth) return;
    const box = scrollport.getBoundingClientRect();
    if (pinned?.sheet.isConnected) near.add(pinned);
    // Before the observer's first callback, open the page already in view
    // (which can be a restored later page), never an unconditional page one.
    if (!near.size && box.height) {
      const firstVisible = [...rows.values()].find((row) => distance(row, box) === 0);
      if (firstVisible) near.add(firstVisible);
    }
    const dirty = [...near].filter((row) => !row.failed && row.sheet.isConnected &&
      row.pixels !== dimensions(row).slice(0, 2).join(":"));
    dirty.sort((a, b) => (b === pinned) - (a === pinned) || distance(a, box) - distance(b, box));
    if (!dirty.length) return;
    const row = drawing = dirty[0];
    paint(row).catch((error) => {
      if (gone() || error.name === "RenderingCancelledException") return;
      row.failed = true;
      near.delete(row);
      reportError(error);
    }).finally(() => {
      drawing = null;
      keepNearby();
      schedule();
    });
  }
  function mountMotion(row) {
    if (!row.canvas || row.motionCleanup || !animationByPage.has(row.number)) return;
    if (fragment) {
      row.motionSpace = document.createElement("div");
      row.motionSpace.className = "vn-pdf-motion-space";
      row.sheet.append(row.motionSpace);
      sizeRow(row);
    }
    row.motionCleanup = mountPDFPageMotion(host, row.motionSpace || row.sheet, animationByPage.get(row.number));
  }
  async function forward(query) {
    const request = ++selectionId;
    pinned = null;
    paintPDFHighlight(host, null);
    if (!query) return;
    const locator = await vnTextLocator();
    const box = scrollport.getBoundingClientRect();
    const local = [...near].sort((a, b) => distance(a, box) - distance(b, box)).map((row) => row.number);
    const numbers = new Set([...local, current]);
    for (let d = 1; d < doc.numPages; d++) {
      if (current + d <= doc.numPages) numbers.add(current + d);
      if (current - d >= 1) numbers.add(current - d);
    }
    let best = null, tied = false;
    for (const number of numbers) {
      if (gone() || request !== selectionId) return;
      const found = locator.match(await pageText(number), query);
      if (!found) continue;
      if (!best || found.score > best.score) {
        best = { ...found, number };
        tied = found.tied;
      } else if (found.score === best.score) tied = true;
      if (!tied && found.score >= 24 && found.score >= Math.min(40, query.before.length + query.after.length)) break;
    }
    if (!best || tied || query.text.length === 1 && best.score < 5 || gone() || request !== selectionId) return;
    if (single && current !== best.number) selectPage(best.number);
    pinned = rowFor(best.number);
    const row = pinned;
    try {
      if (!await loadRow(row)) return;
      await textLayer(row);
      if (gone() || request !== selectionId || !row.textDOM) return;
      const found = locator.match(row.textDOM, query);
      if (!found || found.tied) return;
      const range = locator.domRange(row.textDOM, found.from, found.to);
      if (!range) return;
      paintPDFHighlight(host, range);
      const rect = range.getBoundingClientRect(), port = scrollport.getBoundingClientRect();
      if (rect.top < port.top + 16 || rect.bottom > port.bottom - 16)
        scrollport.scrollTop += rect.top - port.top - port.height * .35;
      schedule();
    } finally { if (pinned === row) pinned = null; }
  }
  function back(openEditor = false) {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const scope = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest(".vn-pdf-text-layer");
    const startLayer = scope(range.startContainer), endLayer = scope(range.endContainer);
    if (!startLayer || !endLayer || !host.contains(startLayer) || !host.contains(endLayer)) return;
    paintPDFHighlight(host, null);
    ++selectionId;
    const row = rows.get(+startLayer.closest(".vn-pdf-sheet").dataset.page);
    void vnTextLocator().then((locator) => {
      if (gone() || !row?.textDOM) return;
      const anchor = locator.domAnchor(row.textDOM, range);
      if (anchor) return revealPreviewSelection(host, anchor, openEditor);
    });
  }
  if (host.dataset.eid) {
    document.addEventListener("selectionchange", () => {
      if (!host.contains(window.getSelection()?.anchorNode)) return;
      clearTimeout(selectionTimer);
      selectionTimer = setTimeout(back, 90);
    }, { signal: lifecycle });
    host.addEventListener("dblclick", (event) => {
      if (event.target.closest(".vn-pdf-text-layer")) {
        clearTimeout(selectionTimer);
        back(true);
      }
    }, { signal: lifecycle });
    host.vnSelectSource = (query) => forward(query).catch((error) => {
      if (!gone()) console.warn("PDF 选区定位：", error.message);
    });
  }
  task.vnCleanup = () => {
    controller.abort();
    controls.remove();
    observer.disconnect();
    resized.disconnect();
    clearTimeout(redrawTimer);
    clearTimeout(selectionTimer);
    clearTimeout(readingTimer);
    cancelAnimationFrame(pumpFrame);
    cancelAnimationFrame(readingFrame);
    paintPDFHighlight(host, null);
    for (const row of rows.values()) release(row);
  };
  previous.onclick = () => selectPage(current - 1);
  next.onclick = () => selectPage(current + 1);
  toggle.onclick = () => selectPage(current, !single);
  input.onchange = () => selectPage(Number(input.value));
  host.vnSetReading = (nextMode, page) => selectPage(page + 1, inline || nextMode === "single");
  host.vnApplyZoom = () => fit();

  fit(true);
  populate(single ? current : null);
  const lead = rows.get(1);
  if (lead && host.dataset.coverUrl) {
    const cover = lead.cover = document.createElement("img");
    cover.className = "vn-loading-cover";
    cover.alt = "";
    cover.src = host.dataset.coverUrl;
    lead.sheet.append(cover);
  }
  if (!single) scrollport.scrollTop = Number(host.dataset.scroll) || 0;
  remember();
  host.dataset.layoutReady = "true";
  schedule();
  if (host.vnSourceQuery) host.vnSelectSource(host.vnSourceQuery);
  void loadPDFMotion(doc).then((byPage) => {
    if (gone()) return;
    animationByPage = byPage;
    for (const row of rows.values()) mountMotion(row);
  }).catch((error) => { if (!gone()) console.warn("PDF 动画：", error.message); });
}

function pdfButton(label, name) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.setAttribute("aria-label", name);
  return button;
}

async function loadPDFMotion(doc) {
  const byPage = new Map(), attachments = await doc.getAttachments();
  const embedded = attachments instanceof Map
    ? attachments.get("vibenotes-motion.json") : attachments?.["vibenotes-motion.json"];
  const bytes = embedded && (embedded.content || await doc.getAttachmentContent("vibenotes-motion.json"));
  if (!bytes || bytes.length >= 300000) return byPage;
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (data.schema !== 1 || !Array.isArray(data.motion) || data.motion.length > 12) return byPage;
  await import("/vendor/motion.js");
  for (const m of data.motion) {
    if (![m.page,m.x,m.y,m.width,m.height,m.pageWidth,m.pageHeight].every(Number.isFinite) ||
        !Number.isInteger(m.page) || m.page < 1 || m.page > doc.numPages || m.x < 0 || m.y < 0 ||
        m.width <= 0 || m.height <= 0 || m.x + m.width > m.pageWidth + 2 || m.y + m.height > m.pageHeight + 2)
      continue;
    const list = byPage.get(m.page) || [];
    list.push({ ...m, spec: VibeNotesMotion.motionSpec(m.spec) });
    byPage.set(m.page, list);
  }
  return byPage;
}

function mountPDFPageMotion(host, sheet, animations) {
  const states = vn.motionStates ??= new Map();
  const session = (host.dataset.eid || host.dataset.url) + ":" + (host.closest(".doc-group")?.dataset.vnGroup || "library");
  if (!states.has(session)) {
    if (states.size >= 8) states.delete(states.keys().next().value);
    states.set(session, new Map());
  }
  const remembered = states.get(session);
  const cleanups = animations.map((motion) => {
    const layer = document.createElement("div"), view = document.createElement("div"), tools = document.createElement("div");
    layer.className = "vn-pdf-motion";
    layer.style.cssText = `left:${100 * motion.x / motion.pageWidth}%;top:${100 * motion.y / motion.pageHeight}%;width:${100 * motion.width / motion.pageWidth}%;height:${100 * motion.height / motion.pageHeight}%`;
    view.className = "vn-pdf-motion-view";
    tools.className = "vn-pdf-motion-tools";
    const play = document.createElement("button"),
      step = pdfButton("单步", "前进一帧"), reset = pdfButton("复位", "重置动画");
    play.type = "button";
    play.title = "播放或暂停组件动画";
    const slider = document.createElement("input");
    const scene = VibeNotesMotion.scenes.find((scene) => scene.id === motion.spec.style);
    const param = scene.parameter;
    const state = remembered.get(motion.id) || { time: 0, playing: false, parameter: motion.spec.parameters[param.key] };
    remembered.set(motion.id, state);
    slider.type = "range";
    slider.min = param.min;
    slider.max = param.max;
    slider.step = param.step;
    slider.value = state.parameter;
    slider.setAttribute("aria-label", param.label);
    tools.append(play, step, reset, slider);
    let seek, paint;
    const options = VibeNotesMotion.motionOptions(motion.spec);
    if (scene.visual) {
      paint = VibeNotesMotion.createStage(view, scene.id);
      seek = document.createElement("input");
      seek.type = "range";
      seek.min = 0;
      seek.max = motion.spec.duration;
      seek.step = ".02";
      seek.className = "vn-pdf-motion-progress";
      seek.setAttribute("aria-label", "动画时间轴");
      tools.append(seek);
    }
    layer.append(view, tools);
    sheet.append(layer);
    let raf = 0, last = 0, visible = false;
    const draw = () => {
      Object.assign(options, { [param.key]: state.parameter, ...state.view });
      if (paint) paint(state.time, options);
      else view.innerHTML = VibeNotesMotion.publicationFigure(motion.spec.style, state.time, options);
      if (seek) seek.value = state.time;
      play.textContent = state.playing ? "暂停" : "播放";
      layer.dataset.time = String(state.time);
    };
    const schedule = () => {
      if (!raf && state.playing && visible && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const tick = (stamp) => {
      raf = 0;
      if (!layer.isConnected || !state.playing || !visible || document.hidden) { last = 0; return; }
      if (last && stamp - last >= 1000 / motion.spec.fps) {
        state.time = (state.time + Math.min((stamp - last) / 1000, .25)) % motion.spec.duration;
        last = stamp;
        draw();
      } else if (!last) last = stamp;
      schedule();
    };
    play.onclick = () => {
      state.playing = !state.playing;
      if (state.playing && state.view) state.view.focus = undefined;
      last = 0;
      draw();
      schedule();
    };
    step.onclick = () => { state.playing = false; state.time = (state.time + 1 / motion.spec.fps) % motion.spec.duration; draw(); };
    reset.onclick = () => { state.time = 0; state.view = { focus: undefined, yaw: undefined, pitch: undefined }; draw(); };
    slider.oninput = () => { state.parameter = +slider.value; draw(); };
    if (seek) seek.oninput = () => { state.playing = false; state.time = +seek.value; draw(); };
    const unbind = VibeNotesMotion.bindStyleInteractions(view, scene.id, () => ({ ...state.view, time: state.time }), (changes) => {
      state.view = { ...state.view, ...changes };
      state.playing = false;
      draw();
    });
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; schedule(); });
    visibility.observe(layer);
    const resume = () => { last = 0; schedule(); };
    document.addEventListener("visibilitychange", resume);
    draw();
    return () => {
      cancelAnimationFrame(raf);
      unbind();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      layer.remove();
    };
  });
  return () => cleanups.forEach((dispose) => dispose());
}
