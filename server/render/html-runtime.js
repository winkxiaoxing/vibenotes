export function previewWheelRuntime() {
  if (window.parent === window || window.__vnPreviewWheel) return;
  window.__vnPreviewWheel = true;
  let enabled = false;
  window.addEventListener("message", (event) => {
    if (
      event.source === window.parent &&
      event.data?.type === "vibenotes-preview"
    )
      enabled = event.data.zoomControl === true;
  });
  window.addEventListener(
    "wheel",
    (event) => {
      if (!enabled || !(event.ctrlKey || event.metaKey) || !event.deltaY)
        return;
      event.preventDefault();
      window.parent.postMessage(
        {
          type: "vibenotes-preview-wheel",
          direction: -Math.sign(event.deltaY),
        },
        "*",
      );
    },
    { passive: false, capture: true },
  );
}

// Workspace only. The parent receives bounded excerpts from this frame and
// never executes requests or navigation originating in the artifact.
export function previewSelectionRuntime(createLocator) {
  if (window.parent === window || window.__vnPreviewSelection) return;
  window.__vnPreviewSelection = true;
  const locator = createLocator();
  const publish = (data) => window.parent.postMessage({ type: "vibenotes-text-selection", ...data }, "*");
  let enabled = false, timer = 0, selectedRange = null;
  const highlightName = "vn-source-selection";
  const style = document.createElement("style");
  style.textContent = "::highlight(vn-source-selection){background:#f4be56b0;color:#141414}";
  document.head.append(style);
  function visibleText() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (node) =>
      node.parentElement?.closest("script,style,template,svg,canvas,textarea,select,button,[aria-hidden=true],[id^=vn-document-]")
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
    const nodes = [];
    let size = 0;
    for (let node = walker.nextNode(); node && size < 1500000; node = walker.nextNode()) {
      nodes.push(node);
      size += node.length;
    }
    return locator.domIndex(nodes);
  }
  function share(open = false) {
    if (!enabled) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (range.toString().length > 16000) return;
    const data = visibleText();
    if (!data.positions.has(range.startContainer) || !data.positions.has(range.endContainer)) return;
    const query = locator.domAnchor(data, range);
    if (query) {
      CSS.highlights?.delete(highlightName);
      publish({ query, open });
    }
  }
  document.addEventListener("selectionchange", () => {
    if (!enabled) return;
    clearTimeout(timer);
    timer = setTimeout(share, 90);
  });
  document.addEventListener("dblclick", () => {
    clearTimeout(timer);
    requestAnimationFrame(() => share(true));
  });
  const show = () => {
    const target = selectedRange?.startContainer.parentElement;
    const rect = selectedRange?.getBoundingClientRect();
    if (target && rect?.height && (rect.top < 42 || rect.bottom > innerHeight - 14))
      target.scrollIntoView({ block: "center", inline: "nearest" });
  };
  window.addEventListener("message", ({ source, data }) => {
    if (source !== window.parent || data?.type !== "vibenotes-source-selection") return;
    enabled = true;
    if (data.reveal) { requestAnimationFrame(show); return; }
    CSS.highlights?.delete(highlightName);
    selectedRange = null;
    if (!locator.valid(data.query)) return;
    const index = visibleText(), found = locator.match(index, data.query);
    if (!found || found.tied || (data.query.text.length === 1 && found.score < 5)) return;
    selectedRange = locator.domRange(index, found.from, found.to);
    if (!selectedRange) return;
    CSS.highlights?.set(highlightName, new Highlight(selectedRange));
    const section = selectedRange.startContainer.parentElement.closest("[data-vn-page]");
    if (section?.hidden) publish({ page: [...document.querySelectorAll("[data-vn-page]")].indexOf(section) });
    else show();
  });
}

