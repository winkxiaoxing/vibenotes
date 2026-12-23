/* Business adapter for the frozen V1 DOM, controls and interactions. */
const vn = {
  raw: new Map(),
  latest: new Map(),
  exports: {},
  selected: {},
  rendering: new Map(),
  saving: new Map(),
  bases: new Map(),
  editors: new Map(),
  editorStates: new Map(),
  scrolls: new Map(),
  caps: {},
  workspace: null,
  booted: false,
  polling: false,
  library: new Map(),
  componentFamilies: [],
  foundation: [],
  componentById: new Map(),
  familyByComponent: new Map(),
  changes: null,
};
const isVNote = n => n?.type === "html" && n.renderConfig?.syntax === "markdown";
const legacyTypeDef=typeDef;
typeDef = function(n){
  return isVNote(n)?{...legacyTypeDef(n),label:"交互知识文档",language:"Markdown",sourceExt:"md",displayExt:"vnote",preview:"VNOTE",path:"Markdown → VNOTE / HTML"}:legacyTypeDef(n);
};
const endpoint = (n) =>
  `/api/projects/${n.project || n.projectId}/notes/${n.id}`;
async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body instanceof ArrayBuffer || options.body instanceof Blob
        ? {}
        : { "Content-Type": "application/json" }),
      ...options.headers,
    },
    body:
      options.body &&
      !(options.body instanceof Blob) &&
      !(options.body instanceof ArrayBuffer) &&
      typeof options.body !== "string"
        ? JSON.stringify(options.body)
        : options.body,
  });
  const json = response.headers
    .get("content-type")
    ?.includes("application/json");
  const body = json ? await response.json() : await response.text();
  if (!response.ok) {
    const e = new Error(body.error?.message || "请求失败");
    Object.assign(e, body.error || {}, { status: response.status });
    throw e;
  }
  return body;
}
function guard(fn) {
  return Promise.resolve().then(fn).catch(reportError);
}
function reportError(e) {
  console.error(e);
  toast(e.message || String(e));
  if (e.code === "REVISION_CONFLICT" && e.noteId && isNoteDirty(e.noteId))
    modal(
      "版本冲突",
      `<p>外部修改已产生 r${e.details?.currentRevision}。你的草稿已保留。</p><p class="hint">请查看最新版本和草稿差异，合并后重新保存。</p>`,
      `<button class="btn" onclick="closeModal()">保留草稿</button><button class="btn primary" onclick="guard(()=>vnResolveConflict('${e.noteId}'))">查看并合并</button>`,
    );
  else if (
    e.details &&
    (e.details.diagnostics || e.details.fragments || e.details.errors)
  )
    modal(
      "校验与渲染诊断",
      `<div class="rule-card">${(e.details.diagnostics || [{ code: e.code, message: e.message, suggestion: e.details.suggestion }]).map((d) => `<p><strong>${esc(d.code || "")}</strong> ${d.line ? "· 第 " + d.line + " 行" : ""}<br>${esc(d.message)}${d.suggestion ? "<br>" + esc(d.suggestion) : ""}</p>`).join("")}<pre class="vn-diff">${esc((e.details.fragments || e.details.errors || []).join("\n"))}</pre></div>`,
      `<button class="btn" onclick="closeModal()">关闭</button>`,
      true,
    );
}
// Project generated settings separately from the editable guidance. Drafts
// and saves use guidance only, while the preview shows the effective contract.
function splitFormat(value) {
  const section = /^<!-- vn:effective -->\n([\s\S]*?)\n<!-- \/vn:effective -->\n{0,2}/.exec(value);
  return section ? {design:section[1],guidance:value.slice(section[0].length)} : {design:"",guidance:value};
}
// Keep the portable record intact in the editor, but show a readable page
// index in previews. A damaged or unknown version stays visible as text.
function formatGuidanceMarkup(value) {
  const record = /<!-- vn:layout-guide -->([\s\S]*?)<!-- \/vn:layout-guide -->/.exec(value);
  if (!record || record[1].length > 65536) return markdown(value);
  let map;
  try { map = JSON.parse(record[1]); } catch { return markdown(value); }
  if (map?.schema !== "vibenotes.layout/1" || !Array.isArray(map.pages) ||
      !map.pages.length || map.pages.length > 128 ||
      !map.pages.every(p => typeof p?.layout === "string" && typeof p.role === "string"))
    return markdown(value);
  const rows = map.pages.map((p, i) => {
    const info = [p.layout];
    if (p.images > 0 && Number.isInteger(p.images)) info.push(`${p.images} 张图`);
    if (p.evidence === "chart") info.push("可编辑图表");
    if (p.evidence === "table") info.push("原生表格");
    if (Array.isArray(p.points) && p.points.length === 2 && p.points[1] > 0 && p.points.every(Number.isInteger))
      info.push(`${[...new Set(p.points)].join("–")} 组说明`);
    if (typeof p.motion === "string" && p.motion !== "none") {
      const [turn, build] = p.motion.split("+");
      const transitions = { fade: "淡化", push: "推进", wipe: "擦除", none: "无切换" };
      if (Object.hasOwn(transitions, turn))
        info.push(transitions[turn] + (build === "objects" ? "＋对象动画" : build === "build" ? "＋分组淡入" : ""));
    }
    if (Array.isArray(p.controls) && p.controls.length) info.push(`${p.controls.length} 个控件`);
    const chapter = map.target === "pptx" && typeof p.pin === "string" ? p.pin + " · " : "";
    const fields = /^(review|folio)-/.test(p.layout) && Array.isArray(p.slots)
      ? p.slots.filter(s => typeof s === "string" && s !== p.role).join("　")
      : "";
    return `<li><span>${String(i + 1).padStart(2, "0")}</span><div>${esc(chapter+p.role)}<small>${esc(info.join(" · "))}</small>${fields ? "<small>"+esc(fields)+"</small>" : ""}</div></li>`;
  }).join("");
  const title = map.target === "html" ? "章节与交互" : map.target === "pptx" ? "逐页版式与动效" : "版式与字段";
  return markdown(value.slice(0,record.index)) +
    `<details class="vn-layout-map"><summary>${title} · ${map.pages.length} 项</summary><ol>${rows}</ol></details>` +
    markdown(value.slice(record.index + record[0].length));
}
function adaptNote(n) {
  const format = splitFormat(n.format);
  return {
    ...n,
    project: n.projectId,
    body: n.content,
    rules: n.instructions,
    formatRules: format.guidance,
    effectiveDesign: format.design,
    renderColumns: n.renderConfig?.overrides?.["paper.columns.count"] || n.renderConfig?.templateOverrides?.["paper.columns.count"] || vn.registry?.layouts[n.renderConfig?.overrides?.["layout.id"]||n.renderConfig?.templateOverrides?.["layout.id"]||n.renderConfig?.layoutId]?.columns || n.renderConfig?.columns || 1,
    template: n.templateId || "blank",
    tplVersion: n.templateVersion,
    rev: n.revision,
    ruleRev: n.revision,
    format: n.type === "html" && !isVNote(n) ? "HTML" : "Markdown",
    presentation:
      n.type === "pptx" ? "ppt" : n.type === "html" ? "dashboard" : "pdf",
    kind:
      n.type === "pptx"
        ? "presentation"
        : n.type === "html"
          ? "interactive"
          : "document",
    category: "personal",
    author: n.isExample ? "示例" : "本地用户",
    date: n.updatedAt.slice(0, 10),
    status: n.isExample ? "示例" : "已保存",
  };
}
function adaptTemplate(t) {
  const format = splitFormat(t.format);
  return {
    ...t,
    foundation: t.foundation || t.showcase,
    body: t.example,
    starterBody: t.starter,
    rules: t.instructions,
    formatRules: format.guidance,
    effectiveDesign: format.design,
    desc: t.description,
    presentation:
      t.type === "pptx" ? "ppt" : t.type === "html" ? "dashboard" : "pdf",
    format: t.type === "html" && !isVNote(t) ? "HTML" : "Markdown",
    kind:
      t.type === "pptx"
        ? "presentation"
        : t.type === "html"
          ? "interactive"
          : "document",
    galleryCategory:
      t.category === "legacy" || t.category === "custom"
        ? undefined
        : t.type === "pptx"
          ? "ppt"
          : t.type,
    matureCount: t.category === "legacy" ? null : t.examplePages,
    matureCapabilities: t.capabilities || [],
  };
}
function acceptNote(raw) {
  const before = vn.raw.get(raw.id);
  if (
    before &&
    isNoteDirty(raw.id) &&
    ["content", "instructions", "format"].every(
      (field) => before[field] === raw[field],
    ) &&
    JSON.stringify(before.renderConfig) === JSON.stringify(raw.renderConfig)
  )
    vn.bases.set(raw.id, raw.revision);
  vn.raw.set(raw.id, raw);
  vn.latest.set(raw.id, raw);
  const item = adaptNote(raw),
    i = notes.findIndex((x) => x.id === raw.id);
  if (i < 0) notes.push(item);
  else notes[i] = item;
  return item;
}
function installCatalog(s) {
  vn.builtinTemplates = s.templates.filter(t => !t.sample && !isVNote(t)).map(adaptTemplate);
  vn.previews = s.previews;
  vn.registry = s.designRegistry;
  p1Components.splice(0, p1Components.length, ...s.components);
  vn.componentFamilies = s.componentFamilies;
  vn.libraryTaxonomy = s.libraryTaxonomy;
  vn.componentById = new Map(
    s.components.map((component) => [component.id, component]),
  );
  vn.familyByComponent = new Map(
    s.componentFamilies.flatMap((family) =>
      [family.id, ...family.variants.map((variant) => variant.id)].map((id) => [
        id,
        family,
      ]),
    ),
  );
  vn.foundation = (s.foundation || []).map(({id:expressionId, group, cases, ...entry}) => {
    const [first,...variants]=cases;
    const family={...entry, id:first.id,expressionId,expressionType:group,foundation:true,formats:first.formats,variants,cases};
    for(const member of cases){
      const {snippet,slideSnippet,...info}=member;
      vn.componentById.set(member.id,{...info,notes:entry.boundary,snippets:{pdf:snippet,pptx:slideSnippet||snippet,html:snippet}});
      vn.familyByComponent.set(member.id,family);
    }
    return family;
  });
}
function setTemplates(custom) {
  templates = vn.builtinTemplates.concat(custom.filter(t => !t.sample && !isVNote(t)).map(adaptTemplate));
}
function libraryPreview(kind, id, format) {
  return vn.previews?.[[kind, id, format].join("/")];
}
function libraryCover(kind, id, format, inside = false) {
  const entry = libraryPreview(kind, id, format);
  const version = (inside && entry?.inside) || entry?.cover;
  return `/api/${kind}/${encodeURIComponent(id)}/thumbnail?format=${format}&size=card` +
    (inside ? "&side=inside" : "") + (version ? "&v=" + version : "");
}
function setBindings(bindings) {
  connections = bindings.map((b) => ({
    ...b,
    target: b.noteId || b.projectId,
    kind: b.noteId ? "note" : "project",
    scope: b.scope === "write" ? (b.allowDesign ? "读写 · 含设计" : "读写") : "只读",
    status:
      b.status === "revoked"
        ? "已撤销"
        : b.status === "expired"
          ? "已过期"
        : b.status === "unavailable"
          ? "目标不可用"
          : b.status === "verified"
            ? "已验证"
            : "待接入",
  }));
}
function projectView(p) {
  return { ...p, desc: p.description, rules: p.instructions };
}
function acceptProject(p) {
  const i = projects.findIndex(item => item.id === p.id);
  if (i < 0) projects.push(projectView(p));
  else projects[i] = projectView(p);
  p1Assets[p.id] ??= [];
}
function assetViews(pid, assets) {
  return assets.map(x => ({ ...x, date: x.updatedAt.slice(0, 10),
    data: `/api/projects/${pid}/assets/${x.id}/content` }));
}
async function refreshData({ paint = true } = {}) {
  const [s, catalog] = await Promise.all([
    api("/api/snapshot?view=workbench"),
    vn.builtinTemplates ? null : api("/api/workbench/catalog"),
  ]);
  if (catalog) installCatalog(catalog);
  vn.workspace = s.workspace;
  state.workspace = s.workspace.name;
  vn.caps = s.capabilities;
  projects = s.projects.map(projectView);
  for (const n of s.notes) {
    vn.latest.set(n.id, n);
    if (!isNoteDirty(n.id)) acceptNote(n);
  }
  const ids = new Set(s.notes.map(n => n.id));
  notes = notes.filter(n => ids.has(n.id) || isNoteDirty(n.id));
  setTemplates(s.templates);
  p1Assets = Object.fromEntries(Object.entries(s.assets).map(([pid, items]) => [pid, assetViews(pid, items)]));
  setBindings(s.bindings);
  recentIds = s.workspace.recent || [];
  // Same server snapshot as the notes, including the latest real receipt
  // for restored panes. The first idle poll can now return 304.
  vn.changes = s.changes;
  for (const receipt of s.latestExports) rememberExport(receipt);
  if (!projects.some((p) => p.id === state.project))
    state.project = projects[0]?.id || null;
  if (paint) render();
  return s;
}
// Formal data is exclusively persisted by Core. Browser storage contains UI preferences only.
persist = function () {};
markPending = function () {};
p1SaveAssets = function () {
  return true;
};
const originalHeader = header;
header = function () {
  originalHeader();
  handbook.headerState();
  $("#statusbar").innerHTML =
    `<span><span class="dot"></span>本地工作空间</span><span id="saveStatus">${ic("check")} ${state.dirty ? "有未保存修改" : "已保存"}</span><span class="grow"></span><span class="optional">${ic("bot")} ${connections.filter((c) => c.status === "已验证").length} 个已验证连接</span><span class="badge">VibeNotes · 2.0</span>`;
  $(".profile")?.setAttribute("title", "本地用户");
  const name = $(".profile .username");
  if (name) name.textContent = "本地用户";
  $(".profile .avatar").textContent = "本";
};
copyLink = function (kind, id) {
  const doc = kind === "note" ? notes.find(n => n.id === id) : null;
  const projectId = doc?.project || id;
  const project = projects.find(p => p.id === projectId);
  if (!project || (kind === "note" && !doc)) return toast("目标已变动，请刷新后重试");
  const ordinary = location.origin + "/?project=" + projectId + (doc ? "&note=" + doc.id : "");
  const caption = doc ? "文档" : "项目";
  modal("复制" + caption + "链接",
    `<div class="vn-link-target">${ic(doc ? "file" : "folder")}<strong>${esc(doc?.title || project.name)}</strong></div>
    <p class="hint">将完整链接和写作要求一起发给可访问本机服务的 Agent。保持 VibeNotes 运行，无需另配 MCP。</p>
    <div class="vn-create-fields">
      <div class="field"><label for="vnLinkScope">Agent 权限</label><select id="vnLinkScope">
        <option value="write">${doc ? "仅维护这篇正文" : "新建和维护项目文档"}</option>
        <option value="read">只读</option></select></div>
      <div class="field"><label for="vnLinkHours">有效期</label><select id="vnLinkHours">
        <option value="1">1 小时</option><option value="24" selected>24 小时</option><option value="168">7 天</option></select></div>
    </div>
    <p class="vn-link-hint" id="vnLinkHint"></p>
    ${(doc ? isNoteDirty(id) : notes.some(n => n.project === projectId && isNoteDirty(n.id))) ? '<p class="hint">当前有未保存的草稿。Agent 读取的是上次保存的版本。</p>' : ""}
    <p class="hint">完整链接含临时凭据，只发给可信的本机 Agent。可在「Agent 连接」撤销。普通链接仅用于定位。</p>`,
    '<button class="btn" id="vnCopyOrdinary">复制普通链接</button><button class="btn primary" id="vnCopyAgentLink">复制 Agent 编写链接</button>');
  const button = $("#vnCopyAgentLink"), scope = $("#vnLinkScope"), hours = $("#vnLinkHours");
  const describe = () => {
    const writable = scope.value === "write";
    button.textContent = writable ? "复制 Agent 编写链接" : "复制 Agent 只读链接";
    $("#vnLinkHint").textContent = (doc ? "仅限本篇文档" : "涵盖项目内全部文档") +
      "，含项目共享资产和读写说明。" + (writable ? "可保存正文、校验和生成成品，不能删除或改动规范。" : "只能读取，不能修改或生成。");
  };
  describe();
  scope.onchange = describe;
  $("#vnCopyOrdinary").onclick = () => { closeModal(); copyText(ordinary); };
  button.onclick = () => guard(async () => {
    if (button.disabled) return;
    const workspace = vn.workspace.id;
    button.disabled = scope.disabled = hours.disabled = $("#vnCopyOrdinary").disabled = true;
    try {
      const { binding, href } = await api("/api/agent-links", {
        method: "POST",
        body: { projectId, noteId: doc?.id || null, scope: scope.value, hours: Number(hours.value) },
      });
      if (workspace !== vn.workspace.id) return;
      if (!button.isConnected) {
        await api("/api/bindings/" + binding.id + "/revoke", { method: "POST" });
        return;
      }
      const address = location.origin + href;
      try {
        await navigator.clipboard.writeText(address);
        if (button.isConnected) closeModal();
        toast("已复制 Agent " + (binding.scope === "write" ? "编写" : "只读") + "链接，有效期 " + hours.selectedOptions[0].textContent);
      } catch {
        if (button.isConnected) {
          modal("手动复制 Agent 链接",
            '<p class="hint">剪贴板不可用，请复制完整链接。仅在此处显示一次。</p><div class="field"><textarea id="vnLinkFallback" rows="4" readonly></textarea></div>',
            '<button class="btn primary" onclick="closeModal()">完成</button>');
          const field = $("#vnLinkFallback");
          field.value = address;
          field.select();
        }
      }
      setBindings(await api("/api/bindings"));
      header();
      if (["agents", "project"].includes(state.view)) render();
    } finally {
      if (button.isConnected) button.disabled = scope.disabled = hours.disabled = $("#vnCopyOrdinary").disabled = false;
    }
  });
};
const shellSidebar = renderSidebar;
renderSidebar = function () {
  shellSidebar();
  const templatesEntry = document.querySelector(`#sidebar button[onclick="go('templates')"]`);
  templatesEntry?.insertAdjacentHTML("beforebegin",row("book","文档规范库","go('standards')",state.view === "standards"));
  const aboutButton = $('#sidebar button[onclick="about()"] .label');
  if (aboutButton) aboutButton.textContent = "关于";
  const actions = {
    mine: "blue", recent: "violet", standards: "blue", templates: "violet", components: "teal",
    agents: "blue", rules: "teal", openSearch: "blue", openProject: "blue",
    openProjectSync: "teal", p1OpenAssets: "teal", openFiles: "gold", toggleProject: "gold",
  };
  for (const button of document.querySelectorAll("#sidebar .navrow[onclick]")) {
    const action = button.getAttribute("onclick"), file = /openFromSidebar\('([^']+)'\)/.exec(action);
    const target = file ? notes.find((n) => n.id === file[1])?.type
      : actions[action.match(/^go\('([^']+)'\)/)?.[1] || action.split("(")[0]];
    if (target) button.dataset.iconTone = target;
  }
};
function snapshotEditors() {
  captureGroupViews();
  clearArtifactTasks(document);
  for (const element of vn.editors.keys()) unmountGroupEditor(element);
}
function unmountGroupEditor(element) {
  const entry = vn.editors.get(element);
  if (!entry) return;
  const { key, view } = entry;
  vn.editorStates.set(key, view.state);
  vn.scrolls.set(key, { top: view.scrollDOM.scrollTop, left: view.scrollDOM.scrollLeft, focus: view.hasFocus });
  while (vn.editorStates.size > 24) {
    const oldest = vn.editorStates.keys().next().value;
    vn.editorStates.delete(oldest);
    vn.scrolls.delete(oldest);
  }
  clearTimeout(entry.syncTimer);
  view.destroy();
  vn.editors.delete(element);
}
function captureGroupViews() {
  for (const element of document.querySelectorAll(
    ".doc-group[data-vn-group]",
  )) {
    const group = groups.find(
      (group) => group.sessionId === element.dataset.vnGroup,
    );
    if (group) captureGroupView(element, group);
  }
}
function captureGroupView(element, group) {
  const preview = element.querySelector(".preview-content"), panes = element.querySelector(".panes");
  if (preview && element.dataset.currentNote && preview.clientHeight) {
    group.previewScrolls ??= {};
    group.previewScrolls[draftKey(element.dataset.currentNote, element.dataset.currentTab)] = preview.scrollTop;
  }
  if (panes) group.paneStyle = panes.getAttribute("style");
  group.fileTabScroll = element.querySelector(".filetabs")?.scrollLeft || 0;
}
function transferGroupViews(source, target, id) {
  if (!source || !target || source === target) return;
  if (source.previewOptions?.[id]) {
    target.previewOptions ??= {};
    target.previewOptions[id] = { ...source.previewOptions[id] };
  }
  for (const [key, value] of Object.entries(source.previewScrolls || {}))
    if (key.startsWith(id + "|")) {
      target.previewScrolls ??= {};
      target.previewScrolls[key] = value;
    }
}
const shellRender = render;
render = function () {
  if (state.view !== "note") snapshotEditors();
  shellRender();
  saveUISession();
};

