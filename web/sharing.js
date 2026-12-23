(() => {
  let pending = null,
    previous = "mine";
  const fields = (c = {}, prefix = "vnAppearance") =>
    `<div class="field"><label><input id="${prefix}On" type="checkbox" ${c.appearance === "custom" ? "checked" : ""}>自定义文档外观</label><div class="vn-appearance-row"><label>强调色<input type="color" id="${prefix}Accent" value="${esc(c.accent || "#287e78")}"></label><label>背景<input type="color" id="${prefix}Background" value="${esc(c.background || "#ffffff")}"></label><label>文字<input type="color" id="${prefix}Text" value="${esc(c.text || "#24354a")}"></label><label>字体<select id="${prefix}Font"><option value="sans" ${c.font !== "serif" ? "selected" : ""}>现代无衬线</option><option value="serif" ${c.font === "serif" ? "selected" : ""}>书籍衬线</option></select></label></div><p class="hint">沿用模板外观，或自定义成品的色彩和字体。</p></div>`;
  const values = (prefix = "vnAppearance") =>
    $("#" + prefix + "On")?.checked
      ? {
          appearance: "custom",
          accent: $("#" + prefix + "Accent").value,
          background: $("#" + prefix + "Background").value,
          text: $("#" + prefix + "Text").value,
          font: $("#" + prefix + "Font").value,
        }
      : null;
  function page() {
    const p = pending;
    if (!p) return;
    const s = p.summary,
      raw = p.raw;
    $("#main").innerHTML =
      `<div class="page"><div class="page-head"><div><h1 class="page-title">导入${raw ? "源码" : s.kind === "template" ? "模板" : s.kind === "project" ? "项目" : "文档"}</h1><p class="page-sub">${esc(p.file.name)} · ${Math.ceil(p.file.size / 1024)} KiB</p></div><button class="btn" onclick="VNShare.back()">返回</button></div><div class="vn-share-grid"><section class="vn-share-summary"><strong>${esc(raw ? p.title : s.title)}</strong><p>${raw ? "UTF-8 可编辑源码，创建新的独立 Note。" : esc(s.notice)}</p>${raw ? `<pre style="white-space:pre-wrap;max-height:320px;overflow:auto">${esc(p.content.slice(0, 4000))}</pre>` : `<p>${s.notes.length} 份文档 · ${s.assets.length} 项资源 · ${Math.ceil(s.bytes / 1024)} KiB 解包内容</p>${s.notes.map((n) => `<div>${esc(n.title)} <small>${p.authoring ? "VNOTE" : esc(n.type.toUpperCase())}</small></div>`).join("")}<details><summary>随包规则与资源</summary><pre style="white-space:pre-wrap">${esc(s.rules)}</pre>${s.assets.map((a) => `<div>${esc(a.name)}</div>`).join("")}</details><p class="hint" style="overflow-wrap:anywhere">SHA-256 ${s.sha256}</p>`}</section><section><div class="field"><label>${s.kind === "project" ? "新项目名称" : s.kind === "template" ? "模板名称" : "文档名称"}</label><input id="vnImportName" value="${esc(raw ? p.title : s.kind === "note" ? s.notes[0].title : s.template?.name || s.title)}"></div>${s.kind === "note" ? `<div class="field"><label>导入位置</label><select id="vnImportTarget"><option value="">新建独立项目</option>${projects.map((pr) => `<option value="${pr.id}" ${p.pid === pr.id ? "selected" : ""}>${esc(pr.name)}</option>`).join("")}</select><p class="hint">同名文档自动另存；不同内容的同名资源会重命名并更新引用。</p></div>` : ""}${raw ? '<div class="field"><label>文档格式</label><select id="vnImportType"><option value="pdf">PDF · Markdown</option><option value="pptx">PPTX · Markdown Slides</option><option value="html">HTML · 离线交互</option><option value="vnote">VNOTE · Markdown 交互出版</option></select></div>' : ""}${p.authoring ? "" : fields()}<button class="btn primary" id="vnImportConfirm" onclick="guard(VNShare.commit)">创建独立副本</button></section></div></div>`;
    if (raw)
      $("#vnImportType").value = /\.html?$/i.test(p.file.name) ? "html" : "pdf";
  }
  window.VNShare = {
    pick(pid = null, kind = null) {
      vnUploadPanel({
        title: kind === "template" ? "导入模板" : "导入项目或文档",
        detail: kind
          ? "选择 ZIP 分享包，检查内容后再创建副本。"
          : "支持 VNOTE 离线阅读、ZIP 分享包、Markdown 或 HTML 源码。先检查内容，再选择导入位置。",
        accept: kind ? ".zip" : ".zip,.vnote,.md,.html,.htm",
        action: "检查文件",
        submit: ([file]) => VNShare.inspect(file, pid, kind),
      });
    },
    async inspect(file, pid = null, kind = null) {
      if (file.size > 500 * 1024 * 1024) throw new Error("分享包超过 500 MiB");
      if (/\.vnote$/i.test(file.name)) {
        const result = await api("/api/vnote/open", {
          method: "POST",
          body: file,
          headers: { "Content-Type": "application/octet-stream" },
        });
        modal(
          "VNOTE · " + esc(result.manifest.title),
          '<iframe title="VNOTE 阅读器" id="vnReader" sandbox="allow-scripts" referrerpolicy="no-referrer" style="width:100%;height:65vh;border:0;background:white"></iframe><img hidden style="width:100%" alt="静态预览" id="vnReaderCover">',
          (result.manifest.packageKind === "authoring"
            ? '<button class="btn" id="vnEditCopy">导入可编辑副本</button>'
            : "") +
            '<button class="btn" id="vnToggleCover">静态预览</button><button class="btn primary" onclick="closeModal()">关闭</button>',
          true,
        );
        const frame = $("#vnReader"),
          cover = $("#vnReaderCover"),
          toggle = $("#vnToggleCover");
        const edit = $("#vnEditCopy");
        if (edit)
          edit.onclick = () => {
            const { manifest: m, sha256 } = result;
            const title =
              m.title
                .replace(/[\x00-\x1f/\\<>:"|?*]/g, " ")
                .trim()
                .slice(0, 90) || "交互文档";
            const summary = {
              kind: "note",
              sha256,
              title,
              notes: [{ title, type: "html" }],
              assets: m.assets.map((a) => ({
                name: decodeURIComponent(a.reference.slice(7)),
              })),
              bytes: m.files.reduce((total, f) => total + f.bytes, 0),
              rules:
                "含 Markdown、读写说明、专业指导、设计配置及引用的资源和构建源。仅在信任来源时导入。",
              notice:
                "在选定位置创建独立副本，保留来源契约。不导入授权、脚本或历史。请先检查说明再交给 Agent。",
            };
            previous = state.view;
            pending = {
              file,
              pid,
              authoring: true,
              summary,
              raw: false,
              title,
            };
            state.view = "package";
            closeModal();
            render();
          };
        frame.srcdoc = result.html;
        cover.src = "data:image/png;base64," + result.cover;
        toggle.onclick = () => {
          frame.hidden = !frame.hidden;
          cover.hidden = !frame.hidden;
          toggle.textContent = frame.hidden ? "返回交互" : "静态预览";
        };
        return;
      }
      const raw = /\.(?:md|html?)$/i.test(file.name);
      let summary, content, title;
      if (raw) {
        if (file.size > 2 * 1024 * 1024) throw new Error("源码超过 2 MiB");
        content = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
        title = file.name.replace(/\.[^.]+$/, "");
        summary = { kind: "note" };
      } else
        summary = await api("/api/packages/inspect", {
          method: "POST",
          headers: { "Content-Type": "application/zip" },
          body: file,
        });
      if (kind && summary.kind !== kind)
        throw new Error(
          "请选择" +
            { template: "模板", project: "项目", note: "文档" }[kind] +
            "分享包",
        );
      previous = state.view;
      pending = { file, pid, summary, raw, content, title };
      state.view = "package";
      closeModal();
      render();
    },
    back() {
      pending = null;
      state.view = previous === "package" ? "mine" : previous;
      render();
    },
    async commit() {
      if (!pending) return;
      const p = pending,
        button = $("#vnImportConfirm");
      button.disabled = true;
      button.textContent = "正在导入…";
      try {
        const selectedName = $("#vnImportName").value,
          appearance = values();
        let result;
        if (p.raw) {
          let pid = $("#vnImportTarget").value;
          if (!pid)
            pid = (
              await api("/api/projects", {
                method: "POST",
                body: {
                  name: selectedName + " 导入",
                  instructions: "依据真实事实维护导入内容。",
                },
              })
            ).id;
          const type = $("#vnImportType").value;
          const renderConfig =
            appearance && type !== "html"
              ? {
                  ...appearance,
                  designVersion: vn.registry.version,
                  mode: "creative",
                }
              : appearance || {};
          const n = await api(`/api/projects/${pid}/notes`, {
            method: "POST",
            body: {
              title: selectedName,
              type,
              content: p.content,
              renderConfig,
            },
          });
          result = { kind: "note", project: { id: pid }, notes: [n] };
        } else {
          const params = new URLSearchParams({
            sha256: p.summary.sha256,
            name: selectedName,
          });
          const pid = $("#vnImportTarget")?.value;
          if (pid) params.set("projectId", pid);
          if (appearance && !p.authoring)
            params.set("appearance", JSON.stringify(appearance));
          result = await api(
            (p.authoring ? "/api/vnote/import?" : "/api/packages/import?") +
              params,
            {
              method: "POST",
              headers: { "Content-Type": "application/zip" },
              body: p.file,
            },
          );
        }
        await refreshData({ paint: false });
        pending = null;
        if (result.template) previewTemplate(result.template.id);
        else {
          state.project = result.project.id;
          state.expanded.add(result.project.id);
          if (result.kind === "note" && result.notes[0])
            openNote(result.notes[0].id);
          else {
            state.view = "project";
            render();
          }
        }
        toast("已创建可独立编辑的副本");
      } finally {
        if (button.isConnected) {
          button.disabled = false;
          button.textContent = "创建独立副本";
        }
      }
    },
    project(pid) {
      vnDownload(
        `/api/projects/${pid}/package`,
        (projects.find((p) => p.id === pid)?.name || "项目") + "-project.zip",
        "项目正文、规则与共享资产",
      );
    },
    note(nid) {
      const n = notes.find((n) => n.id === nid);
      if (n) vnExportDocument(n, "share");
    },
  };
  const basePage = renderPage;
  renderPage = function () {
    if (state.view === "package") return page();
    basePage();
    if (["mine", "project", "files"].includes(state.view)) {
      const head = $("#main .page-head");
      if (head) {
        const actions = document.createElement("div");
        actions.className = "vn-project-actions";
        actions.innerHTML = `<button class="btn small" onclick="VNShare.pick('${state.view === "mine" ? "" : state.project || ""}')">导入项目 / 文件</button>${state.project && state.view !== "mine" ? `<button class="btn small" onclick="VNShare.project('${state.project}')">导出项目</button>` : ""}`;
        head.append(actions);
      }
    }
  };
  const menu = showDropdown;
  showDropdown = function (which) {
    if (which !== "export") return menu(which);
    const n = notes.find((n) => n.id === groups[dropdownGroup]?.active);
    closeDropdown();
    if (n) vnExportDocument(n);
  };

  function selectors(n) {
    const opts = (registry, id) =>
      Object.values(registry)
        .filter((r) => r.targets.includes(isVNote(n) ? "vnote" : n.type))
        .map(
          (r) =>
            `<option value="${r.id}" ${r.id === id ? "selected" : ""}>${esc(r.name)} · ${r.id}</option>`,
        )
        .join("");
    const c = n.renderConfig;
    const editableMode = n.type !== "html" || isVNote(n);
    const modes = {
      standard: "标准（跟随主题）",
      flexible: "灵活（排版、布局与强调色）",
      creative: "创意（含配色与字体）",
    };
    const modeField = editableMode
      ? `<label>设计模式<select id="vnMode">${Object.entries(modes)
          .map(
            ([id, label]) =>
              `<option value="${id}" ${c.mode === id ? "selected" : ""}>${label}</option>`,
          )
          .join("")}</select></label>`
      : "";
    const choices = templates.filter(
      (t) => t.type === n.type && isVNote(n) === isVNote(t),
    );
    const current = choices.find((t) => t.id === n.templateId);
    const changed = current && current.version !== n.templateVersion;
    const picker = `<details class="vn-decor-help" ${changed ? "open" : ""}><summary>${changed ? "模板已更新，可查看差异" : "切换模板或升级版式"}</summary><div class="vn-decor-columns"><select aria-label="目标模板" id="vnUpgradeTemplate">${choices.map((t) => `<option value="${esc(t.id)}" ${current === t ? "selected" : ""}>${esc(t.name)} · ${esc(t.version)}</option>`).join("")}</select><button type="button" class="btn" id="vnTemplatePlan">查看变更</button></div></details>`;
    return (
      (c.designVersion
        ? `<div class="vn-decor-columns"><label>主题<select id="vnTheme">${opts(vn.registry.themes, c.overrides?.["theme.id"]??c.templateOverrides?.["theme.id"]??c.themeId)}</select></label><label>布局<select id="vnLayout">${opts(vn.registry.layouts, c.overrides?.["layout.id"]??c.templateOverrides?.["layout.id"]??c.layoutId)}</select></label>${modeField}</div>`
        : "") + picker
    );
  }
  async function plan(n) {
    if (isNoteDirty(n.id)) throw new Error("请先保存当前草稿");
    const tid = $("#vnUpgradeTemplate").value;
    const delta = await api(
      endpoint(n) + "/template-plan/" + encodeURIComponent(tid),
    );
    const impacts = [
      delta.affectsPagination ? "版面可能重新分页，请重新生成后检查。" : "",
      delta.removedOverrides.length
        ? "移除的配置项包括 " + delta.removedOverrides.join("、") + "。"
        : "",
    ].join("");
    const operations = { add: "新增", rename: "另存", reuse: "复用" };
    const assets = delta.assetChanges
      .map(
        ({ source, target, action }) =>
          `<li>${operations[action]} <code>${esc(source)}</code>${target === source ? "" : " → <code>" + esc(target) + "</code>"}</li>`,
      )
      .join("");
    const assetPreview = assets
      ? `<details class="vn-decor-help" open><summary>模板引用资产（${delta.assetChanges.length} 项）</summary><ul>${assets}</ul></details>`
      : "";
    const diffs = delta.changes
      .map(
        ({ field, before, after }) =>
          `<li><code>${esc(field)}</code> ${esc(JSON.stringify(before))} → ${esc(JSON.stringify(after))}</li>`,
      )
      .join("");
    modal(
      "模板变更预览",
      `<p>${esc(delta.message)}</p><p class="hint">${esc(impacts)}未应用的渲染设置将丢弃。</p>${assetPreview}<details class="vn-decor-help"><summary>有效配置变更（${delta.changes.length} 项）</summary><ul>${diffs}</ul></details><div class="vn-decor-columns">${[delta.from, delta.to].map((v, i) => `<div><strong>${i ? "新版本" : "当前版本"}</strong><pre class="vn-diff">${esc(v.format)}</pre></div>`).join("")}</div>`,
      '<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" id="vnApplyTemplate">应用变更</button>',
      true,
    );
    $("#vnApplyTemplate").onclick = () =>
      guard(async () => {
        const saved = await api(endpoint(n) + "/apply-template", {
          method: "POST",
          body: {
            templateId: tid,
            digest: delta.digest,
            expectedRevision: n.rev,
          },
        });
        acceptNote(saved);
        closeModal();
        if (delta.assetChanges.some(item => item.action !== "reuse")) {
          await refreshData({ paint: false });
        }
        render();
        toast("已保存新版契约，可从历史回滚");
      });
  }
  p1OpenDecor = async function (i) {
    const n = notes.find((n) => n.id === groups[i]?.active);
    if (!n) return;
    if (
      n.type === "pdf" &&
      /^\s*```paper-page\b/.test(vn.raw.get(n.id)?.content || "")
    ) {
      modal(
        "渲染设置",
        "<p>此论文的纸张尺寸、页眉和图版位置由正文里的页块定义。编辑正文后，重新生成即可查看效果。</p>",
        '<button class="btn primary" onclick="closeModal()">完成</button>',
      );
      return;
    }
    let effective = n.renderConfig;
    if (effective.designVersion) {
      try {
        effective = (await api(endpoint(n) + "/design")).design.config;
      } catch (error) {
        return reportError(error);
      }
    }
    const d = p1Decor({ ...n, renderConfig: effective }),
      html = n.type === "html";
    const edge = (key, title) => `<div class="vn-decor-edge">
      <label class="vn-option"><input type="checkbox" id="p1${key}On" ${d[key].enabled ? "checked" : ""}>${title}</label>
      <div class="vn-decor-columns"><label>左侧文字<input id="p1${key}Left" aria-label="${title}左侧" value="${esc(d[key].left)}"></label>
      <label>右侧文字<input id="p1${key}Right" aria-label="${title}右侧" value="${esc(d[key].right)}"></label></div></div>`;
    const profiles = {
      "": "随模板",
      lncs: "LNCS 论文",
      cvpr: "CVPR 论文",
      iclr: "ICLR 单栏 Letter",
      robotics: "机器人论文双栏 Letter",
    };
    modal(
      "渲染设置",
      `<p class="vn-dialog-context"><strong>${esc(n.title)}</strong><span>${isVNote(n) ? "VNOTE / HTML" : n.type.toUpperCase()} · 保存后可重新生成成品</span></p>
      <fieldset class="vn-dialog-section"><legend>外观与版式</legend>${selectors(n)}<div id="vnAppearanceOptions">${fields({ ...effective, appearance: n.renderConfig.appearance })}</div>
      ${
        n.type === "pdf"
          ? `<div class="field"><label for="vnPublicationStyle">论文版式</label><select id="vnPublicationStyle">${Object.entries(
              profiles,
            )
              .map(
                ([value, label]) =>
                  `<option value="${value}" ${(n.renderConfig?.publicationStyle || "") === value ? "selected" : ""}>${label}</option>`,
              )
              .join("")}</select></div>`
          : ""
      }
      ${html && !isVNote(n) ? `<div class="field"><label for="p1ReadMode">阅读方式</label><select id="p1ReadMode"><option value="scroll">连续阅读</option><option value="pages" ${d.mode === "pages" ? "selected" : ""}>按章节翻页</option></select></div>` : ""}</fieldset>
      <fieldset class="vn-dialog-section" ${isVNote(n) ? "hidden" : ""}><legend>页眉、页脚与编号</legend>${edge("header", "显示页眉")}${edge("footer", "显示页脚")}
      <div class="vn-decor-options"><label class="vn-option"><input type="checkbox" id="p1Numbers" ${d.pageNumbers.enabled ? "checked" : ""}>${html ? "显示章节编号和阅读进度" : "显示页码"}</label>
      <label class="vn-option"><input type="checkbox" id="p1First" ${d.pageNumbers.showOnFirstPage ? "checked" : ""}>首页显示页眉、页脚与编号</label></div>
      <details class="vn-decor-help"><summary>可用的自动替换字段</summary><p class="hint"><code>{project}</code> 项目名 · <code>{title}</code> 文档名 · <code>{page}</code> 当前页 · <code>{pages}</code> 总页数</p></details></fieldset>`,
      `<button class="btn" onclick="closeModal()">取消</button><button class="btn primary" onclick="guard(()=>p1SaveDecor(${i}))">应用</button>`,
      true,
    );
    for (const el of document.querySelectorAll("#modalroot input, #modalroot select"))
      el.dataset.initial = el.type === "checkbox" ? el.checked : el.value;
    $("#vnTemplatePlan").onclick = () => guard(() => plan(n));
    const mode = $("#vnMode");
    if (mode) {
      const enabled = $("#vnAppearanceOn");
      const syncMode = () => {
        $("#vnAppearanceOptions").hidden = mode.value === "standard";
        for (const label of document.querySelectorAll(
          "#vnAppearanceOptions .vn-appearance-row label",
        )) {
          label.hidden =
            mode.value === "flexible" &&
            !label.querySelector("#vnAppearanceAccent");
          label.querySelector("input,select").disabled = !enabled.checked;
        }
        $("#vnAppearanceOptions .hint").textContent =
          mode.value === "flexible"
            ? "可单独调整强调色，文字、背景与字体跟随主题。"
            : "不勾选时跟随主题，保存时检查文字和强调色对比度。";
      };
      enabled.checked = ["accent", "background", "text", "font"].some(
        (k) => n.renderConfig[k] !== undefined,
      );
      enabled.onchange = mode.onchange = syncMode;
      syncMode();
    }
  };
  const saveDecor = p1SaveDecor;
  p1SaveDecor = async function (i) {
    const n = notes.find((n) => n.id === groups[i]?.active),
      old = n.renderConfig,
      appearance = values();
    if (isNoteDirty(n.id)) {
      toast("请先保存草稿，再保存渲染配置");
      return;
    }
    const mode = $("#vnMode")?.value;
    if (mode) {
      const next = { ...old, mode };
      for (const key of [
        "accent",
        "text",
        "font",
        "background",
        "appearance",
        "originalAppearance",
      ])
        delete next[key];
      if (appearance && mode === "flexible") next.accent = appearance.accent;
      if (appearance && mode === "creative") Object.assign(next, appearance);
      n.renderConfig = next;
      try {
        return await saveDecor(i);
      } catch (e) {
        n.renderConfig = old;
        throw e;
      }
    }
    if (!$("#vnAppearanceOn")) return saveDecor(i);
    const original =
      old.originalAppearance ||
      Object.fromEntries(
        ["accent", "background", "text", "font"]
          .filter((k) => old[k] !== undefined)
          .map((k) => [k, old[k]]),
      );
    const next = { ...old };
    if (!appearance && old.originalAppearance) {
      for (const k of ["accent", "background", "text", "font"]) delete next[k];
      Object.assign(next, original);
    }
    n.renderConfig = {
      ...next,
      ...(appearance
        ? { ...appearance, originalAppearance: original }
        : { appearance: "original" }),
    };
    try {
      await saveDecor(i);
    } catch (e) {
      n.renderConfig = old;
      throw e;
    }
  };
})();
