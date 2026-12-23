// Kept separate from the human workbench: no admin cookie, persisted
// credential, automatic external navigation, HTML injection or script execution.
(() => {
  "use strict";
  const field = (id) => document.getElementById(id);
  const token = location.hash.slice(1);
  const entry = location.pathname;
  history.replaceState(null, "", entry);
  let session,
    current,
    latest,
    dirty = false,
    busy = false;
  const writable = () => session.access.scope === "write";
  function inform(text, error = false) {
    field("message").textContent = text;
    field("message").toggleAttribute("data-error", error);
  }
  async function request(path, method = "GET", body) {
    if (!/^\/api\//.test(path)) throw new Error("访问路径无效");
    const response = await fetch(path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
    });
    const data = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error.message), {
        code: data.error.code,
      });
    return data;
  }
  function run(action) {
    return async () => {
      if (busy) return;
      busy = true;
      field("workspace").inert = true;
      try {
        await action();
      } catch (error) {
        inform(error.message, true);
      } finally {
        field("workspace").inert = false;
        busy = false;
        // Keep the picker on the visible document, even after a cancelled
        // switch or a failed request while composing a new one.
        if (session?.notes) field("documents").value = current?.id ?? "";
      }
    };
  }
  function rules() {
    field("project").textContent = session.project.name;
    field("rules").textContent = [
      session.workspaceRules,
      session.project.description,
      session.project.instructions,
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  function show(note, keep = false) {
    current = note;
    latest = null;
    field("editor").hidden = false;
    field("conflict").hidden = true;
    field("compose").hidden = !!note;
    field("name").textContent = note ? note.title : "新建项目文档";
    field("document-rules").hidden = !note;
    field("instructions").textContent = note
      ? [
          note.instructions,
          note.format,
          JSON.stringify(note.renderConfig, null, 2),
        ].join("\n\n")
      : "";
    if (!keep) field("source").value = note?.content || "";
    field("revision").textContent = note
      ? "r" + note.revision + " · " + note.type.toUpperCase()
      : "新建";
    field("source").readOnly = !writable();
    field("save").hidden = !writable();
    field("save").textContent = note ? "保存正文" : "创建文档";
    field("save").disabled = false;
    if (!note && !keep) field("title").value = "";
    dirty = keep;
    inform("");
  }
  const pathFor = (note) =>
    "/api/projects/" + session.project.id + "/notes/" + note.id;
  const discard = () => !dirty || confirm("放弃未保存的草稿？");
  field("documents").onchange = run(async () => {
    const path = session.notes.find(
      (n) => n.id === field("documents").value,
    )?.path;
    if (path && discard()) {
      const doc = await request(path);
      session.project = doc.project;
      session.workspaceRules = doc.workspaceRules;
      rules();
      show(doc);
    }
  });
  field("new").onclick = run(async () => {
    if (!discard()) return;
    session = await request(entry);
    rules();
    options();
    show(null);
  });
  function options() {
    // Otherwise the browser silently selects the first real option without
    // firing change, leaving a one-document project impossible to open.
    const placeholder = new Option("选择文档…", "", true, true);
    placeholder.disabled = true;
    field("documents").replaceChildren(
      placeholder,
      ...session.notes.map((n) => new Option(n.title, n.id)),
    );
  }
  field("editor").oninput = () => {
    dirty = true;
    inform("有未保存修改");
  };
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  field("save").onclick = run(async () => {
    const content = field("source").value;
    if (!current) {
      const title = field("title").value.trim();
      if (!title) return inform("请输入标题", true);
      let doc;
      try {
        doc = await request(session.endpoints.create, "POST", {
          title,
          type: field("type").value,
          content,
          expectedContext: session.context.hash,
        });
      } catch (error) {
        if (error.code === "RULES_CONTEXT_CONFLICT") {
          latest = await request(entry);
          field("remote").textContent = [
            latest.workspaceRules,
            latest.project.name,
            latest.project.description,
            latest.project.instructions,
          ]
            .filter(Boolean)
            .join("\n\n");
          field("conflict").hidden = false;
          field("save").disabled = true;
        }
        throw error;
      }
      session.notes.push({ id: doc.id, title: doc.title, path: pathFor(doc) });
      options();
      show(doc);
    } else {
      if (content === current.content) {
        dirty = false;
        return inform("正文未变化");
      }
      try {
        show(
          await request(pathFor(current), "PATCH", {
            content,
            expectedRevision: current.revision,
            expectedContext: current.context.hash,
          }),
        );
      } catch (error) {
        if (
          ["REVISION_CONFLICT", "RULES_CONTEXT_CONFLICT"].includes(error.code)
        ) {
          latest = await request(pathFor(current));
          field("remote").textContent = [
            "r" + latest.revision,
            latest.workspaceRules,
            latest.project.description,
            latest.project.instructions,
            latest.instructions,
            latest.format,
            latest.content,
          ].join("\n\n");
          field("conflict").hidden = false;
          field("save").disabled = true;
        }
        throw error;
      }
    }
    inform("已保存 r" + current.revision);
  });
  field("merge").onclick = () => {
    if (current) {
      session.workspaceRules = latest.workspaceRules;
      session.project = latest.project;
    } else {
      // Accept the reviewed project context only after explicit confirmation.
      session = latest;
      options();
    }
    rules();
    show(current ? latest : null, true);
    inform("合并草稿尚未保存");
  };
  run(async () => {
    field("project").textContent = "VibeNotes Agent";
    if (
      !/^vn1_[0-9a-f]{64}$/.test(token) ||
      !/^\/api\/agent-links\/b_[a-f0-9]{24}$/.test(entry)
    )
      throw new Error("未找到完整凭据，请重新打开含 # 的 Agent 链接。");
    session = await request(entry);
    field("permission").textContent =
      (writable() ? "读写" : "只读") +
      " · " +
      new Date(session.access.expiresAt).toLocaleString() +
      " 到期";
    field("workspace").hidden = false;
    rules();
    if (session.note) show(session.note);
    else {
      field("choose").hidden = false;
      field("new").hidden = !writable();
      options();
      if (!session.notes.length)
        writable() ? show(null) : inform("此项目暂无文档");
    }
  })();
})();