// Runs only inside an exported, sandboxed artifact. Messages cannot trigger workspace APIs.
export function readingRuntime(options) {
  let mode = options.mode,
    index = 0;
  const chrome = options.chrome,
    project = options.project,
    title = options.title;
  const pages = [...document.querySelectorAll("[data-vn-page]")];
  const visibility = document.createElement("style");
  visibility.textContent =
    "[data-vn-page][hidden],#vn-document-chrome[hidden],#vn-document-footer[hidden],#vn-document-header[hidden]{display:none!important}";
  document.head.append(visibility);
  const originalHidden = new Map(pages.map((e) => [e, e.hidden]));
  const bar = document.createElement("nav");
  bar.id = "vn-document-chrome";
  bar.style.cssText =
    "position:sticky;top:0;z-index:9999;display:flex;gap:14px;justify-content:center;align-items:center;padding:9px 18px;background:var(--bg,#fff);color:var(--ink,#263646);border-bottom:1px solid var(--rule,#dce1e8);font:12px sans-serif";
  const left = document.createElement("span"),
    controls = document.createElement("span"),
    right = document.createElement("span");
  bar.append(controls);
  document.body.prepend(bar);
  const footer = document.createElement("footer");
  footer.id = "vn-document-footer";
  footer.style.cssText =
    "display:flex;justify-content:space-between;gap:18px;padding:12px 18px;font:12px sans-serif;border-top:1px solid var(--rule,#dce1e8);color:var(--ink,#263646)";
  footer.append(left, right);
  document.body.append(footer);
  const header = document.createElement("div");
  header.id = "vn-document-header";
  header.style.cssText =
    "padding:9px 18px;display:flex;justify-content:space-between;font:12px sans-serif";
  if (chrome.header?.enabled) document.body.prepend(header);
  const label = (s) =>
    String(s || "").replace(
      /\{(project|title|page|pages)\}/g,
      (_, k) =>
        ({ project, title, page: index + 1, pages: pages.length || 1 })[k],
    );
  function tellParent() {
    if (window.parent !== window)
      window.parent.postMessage(
        { type: "vibenotes-reading-state", mode, page: index, scrollY },
        "*",
      );
  }
  function draw() {
    const show = index > 0 || chrome.showOnFirstPage !== false;
    controls.replaceChildren();
    if (mode === "pages" && pages.length) {
      pages.forEach((e, i) => (e.hidden = i !== index));
      bar.hidden = false;
      header.hidden = !show;
      footer.hidden = !show || !chrome.footer?.enabled;
      left.textContent =
        show && chrome.footer?.enabled ? label(chrome.footer.left) : "";
      right.textContent =
        show && chrome.footer?.enabled ? label(chrome.footer.right) : "";
      if (show)
        header.textContent =
          label(chrome.header?.left) + "　" + label(chrome.header?.right);
      for (const [text, step] of [
        ["←", -1],
        ["→", 1],
      ]) {
        const button = document.createElement("button");
        button.textContent = text;
        button.disabled = index + step < 0 || index + step >= pages.length;
        button.onclick = () => {
          index += step;
          draw();
          window.scrollTo(0, 0);
        };
        controls.append(button);
      }
      if (chrome.pageNumbers?.enabled && show) {
        const number = document.createElement("span");
        number.textContent = ` ${index + 1} / ${pages.length} `;
        controls.prepend(number);
      }
    } else {
      pages.forEach((e) => (e.hidden = originalHidden.get(e)));
      bar.hidden = !chrome.pageNumbers?.enabled;
      footer.hidden = !chrome.footer?.enabled;
      left.textContent = chrome.footer?.enabled
        ? label(chrome.footer.left)
        : "";
      right.textContent = chrome.footer?.enabled
        ? label(chrome.footer.right)
        : "";
      header.textContent =
        label(chrome.header?.left) + "　" + label(chrome.header?.right);
      if (chrome.pageNumbers?.enabled) {
        progress();
      }
    }
    tellParent();
  }
  function progress() {
    if (mode !== "scroll" || !chrome.pageNumbers?.enabled) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    controls.textContent =
      "阅读进度 " +
      (max > 0
        ? Math.max(0, Math.min(100, Math.round((scrollY / max) * 100)))
        : 100) +
      "%";
  }
  let pending = false;
  window.addEventListener(
    "scroll",
    () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        progress();
        tellParent();
      });
    },
    { passive: true },
  );
  window.addEventListener("resize", draw);
  window.addEventListener("message", (event) => {
    const d = event.data;
    if (event.source !== window.parent || !d || d.type !== "vibenotes-preview")
      return;
    if (!["scroll", "pages"].includes(d.mode)) return;
    mode = d.mode;
    if (Number.isInteger(d.page) && d.page >= 0 && d.page < pages.length)
      index = d.page;
    draw();
    if (Number.isFinite(d.scrollY) && d.scrollY >= 0)
      Promise.all([
        document.fonts.ready,
        Promise.resolve(window.__VIBENOTES_READY__),
      ])
        .then(() =>
          requestAnimationFrame(() =>
            window.scrollTo(
              0,
              Math.min(
                d.scrollY,
                document.documentElement.scrollHeight - innerHeight,
              ),
            ),
          ),
        )
        .catch(() => {});
  });
  document.querySelectorAll('[data-vn-page-nav] a[href^="#"]').forEach((a) =>
    a.addEventListener("click", (event) => {
      if (mode !== "pages") return;
      const next = pages.findIndex(
        (p) => p.id === a.hash.slice(1) || p.dataset.vnPage === a.hash.slice(1),
      );
      if (next >= 0) {
        event.preventDefault();
        index = next;
        draw();
        window.scrollTo(0, 0);
      }
    }),
  );
  draw();
}