// Reconcile by group identity. Updating a tab or a receipt in one group keeps
// the other groups' iframe, canvas, selection, and in-progress editor state.
renderNote = function () {
  let box = $("#docGroups");
  if (!box) {
    clearArtifactTasks($("#main"));
    box = document.createElement("div");
    box.id = "docGroups";
    $("#main").replaceChildren(box);
  }
  box.className = `document-groups${groups.length > 1 ? " split" : ""}`;
  if (!groups[activeGroup]) activeGroup = 0;
  focusGroup(activeGroup, false);
  for (const group of groups) group.sessionId ??= "g_" + crypto.randomUUID();
  const existing = new Map([...box.querySelectorAll(".doc-group")].map((el) => [el.dataset.vnGroup, el]));
  const live = new Set(groups.map((g) => g.sessionId));
  for (const [id, el] of existing) if (!live.has(id)) {
    unmountGroupEditor(el);
    clearArtifactTasks(el);
    el.remove();
  }
  // Dividers have index-based pointer handlers. Index changes are infrequent
  // and replacing dividers does not move existing document groups.
  if (box.vnGroupOrder !== groups.map((g) => g.sessionId).join("/")) {
    box.querySelectorAll(".group-divider").forEach((el) => el.remove());
    box.vnGroupOrder = groups.map((g) => g.sessionId).join("/");
  }
  let next = box.firstElementChild;
  groups.forEach((group, i) => {
    if (i && !next?.classList.contains("group-divider")) {
      const divider = document.createElement("div");
      divider.className = "group-divider";
      divider.dataset.divider = i - 1;
      divider.title = "拖动调整相邻分栏宽度";
      attachGroupDrag(divider, i - 1);
      box.insertBefore(divider, next);
    } else if (i) next = next.nextElementSibling;
    const n = notes.find((n) => n.id === group.active), tab = n && getTab(group);
    const bodyKey = `${n?.id || ""}|${tab || ""}|${n?.type || ""}`;
    const signature = JSON.stringify([i, groups.length, bodyKey, group.layout, n?.rev,
      group.ids.map((id) => { const item = notes.find((n) => n.id === id); return [id, item?.title, item?.type, projectOf(item || {})?.name]; })]);
    let el = existing.get(group.sessionId);
    if (!el || el.vnSignature !== signature) {
      if (el) captureGroupView(el, group);
      const html = document.createElement("template");
      html.innerHTML = renderGroup(group, i);
      const fresh = html.content.firstElementChild;
      if (el?.vnBodyKey === bodyKey && el.querySelector(".panes") && fresh.querySelector(".panes")) {
        // The editor and preview hosts survive layout, rename and revision changes.
        for (const selector of [".filetabbar", ".compactbar", ".editor-pane>.pane-bar", ".preview-pane>.pane-bar", ".editor-foot"])
          el.querySelector(selector).replaceWith(fresh.querySelector(selector));
        el.querySelector(".panes").className = fresh.querySelector(".panes").className;
        el.dataset.group = i;
        const entry = vn.editors.get(el);
        if (entry) {
          const source = drafts.get(draftKey(n.id, tab)) ?? noteText(n, tab);
          entry.mirroring = true;
          VNEditor.replace(entry.view, source);
          entry.ta.value = source;
          entry.mirroring = false;
        }
        if (tab === "content") reconcilePreview(el, n, group);
        else el.querySelector(".preview-content").innerHTML = fresh.querySelector(".preview-content").innerHTML;
      } else {
        if (el) {
          unmountGroupEditor(el);
          clearArtifactTasks(el);
          el.replaceWith(fresh);
          if (next === el) next = fresh;
        }
        el = fresh;
        const focus = () => { const index = +el.dataset.group; if (index !== activeGroup) focusGroup(index); };
        el.addEventListener("pointerdown", focus);
        el.addEventListener("focusin", focus);
        const divider = el.querySelector(".divider");
        if (divider) attachDrag(divider, el.querySelector(".panes"), false);
      }
      el.vnSignature = signature;
      el.vnBodyKey = bodyKey;
      if (el !== next) box.insertBefore(el, next);
      mountGroupEditor(el, group, n, tab);
      mountArtifacts(el);
      const tabs = el.querySelector(".filetabs");
      tabs.scrollLeft = group.fileTabScroll || 0;
      for (const [index, button] of [...tabs.querySelectorAll(".tabopen")].entries()) {
        const type = notes.find((item) => item.id === group.ids[index])?.type;
        if (type) button.dataset.iconTone = type;
      }
    }
    el.classList.toggle("focused", i === activeGroup);
    next = el.nextElementSibling;
  });
  const scroll = box.scrollLeft;
  applyGroupWidths();
  box.scrollLeft = scroll;
};
function draftChanged(n, t, value, el) {
  const current = notes.find((x) => x.id === n.id) || n;
  if (!vn.bases.has(n.id))
    vn.bases.set(n.id, vn.raw.get(n.id)?.revision || n.rev);
  const key = draftKey(n.id, t);
  if (value === noteText(current, t) && !vn.saving.has(n.id)) drafts.delete(key);
  else drafts.set(key, value);
  if (!isNoteDirty(n.id)) {
    vn.bases.delete(n.id);
    retryExternalChange(n.id);
  }
  state.dirty = drafts.size > 0;
  el.querySelector(".chars").textContent = value.length + " 字符";
  document
    .querySelectorAll(`[data-file-dirty="${n.id}"]`)
    .forEach((d) => (d.innerHTML = isNoteDirty(n.id) ? "●" : "×"));
  $("#saveStatus").textContent = state.dirty ? "● 有未保存修改" : "✓ 已保存";
  // Keep the live draft synchronous. Batch only the recovery copy.
  vn.draftTimer ??= setTimeout(saveDraftCache, 150);
}
function mountGroupEditor(el, group, n, tab) {
  const ta = el.querySelector(".codearea");
  if (!ta || !n || vn.editors.has(el)) return;
  const key = draftKey(n.id, tab),
    previousState = vn.editorStates.get(key),
    preview = el.querySelector(".preview-content"),
    panes = el.querySelector(".panes"),
    host = document.createElement("div"),
    entry = { ta, key, n, tab, mirroring: true };
  preview.scrollTop = group.previewScrolls?.[key] || 0;
  if (group.paneStyle) panes.setAttribute("style", group.paneStyle);
  host.className = "cm-host";
  ta.parentElement.append(host);
  ta.parentElement.classList.add("cm-ready");
  entry.view = VNEditor.create(host, ta.value,
    tab === "content" && n.type === "html" && !isVNote(n) ? "html" : "markdown",
    (value) => {
      ta.value = value;
      if (entry.mirroring) return;
      draftChanged(n, tab, value, el);
      if (tab !== "content") preview.innerHTML = groupPreview(group, n, tab, value);
    }, previousState, (selection) => {
      if (tab === "content" && !entry.mirroring) queueSourceSelection(el, entry, selection);
    });
  if (previousState) VNEditor.replace(entry.view, ta.value);
  entry.mirroring = false;
  vn.editors.set(el, entry);
  ta.addEventListener("input", () => VNEditor.replace(entry.view, ta.value));
  const scroll = vn.scrolls.get(key);
  if (scroll) requestAnimationFrame(() => {
    if (!el.isConnected) return;
    entry.view.scrollDOM.scrollTop = scroll.top;
    entry.view.scrollDOM.scrollLeft = scroll.left;
    if (scroll.focus && groups[activeGroup] === group) entry.view.focus();
  });
}
function saveDraftCache() {
  clearTimeout(vn.draftTimer);
  vn.draftTimer = null;
  try {
    sessionStorage.setItem(
      "vn-drafts",
      JSON.stringify({
        workspace: vn.workspace?.id,
        drafts: [...drafts],
        bases: [...vn.bases],
      }),
    );
  } catch {
    if (drafts.size && !vn.draftWarning) {
      vn.draftWarning = true;
      toast("会话缓存空间不足，草稿仍在编辑器中，请及时保存");
    }
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && vn.draftTimer) saveDraftCache();
});
function saveUISession() {
  if (!vn.booted) return;
  try {
    sessionStorage.setItem(
      "vn-ui",
      JSON.stringify({
        workspace: vn.workspace.id,
        groups,
        activeGroup,
        view: state.view,
        project: state.project,
      }),
    );
  } catch {}
}
function rememberExport(receipt) {
  const id = receipt.noteId;
  const items = vn.exports[id] || [];
  if (!items.some(item => item.id === receipt.id))
    vn.exports[id] = [receipt, ...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
async function loadExports(n) {
  const workspace = vn.workspace.id;
  const data = await api(endpoint(n) + "/exports?summary=1");
  if (workspace !== vn.workspace?.id) return [];
  // A render can finish while a previous list request is in flight.
  const latest = vn.exports[n.id]?.[0];
  vn.exports[n.id] = data;
  if (latest && (!data.length || latest.createdAt > data[0].createdAt)) rememberExport(latest);
  return vn.exports[n.id];
}
const shellOpen = openNote;
openNote = function (id, which) {
  if (which !== undefined && groups[which]) {
    const from = groups.findIndex((group) => group.ids.includes(id));
    if (from >= 0 && from !== which) {
      captureGroupViews();
      const source = groups[from],
        target = groups[which],
        index = source.ids.indexOf(id);
      transferGroupViews(source, target, id);
      target.tabs[id] = source.tabs[id] || "content";
      delete source.tabs[id];
      source.ids.splice(index, 1);
      if (source.active === id)
        source.active =
          source.ids[Math.min(index, source.ids.length - 1)] || null;
    }
  }
  shellOpen(id, which);
  const n = notes.find((n) => n.id === id);
  if (n) {
    if (vn.changes?.exports.some(e => e.noteId === id && (!vn.exports[id]?.length || e.createdAt > vn.exports[id][0].createdAt)))
      guard(async () => {
        await loadExports(n);
        refreshPreviews(id);
      });
    guard(() => api(endpoint(n) + "/visit", { method: "POST", body: {} }));
  }
};
saveGroup = async function (i) {
  const id = groups[i]?.active;
  if (!id) return false;
  while (vn.saving.has(id)) {
    if (!await vn.saving.get(id)) return false;
    if (!isNoteDirty(id)) return true;
  }
  const n = notes.find(item => item.id === id);
  if (!n) return false;
  const pending = saveDrafts(n);
  vn.saving.set(id, pending);
  try { return await pending; }
  finally { vn.saving.delete(id); }
};
const editableFields = [["content", "content"], ["instructions", "instructions"], ["formatRules", "format"]];
async function saveDrafts(n) {
  const patch = {
    expectedRevision: vn.bases.get(n.id) || vn.raw.get(n.id).revision,
  };
  for (const [tab, field] of editableFields) {
    const value = drafts.get(draftKey(n.id, tab));
    if (value !== undefined) patch[field] = value;
  }
  if (Object.keys(patch).length === 1) {
    toast("当前内容已保存");
    return true;
  }
  $("#saveStatus").textContent = "保存中…";
  try {
    const saved = await api(endpoint(n), { method: "PATCH", body: patch });
    const current = acceptNote(saved);
    for (const [tab, field] of editableFields) {
      const key = draftKey(n.id, tab);
      if (drafts.get(key) === patch[field] || drafts.get(key) === noteText(current, tab)) drafts.delete(key);
    }
    if (isNoteDirty(n.id)) vn.bases.set(n.id, saved.revision);
    else vn.bases.delete(n.id);
    state.dirty = drafts.size > 0;
    saveDraftCache();
    header();
    renderSidebar();
    for (const button of document.querySelectorAll(`[data-file-dirty="${n.id}"]`))
      button.textContent = isNoteDirty(n.id) ? "●" : "×";
    refreshPreviews(n.id);
    toast("已保存 r" + saved.revision);
    if (tabsAutoRender() && !vn.switchAfterSave && !isNoteDirty(n.id))
      guard(() => renderDocument(n.id));
    return true;
  } catch (e) {
    $("#saveStatus").textContent =
      e.code === "REVISION_CONFLICT"
        ? "版本冲突 · 草稿已保留"
        : "保存失败 · 草稿已保留";
    saveDraftCache();
    e.noteId = n.id;
    reportError(e);
    return false;
  }
}
saveNote = function () {
  return saveGroup(activeGroup);
};
restoreRules = function () {
  const n = note(), tab = getTab(groups[activeGroup]), entry = vn.editors.get(getGroupEl(activeGroup));
  if (!entry || !["formatRules", "instructions"].includes(tab)) return;
  const prompt = n.templateId ? "将当前说明替换为模板默认说明？保存后生效。" : "恢复文档创建时的说明？保存后生效。";
  if (!confirm(prompt)) return;
  guard(async () => {
    // Archived templates are addressable but absent from the gallery. Never
    // use the last visible template as a fallback for an unknown ID.
    const source = n.templateId
      ? await api("/api/templates/" + encodeURIComponent(n.templateId))
      : await api(endpoint(n) + "/history/1");
    if (vn.editors.get(getGroupEl(activeGroup)) !== entry) return;
    const text = tab === "instructions" ? source.instructions : splitFormat(source.format).guidance;
    VNEditor.replace(entry.view, text);
  });
};
const tabsAutoRender = () => localStorage.getItem("vn-auto-render") !== "false";
async function vnResolveConflict(id = note().id) {
  const n = notes.find(item => item.id === id);
  if (!n) return;
  const latest = await api(endpoint(n)), current = adaptNote(latest);
  const fields = editableFields.filter(([tab]) => drafts.has(draftKey(id, tab)));
  if (!fields.length) fields.push(["content"]);
  const labels = { content: "正文", instructions: "读写说明", formatRules: "格式规范" };
  const rows = fields.map(([tab]) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
    <div class="field"><label>最新${labels[tab]}</label><textarea rows="12" readonly>${esc(noteText(current, tab))}</textarea></div>
    <div class="field"><label>合并后的${labels[tab]}</label><textarea id="vnMerge${tab === "content" ? "" : tab}" data-merge="${tab}" rows="12">${esc(drafts.get(draftKey(id, tab)) ?? noteText(n, tab))}</textarea></div></div>`).join("");
  modal("合并外部修改",
    `<p class="hint">${esc(n.title)} · 左侧为最新 r${latest.revision}，右侧为保留的草稿。合并后仍需 Ctrl+S 保存。</p>${rows}`,
    '<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" id="vnAcceptMerge">使用合并草稿</button>', true);
  // Bind approval to exactly the version displayed, even if a poll or
  // refresh returns another remote update while the dialog is open.
  $("#vnAcceptMerge").onclick = () => {
    acceptNote(latest);
    for (const input of document.querySelectorAll("#modalroot [data-merge]")) {
      const key = draftKey(id, input.dataset.merge);
      if (input.value === noteText(current, input.dataset.merge)) drafts.delete(key);
      else drafts.set(key, input.value);
    }
    if (isNoteDirty(id)) vn.bases.set(id, latest.revision);
    else vn.bases.delete(id);
    // A recovered draft can already be displayed on the latest persisted
    // revision. The merge must still replace the editor text in that case.
    for (const [element, entry] of vn.editors)
      if (entry.n.id === id) element.vnSignature = null;
    state.dirty = drafts.size > 0;
    closeModal();
    render();
    saveDraftCache();
  };
}
closeFile = function (i, id) {
  const close = () => {
    const g = groups[i],
      at = g.ids.indexOf(id);
    g.ids = g.ids.filter((x) => x !== id);
    if (g.active === id)
      g.active = g.ids[Math.min(at, g.ids.length - 1)] || null;
    render();
  };
  if (!isNoteDirty(id)) {
    close();
    return;
  }
  modal(
    "未保存的修改",
    `<p>${esc(notes.find((n) => n.id === id)?.title)} 有未保存修改。</p>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn" onclick="vnDiscardClose(${i},'${id}')">放弃并关闭</button><button class="btn primary" onclick="vnSaveClose(${i},'${id}')">保存并关闭</button>`,
  );
};
function retryExternalChange(id) {
  const remote = vn.changes?.notes.find(item => item.id === id);
  if (remote && (remote.deletedAt || remote.revision !== vn.raw.get(id)?.revision ||
      notes.find(item => item.id === id)?.externalArchived)) {
    // The last feed entry was intentionally skipped to protect a draft.
    vn.changes = null;
    queueMicrotask(poll);
  }
}
function vnDiscardClose(i, id) {
  for (const t of ["content", "instructions", "formatRules"])
    drafts.delete(draftKey(id, t));
  vn.bases.delete(id);
  state.dirty = drafts.size > 0;
  closeModal();
  closeFile(i, id);
  retryExternalChange(id);
  saveDraftCache();
}
async function vnSaveClose(i, id) {
  groups[i].active = id;
  if (await saveGroup(i)) {
    closeModal();
    closeFile(i, id);
  }
}
function activeReceipt(n) {
  const id = vn.selected[n.id];
  return id
    ? (vn.exports[n.id] || []).find((e) => e.id === id)
    : (vn.exports[n.id] || [])[0];
}
function actualMarkup(n, g) {
  const receipt = activeReceipt(n);
  g.previewOptions ??= {};
  const options = (g.previewOptions[n.id] ??= {
    mode:
      n.type === "html" && n.renderConfig?.html?.mode === "pages"
        ? "single"
        : pref(n).mode || "all",
    page: pref(n).page || 0,
  });
  const cancel = vn.rendering.has(n.id)
    ? `<button class="btn small" title="取消本次生成，保留已有成品" onclick="guard(()=>vnCancelRender('${n.id}'))">取消生成</button>`
    : "";
  if (!receipt)
    return `<div class="vn-actual"><div class="vn-render-empty">${vn.rendering.has(n.id) ? "正在生成真实成品…" : "尚无成品。保存正文后生成，预览与下载使用同一个实际文件。"}<br><button class="btn small" ${vn.rendering.has(n.id) ? "disabled" : ""} onclick="guard(()=>renderDocument('${n.id}'))">${ic("sync")} 生成 ${isVNote(n)?"VNOTE / HTML":n.type.toUpperCase()}</button>${cancel}</div></div>`;
  const status = `成品 r${receipt.revision} / 正文 r${n.rev} · ${receipt.pages} ${n.type === "pptx" ? "张" : n.type === "html" ? "节" : "页"}`;
  return `<div class="vn-actual" data-note="${n.id}"><div class="vn-receiptbar"><div class="vn-receipt-info"><span class="vn-receipt-label${receipt.revision < n.rev ? " vn-conflict" : ""}" title="${status}">${status}</span>${cancel}<button data-icon-tone="violet" title="诊断与审阅" onclick="vnReview('${receipt.id}')">${ic("info")}</button><button data-icon-tone="teal" title="下载实际成品" onclick="vnExportReceipt('${receipt.id}')">${ic("download")}</button></div><div class="vn-page-slot"></div></div><div class="vn-artifact" data-eid="${receipt.id}" data-size="${receipt.size}" data-format="${n.type}" data-url="${receipt.previewUrl || ""}" data-mime="${receipt.previewMime || ""}" data-zoom="${g.zoom || 100}" data-mode="${options.mode}" data-page="${options.page}" data-document-scroll="${options.scrollY || 0}" data-scroll="${g.previewScrolls?.[draftKey(n.id, "content")] || 0}"></div></div>`;
}
const ruleGroupPreview = groupPreview;
groupPreview = function (g, n, t, src) {
  if (t === "formatRules" && (n.effectiveDesign || src.includes("<!-- vn:layout-guide -->"))) {
    const editable=splitFormat(src).guidance;
    return '<div class="instr-panel"><h2>格式规范</h2><div class="rule-card">'+
      markdown(n.effectiveDesign || "")+'</div><div class="rule-card"><h4>专业创作指导 · 可编辑</h4>'+
      formatGuidanceMarkup(editable)+'</div></div>';
  }
  if (t !== "content") return ruleGroupPreview(g, n, t, src);
  return actualMarkup(n, g);
};
const shellGroup = renderGroup;
const vnDropTabShell = dropTab;
dropTab = function (event, index, before = null) {
  const moving = draggingTab && { ...draggingTab },
    source = moving && groups[moving.i];
  captureGroupViews();
  if (moving) transferGroupViews(source, groups[index], moving.id);
  return vnDropTabShell(event, index, before);
};
const vnCloseGroupShell = closeGroup;
closeGroup = function (index) {
  captureGroupViews();
  const closed = groups[index],
    target = groups[index > 0 ? index - 1 : index + 1];
  if (closed && target)
    for (const id of closed.ids) transferGroupViews(closed, target, id);
  return vnCloseGroupShell(index);
};
renderGroup = function (g, i) {
  g.sessionId ??= "g_" + crypto.randomUUID();
  let html = shellGroup(g, i),
    n = notes.find((n) => n.id === g.active);
  html = html.replace(
    `data-group="${i}"`,
    `data-group="${i}" data-vn-group="${esc(g.sessionId)}" data-current-note="${n?.id || ""}" data-current-tab="${n ? getTab(g) : ""}"`,
  );
  if (n && getTab(g)==="formatRules") {
    const available=templates.find(t=>t.id===n.templateId);
    const upgrade=available&&available.version!==n.templateVersion;
    return html.replace('<span class="badge blue">动态获取</span>',`<button class="btn small" onclick="p1OpenDecor(${i})">${upgrade?"模板有更新 · ":""}渲染设置</button>`);
  }
  if (!n || getTab(g) !== "content") return html;
  if(isVNote(n))html=html.replace("HTML 预览</strong>","VNOTE 预览</strong>");
  return html.replace(
    `<button class="iconbtn" title="渲染设置（页头、页脚、页码）"`,
    `<button class="iconbtn" data-icon-tone="teal" title="生成真实成品" onclick="guard(()=>renderDocument('${n.id}'))">${ic("sync")}</button><button class="iconbtn" data-icon-tone="gold" title="渲染设置（页头、页脚、页码）"`,
  );
};
function refreshPreviews(id) {
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i],
      n = notes.find((n) => n.id === g.active);
    if (n && (!id || id === n.id) && getTab(g) === "content")
      reconcilePreview(getGroupEl(i), n, g);
  }
}
function reconcilePreview(groupEl, n, group) {
  const el = groupEl?.querySelector(".preview-content");
  if (!el) return;
  const template = document.createElement("template");
  const mounted = el.querySelector(".vn-artifact");
  template.innerHTML = actualMarkup(n, group);
  const fresh = template.content.querySelector(".vn-artifact");
  if (mounted && fresh?.dataset.eid === mounted.dataset.eid && fresh.dataset.url === mounted.dataset.url) {
    const info = el.querySelector(".vn-receipt-info");
    const nextInfo = template.content.querySelector(".vn-receipt-info");
    if (info.innerHTML !== nextInfo.innerHTML) info.replaceChildren(...nextInfo.childNodes);
    if (mounted.dataset.mode !== fresh.dataset.mode || mounted.dataset.page !== fresh.dataset.page)
      mounted.vnSetReading?.(fresh.dataset.mode, Number(fresh.dataset.page));
    return;
  }
  const key = draftKey(n.id, "content");
  const scroll = !mounted || mounted.dataset.layoutReady && el.clientHeight
    ? el.scrollTop : group.previewScrolls?.[key] || el.scrollTop;
  group.previewScrolls ??= {};
  group.previewScrolls[key] = scroll;
  if (fresh) fresh.dataset.scroll = scroll;
  clearArtifactTasks(el);
  el.replaceChildren(template.content);
  mountArtifacts(el);
  el.scrollTop = scroll;
  const entry = vn.editors.get(groupEl);
  if (entry && fresh) queueSourceSelection(groupEl, entry, entry.view.state.selection.main);
}
async function renderDocument(id) {
  const n = notes.find(item => item.id === id);
  if (!n) return;
  if (isNoteDirty(id)) {
    toast("请先保存草稿再生成");
    return;
  }
  // Share one job for the same revision. If several saves arrive during a
  // render only the newest clean revision will pass this check afterwards.
  const active = vn.rendering.get(id);
  if (active) {
    if (active.revision === n.rev) return active.promise;
    await active.promise.catch(() => {});
    if (active.cancelled || isNoteDirty(id) || vn.raw.get(id)?.revision !== n.rev) return;
    return renderDocument(id);
  }
  const job = {
    revision: n.rev,
    id: "j_" + [...crypto.getRandomValues(new Uint8Array(12))]
      .map(byte => byte.toString(16).padStart(2, "0")).join(""),
  };
  vn.rendering.set(id, job);
  // Load the reader in parallel with publication, without blocking a
  // successful export if this particular browser cannot display a PDF.
  if (n.type !== "html") {
    const workspace = vn.workspace.id;
    void pdfJS().then((module) => {
      if (vn.booted && vn.workspace.id === workspace) sharedPDFWorker(module);
    }).catch(() => {});
  }
  const selected = vn.selected[id];
  job.promise = api(endpoint(n) + "/render", {
    method: "POST",
    body: { expectedRevision: n.rev, format: n.type, jobId: job.id },
  }).then(receipt => {
    rememberExport(receipt);
    if (vn.selected[id] === selected && vn.raw.get(id)?.revision === receipt.revision)
      delete vn.selected[id];
    toast(`已生成 ${isVNote(n) ? "VNOTE / HTML" : n.type.toUpperCase()} · r${receipt.revision} · ${receipt.pages} 页/节`);
    return receipt;
  }).catch(error => {
    if (error.code === "RENDER_CANCELLED") {
      toast(error.message);
      return;
    }
    // A queued job can become outdated before the server freezes its input.
    if (error.code === "REVISION_CONFLICT" && vn.raw.get(id)?.revision > n.rev) return;
    throw error;
  }).finally(() => {
    vn.rendering.delete(id);
    refreshPreviews(id);
  });
  refreshPreviews(id);
  return job.promise;
}
async function vnCancelRender(id) {
  const n = notes.find(item => item.id === id), job = vn.rendering.get(id);
  if (n && job) {
    job.cancelled = true;
    await api(endpoint(n) + "/render/" + job.id + "/cancel", { method: "POST" });
  }
}
let pdfModule;
const vnPDFBytes = new Map();
let vnPDFByteSize = 0;
async function vnReadPDF(url, signal) {
  const cacheable = /^\/api\/exports\/e_[a-f0-9]{24}\//.test(
    new URL(url, location.origin).pathname,
  );
  let result = cacheable && vnPDFBytes.get(url);
  if (!result) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error("实际 PDF 无法读取：" + response.status);
    const bytes = new Uint8Array(await response.arrayBuffer());
    result = { bytes, crop: response.headers.get("X-VibeNotes-Crop") };
    if (
      cacheable &&
      !vnPDFBytes.has(url) &&
      bytes.byteLength <= 32 * 1024 * 1024
    ) {
      vnPDFBytes.set(url, result);
      vnPDFByteSize += bytes.byteLength;
      while (vnPDFByteSize > 48 * 1024 * 1024) {
        const key = vnPDFBytes.keys().next().value;
        vnPDFByteSize -= vnPDFBytes.get(key).bytes.byteLength;
        vnPDFBytes.delete(key);
      }
    }
  }
  // PDF.js transfers the buffer. Copy only when retaining the original.
  return vnPDFBytes.get(url) === result ? { ...result, bytes: result.bytes.slice() } : result;
}
async function pdfJS() {
  if (!pdfModule) {
    pdfModule = await import("/vendor/pdf.mjs");
    pdfModule.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.mjs";
  }
  return pdfModule;
}
function mountArtifacts(root = document) {
  root.querySelectorAll(".vn-artifact:not([data-mounted])").forEach((host) => {
    if (!host.getClientRects().length) {
      host.dataset.mounted = "waiting";
      const deferred = vn.deferredArtifacts ??= new Map();
      const observer = new ResizeObserver(([entry]) => {
        if (!host.isConnected || !entry.contentRect.width) return;
        observer.disconnect();
        deferred.delete(host);
        delete host.dataset.mounted;
        mountArtifacts(host.parentElement);
      });
      observer.observe(host);
      deferred.set(host, observer);
      return;
    }
    host.dataset.mounted = "true";
    if (host.dataset.mime === "text/html") {
      const iframe = document.createElement("iframe");
      const sheet = document.createElement("div");
      sheet.className = "vn-html-sheet";
      iframe.className = "vn-artifact-frame";
      iframe.sandbox = "allow-scripts";
      iframe.title = host.closest(".vn-sample-entry")?.querySelector("h2")?.textContent.trim() || "实际 HTML 成品";
      const url = new URL(host.dataset.url, location.href);
      if (host.dataset.eid) url.searchParams.set("workspace", "true");
      iframe.src = url.href;
      const inline = Boolean(host.dataset.sample);
      let measuredHeight;
      host.vnApplyZoom = () => {
        const scale = (Number(host.dataset.zoom) || 100) / 100;
        // Keep the document's layout viewport independent of the magnification.
        // Percentage widths combined with CSS zoom also zoomed the containing
        // block, making the page reflow and extend beyond its preview frame.
        const width = host.clientWidth, height = host.clientHeight;
        if (!width || !height) return;
        sheet.style.width = `${width * scale}px`;
        const frameHeight = inline ? measuredHeight || height : height / scale;
        sheet.style.height = `${frameHeight * scale}px`;
        if (inline && measuredHeight) host.style.height = sheet.style.height;
        iframe.style.width = `${width}px`;
        iframe.style.height = `${frameHeight}px`;
        iframe.style.transform = `scale(${scale})`;
      };
      host.vnApplyZoom();
      const viewportObserver = new ResizeObserver(() => host.vnApplyZoom());
      viewportObserver.observe(host);
      let loaded = false, pendingMode, persist;
      const connectPreview = (restoreReading) => {
        const mode = restoreReading && host.dataset.mode
          ? host.dataset.mode === "single" ? "pages" : "scroll"
          : null;
        if (mode) pendingMode = mode;
        iframe.contentWindow.postMessage(
          {
            type: "vibenotes-preview",
            zoomControl: true,
            ...(mode ? {
              mode,
              page: +host.dataset.page || 0,
              scrollY: +host.dataset.documentScroll || 0,
            } : {}),
          },
          "*",
        );
      };
      const sync = (data) => iframe.contentWindow.postMessage({ type: "vibenotes-source-selection", ...data }, "*");
      const workspace = Boolean(host.dataset.eid);
      iframe.addEventListener("load", () => {
        loaded = true;
        connectPreview(true);
        if (workspace) sync({ query: host.vnSourceQuery || null });
      });
      if (workspace) host.vnSelectSource = (query) => { if (loaded) sync({ query }); };
      host.vnSetReading = (mode, page) => {
        host.dataset.mode = mode;
        host.dataset.page = page;
        if (loaded) connectPreview(true);
      };
      const rememberHTML = (event) => {
        const data = event.data;
        if (event.source !== iframe.contentWindow || !data) return;
        if (inline && data.type === "vibenotes-sample-size" && Number.isFinite(data.height)) {
          const height = Math.max(160, Math.min(12000, Math.ceil(data.height)));
          if (height !== measuredHeight) {
            measuredHeight = height;
            host.vnApplyZoom();
          }
          return;
        }
        if (data.type === "vibenotes-preview-wheel" && [-1, 1].includes(data.direction)) {
          applyPreviewWheel(host, data.direction);
          return;
        }
        if (workspace && data.type === "vibenotes-text-selection") {
          if (data.query) void revealPreviewSelection(host, data.query, data.open === true);
          else if (host.dataset.mode === "single" && Number.isInteger(data.page) && data.page >= 0 && data.page < 10000) {
            host.vnSetReading("single", data.page);
            sync({ reveal: true });
          }
          return;
        }
        if (
          data.type !== "vibenotes-reading-state" ||
          !["pages", "scroll"].includes(data.mode) ||
          !Number.isInteger(data.page) ||
          data.page < 0 ||
          data.page > 10000
        )
          return;
        // Old and new HTML exports announce their default mode while loading.
        // Wait for the restored mode to be acknowledged before persisting it.
        if (!loaded || pendingMode && pendingMode !== data.mode) return;
        pendingMode = null;
        const group = groups.find(
          (group) =>
            group.sessionId === host.closest(".doc-group")?.dataset.vnGroup,
        );
        if (!group?.active) return;
        host.dataset.layoutReady = "true";
        host.dataset.mode = data.mode === "pages" ? "single" : "all";
        host.dataset.page = data.page;
        host.dataset.documentScroll = Number.isFinite(data.scrollY) ? Math.max(0, Math.min(10000000, data.scrollY)) : 0;
        group.previewOptions ??= {};
        group.previewOptions[group.active] = {
          mode: host.dataset.mode,
          page: data.page,
          scrollY: Number(host.dataset.documentScroll),
        };
        clearTimeout(persist);
        persist = setTimeout(saveUISession, 180);
      };
      window.addEventListener("message", rememberHTML);
      vn.htmlListeners ??= new Map();
      vn.htmlListeners.set(host, () => {
        window.removeEventListener("message", rememberHTML);
        clearTimeout(persist);
        viewportObserver.disconnect();
      });
      sheet.append(iframe);
      host.append(sheet);
    } else {
      const controller = new AbortController();
      vn.pdfLoads ??= new Map();
      vn.pdfLoads.set(host, controller);
      guard(async () => {
        try {
          await drawPDF(host, host.dataset.url, {
            mode: host.dataset.mode,
            page: +host.dataset.page,
            signal: controller.signal,
          });
        } catch (e) {
          if (host.isConnected && !controller.signal.aborted) {
            host.innerHTML = '<p class="vn-error">' + esc(e.message) + "</p>";
            throw e;
          }
        } finally {
          vn.pdfLoads.delete(host);
        }
      });
    }
  });
}
function clearArtifactTasks(root) {
  for (const [host, observer] of vn.deferredArtifacts || [])
    if (root === document || root.contains(host)) {
      observer.disconnect();
      vn.deferredArtifacts.delete(host);
    }
  for (const [host, controller] of vn.pdfLoads || [])
    if (root === document || root.contains(host)) {
      controller.abort();
      vn.pdfLoads.delete(host);
    }
  for (const [host, cleanup] of vn.htmlListeners || [])
    if (root === document || root.contains(host)) {
      cleanup();
      vn.htmlListeners.delete(host);
    }
  for (const [host, task] of vn.pdfTasks || []) {
    if (root === document || root.contains(host)) {
      releasePDF(host, task);
      vn.pdfTasks.delete(host);
    }
  }
}
groupZoom = function (i, step) {
  const g = groups[i];
  const el = getGroupEl(i);
  if (!g || !el) return;
  g.zoom = Math.max(40, Math.min(160, (g.zoom || 100) + step));
  const label = el.querySelector(".zoomlabel");
  if (label) label.textContent = g.zoom + "%";
  const host = el.querySelector(".vn-artifact");
  if (host) {
    host.dataset.zoom = String(g.zoom);
    host.vnApplyZoom?.();
  }
  saveUISession();
};
const previewWheelTime = new WeakMap();
function changeLibraryPreviewZoom(host, step) {
  const initial = Number(host.dataset.defaultZoom) || 100;
  const zoom = step === 0 ? initial : Math.max(40, Math.min(160, (Number(host.dataset.zoom) || initial) + step));
  if (Number(host.dataset.zoom) !== zoom) {
    host.dataset.zoom = String(zoom);
    host.vnApplyZoom?.();
  }
  const label = host.closest(".vn-lib-preview")?.querySelector(".vn-lib-preview-zoom output");
  if (label && (!host.dataset.sample || host.dataset.sample === p1Selected)) label.value = zoom + "%";
}
function applyPreviewWheel(host, direction) {
  const now = performance.now();
  if (now - (previewWheelTime.get(host) ?? -100) < 55) return;
  previewWheelTime.set(host, now);
  const group = host.closest(".doc-group");
  if (group) groupZoom(Number(group.dataset.group), direction * 10);
  else changeLibraryPreviewZoom(host, direction * 10);
}
document.addEventListener("wheel", (event) => {
  const target = event.target;
  if (!(target instanceof Element) || !event.deltaY) return;
  if (event.ctrlKey || event.metaKey) {
    const viewport = target.closest(".preview-content,.tpl-preview-scroll");
    const host = target.closest(".vn-artifact") || viewport?.querySelector(".vn-artifact");
    if (!host) return;
    event.preventDefault();
    applyPreviewWheel(host, -Math.sign(event.deltaY));
    return;
  }
  const strip = target.closest(".filetabbar")?.querySelector(".filetabs");
  if (!strip || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      strip.scrollWidth <= strip.clientWidth) return;
  const before = strip.scrollLeft;
  strip.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1);
  if (strip.scrollLeft !== before) event.preventDefault();
}, { passive: false });
function vnDownload(url, name = "VibeNotes 文件", detail = "") {
  vnExportPanel({ name, detail, prepare: () => ({ url }) });
}
function vnExportPanel({ name, detail, choices, prepare }) {
  const picker = typeof window.showSaveFilePicker === "function";
  modal("导出文件",
    `<p class="vn-dialog-context"><strong>${esc(name)}</strong>${detail ? `<span>${esc(detail)}</span>` : ""}</p>
    ${choices ? `<div class="field"><label for="vnExportKind">导出内容</label><select id="vnExportKind">${choices.map(({ id, label }) => `<option value="${id}">${esc(label)}</option>`).join("")}</select></div>` : ""}
    <div class="field"><label for="vnExportLocation">保存位置</label><select id="vnExportLocation">
    ${picker ? '<option value="picker">选择文件夹和文件名</option>' : ""}
    <option value="browser">浏览器下载位置</option></select>
    <p class="hint">${picker ? "确认后可以选择本地目录并修改文件名。" : "浏览器会按下载设置保存文件或询问保存位置。"}</p></div>
    <p class="hint" data-transfer-status role="status"></p>`,
    '<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" id="vnExportConfirm">导出文件</button>');
  const button = $("#vnExportConfirm");
  button.onclick = () => guard(async () => {
    const choice = choices?.find(({ id }) => id === $("#vnExportKind").value);
    const filename = choice?.name || name;
    let destination;
    button.disabled = true;
    const status = $("[data-transfer-status]");
    try {
      if ($("#vnExportLocation").value === "picker") {
        try {
          destination = await window.showSaveFilePicker({ suggestedName: filename });
        } catch (error) {
          if (error.name === "AbortError") return;
          if (error.name !== "SecurityError" && error.name !== "NotAllowedError") throw error;
          $("#vnExportLocation").value = "browser";
          status.textContent = "此浏览器窗口无法选择文件夹，请确认通过浏览器下载。";
          return;
        }
      }
      if (!button.isConnected) return;
      status.textContent = "正在准备文件…";
      const file = await prepare(choice?.id);
      if (!file || !button.isConnected) return;
      if (destination) {
        const response = file.url && await fetch(file.url);
        if (response && !response.ok) throw new Error("无法读取导出文件");
        const stream = await destination.createWritable();
        if (response?.body) await response.body.pipeTo(stream);
        else {
          await stream.write(file.blob || await response.blob());
          await stream.close();
        }
      } else {
        const a = document.createElement("a");
        a.href = file.url || URL.createObjectURL(file.blob);
        a.download = filename;
        a.click();
        if (!file.url) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      if (button.isConnected) closeModal();
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
}
function vnExportDocument(n, selected, pinned) {
  const receipt = pinned || vn.exports[n.id]?.find(e => e.revision === n.rev);
  const revision = n.rev;
  const kinds = [
    ...(isVNote(n)?[
      {id:"vnote",label:"VNOTE · 发布包",name:n.title+".vnote"},
      {id:"authoring",label:"VNOTE · 创作包（含正文、私有说明与源码）",name:n.title+"-authoring.vnote"}
    ]:[]),
    { id: n.type, label: n.type.toUpperCase() + " 成品", name: n.title + "." + n.type },
    ...(n.type === "pptx" ? [{ id: "pdf", label: "PDF 转换预览", name: n.title + ".pdf" }] : []),
    { id: "source", label: "可编辑源码", name: isVNote(n)?n.title+".md":sourceFileName(n) },
    { id: "rules", label: "读写说明", name: n.title + "-INSTRUCTIONS.md" },
    { id: "zip", label: n.type === "html" ? "离线文件包" : "源码和资源", name: n.title + "-source.zip" },
    { id: "share", label: "可编辑分享包", name: n.title + "-note.zip" },
  ];
  if (selected && !kinds.some(({ id }) => id === selected)) return toast("此文档类型不支持该导出");
  vnExportPanel({
    name: n.title,
    detail: (receipt ? `成品 r${receipt.revision} · ` : "成品将按已保存正文生成 · ") +
      `正文 r${revision}` + (isNoteDirty(n.id) ? " · 成品不含未保存的草稿" : ""),
    choices: selected ? kinds.filter(({ id }) => id === selected) : kinds,
    async prepare(kind) {
      const blob = (content) => ({ blob: new Blob([content], { type: "text/plain;charset=utf-8" }) });
      switch (kind) {
        case "source":
          return isNoteDirty(n.id) ? blob(drafts.get(draftKey(n.id, "content")) ?? n.body) : { url: endpoint(n) + "/source" };
        case "rules":
          return blob(drafts.get(draftKey(n.id, "instructions")) ?? n.rules);
        case "share":
          if (isNoteDirty(n.id)) throw new Error("请先保存草稿，再导出分享包");
          return { url: endpoint(n) + "/package" };
        case "zip":
          if (n.type !== "html") return { url: endpoint(n) + "/source-package" };
      }
      if (!pinned && (vn.saving.has(n.id) || vn.raw.get(n.id)?.revision !== revision))
        throw new Error("正文正在保存或版本已变化，请确认最新修订后重新导出");
      if (!receipt && isNoteDirty(n.id)) throw new Error("请先保存草稿再生成成品");
      const e = receipt || await renderDocument(n.id);
      if (!e) throw new Error("未生成成品，导出已停止");
      if (!pinned && (e.revision !== revision || vn.raw.get(n.id)?.revision !== revision))
        throw new Error("生成期间正文已更新，请确认最新修订后重新导出");
      if(kind==="vnote"||kind==="authoring"){
        if(!e.vnote)throw new Error("请先生成增强文档成品");
        return {url:e.vnote.url+(kind==="authoring"?"?kind=authoring":"")};
      }
      if (kind === "zip") return { url: "/api/exports/" + e.id + "/package" };
      if (kind === "pdf" && n.type === "pptx") {
        if (e.previewStatus !== "ready") throw new Error("缺少 LibreOffice 转换 PDF");
        return { url: e.previewUrl };
      }
      return { url: e.url + "?download=1" };
    },
  });
}
exportAs = function (kind) {
  const n = notes.find((n) => n.id === groups[dropdownGroup]?.active);
  closeDropdown();
  if (n) vnExportDocument(n, kind);
};
function vnExportReceipt(id) {
  const n = notes.find((note) => vn.exports[note.id]?.some((receipt) => receipt.id === id));
  const receipt = n && vn.exports[n.id].find((item) => item.id === id);
  if (receipt?.vnote) return vnExportDocument(n, undefined, receipt);
  if (receipt) vnDownload(receipt.url + "?download=1", n.title + "." + n.type, `成品 r${receipt.revision} · 正文 r${n.rev}`);
}
async function vnReview(eid) {
  const e = await api("/api/exports/" + eid + "/meta");
  modal(
    "成品审阅 · r" + e.revision,
    `<p>${e.format.toUpperCase()} · ${e.pages} 页/节 · ${Math.round(e.size / 1024)} KB</p><p class="hint">SHA-256 ${esc(e.sha256)}</p><div class="rule-card">${e.diagnostics.length ? e.diagnostics.map((d) => `<p><strong>${esc(d.code)}</strong> · ${esc(d.message)}${d.suggestion ? "<br>" + esc(d.suggestion) : ""}</p>`).join("") : "未发现自动检查错误。请结合实际页面审查内容与排版。"}</div><div class="vn-review-row"><input id="vnReviewComment" placeholder="修改意见（可选）"><button class="btn" onclick="vnSubmitReview('${eid}','needs_changes')">需要修改</button><button class="btn primary" onclick="vnSubmitReview('${eid}','accepted')">接受成品</button></div><div style="margin-top:14px">${e.reviews.map((r) => `<p>${r.decision === "accepted" ? "已接受" : "需要修改"} · ${esc(r.comment)} · ${esc(r.createdAt)}</p>`).join("")}</div>`,
    `<button class="btn" onclick="copyText('${esc(e.reviewUrl)}')">复制审阅链接</button><button class="btn" onclick="closeModal()">关闭</button>`,
    true,
  );
}
async function vnSubmitReview(eid, decision) {
  await api("/api/exports/" + eid + "/reviews", {
    method: "POST",
    body: { decision, comment: $("#vnReviewComment").value },
  });
  toast("审阅意见已保存");
  await vnReview(eid);
}

openNew = function (pid, preferredId = "daily") {
  if (!pid) return newProject();
  newTarget = pid;
  modal("新建 Note",
    `<div class="vn-create-fields"><div class="field"><label for="newTitle">文档名称</label><input id="newTitle" placeholder="例如：系统架构说明"></div>
    <div class="field"><label for="newFormat">文档格式</label><select id="newFormat" onchange="updateNewFormat()"><option value="pdf">PDF · 出版文档</option><option value="pptx">PPTX · 演示文稿</option><option value="html">HTML · 交互文档</option></select></div></div>
    <fieldset class="vn-template-field"><legend>使用模板</legend><div id="newTemplate" class="vn-template-choices" onchange="vnUpdateStarter()"></div></fieldset>
    <div id="newLogOptions" hidden><div class="vn-create-fields">
      <div class="field"><label for="newLogDate">起始日期</label><input id="newLogDate" type="date" required min="0001-01-01" max="9999-12-24" oninput="vnUpdateStarter()"></div>
      <div class="field"><label for="newLogSpan">工作日志 · 一天一页</label><select id="newLogSpan" onchange="vnUpdateStarter()">
        <option value="one">当天一页</option><option value="workweek">五天，跳过周末</option><option value="week">连续七天</option><option value="empty">单日空稿，日期留空</option>
      </select></div>
    </div></div>
    <label class="vn-option"><input id="newUseExample" type="checkbox" onchange="vnUpdateStarter()">使用模板中的预览内容</label>`,
    '<button class="btn" onclick="closeModal()">取消</button><button id="vnCreateNote" class="btn primary" onclick="guard(createNote)">创建 Note</button>', true);
  const preferred=templates.find(t=>t.id===preferredId);
  $("#newLogDate").value = VNLogDates.localDay();
  $("#newFormat").value = preferred?.type || "pdf";
  updateNewFormat(preferredId);
  // Keep the selected log in view while choosing its dates. Only scroll
  // the list, so the modal header and the editor behind it stay in place.
  if (!$("#newLogOptions").hidden) {
    const list = $("#newTemplate");
    const card = list.querySelector("input:checked").closest("label");
    list.scrollTop = card.getBoundingClientRect().top - list.getBoundingClientRect().top
      - (list.clientHeight - card.offsetHeight) / 2;
  }
  $("#newTitle").focus();
};
updateNewFormat = function (preferredId) {
  const kind = $("#newFormat").value;
  const candidates = templates.filter(t=>t.id!=="blank" && t.type===kind);
  const selected = candidates.find(t=>t.id===preferredId)?.id || "blank";
  const choices=[{id:"blank",name:"空白文档",desc:"从空白正文开始，自行组织内容。"},...candidates];
  $("#newTemplate").innerHTML = choices.map(t=>
      `<label class="vn-template-choice"><input type="radio" name="vnNewTemplate" value="${esc(t.id)}" ${t.id === selected ? "checked" : ""}>
      ${t.id === "blank" ? `<span class="vn-template-mini">${ic("file")}</span>` : `<img class="vn-template-mini" src="${esc(libraryCover("templates", t.id, kind))}" alt="" loading="lazy">`}
      <span><strong>${esc(t.name)}</strong><small>${esc(t.desc || t.english || "含编写规则、版式与起稿内容")}</small></span></label>`).join("");
  vnUpdateStarter();
};
function vnUpdateStarter() {
  const choice = $('input[name="vnNewTemplate"]:checked');
  $("#vnCreateNote").disabled = !choice;
  const example = $("#newUseExample");
  example.disabled = !choice || choice.value === "blank";
  if (example.disabled) example.checked = false;
  const template = templates.find(t => t.id === choice?.value);
  const journal = !example.checked && VNLogDates.isDailyLog(template);
  $("#newLogOptions").hidden = !journal;
  const date = $("#newLogDate"), span = $("#newLogSpan");
  date.disabled = !journal || span.value === "empty";
  span.disabled = !journal;
  const title = $("#newTitle");
  title.placeholder = !date.disabled && date.validity.valid
    ? VNLogDates.logDraft(template, date.value, span.value).title
    : "例如：系统架构说明";
}
createNote = async function () {
  const tid = $('input[name="vnNewTemplate"]:checked')?.value;
  if (!tid || $("#vnCreateNote").disabled) return;
  const body = {
    title: $("#newTitle").value.trim(),
    type: $("#newFormat").value,
    useExample: $("#newUseExample").checked,
  };
  if (tid !== "blank") body.templateId = tid;
  const date = $("#newLogDate");
  if (!date.disabled && !body.useExample) {
    if (!date.reportValidity()) return;
    const template = templates.find(t => t.id === tid);
    const draft = VNLogDates.logDraft(template, date.value, $("#newLogSpan").value);
    body.content = draft.content;
    body.title ||= draft.title;
  }
  const button = $("#vnCreateNote"), pid = newTarget;
  button.disabled = true;
  try {
    const n = await api(`/api/projects/${pid}/notes`, { method: "POST", body });
    acceptNote(n);
    const openCreated = button.isConnected;
    if (openCreated) closeModal();
    if (tid !== "blank")
      p1Assets[pid] = assetViews(pid, await api(`/api/projects/${pid}/assets`));
    state.expanded.add(pid);
    if (openCreated && !$("#modalroot .modal")) {
      groups[0].layout = "both";
      openNote(n.id, 0);
    }
  } finally {
    if (button.isConnected) button.disabled = false;
  }
};
createProject = async function () {
  const p = await api("/api/projects", {
    method: "POST",
    body: {
      name: $("#pname").value,
      description: $("#pdesc").value,
      instructions: $("#prules").value,
    },
  });
  closeModal();
  acceptProject(p);
  openProject(p.id);
};
editProjectRules = function () {
  const p = proj();
  modal(
    "项目说明",
    `<div class="field"><label>项目名称</label><input id="vnProjectName" value="${esc(p.name)}"></div><div class="field"><label>背景说明</label><textarea id="vnProjectDesc">${esc(p.desc)}</textarea></div><div class="field"><label>项目读写说明</label><textarea id="editPrules" rows="9">${esc(p.rules)}</textarea></div>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(vnSaveProject)">保存说明</button>`,
  );
};
async function vnSaveProject() {
  const p = proj();
  const saved = await api("/api/projects/" + p.id, {
    method: "PATCH",
    body: {
      expectedRevision: p.revision,
      name: $("#vnProjectName").value,
      description: $("#vnProjectDesc").value,
      instructions: $("#editPrules").value,
    },
  });
  closeModal();
  acceptProject(saved);
  render();
}
async function vnArchiveProject(pid) {
  const p = projects.find((p) => p.id === pid);
  const pending = notes.filter(
    (note) => note.project === pid && isNoteDirty(note.id),
  );
  modal(
    "归档项目",
    `<p>归档 ${esc(p.name)} 及其文档？历史、资产和成品会保留，可在回收站恢复。</p>${pending.length ? `<p class="hint">${pending.length} 份文档有未保存草稿：${pending.map((note) => esc(note.title)).join("、")}。</p>` : ""}`,
    `<button class="btn" onclick="closeModal()">取消</button>${pending.length ? `<button class="btn" onclick="guard(()=>vnConfirmArchive('${pid}',true))">保存并归档</button>` : ""}<button class="btn danger-item" onclick="guard(()=>vnConfirmArchive('${pid}'))">${pending.length ? "放弃草稿并归档" : "归档项目"}</button>`,
  );
}
async function vnConfirmArchive(pid, save = false) {
  if (save)
    for (const note of notes.filter(
      (note) => note.project === pid && isNoteDirty(note.id),
    )) {
      const i = groups.findIndex((group) => group.ids.includes(note.id));
      if (i < 0) {
        toast("请先打开并保存待归档的草稿");
        return;
      }
      const previous = groups[i].active;
      groups[i].active = note.id;
      vn.switchAfterSave = true;
      let saved;
      try {
        saved = await saveGroup(i);
      } finally {
        groups[i].active = previous;
        vn.switchAfterSave = false;
      }
      if (!saved) return;
    }
  const p = projects.find((p) => p.id === pid);
  await api("/api/projects/" + pid, {
    method: "DELETE",
    body: { expectedRevision: p.revision },
  });
  for (const note of notes.filter((note) => note.project === pid)) {
    for (const tab of ["content", "instructions", "formatRules"])
      drafts.delete(draftKey(note.id, tab));
    vn.bases.delete(note.id);
  }
  state.dirty = drafts.size > 0;
  saveDraftCache();
  for (const g of groups) {
    g.ids = g.ids.filter(
      (id) => notes.find((n) => n.id === id)?.project !== pid,
    );
    if (!g.ids.includes(g.active)) g.active = g.ids[0] || null;
  }
  closeModal();
  state.view = "mine";
  await refreshData();
}
contextAction = function (k) {
  const id = ctxTarget,
    n = notes.find((n) => n.id === id);
  closeFileContext();
  if (!n) return;
  if (k === "open") return openFromSidebar(id);
  if (k === "link") return copyLink("note", id);
  if (k === "rename") {
    modal(
      "重命名文件",
      `<div class="field"><label>名称（保留 .${typeDef(n).displayExt} 后缀）</label><input id="ctxRename" value="${esc(n.title)}"></div>`,
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(()=>contextRename('${id}'))">保存</button>`,
    );
    return;
  }
  if (k === "duplicate") return guard(() => vnDuplicate(id));
  if (k === "delete")
    modal(
      "删除文件",
      `<p>删除 ${esc(fileName(n))}？保存的正文、历史及成品可从回收站恢复。</p>${isNoteDirty(id) ? '<p class="hint">此操作会放弃未保存草稿。</p>' : ""}`,
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn danger-item" onclick="guard(()=>contextDelete('${id}'))">删除文件</button>`,
    );
};
contextRename = async function (id) {
  const n = notes.find((n) => n.id === id);
  acceptNote(
    await api(endpoint(n), {
      method: "PATCH",
      body: { expectedRevision: n.rev, title: $("#ctxRename").value },
    }),
  );
  closeModal();
  render();
  toast("已重命名，链接保持不变");
};
async function vnDuplicate(id, savedOnly = false) {
  const n = notes.find((n) => n.id === id);
  if (isNoteDirty(id) && !savedOnly) {
    modal(
      "复制文档",
      `<p>${esc(n.title)} 有未保存草稿。选择要复制的版本。</p>`,
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn" onclick="guard(()=>vnDuplicate('${id}',true));closeModal()">复制已保存版本 r${n.rev}</button><button class="btn primary" onclick="guard(()=>vnSaveAndDuplicate('${id}'))">保存并复制</button>`,
    );
    return;
  }
  let title = n.title + " 副本",
    i = 2;
  while (notes.some((x) => x.project === n.project && x.title === title))
    title = n.title + " 副本 " + i++;
  acceptNote(
    await api(endpoint(n) + "/copy", { method: "POST", body: { title } }),
  );
  renderSidebar();
  toast("已创建副本");
}
async function vnSaveAndDuplicate(id) {
  const index = groups.findIndex((group) => group.ids.includes(id));
  if (index < 0) return;
  const previous = groups[index].active;
  groups[index].active = id;
  let saved;
  try {
    saved = await saveGroup(index);
  } finally {
    groups[index].active = previous;
  }
  if (saved) {
    closeModal();
    await vnDuplicate(id, true);
  }
}
contextDelete = async function (id) {
  const n = notes.find((n) => n.id === id);
  await api(endpoint(n), {
    method: "DELETE",
    body: { expectedRevision: n.rev },
  });
  for (const t of ["content", "instructions", "formatRules"])
    drafts.delete(draftKey(id, t));
  vn.bases.delete(id);
  for (const g of groups) {
    g.ids = g.ids.filter((x) => x !== id);
    if (g.active === id) g.active = g.ids[0] || null;
  }
  notes = notes.filter((x) => x.id !== id);
  state.dirty = drafts.size > 0;
  closeModal();
  render();
  saveDraftCache();
};
const menuAction = runMenu;
exportHint = function (kind, n) {
  return kind === "source"
    ? "." + typeDef(n).sourceExt
    : kind === "zip"
      ? "离线文件包"
      : "." + kind;
};
runMenu = function (action) {
  const n = notes.find((n) => n.id === groups[dropdownGroup]?.active);
  if (!n) return;
  closeDropdown();
  if (action === "office") {
    modal(
      "呈现与交付方式",
      `<div class="rule-card"><h4>${isVNote(n)?"VNOTE / HTML":esc(n.type.toUpperCase())} 文档</h4><p>正文：${esc(typeDef(n).language)}；读写说明与格式规范独立保存。</p><p>PDF 为真实打印文件；PPTX 包含原生文字、表格和基础图表，预览来自同一文件的实际转换；HTML 为资源内嵌的离线成品。</p><p>源码是维护入口。外部 Office 修改请作为独立交付保存；图示、公式与复杂图表的图形编辑边界见渲染诊断。</p></div>`,
      `<button class="btn" onclick="closeModal()">关闭</button>`,
    );
    return;
  }
  if (action === "duplicate") return guard(() => vnDuplicate(n.id));
  if (action === "rename") {
    ctxTarget = n.id;
    return contextAction("rename");
  }
  if (action === "delete") {
    ctxTarget = n.id;
    return contextAction("delete");
  }
  if (action === "move") {
    modal(
      "移动文档",
      `<div class="field"><label>目标项目</label><select id="vnMoveProject">${projects
        .filter((p) => p.id !== n.project)
        .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`)
        .join(
          "",
        )}</select><p class="hint">引用项目资产的文档需先处理资产归属。</p></div>`,
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(()=>vnMoveNote('${n.id}'))">移动</button>`,
    );
    return;
  }
  if (action === "info") {
    modal(
      "文件详情",
      `<div class="rule-card">${esc(fileName(n))}<p>${n.type.toUpperCase()} · r${n.rev}</p><p>模板 ${esc(n.template)} / ${esc(n.tplVersion || "")}</p><p class="hint">${esc(n.id)}</p></div>`,
      `<button class="btn" onclick="runMenu('move')">移动至项目</button><button class="btn danger-item" onclick="runMenu('delete')">删除</button>`,
    );
    return;
  }
  return menuAction(action);
};
async function vnMoveNote(id) {
  const n = notes.find((n) => n.id === id);
  if (isNoteDirty(id)) {
    toast("请先保存草稿，再移动文档与其历史");
    return;
  }
  acceptNote(
    await api(endpoint(n) + "/move", {
      method: "POST",
      body: { expectedRevision: n.rev, projectId: $("#vnMoveProject").value },
    }),
  );
  closeModal();
  render();
}
renameNote = async function () {
  const n = note();
  acceptNote(
    await api(endpoint(n), {
      method: "PATCH",
      body: { expectedRevision: n.rev, title: $("#renameTitle").value },
    }),
  );
  closeModal();
  render();
};
p1SaveDecor = async function (i) {
  const n = notes.find((n) => n.id === groups[i]?.active);
  if (!n) return;
  if (isNoteDirty(n.id)) {
    toast("请先保存草稿，再保存渲染配置");
    return;
  }
  const renderConfig = structuredClone(n.renderConfig);
  // The dialog edits a subset of the effective design. Preserve all untouched
  // fields and leave absent values inherited when saving another preference.
  const controls = [
    ...["header", "footer"].flatMap(part => [
      ["chrome."+part+".enabled", "#p1"+part+"On"],
      ["chrome."+part+".left", "#p1"+part+"Left"],
      ["chrome."+part+".right", "#p1"+part+"Right"],
    ]),
    ["chrome.pageNumbers.enabled", "#p1Numbers"],
    ["chrome.showOnFirstPage", "#p1First"],
  ];
  const read = el => el.type === "checkbox" ? el.checked : el.value;
  function assign(key,value) {
    if (Object.hasOwn(renderConfig.overrides ?? {}, key) || Object.hasOwn(renderConfig.templateOverrides ?? {}, key)) {
      (renderConfig.overrides ??= {})[key] = value;
    } else if (key.endsWith(".id")) {
      renderConfig[key.split(".")[0]+"Id"] = value;
    } else {
      const parts = key.split("."), last = parts.pop();
      let current = renderConfig;
      for (const k of parts) current = current[k] ??= {};
      current[last] = value;
    }
  }
  if (!isVNote(n)) for (const [key,id] of controls) {
    const el = $(id);
    if (!renderConfig.designVersion || String(read(el)) !== el.dataset.initial)
      assign(key, read(el));
  }
  for (const [key,id] of [["theme.id","#vnTheme"],["layout.id","#vnLayout"]]) {
    const el = $(id);
    if (el && el.value !== el.dataset.initial) assign(key, el.value);
  }
  const publication = $("#vnPublicationStyle");
  if (publication) {
    if (publication.value) renderConfig.publicationStyle = publication.value;
    else delete renderConfig.publicationStyle;
  }
  if (n.type === "html" && !isVNote(n))
    renderConfig.html = {
      ...n.renderConfig.html,
      mode: $("#p1ReadMode").value,
    };
  acceptNote(
    await api(endpoint(n), {
      method: "PATCH",
      body: { expectedRevision: n.rev, renderConfig },
    }),
  );
  closeModal();
  render();
  refreshPreviews(n.id);
  toast("渲染配置已保存；重新生成后作用于成品");
};
updatePreference = function (id, key, value) {
  const n = notes.find((note) => note.id === id);
  if (!n) return;
  closeDropdown();
  if (key === "columns")
    return guard(async () => {
      if (isNoteDirty(id)) {
        toast("请先保存草稿，再修改文档分栏");
        return;
      }
      acceptNote(
        await api(endpoint(n), {
          method: "PATCH",
          body: {
            expectedRevision: n.rev,
            renderConfig: n.renderConfig.designVersion
              ? { ...n.renderConfig, overrides: { ...n.renderConfig.overrides, "paper.columns.count": Number(value) } }
              : { ...n.renderConfig, columns: value },
          },
        }),
      );
      render();
      toast("分栏配置已保存；重新生成后作用于实际 PDF");
    });
  if (key === "mode" && ["single", "all"].includes(value)) {
    pref(n).mode = value;
    for (const group of groups)
      if (group.active === id) {
        group.previewOptions ??= {};
        group.previewOptions[id] = {
          ...(group.previewOptions[id] || {}),
          mode: value,
          page: 0,
        };
      }
    refreshPreviews(id);
    saveUISession();
  }
};
renderNoteExtra = function (n) {
  if (state.tab === "history") {
    queueMicrotask(() => guard(() => vnLoadHistory(n)));
    return `<div class="page" data-history="${n.id}"><h2>修订历史</h2><p class="page-sub">读取已提交的版本…</p></div>`;
  }
  const baseline = noteText(n, "content"),
    draft = drafts.get(draftKey(n.id, "content")) ?? baseline;
  return `<div class="page"><h2>本地变更</h2><p class="page-sub">保存基线 r${n.rev} 与当前草稿</p><div class="rule-card vn-diff">${vnDiff(baseline, draft)}</div><button class="btn" onclick="guard(()=>vnResolveConflict())">比较最新外部版本</button></div>`;
};
function vnDiff(a, b) {
  const old = a.split("\n"),
    current = b.split("\n");
  if (a === b) return "没有未保存变更";
  let i = 0;
  while (i < old.length && i < current.length && old[i] === current[i]) i++;
  let j = 0;
  while (
    j < old.length - i &&
    j < current.length - i &&
    old[old.length - 1 - j] === current[current.length - 1 - j]
  )
    j++;
  return (
    old
      .slice(Math.max(0, i - 3), i)
      .map((x) => "  " + esc(x))
      .join("\n") +
    "\n" +
    old
      .slice(i, old.length - j)
      .map((x) => '<div class="removed">− ' + esc(x) + "</div>")
      .join("") +
    current
      .slice(i, current.length - j)
      .map((x) => '<div class="added">+ ' + esc(x) + "</div>")
      .join("") +
    "\n" +
    current
      .slice(current.length - j, current.length - j + 3)
      .map((x) => "  " + esc(x))
      .join("\n")
  );
}
async function vnLoadHistory(n) {
  const [history, exports] = await Promise.all([
      api(endpoint(n) + "/history"),
      loadExports(n),
    ]),
    el = document.querySelector(`[data-history="${n.id}"]`);
  if (!el) return;
  el.innerHTML = `<h2>修订历史</h2><p class="page-sub">恢复旧版会创建新 revision，保留当前历史。</p>${history.map((h) => `<div class="vn-history-row"><strong>r${h.revision}</strong><span>${esc(h.updatedAt)}</span><span class="grow"></span><button class="btn small" onclick="guard(()=>vnShowHistory('${n.id}',${h.revision}))">阅读 / 恢复</button></div>`).join("")}<h2 style="margin-top:28px">成品历史</h2>${exports.map((e) => `<div class="vn-history-row"><strong>${e.format.toUpperCase()} r${e.revision}</strong><span>${e.pages} 页/节 · ${esc(e.createdAt)}</span><span class="grow"></span><button class="btn small" onclick="vnOpenExport('${n.id}','${e.id}')">预览</button><button class="btn small" onclick="guard(()=>vnReview('${e.id}'))">审阅</button></div>`).join("") || '<p class="hint">尚无成品。</p>'}`;
}
async function vnShowHistory(id, r) {
  const n = notes.find((n) => n.id === id),
    h = await api(endpoint(n) + "/history/" + r);
  modal(
    "历史快照 · r" + r,
    `<div class="field"><label>正文</label><textarea rows="12" readonly>${esc(h.content)}</textarea></div><details><summary>双规范与渲染配置</summary><pre class="vn-diff">${esc(h.instructions + "\n\n" + h.format + "\n\n" + JSON.stringify(h.renderConfig, null, 2))}</pre></details><details><summary>与当前版本比较</summary><div class="vn-diff">${vnDiff(h.content, n.body)}</div></details>`,
    `<button class="btn" onclick="closeModal()">关闭</button><button class="btn primary" onclick="guard(()=>vnRestoreHistory('${id}',${r}))">恢复为新版本</button>`,
    true,
  );
}
async function vnRestoreHistory(id, r) {
  const n = notes.find((n) => n.id === id);
  if (isNoteDirty(id)) {
    toast("请先保存或放弃草稿再恢复历史");
    return;
  }
  acceptNote(
    await api(endpoint(n) + "/restore-history", {
      method: "POST",
      body: { expectedRevision: n.rev, revision: r },
    }),
  );
  closeModal();
  render();
  toast("已恢复为新修订");
}
function vnOpenExport(id, eid) {
  vn.selected[id] = eid;
  openNote(id);
  setGroupTab(activeGroup, "content");
  refreshPreviews(id);
}

const shellTemplates = renderTemplateWorkspace;
renderTemplateWorkspace = function () {
  shellTemplates();
  if (!vnGalleryDetail && !tplEditing) {
    for (const el of document.querySelectorAll(".vn-intro"))
      if (el.textContent.includes("原型"))
        el.textContent =
          "完整示例、预览与缩略图来自正式生产引擎；全部示例数据均明确标识。";
    const legend = $(".m-sample-legend span:last-child");
    if (legend) legend.textContent = "真实文件 · 离线交互";
    return;
  }
  const t = tplEditing ? tplDraft : template(tplSelected),
    host = $("#tplInlinePreview");
  if (host && !tplEditing) {
    host.innerHTML = `<div class="vn-artifact" data-url="/api/templates/${t.id}/preview" data-mime="${t.type === "html" ? "text/html" : "application/pdf"}" data-zoom="50" data-default-zoom="50"></div>`;
    mountArtifacts(host);
    const label = $(".vn-detail-preview-head>span");
    if (label) label.textContent = "实际成品预览";
  }
  if (tplEditing && tplTab === "renderConfig") {
    const val = JSON.stringify(t.renderConfig || {}, null, 2),
      read = $(".vn-detail-read");
    read.innerHTML = `<textarea spellcheck="false" oninput="tplDraft.renderJSON=this.value">${esc(t.renderJSON || val)}</textarea>`;
  }
};
vnThumb = function (t) {
  return `<div class="vn-thumb" data-kind="${presentation(t)}"><img class="vn-library-thumb" src="/api/templates/${t.id}/thumbnail" alt="${esc(t.name)} 实际成品缩略图" loading="lazy"></div>`;
};
vnDownloadTemplate = function (id) {
  vnDownload("/api/templates/" + id + "/download", template(id).name + "-template.zip", "模板、编写规则与资源");
};
const editTemplateShell = editTemplate;
editTemplate = function (id) {
  if (id && template(id).builtin) {
    vnCloneTemplate(id);
    return;
  }
  editTemplateShell(id);
};
saveTemplate = async function () {
  if (!tplDraft) return;
  const t = tplDraft;
  let renderConfig = t.renderConfig || {};
  if (t.renderJSON) renderConfig = JSON.parse(t.renderJSON);
  const body = {
    name: t.name,
    english: t.english || "",
    description: t.desc,
    purpose: t.purpose,
    visualStyle: t.visualStyle,
    type:
      t.presentation === "ppt"
        ? "pptx"
        : t.presentation === "dashboard"
          ? "html"
          : "pdf",
    starter: t.starterBody || "",
    example: t.body,
    instructions: t.rules || "",
    format: t.formatRules || "",
    renderConfig,
    ...(t.copySourceId ? { sourceTemplateId: t.copySourceId } : {}),
  };
  const url = t.id && !t.builtin ? "/api/templates/" + t.id : "/api/templates",
    method = url === "/api/templates" ? "POST" : "PATCH";
  if (method === "PATCH") body.expectedRevision = t.revision;
  const saved = await api(url, { method, body });
  setTemplates(await api("/api/templates?view=custom"));
  tplEditing = false;
  tplDraft = null;
  previewTemplate(saved.id);
  toast("模板已保存，已有 Note 不受影响");
};
templatePreviewBody = function (t) {
  if (tplEditing) return '<p class="hint">保存模板后查看正式引擎预览。</p>';
  return `<div class="vn-artifact" data-url="/api/templates/${t.id}/preview" data-mime="${t.type === "html" ? "text/html" : "application/pdf"}" data-zoom="50" data-default-zoom="50"></div>`;
};
mTemplateSelectPage = function (value) {
  const host = $("#tplInlinePreview");
  if (host) {
    host.querySelector(".vn-artifact").dataset.page = +value;
    host.querySelector(".vn-artifact").dataset.mode = "single";
    host.querySelector(".vn-artifact").removeAttribute("data-mounted");
    mountArtifacts(host);
  }
};
mTemplateAll = function () {
  const host = $("#tplInlinePreview .vn-artifact");
  if (host) {
    host.dataset.mode = "all";
    host.removeAttribute("data-mounted");
    mountArtifacts($("#tplInlinePreview"));
  }
};
const shellComponents = p1RenderComponents;
p1RenderComponents = function () {
  shellComponents();
  if (p1Selected) {
    const c = p1Components.find((x) => x.id === p1Selected),
      host = $(".p1-comp-render");
    if (host) {
      host.innerHTML = `<div class="vn-artifact" data-url="/api/components/${c.id}/preview?format=${p1Format}" data-mime="${p1Format === "html" ? "text/html" : "application/pdf"}" data-zoom="100"></div>`;
      mountArtifacts(host);
    }
  }
  document
    .querySelectorAll(".m-sample-legend,.vn-intro,.p1-dim")
    .forEach((e) => {
      if (e.textContent.includes("非生产引擎证明"))
        e.textContent = e.textContent.replace(
          "示例输入 · 非生产引擎证明",
          "合成示例 · 实际引擎预览",
        );
      if (e.textContent.includes("原型"))
        e.textContent = e.textContent.replace(
          /原型[^。]*。?/g,
          "实际引擎预览；请核对本格式的编辑边界。",
        );
    });
};
mCompPreview = function (c, k, small = false) {
  if (small)
    return `<img class="vn-library-thumb" src="/api/components/${c.id}/thumbnail?format=${k}" alt="${esc(c.name)} 实际预览" loading="lazy">`;
  return "";
};
p1CopyComponent = function () {
  const entry=vn.componentById.get(p1Selected);
  if(entry)copyText(window.VNStudy?.serialize(entry,p1Format)??entry.snippets[p1Format]);
};
p1InsertComp = function () {
  const c = vn.componentById.get(p1Selected);
  if (p1Format === "html") {
    const targets = notes.filter(n=>n.type==="html"&&(isVNote(n)?!!c.snippets.pdf:!!c.motion||!!c.foundation));
    const selector = targets.length
      ? `<div class="field"><label for="p1Target">加入现有文档</label><select id="p1Target" data-component="${esc(c.id)}">${targets.map((n) => `<option value="${n.id}">${esc(projectOf(n).name)} / ${esc(fileName(n))}</option>`).join("")}</select></div>`
      : "";
    modal(
      "使用交互组件",
      targets.length
        ? `<p>将样例加入文档草稿，或创建一份独立的 HTML 示例。样例数据仅用于演示。</p>${selector}`
        : "<p>复制完整源码，或在当前项目创建独立交互文档。</p>",
      `<button class="btn" onclick="p1CopyComponent()">复制源码</button><button class="btn ${targets.length ? "" : "primary"}" onclick="guard(vnCreateHTMLComponent)">创建示例文档</button>${targets.length ? '<button class="btn primary" onclick="guard(p1ConfirmInsert)">插入草稿</button>' : ""}`,
    );
    return;
  }
  const targets = notes.filter((n) => n.type === p1Format && (!c.foundation || vn.raw.get(n.id)?.renderConfig?.designVersion));
  if (!targets.length) {
    toast("请先创建对应格式的 Note");
    return;
  }
  modal(
    "插入组件",
    `<p class="hint">追加到未保存草稿，保留原内容。样例是合成数据。</p><div class="field"><label>目标文件</label><select id="p1Target" data-component="${esc(c.id)}">${targets.map((n) => `<option value="${n.id}">${esc(projectOf(n).name)} / ${esc(fileName(n))}</option>`).join("")}</select></div>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(p1ConfirmInsert)">插入草稿</button>`,
  );
};
async function vnCreateHTMLComponent() {
  const pid = state.project || projects[0]?.id;
  if (!pid) {
    toast("请先创建项目");
    return;
  }
  const c = vn.componentById.get(p1Selected),
    n = await api("/api/projects/" + pid + "/notes", {
      method: "POST",
      body: {
        title: c.name + " " + Date.now().toString().slice(-5),
        type: "html",
        content: c.foundation
          ? `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.name)}</title></head><body><main><h1>${esc(c.name)}</h1>${VNStudy.serialize(c, "html")}</main></body></html>`
          : c.snippets.html,
        useExample: true,
      },
    });
  acceptNote(n);
  closeModal();
  openNote(n.id);
}

function vnUploadPanel({ title, detail, accept, action, submit, multiple = false }) {
  modal(title,
    `<p class="hint">${esc(detail)}</p><label class="vn-upload-zone" for="vnUploadFiles">${ic("file")}<strong>拖放文件到这里</strong><span>或点击选择文件</span></label>
    <input class="vn-file-input" id="vnUploadFiles" type="file" aria-label="选择文件" ${accept ? `accept="${esc(accept)}"` : ""} ${multiple ? "multiple" : ""}>
    <ul class="vn-upload-files" aria-live="polite"></ul>`,
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" id="vnUploadConfirm" disabled>${esc(action)}</button>`);
  const input = $("#vnUploadFiles"), zone = $(".vn-upload-zone"), list = $(".vn-upload-files"), button = $("#vnUploadConfirm");
  let files = [];
  function select(items) {
    files = [...items].slice(0, multiple ? undefined : 1);
    list.replaceChildren(...files.map((file) => {
      const row = document.createElement("li");
      row.textContent = `${file.name} · ${Math.ceil(file.size / 1024)} KiB`;
      return row;
    }));
    button.disabled = !files.length;
  }
  input.onchange = () => select(input.files);
  zone.ondragover = (event) => { event.preventDefault(); zone.classList.add("dragging"); };
  zone.ondragleave = () => zone.classList.remove("dragging");
  zone.ondrop = (event) => {
    event.preventDefault();
    zone.classList.remove("dragging");
    if (input.disabled) return;
    select(event.dataTransfer.files);
  };
  button.onclick = () => guard(async () => {
    input.disabled = button.disabled = true;
    try {
      await submit(files);
      if (button.isConnected) closeModal();
    } finally {
      if (button.isConnected) input.disabled = button.disabled = false;
    }
  });
}
function vnUploadAssets() {
  const pid = state.project;
  vnUploadPanel({
    title: "上传项目资产",
    detail: "文件将添加到当前项目的共享 assets 目录。支持图片、SVG、OBJ 模型、视频、文本、数据及字体，单文件最大 20 MiB。",
    accept: ".png,.jpg,.jpeg,.gif,.webp,.svg,.obj,.mp4,.webm,.json,.csv,.txt,.css,.js,.ttf,.otf,.woff,.woff2",
    action: "上传文件",
    multiple: true,
    submit: (files) => p1UploadAssets({ files }, pid),
  });
}
function vnPickBackup() {
  vnUploadPanel({ title: "从备份恢复", detail: "选择 VibeNotes 工作空间备份 ZIP，导入后可切换到恢复的工作空间。",
    accept: ".zip", action: "导入备份", submit: async ([file]) => {
      const button = $("#vnUploadConfirm");
      await vnImportWorkspace(file);
      if (button?.isConnected) closeModal();
    } });
}
p1AssetPath = (a) => a.reference;
p1UploadAssets = async function (input, pid = state.project) {
  for (const f of input.files) {
    try {
      await api(
        "/api/projects/" + pid + "/assets?name=" + encodeURIComponent(f.name),
        {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: await f.arrayBuffer(),
        },
      );
    } catch (e) {
      reportError(e);
    }
  }
  p1Assets[pid] = assetViews(pid, await api(`/api/projects/${pid}/assets`));
  if (state.view === "assets") render();
  toast("资产列表已更新");
};
p1AssetDownload = function (aid) {
  const asset = p1AssetList().find((a) => a.id === aid);
  if (asset) vnDownload(`/api/projects/${state.project}/assets/${aid}/content?download=1`, asset.name, "项目共享资产");
};
p1AssetPreview = async function (aid) {
  const pid = state.project;
  const asset = p1AssetList().find((item) => item.id === aid);
  if (!asset) return;
  const base = `/api/projects/${pid}/assets/${aid}`;
  const refs = await api(base + "/references");
  if (state.project !== pid) return;
  const dynamic = asset.build?.renderer === "component-data/1";
  const model = asset.mime === "model/obj";
  const preview = dynamic || model ? base + "/preview"
    : asset.mime.startsWith("image/") ? asset.data : null;
  const meta = [
    {upload:"用户上传",agent:"Agent 上传",generated:"源码构建"}[asset.origin] || "上传",
    "v" + (asset.revision || 1),
    asset.width ? asset.width + " × " + asset.height : "",
    asset.source?.reference,
    asset.license,
  ].filter(Boolean).map(esc).join(" · ");
  const hint = model ? "模型在标准关节末端的预览"
    : dynamic ? "静态预览 · " + asset.build.component + " / " + asset.build.variant : "";
  const figure = preview
    ? `<img class="p1-asset-image" src="${esc(preview)}" alt="${esc(asset.name)}"><p class="hint" id="vnAssetHint">${esc(hint)}</p>`
    : asset.mime.startsWith("video/")
      ? `<video class="p1-asset-image" controls preload="metadata" src="${esc(asset.data)}"></video>`
      : "<p>数据或文本资产，可下载原文件。</p>";
  const links = refs.notes.map(n => `<button class="navrow" onclick="closeModal();openNote('${n.id}')">${ic("file")}${esc(n.title)} ${n.viaAssets.length ? "· 间接引用" : ""}</button>`);
  modal(
    "资产详情",
    `<div class="rule-card"><strong>${esc(asset.name)}</strong><p class="p1-asset-path">${esc(asset.reference)}</p>${figure}<p class="hint">${meta}</p><p class="hint">SHA-256 ${esc(asset.sha256)}</p></div>
    <label>引用文档 (${refs.notes.length})</label>${links.join("") || '<p class="hint">暂无引用</p>'}`,
    `<button class="btn" onclick="closeModal()">关闭</button>
    ${dynamic ? '<button class="btn" id="vnCopyDeclaration">复制组件声明</button>' : ""}
    <button class="btn primary" id="vnCopyAsset">复制引用路径</button>`,
  );
  const view = document.querySelector("#modalroot img.p1-asset-image");
  view?.addEventListener("error", () => {
    view.hidden = true;
    const hint = view.nextElementSibling;
    if (hint) hint.textContent = "无法生成此文件的预览，请检查格式或下载原文件。";
  });
  document.querySelector("#vnCopyAsset").onclick = () => copyText(asset.reference);
  if (dynamic) {
    const declaration = {component:asset.build.component,variant:asset.build.variant,source:asset.reference};
    document.querySelector("#vnCopyDeclaration").onclick = () =>
      copyText(["```component", JSON.stringify(declaration,null,2), "```"].join("\n"));
  }
};
p1DeleteAsset = function (aid) {
  modal(
    "删除资产",
    "<p>删除后保留字节，可在回收站恢复。服务端会检查当前文档与静态间接依赖。</p>",
    `<button class="btn" onclick="closeModal()">取消</button><button class="btn danger-item" onclick="guard(()=>vnConfirmDeleteAsset('${aid}'))">删除</button>`,
  );
};
async function vnConfirmDeleteAsset(aid) {
  const a = p1AssetList().find((a) => a.id === aid);
  if ([...drafts.values()].some((text) => text.includes(a.reference))) {
    toast("当前未保存草稿仍引用此资产");
    return;
  }
  const pid = state.project;
  await api(`/api/projects/${pid}/assets/${aid}`, {
    method: "DELETE",
    body: {},
  });
  closeModal();
  p1Assets[pid] = p1Assets[pid].filter(item => item.id !== aid);
  if (state.view === "assets") render();
}
const assetPage = p1RenderAssets;
p1RenderAssets = function () {
  assetPage();
  const banner = $(".p1-assets .p1-banner");
  if (banner)
    banner.textContent =
      "项目所有文档共同引用 assets/；同名不覆盖，引用删除受保护。历史成品保留冻结资产版本。";
};

renderPage = function () {
  if (state.view === "standards") return handbook.show();
  if (state.view === "templates") return renderTemplateWorkspace();
  if (state.view === "components") return p1RenderComponents();
  if (state.view === "assets") return p1RenderAssets();
  const p = proj();
  let h = "";
  if (state.view === "project" && p) {
    const ns = notes.filter((n) => n.project === p.id);
    h = `<div class="page-head"><div><h1 class="page-title">${esc(p.name)}</h1><p class="page-sub" style="margin:0">${esc(p.desc)}</p></div><div class="project-link-actions"><button class="btn" onclick="copyLink('project','${p.id}')">${ic("link")}复制项目链接</button><button class="btn primary" onclick="openConnect('project','${p.id}')">${ic("bot")}连接 Agent</button></div></div><div class="cards"><div class="card"><div class="card-label">${ic("file")}项目文件</div><div class="big">${ns.length}</div></div><div class="card"><div class="card-label">${ic("folder")}共享资产</div><div class="big">${p1AssetList(p.id).length}</div></div><div class="card"><div class="card-label">${ic("bot")}有效连接</div><div class="big">${connections.filter((c) => c.projectId === p.id && ["已验证","待接入"].includes(c.status)).length}</div></div></div><div class="page-head"><h2>项目读写说明</h2><button class="btn" onclick="editProjectRules()">${ic("edit")}编辑</button></div><div class="rule-card">${markdown(p.rules)}</div><div class="page-head" style="margin-top:25px"><h2>项目文件</h2><div class="vn-project-actions"><button class="btn small" onclick="openNew('${p.id}')">新建 Note</button><button class="btn small" onclick="vnArchiveProject('${p.id}')">归档项目</button></div></div>${table(ns)}`;
  } else if (state.view === "files" && p) {
    const ns = notes.filter((n) => n.project === p.id);
    h = `<div class="page-head"><div><h1 class="page-title">项目文件</h1><p class="page-sub">${esc(p.name)} · ${ns.length} 份文档</p></div><button class="btn primary" onclick="openNew('${p.id}')">${ic("plus")}新建 Note</button></div>${table(ns)}`;
  } else if (state.view === "projectSync") {
    h =
      '<h1 class="page-title">同步记录</h1><div class="p1-banner">远程 Git 和多人协作属于后续功能。</div>';
  } else if (state.view === "agents") {
    h = `<div class="page-head"><div><h1 class="page-title">Agent 连接</h1><p class="page-sub">管理外部 Agent 的目标、范围与维护策略。</p></div><button class="btn primary" onclick="${p ? `openConnect('project','${p.id}')` : "newProject()"}">${ic("plus")}连接 Agent</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Agent</th><th>目标</th><th>权限</th><th>维护策略</th><th>状态</th><th>操作</th></tr></thead><tbody>${connections.map((c) => `<tr><td>${esc(c.agent)}</td><td>${esc(c.kind === "note" ? notes.find((n) => n.id === c.target)?.title : projects.find((p) => p.id === c.target)?.name)}</td><td>${esc(c.scope)}</td><td>${c.expiresAt ? esc(new Date(c.expiresAt).toLocaleString("zh-CN")) + " 到期" : esc(c.trigger)}</td><td><span class="badge">${esc(c.status)}</span></td><td><button class="btn small" onclick="guard(()=>vnTestBinding('${c.id}'))">测试</button><button class="btn small" ${["已撤销","已过期"].includes(c.status) ? "disabled" : ""} onclick="guard(()=>revoke('${c.id}'))">撤销</button></td></tr>`).join("")}</tbody></table></div><div class="info-banner" style="margin-top:18px">${ic("shield")}Agent 链接首次读取目标，或 MCP 客户端调用 get_status 后，连接才会显示为已验证。</div>`;
  } else if (state.view === "rules") {
    h = `<div class="page-head"><h1 class="page-title">工作空间规范</h1><button class="btn" onclick="vnEditWorkspaceRules()">编辑</button></div><p class="page-sub">项目与 Note 的通用事实约束和安全要求。</p><div class="rule-card">${markdown(vn.workspace.rules)}</div>`;
  } else {
    const items =
      state.view === "recent"
        ? recentIds.map((id) => notes.find((n) => n.id === id)).filter(Boolean)
        : notes;
    h = `<div class="page-head"><div><h1 class="page-title">${state.view === "recent" ? "最近访问" : "我的 Notes"}</h1><p class="page-sub">${items.length} 份文档</p></div>${!projects.length ? '<button class="btn primary" onclick="newProject()">新建项目</button>' : ""}</div>${table(items)}`;
  }
  $("#main").innerHTML = `<div class="page">${h}</div>`;
};
function vnEditWorkspaceRules() {
  modal(
    "工作空间规范",
    `<div class="field"><label>通用规则</label><textarea id="vnWorkspaceRules" rows="12">${esc(vn.workspace.rules)}</textarea></div>`,
    `<button class="btn primary" onclick="guard(vnSaveWorkspaceRules)">保存</button>`,
  );
}
async function vnSaveWorkspaceRules() {
  await api("/api/workspace", {
    method: "PATCH",
    body: {
      expectedRevision: vn.workspace.revision,
      rules: $("#vnWorkspaceRules").value,
    },
  });
  closeModal();
  await refreshData();
}

const connectShell = openConnect;
openConnect = function (kind, id) {
  connectShell(kind, id);
  const target = kind === "note" ? notes.find((n) => n.id === id) : null,
    display = $("#modalroot .linkbox span");
  if (display)
    display.textContent =
      location.origin +
      "/?project=" +
      (target?.project || id) +
      (target ? "&note=" + target.id : "");
  $("#modalroot .modal-body")?.insertAdjacentHTML("afterbegin",
    `<div class="vn-connect-quick"><div><strong>链接接入</strong><p>同机 Agent 可直接读写，无需配置 MCP。</p></div><button class="btn" onclick="copyLink('${kind}','${id}')">${ic("link")}复制给 Agent</button></div>`);
  const banner = $("#modalroot .info-banner");
  if (banner)
    banner.innerHTML =
      ic("shield") +
      "授权绑定本地 MCP；默认仅允许读取上下文和维护正文。令牌只显示一次。";
  const access = $('#modalroot input[name="access"][value="只读"]')?.closest(".radio-card");
  access?.insertAdjacentHTML("afterend", '<label class="vn-option"><input type="checkbox" id="vnAllowDesign">允许调整授权文档的设计（受设计模式限制）</label>');
  const permission = $("#vnAllowDesign");
  for (const radio of document.querySelectorAll('#modalroot input[name="access"]'))
    radio.addEventListener("change", () => {
      if (!permission) return;
      permission.disabled = radio.value === "只读";
      if (permission.disabled) permission.checked = false;
    });
  const label = $("#modalroot .modal-body .field:nth-last-child(2) label");
  if (label?.textContent.includes("示例")) label.textContent = "VibeNotes Link";
  const footer = $("#modalroot .modal-footer");
  if (footer)
    footer.innerHTML =
      '<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(vnAuthorizeAgent)">创建授权并获取配置</button>';
};
async function vnAuthorizeAgent() {
  const button = $("#modalroot .modal-footer .primary");
  if (button?.disabled) return;
  const c = connectionValues();
  if (button) button.disabled = true;
  try { await createAgentBinding(c); }
  finally { if (button?.isConnected) button.disabled = false; }
}
async function createAgentBinding(c) {
  const target = c.kind === "note" ? notes.find((n) => n.id === c.id) : null;
  const b = await api("/api/bindings", {
      method: "POST",
      body: {
        projectId: target?.project || c.id,
        noteId: target?.id || null,
        scope: c.scope === "只读" ? "read" : "write",
        allowDesign:c.scope!=="只读" && !!$("#vnAllowDesign")?.checked,
        agent: c.agent,
        trigger: c.trigger,
      },
    }),
    config = {
      mcpServers: {
        vibenotes: {
          command: vn.workspace.nodePath || "node",
          args: [vn.workspace.mcpPath || "server/mcp.js"],
          env: { VIBENOTES_URL: location.origin, VIBENOTES_TOKEN: b.token },
        },
      },
    },
    instructions = [
      `先调用 get_status 确认连接、目标和权限。目标 ${location.origin}/?project=${b.projectId}${b.noteId ? "&note=" + b.noteId : ""}。`,
      b.trigger === "按需维护" ? "仅在用户明确要求时检查此目标。" : "在有效研发任务完成后检查此目标。",
      "可用 list_notes(summary:true)、list_templates(summary:true) 查找目标。每次用 get_note 读取最新工作空间规则、项目说明、双规范、renderConfig、资产、正文、revision 和 context.hash。",
      b.scope === "read"
        ? "本次仅授权读取。报告发现和修改建议，不能保存、上传或生成。"
        : "仅依据真实工作与证据修改正文，无变化不重复写入。用 expectedRevision 和 expectedContext=context.hash 保存。发生规则或版本冲突时重读合并。用最新上下文校验，render_note(wait:false,jobId:j_加24位十六进制) 异步生成，get_render_job 轮询同一任务。超时先查任务。读取真实预览和诊断，修复后返回确切 reviewUrl。",
      b.allowDesign ? "允许使用 design_properties 和 design_resolve 发现设计配置，按需以 design_patch 预检、保存或恢复当前 Note 的设计。禁止修改模板与设计模式。" : "",
      "秘密只保存到客户端配置，不写入文档或工程指令。",
    ].filter(Boolean).join("\n");
  const connectionConfig =
    c.agent === "Codex"
      ? `[mcp_servers.vibenotes]\ncommand = ${JSON.stringify(vn.workspace.nodePath || "node")}\nargs = [${JSON.stringify(vn.workspace.mcpPath || "server/mcp.js")}]\n[mcp_servers.vibenotes.env]\nVIBENOTES_URL = ${JSON.stringify(location.origin)}\nVIBENOTES_TOKEN = ${JSON.stringify(b.token)}\n`
      : JSON.stringify(config, null, 2);
  modal(
    "Agent 接入配置",
    `<p class="hint">将配置添加到本机 Agent 客户端，让客户端调用 get_status，再点“检查真实调用”。令牌仅在创建授权时显示，请妥善保存。</p><div class="field"><label>MCP 配置</label><textarea id="vnAgentConfig" rows="12" readonly>${esc(connectionConfig)}</textarea></div><div class="field"><label>跨会话维护指令</label><textarea id="vnAgentInstructions" rows="5" readonly>${esc(instructions)}</textarea></div><p class="hint">状态将在客户端实际调用 get_status 后更新。客户端关闭时不会自动调度任务。</p>`,
    `<button class="btn" onclick="vnDownload('/api/agent-kit/download','VibeNotes-agent-kit.zip')">下载 Agent 技能包</button><button class="btn" onclick="copyText($('#vnAgentConfig').value)">复制 MCP 配置</button><button class="btn" onclick="copyText($('#vnAgentInstructions').value)">复制维护指令</button><button class="btn primary" onclick="guard(()=>vnTestBinding('${b.id}'))">检查真实调用</button>`,
    true,
  );
  setBindings(await api("/api/bindings"));
  header();
  renderSidebar();
}
async function vnTestBinding(id) {
  const r = await api("/api/bindings/" + id + "/test", {
    method: "POST",
    body: {},
  });
  toast(
    r.verified
      ? "已验证访问 · " + r.client
      : r.status === "unavailable" ? "目标已归档或移动，请检查授权范围"
      : r.status === "revoked" ? "此授权已撤销"
      : r.status === "expired" ? "链接已过期，请重新复制" : "请先让 Agent 使用链接或调用 get_status，再检查连接",
  );
  setBindings(await api("/api/bindings"));
  if (state.view === "agents") render();
  else header();
}
revoke = async function (id) {
  await api("/api/bindings/" + id + "/revoke", { method: "POST", body: {} });
  setBindings(await api("/api/bindings"));
  render();
  toast("授权已撤销");
};
saveDemoConnection = function () {
  return vnAuthorizeAgent();
};
copyConnect = function () {
  return vnAuthorizeAgent();
};
openSettings = async function () {
  const health = await api("/api/health"),
    c = health.capabilities;
  modal(
    "设置",
    `<div class="field"><label>工作空间</label><input id="wsname" value="${esc(vn.workspace.name)}"></div><div class="field"><label>界面主题</label><select id="themeChoice"><option value="light" ${state.theme === "light" ? "selected" : ""}>浅色</option><option value="dark" ${state.theme === "dark" ? "selected" : ""}>深色</option></select></div><div class="field"><label><input id="vnAutoRender" type="checkbox" ${tabsAutoRender() ? "checked" : ""}>保存后自动生成</label></div><div class="field"><label>本地数据目录</label><input readonly value="${esc(vn.workspace.dataDir || "由 VIBENOTES_DATA_DIR 配置")}"></div><div class="vn-dependency-list">Node ${esc(c.details.node)}<br>Chromium：${c.pdf ? "可用" : "缺失"}<br>LibreOffice：${c.officePreview ? "可用" : "缺失；PPTX 无正式预览"}</div><div style="display:flex;gap:8px;margin-top:16px"><button class="btn" onclick="vnDownload('/api/backup','VibeNotes-backup.zip','当前工作空间完整备份')">备份工作空间</button><button class="btn" onclick="guard(vnTrash)">回收站</button></div>`,
    `<button class="btn" onclick="closeModal()">关闭</button><button class="btn primary" onclick="guard(vnSaveSettings)">保存设置</button>`,
  );
};
async function vnSaveSettings() {
  const theme = $("#themeChoice").value;
  localStorage.setItem("vn-auto-render", String($("#vnAutoRender").checked));
  await api("/api/workspace", {
    method: "PATCH",
    body: { expectedRevision: vn.workspace.revision, name: $("#wsname").value },
  });
  state.theme = theme;
  store("theme", theme);
  closeModal();
  await refreshData();
}
openSync = function (projectId = state.project) {
  const project = projects.find((project) => project.id === projectId);
  modal(
    "本地版本与同步",
    `<div class="rule-card"><h4>${esc(project?.name || state.workspace)}</h4><p>正文、历史和成品保存在本地工作空间。文档的历史与变更入口显示真实已保存版本。</p><p>远程 Git 与多人同步属于后续功能。</p></div>`,
    `<button class="btn" onclick="closeModal()">关闭</button>`,
  );
};
simulateSync = openSync;
async function vnTrash() {
  const data = await api("/api/trash");
  modal(
    "回收站",
    `${data.projects.map((p) => `<div class="vn-history-row"><strong>项目 · ${esc(p.name)}</strong><span class="grow"></span><button class="btn small" onclick="guard(()=>vnRestoreTrash('project','${p.id}',null,${p.revision}))">恢复</button></div>`).join("")}${data.notes.map((n) => `<div class="vn-history-row"><strong>文档 · ${esc(n.title)}</strong><span class="grow"></span><button class="btn small" onclick="guard(()=>vnRestoreTrash('note','${n.id}','${n.projectId}',${n.revision}))">恢复</button></div>`).join("")}${data.assets.map((a) => `<div class="vn-history-row"><strong>资产 · ${esc(a.name)}</strong><span class="grow"></span><button class="btn small" onclick="guard(()=>vnRestoreTrash('asset','${a.id}','${a.projectId}'))">恢复</button></div>`).join("")}${!data.projects.length && !data.notes.length && !data.assets.length ? '<p class="hint">回收站为空。</p>' : ""}`,
    `<button class="btn" onclick="closeModal()">关闭</button>`,
  );
}
async function vnRestoreTrash(kind, id, pid, revision) {
  await api(
    kind === "project"
      ? `/api/projects/${id}/restore`
      : kind === "note"
        ? `/api/projects/${pid}/notes/${id}/restore`
        : `/api/projects/${pid}/assets/${id}/restore`,
    { method: "POST", body: revision ? { expectedRevision: revision } : {} },
  );
  await refreshData();
  await vnTrash();
}
about = function () {
  modal(
    "关于 VibeNotes",
    `<p><strong>Connect Once, Maintain Continuously.</strong></p><p>面向外部 Agent 的本地专业文档生产与审阅工作空间。</p><p>Markdown → PDF · Markdown Slides → PPTX · HTML 交互演示</p><p class="hint">${vn.componentFamilies.length} 个表达组件入口 · ${templates.filter((t) => t.builtin && t.category !== "legacy").length} 套专业模板</p>`,
    `<button class="btn primary" onclick="closeModal()">关闭</button>`,
  );
};
openWorkspace = async function () {
  const workspaces = await api("/api/workspaces");
  modal(
    "工作空间",
    `${workspaces.map((w) => `<div class="vn-history-row"><strong>${esc(w.active ? state.workspace : w.name)}</strong><span class="grow"></span>${w.active ? '<span class="badge blue">当前</span>' : `<button class="btn small" onclick="vnChooseWorkspace('${w.id}')">切换</button>`}</div>`).join("")}<div class="field" style="margin-top:18px"><label>新建本地工作空间</label><input id="vnNewWorkspaceName" placeholder="工作空间名称"></div><p class="hint">工作空间独立保存项目、授权、资产和成品；备份包含正文与历史，排除凭据。</p>`,
    `<button class="btn" onclick="vnDownload('/api/backup','VibeNotes-backup.zip','当前工作空间完整备份')">下载备份</button><button class="btn" onclick="vnPickBackup()">从备份恢复</button><button class="btn primary" onclick="guard(vnCreateWorkspace)">创建</button>`,
  );
};
async function vnCreateWorkspace() {
  const w = await api("/api/workspaces", {
    method: "POST",
    body: { name: $("#vnNewWorkspaceName").value },
  });
  vnChooseWorkspace(w.id);
}
async function vnImportWorkspace(file) {
  if (!file) return;
  const w = await api("/api/workspaces/import", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: await file.arrayBuffer(),
  });
  vnChooseWorkspace(w.id);
}
function vnChooseWorkspace(id) {
  if (state.dirty) {
    modal(
      "切换前保存草稿",
      "<p>当前工作空间有未保存修改。</p>",
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn" onclick="guard(()=>vnSwitchWorkspace('${id}',false))">放弃并切换</button><button class="btn primary" onclick="guard(()=>vnSwitchWorkspace('${id}',true))">保存并切换</button>`,
    );
  } else guard(() => vnSwitchWorkspace(id, false));
}
function appendFoundation(source, component, snippet) {
  const doc = new DOMParser().parseFromString(source, "text/html");
  const program = component.declaration.data?.kind === "composition";
  const selector = program ? "script[data-vn-composition]" : "script[data-vn-component]";
  const limit = program ? 10 : 64;
  if (doc.querySelectorAll(selector).length >= limit)
    throw new Error("这份 HTML 已达到 " + limit + (program ? " 个交互画面" : " 个基础组件") + "的限制。");
  const id="program-"+crypto.randomUUID(),label=esc(component.name);
  const chapter=doc.querySelector("[data-vn-page],section[data-page]")?' data-vn-page="'+id+'" data-vn-title="'+label+'"':"";
  const block='\n<section id="'+id+'"'+chapter+' style="max-width:840px;margin:2em auto;padding-inline:1em"><h2>'+label+'</h2><figure style="margin:1em 0">'+snippet+'<figcaption>'+esc(component.description)+'</figcaption></figure></section>\n';
  const end=source.search(/<\/body>\s*(?:<\/html>\s*)?$/i);
  const at=end<0?source.length:end;
  return source.slice(0,at)+block+source.slice(at);
}
function appendMotionStudy(source, component) {
  const doc = new DOMParser().parseFromString(source, "text/html"),
    id = "motion-study-" + crypto.randomUUID();
  const included = [...doc.querySelectorAll("script[src]")].some(
    (s) => s.getAttribute("src") === "vibenotes:motion",
  );
  const label = esc(component.exampleTitle || component.name);
  const figure = `<figure class="vn-motion-study" data-motion-component="${component.id}"><figcaption><h3>${label}</h3><p>${esc(component.exampleUse || component.description)}</p></figcaption><div id="${id}"></div></figure>`;
  const section = doc.querySelector("[data-vn-page],section[data-page]")
    ? `<section data-vn-page="${id}-chapter" data-vn-title="${label}">${figure}</section>`
    : figure;
  const options = JSON.stringify({ ...(component.motionOptions || { theme: "document" }), autoplay: false }).replace(/</g, "\\u003c");
  const addition = `\n${section}\n${included ? "" : '<script src="vibenotes:motion"></script>\n'}<script>window.__VIBENOTES_READY__=Promise.resolve(window.__VIBENOTES_READY__).then(()=>{VibeNotesMotion.mount('#${id}',${JSON.stringify(component.motion)},${options});});</script>\n`;
  const nearEnd =
      /<\/body>\s*(?:<\/html>\s*)?$/i.exec(source) ||
      /<\/html>\s*$/i.exec(source),
    end = nearEnd?.index ?? source.length;
  const mainEnd =
    doc.querySelector("main") &&
    source.toLowerCase().lastIndexOf("</main>", end);
  const at = typeof mainEnd === "number" && mainEnd >= 0 ? mainEnd : end;
  return source.slice(0, at) + addition + source.slice(at);
}
p1ConfirmInsert = async function () {
  // The gallery can change its active example as previews finish loading.
  // Bind insertion to the example that opened the dialog.
  const target = $("#p1Target");
  const n = notes.find(note => note.id === target?.value);
  const component = vn.componentById.get(target?.dataset.component);
  const html = n?.type === "html" && !isVNote(n);
  if (!n || !component?.formats.includes(n.type) || (html && !component.motion && !component.foundation))
    throw new Error("目标文档或示例不适用，请重新选择。");
  let prepared;
  // Creative programs contain no external assets and travel with the draft.
  if (window.VNStudy?.canTune(component)) {
    prepared={snippet:VNStudy.serialize(component,isVNote(n)?"pdf":n.type)};
  } else if (!html || component.foundation) {
    prepared = await api(endpoint(n) + "/component-assets", {
      method: "POST",
      body: { componentId: component.id },
    });
    if (prepared.assets.length)
      p1Assets[n.project] = assetViews(n.project, await api(`/api/projects/${n.project}/assets`));
    if ($("#p1Target") !== target) return;
  }
  if (!isNoteDirty(n.id)) vn.bases.set(n.id, vn.raw.get(n.id).revision);
  const latest = notes.find((note) => note.id === n.id) || n,
    source = previewSource(latest);
  drafts.set(
    draftKey(n.id, "content"),
    html
      ? (component.foundation ? appendFoundation(source, component, prepared.snippet) : appendMotionStudy(source, component))
      : source.trimEnd() +
          "\n\n" +
          (n.type === "pptx" ? "---\n\n" : "") +
          prepared.snippet,
  );
  state.dirty = true;
  closeModal();
  openFromSidebar(n.id);
  setGroupTab(activeGroup, "content");
  saveDraftCache();
  toast("已插入草稿，可先查看改动再保存");
};
mComponentBoundary = function (c, k) {
  return (
    c.notes ||
    (k === "pptx"
      ? "原生文字、表格和基础图表可编辑；复杂图形与公式静态降级。"
      : "按当前格式执行真实渲染；示例为合成输入。")
  );
};
const sourcePageCard = vnCard;
vnCard = function (t) {
  return sourcePageCard(t).replace(
    /(<div class="m-template-count">)[\s\S]*?(<\/div>)/,
    `$1${t.matureCount || t.examplePages || 1} 个源设计页 / 章节$2`,
  );
};
async function vnSwitchWorkspace(id, save) {
  if (save) {
    for (const nid of new Set([...drafts.keys()].map((k) => k.split("|")[0]))) {
      const i = groups.findIndex((g) => g.ids.includes(nid));
      if (i < 0) return;
      vn.switchAfterSave = true;
      const prior = groups[i].active;
      groups[i].active = nid;
      const ok = await saveGroup(i);
      groups[i].active = prior;
      vn.switchAfterSave = false;
      if (!ok) return;
    }
  }
  await api("/api/workspaces/switch", { method: "POST", body: { id } });
  snapshotEditors();
  drafts.clear();
  vn.bases.clear();
  vn.raw.clear();
  vn.latest.clear();
  vn.exports = {};
  vn.selected = {};
  discardPDFWorkspace();
  vnPDFBytes.clear();
  vnPDFByteSize = 0;
  vn.changes = null;
  vn.editorStates.clear();
  vn.scrolls.clear();
  clearTimeout(vn.draftTimer);
  vn.draftTimer = null;
  state.dirty = false;
  vn.booted = false;
  groups = [{ ids: [], active: null, tabs: {}, layout: "both", zoom: 100 }];
  activeGroup = 0;
  notes = [];
  await refreshData({ paint: false });
  state.project = projects[0]?.id || null;
  state.expanded = new Set(state.project ? [state.project] : []);
  state.view = "note";
  vn.booted = true;
  sessionStorage.removeItem("vn-drafts");
  sessionStorage.removeItem("vn-ui");
  closeModal();
  history.replaceState(null, "", location.pathname);
  render();
}
window.addEventListener("beforeunload", (e) => {
  saveDraftCache();
  if (state.dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
async function poll() {
  if (vn.polling || !vn.booted || document.hidden) return;
  const baseline = vn.changes;
  vn.polling = true;
  try {
    const response = await fetch("/api/changes", {
      headers: vn.changes
        ? { "If-None-Match": '"' + vn.changes.token + '"' }
        : {},
    });
    if (response.status === 304) return;
    if (!response.ok) throw new Error("无法读取工作空间变更");
    const s = await response.json();
    if (vn.changes !== baseline || !vn.booted) return;
    if (s.workspace.id !== vn.workspace.id) {
      vn.booted = false;
      saveDraftCache();
      modal(
        "工作空间已在另一窗口切换",
        `<p>当前草稿已保留在本会话缓存。先下载草稿副本，再刷新进入新的工作空间。</p>`,
        `<button class="btn" onclick="vnDownloadDrafts()">下载草稿</button><button class="btn primary" onclick="location.reload()">进入当前工作空间</button>`,
      );
      return;
    }
    let changed = false;
    const projectIndex = new Map(s.projects.map(p => [p.id, p]));
    for (const metadata of s.notes) {
      const current = vn.raw.get(metadata.id),
        project = projectIndex.get(metadata.projectId);
      if (metadata.deletedAt || project?.deletedAt) {
        if (isNoteDirty(metadata.id)) {
          const retained = notes.find((note) => note.id === metadata.id);
          if (retained && !retained.externalArchived) {
            retained.externalArchived = true;
            toast("外部归档了文档；草稿已保留，可从导出菜单下载源码");
          }
        } else if (current) {
          notes = notes.filter((note) => note.id !== metadata.id);
          vn.raw.delete(metadata.id);
          for (const group of groups) {
            group.ids = group.ids.filter((id) => id !== metadata.id);
            if (group.active === metadata.id)
              group.active = group.ids[0] || null;
          }
          changed = true;
        }
        continue;
      }
      if (
        !current ||
        current.revision !== metadata.revision ||
        current.projectId !== metadata.projectId
      ) {
        if (isNoteDirty(metadata.id)) {
          const el = document.querySelector(
            `[data-file-dirty="${metadata.id}"]`,
          );
          if (el) el.title = "外部有新版本，草稿已保留";
        } else {
          const raw = await api(
            `/api/projects/${metadata.projectId}/notes/${metadata.id}?view=workbench`,
          );
          if (vn.changes !== baseline) return;
          if (!isNoteDirty(raw.id) && !(vn.raw.get(raw.id)?.revision > raw.revision)) {
            acceptNote(raw);
            changed = true;
          }
        }
      }
    }
    if (vn.changes?.projectToken !== s.projectToken) {
      const data = await api("/api/projects");
      if (vn.changes !== baseline) return;
      projects = data.map(projectView);
      if (!projects.some((project) => project.id === state.project))
        state.project = projects[0]?.id || null;
      changed = true;
    }
    if (vn.changes?.assetToken !== s.assetToken) {
      const entries = await Promise.all(projects.map(async ({ id }) => {
        if (s.assetTokens?.[id] && s.assetTokens[id] === baseline?.assetTokens?.[id] && p1Assets[id])
          return [id, p1Assets[id]];
        return [id, assetViews(id, await api(`/api/projects/${id}/assets`))];
      }));
      if (vn.changes !== baseline) return;
      p1Assets = Object.fromEntries(entries);
      if (state.view === "assets") changed = true;
    }
    if (vn.changes?.templateToken !== s.templateToken) {
      const custom = await api("/api/templates?view=custom");
      if (vn.changes !== baseline) return;
      setTemplates(custom);
      if (state.view === "templates") changed = true;
    }
    vn.workspace = { ...vn.workspace, ...s.workspace };
    state.workspace = s.workspace.name;
    recentIds = s.workspace.recent || [];
    const bindingChanged = JSON.stringify(vn.changes?.bindings) !== JSON.stringify(s.bindings);
    setBindings(s.bindings);
    if (bindingChanged && state.view === "agents") changed = true;
    if (changed) {
      // Background edits must not replace an active library preview, lose
      // tuned component parameters or discard unsaved template edits.
      if (["components", "standards"].includes(state.view) ||
          (state.view === "templates" && (tplEditing || vn.changes?.templateToken === s.templateToken)))
        renderSidebar();
      else render();
    }
    for (const nid of new Set(
      groups.map((group) => group.active).filter(Boolean),
    )) {
      const note = notes.find((note) => note.id === nid),
        latest = s.exports.find((entry) => entry.noteId === nid);
      if (
        note &&
        !note.externalArchived &&
        latest?.id !== vn.exports[nid]?.[0]?.id
      ) {
        await loadExports(note);
        refreshPreviews(nid);
      }
    }
    if (vn.changes === baseline) vn.changes = s;
    header();
  } catch (e) {
    if ([404, 409].includes(e.status)) return; // Metadata can change again while its dependent resources are read.
    console.error("External update check:", e.message);
  } finally {
    vn.polling = false;
  }
}
function vnDownloadDrafts() {
  downloadFile(
    "VibeNotes-session-drafts.json",
    JSON.stringify(
      {
        workspace: vn.workspace?.id,
        drafts: [...drafts],
        bases: [...vn.bases],
      },
      null,
      2,
    ),
  );
}
async function boot() {
  notes = [];
  projects = [];
  connections = [];
  p1Assets = {};
  state.changes = 0;
  state.dirty = false;
  await refreshData({ paint: false });
  const params = new URLSearchParams(location.search),
    pid = params.get("project"),
    nid = params.get("note"),
    eid = params.get("export");
  state.project =
    projects.find((p) => p.id === pid)?.id || projects[0]?.id || null;
  state.expanded = new Set(state.project ? [state.project] : []);
  groups = [{ ids: [], active: null, tabs: {}, layout: "both", zoom: 100 }];
  activeGroup = 0;
  state.view = "note";
  try {
    const d = JSON.parse(sessionStorage.getItem("vn-drafts"));
    if (d?.workspace === vn.workspace.id) {
      for (const [k, v] of d.drafts)
        if (notes.some((n) => k.startsWith(n.id + "|"))) drafts.set(k, v);
      vn.bases = new Map(d.bases);
      state.dirty = drafts.size > 0;
    }
    const ui = JSON.parse(sessionStorage.getItem("vn-ui"));
    if (ui?.workspace === vn.workspace.id && !nid) {
      groups = ui.groups.map((g) => ({
        ...g,
        ids: g.ids.filter((id) => notes.some((n) => n.id === id)),
        active: notes.some((n) => n.id === g.active) ? g.active : null,
      }));
      activeGroup = Math.min(ui.activeGroup, groups.length - 1);
      state.view = ui.view;
      state.project = ui.project;
    }
  } catch {}
  if (!nid && projects.some((p) => p.id === pid)) {
    state.project = pid;
    state.expanded.add(pid);
    state.view = "project";
  }
  if (!nid && !pid && params.get("view") === "standards") state.view = "standards";
  initSidebarResize();
  vn.booted = true;
  if (nid && notes.some((n) => n.id === nid)) {
    if (eid) {
      const e = await api("/api/exports/" + eid + "/meta");
      if (e.noteId !== nid) throw new Error("审阅链接成品与文档不匹配");
      vn.selected[nid] = eid;
      rememberExport(e);
    }
    openNote(nid, 0);
  } else if (pid || nid || !window.VNLibrary?.restore(params.get("view"), params.get("collection"), params.get("item"))) {
    render();
  }
  document.documentElement.dataset.ready = "true";
  setInterval(poll, 4000);
  window.addEventListener("focus", poll);
}

selectPreview = function () {
  closeDropdown();
  refreshPreviews(groups[dropdownGroup]?.active);
};

NOTE_TYPES.dashboard.exports = ["source", "html", "zip"];
const vnExportLabelBase = exportLabel;
exportLabel = function (k, n) {
  return k === "html"
    ? "离线 HTML"
    : k === "zip"
      ? "完整成品包"
      : vnExportLabelBase(k, n);
};
window.addEventListener("unhandledrejection", (e) => {
  if (e.reason?.status && e.reason?.code) {
    e.preventDefault();
    reportError(e.reason);
  }
});
// All adapters must be installed before restoring a library deep link.
window.addEventListener("DOMContentLoaded", () => guard(boot), { once: true });
