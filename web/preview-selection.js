let vnLocatorPromise;
const vnTextLocator = () => vnLocatorPromise ||= import("/text-locator.js").then((module) => module.createTextLocator());
const vnIndexedSources = new WeakMap();

function editorTextIndex(locator, entry) {
  const text = entry.view.state.doc;
  let index = vnIndexedSources.get(text);
  if (!index) {
    index = locator.index(text.toString(), entry.n.type === "html" ? "html" : "markdown");
    vnIndexedSources.set(text, index);
  }
  return index;
}

function queueSourceSelection(group, entry, selection) {
  clearTimeout(entry.syncTimer);
  const request = entry.syncRequest = (entry.syncRequest || 0) + 1;
  const host = group.querySelector(".vn-artifact");
  if (!host?.dataset.eid) return;
  const forward = (query) => {
    if (!host.isConnected || request !== entry.syncRequest) return;
    host.vnSourceQuery = query;
    host.vnSelectSource?.(query);
  };
  if (selection.empty) return forward(null);
  entry.syncTimer = setTimeout(async () => {
    const locator = await vnTextLocator();
    if (!host.isConnected || request !== entry.syncRequest) return;
    forward(locator.anchor(editorTextIndex(locator, entry), selection.from, selection.to));
  }, 85);
}

async function revealPreviewSelection(host, query, openEditor = false) {
  const group = host.closest(".doc-group"), entry = vn.editors.get(group);
  if (!entry || entry.tab !== "content") return;
  const locator = await vnTextLocator();
  if (!host.isConnected || vn.editors.get(group) !== entry || !locator.valid(query)) return;
  const found = locator.match(editorTextIndex(locator, entry), query);
  if (!found || found.tied || (query.text.length === 1 && found.score < 5)) return;
  clearTimeout(entry.syncTimer);
  entry.syncRequest = (entry.syncRequest || 0) + 1;
  if (openEditor && group.querySelector(".panes.only-preview")) setLayout(+group.dataset.group, "both");
  entry.mirroring = true;
  try { VNEditor.reveal(entry.view, found); }
  finally { entry.mirroring = false; }
}
