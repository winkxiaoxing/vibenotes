import { posterPress } from "./study-poster.js";
import { drawingEngine } from "../server/render/drawing.js";
import { validateComposition } from "../shared/composition-contract.js";

const engine = drawingEngine(),
  posters = posterPress(engine),
  drafts = new Map();
const names = {
  field: "示踪场",
  rays: "折射",
  tiles: "纹样",
  surface: "曲面",
  curve: "曲线",
  text: "标注",
  glyphs: "字符",
};
const editions = {
  潮汐: [
    "#082c30",
    "#8ed5bb",
    "#ff945c",
    "#eae9d9",
    "#5e9593",
    "#d5e7e5",
    "#5c746b",
    "#eec56c",
    "#ede1cb",
  ],
  陶土: [
    "#f6f1e5",
    "#923922",
    "#153536",
    "#34766a",
    "#aa9176",
    "#456c75",
    "#c65f32",
    "#314643",
    "#714937",
  ],
  钴蓝: [
    "#0a2044",
    "#adcaff",
    "#f4bb57",
    "#cce9e6",
    "#6e9acb",
    "#8ae3cc",
    "#ccd8eb",
    "#ec995d",
    "#b7e3fd",
  ],
  石墨: [
    "#fafafa",
    "#20222a",
    "#43525c",
    "#7c807e",
    "#9ca5aa",
    "#545756",
    "#121823",
    "#797e88",
    "#65717c",
  ],
};
function dom(tag, name, value) {
  const n = document.createElement(tag);
  if (name) n.className = name;
  if (value !== undefined) n.textContent = value;
  return n;
}
const download = (value, mime, name) => {
  const url = URL.createObjectURL(new Blob([value], { type: mime })),
    a = dom("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
function original(c) {
  return c?.declaration?.data?.kind === "composition" ? c.declaration : null;
}
function current(c) {
  return drafts.get(c.id) || original(c);
}
function serialize(c, format) {
  if (format === "html" && c.foundation && c.declaration) {
    if (original(c)) return html(c);
    return '<script type="application/json" data-vn-component>' +
      JSON.stringify(c.declaration, null, 2).replaceAll("<", "\\u003c") + "</script>";
  }
  const spec = drafts.get(c.id);
  if (!spec) return c.snippets[format];
  const body = "```component\n" + JSON.stringify(spec, null, 2) + "\n```";
  return format === "pptx"
    ? "<!-- layout: visual -->\n## " + c.name + "\n\n" + body
    : body;
}
function html(c) {
  const data = current(c).data;
  return (
    '<script type="application/json" data-vn-composition>' +
    JSON.stringify(data, null, 2).replaceAll("<", "\\u003c") +
    "</script>"
  );
}
// Only data already accepted by the publication validator reaches the canvas.
// State remains a draft until copied or inserted into the user's note.
function attach(c, slot, panel, format, showControls) {
  const pristine = original(c);
  if (!pristine || !slot || (!showControls && !drafts.has(c.id))) return;
  const root = dom("div", "vn-tune-live"),
    canvas = dom("canvas"),
    bar = dom("div", "vn-tune-bar"),
    status = dom("small", "vn-tune-status"),
    play = dom("button", "btn small", "播放"),
    clock = dom("input"),
    seconds = dom("output"),
    pin = dom("button", "btn small", "选为出版帧");
  let d = structuredClone(current(c).data),
    s = engine.initial(d),
    playing = false,
    request = 0,
    last = 0,
    drag = null,
    visible = true;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    c.name + "，方向键调整指针，空格播放或暂停",
  );
  let duration = d.duration ?? 10;
  Object.assign(clock, {
    type: "range",
    min: "0",
    max: duration,
    step: ".01",
    value: s.time,
  });
  clock.setAttribute("aria-label", "画面时间");
  root.append(canvas, bar, status);
  bar.append(play, clock, seconds, pin);
  slot.prepend(root);
  const freeze = () => {
    playing = false;
    last = 0;
    play.textContent = "播放";
    cancelAnimationFrame(request);
    request = 0;
  };
  const schedule = () => {
    if (!request && visible && playing && !document.hidden)
      request = requestAnimationFrame(tick);
  };
  const draw = () => {
    const width = Math.max(
      1,
      Math.min(
        2200,
        Math.round(
          (root.clientWidth || 540) * Math.min(2, window.devicePixelRatio || 1),
        ),
      ),
    );
    const h = Math.round(width / (d.aspect ?? 1.8));
    if (width !== canvas.width || h !== canvas.height) {
      canvas.width = width;
      canvas.height = h;
    }
    engine.paint(ctx, d, s);
    clock.value = s.time;
    seconds.textContent = s.time.toFixed(2) + " s";
  };
  function tick(at) {
    request = 0;
    if (!root.isConnected || !playing) return;
    if (!last || at - last >= 1000 / (d.fps || 24) - 1) {
      if (last) s.time += Math.min(0.15, (at - last) / 1000) * (d.speed ?? 1);
      if (s.time >= duration) {
        if (d.loop === false) {
          freeze();
          s.time = duration;
        } else s.time %= duration;
      }
      draw();
      last = at;
    }
    schedule();
  }
  function save(change, snap = true) {
    const trial = structuredClone(d);
    if (snap) trial.state = { ...s };
    change(trial);
    try {
      const clean = validateComposition(trial);
      drafts.set(c.id, { ...current(c), data: clean });
      d = clean;
      s = engine.initial(d);
      status.textContent =
        "草稿已调校。复制或插入将沿用当前配色、图层和选定帧。";
      status.dataset.error = "false";
      draw();
      return true;
    } catch (err) {
      status.textContent = err.message;
      status.dataset.error = "true";
      return false;
    }
  }
  function pauseAndSave(change = () => {}) {
    freeze();
    return save(change);
  }
  const resize = new ResizeObserver(draw);
  resize.observe(root);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    schedule();
  });
  observer.observe(root);
  const visibility = () => {
    last = 0;
    schedule();
  };
  document.addEventListener("visibilitychange", visibility);
  play.onclick = () => {
    if (playing) {
      freeze();
      return;
    }
    if (s.time >= duration) s.time = 0;
    playing = true;
    play.textContent = "暂停";
    schedule();
  };
  clock.oninput = () => {
    freeze();
    s.time = clock.valueAsNumber;
    draw();
  };
  clock.onchange = () => pauseAndSave();
  pin.onclick = () => {
    if (pauseAndSave())
      status.textContent =
        "出版帧已设为 " + s.time.toFixed(2) + " 秒。PDF 与演示使用此画面。";
  };
  canvas.onkeydown = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      play.click();
      return;
    }
    const dir = {
      ArrowLeft: [-0.02, 0],
      ArrowRight: [0.02, 0],
      ArrowUp: [0, -0.02],
      ArrowDown: [0, 0.02],
    }[e.key];
    if (!dir) return;
    e.preventDefault();
    s.px = Math.min(1, Math.max(0, s.px + dir[0]));
    s.py = Math.min(1, Math.max(0, s.py + dir[1]));
    pauseAndSave();
  };
  function pointer(e) {
    if (
      d.interaction === "none" ||
      d.interaction === "scroll" ||
      drag !== e.pointerId
    )
      return;
    const r = canvas.getBoundingClientRect();
    s.px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    s.py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    draw();
  }
  canvas.onpointerdown = (e) => {
    if (["none", "scroll"].includes(d.interaction)) return;
    freeze();
    drag = e.pointerId;
    canvas.setPointerCapture(drag);
    pointer(e);
  };
  canvas.onpointermove = pointer;
  canvas.onlostpointercapture = () => {
    drag = null;
    pauseAndSave();
  };
  function control(group, title, kind, value, fields, fn) {
    const label = dom("label", "vn-tune-field"),
      key = dom("span", "", title),
      input = dom("input"),
      out = dom("output");
    Object.assign(input, { type: kind, ...fields, value });
    input.setAttribute("aria-label", title);
    label.append(key, input);
    group.append(label);
    const number = kind === "range";
    let accepted = value;
    if (number) {
      out.textContent = value;
      label.append(out);
    }
    input.oninput = () => {
      const value = number ? input.valueAsNumber : input.value;
      if (pauseAndSave((trial) => fn(trial, value))) {
        if (number) out.textContent = value;
        accepted = value;
        input.removeAttribute("aria-invalid");
      } else input.setAttribute("aria-invalid", "true");
    };
    input.onchange = () => {
      input.value = accepted;
      input.removeAttribute("aria-invalid");
    };
    return input;
  }
  const action = (group, title, fn) => {
    const b = dom("button", "btn small", title);
    b.type = "button";
    b.onclick = fn;
    group.append(b);
  };
  function controls(openLayer = -1) {
    if (!panel || !showControls) return;
    const div = dom("div", "vn-tuner");
    panel.replaceChildren(div);
    div.append(
      dom("h3", "", d.label || c.name),
      dom(
        "p",
        "hint",
        "修改只保留在本次工作台。可复制源码、插入文稿，或将当前画面导出为矢量图。",
      ),
    );
    const actions = dom("div", "vn-tune-actions");
    div.append(actions);
    action(actions, "编排海报", () => {
      if (!pauseAndSave()) return;
      try {
        posters.open(c.id, d, s);
      } catch (err) {
        status.textContent = err.message;
        status.dataset.error = "true";
      }
    });
    action(actions, "导出 SVG", () => {
      if (pauseAndSave())
        download(engine.svg(d, s), "image/svg+xml", c.id + ".svg");
    });
    action(actions, "下载声明", () =>
      download(
        JSON.stringify(current(c), null, 2),
        "application/json",
        c.id + ".json",
      ),
    );
    const picker = dom("input");
    Object.assign(picker, {
      type: "file",
      accept: ".json,application/json",
      hidden: true,
    });
    picker.setAttribute("aria-label", "读入图层声明");
    actions.append(picker);
    picker.onchange = async () => {
      const file = picker.files[0];
      picker.value = "";
      if (!file) return;
      try {
        if (file.size > 256 * 1024)
          throw Error("图层声明超过 256 KB，请选择组件 JSON 文件。");
        const source = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
        if (!root.isConnected || !picker.isConnected) return;
        const data = validateComposition(
          source?.kind === "composition" ? source : source?.data,
        );
        // Copy only validated draw operations and plain text. Imported
        // declarations never control layout, paths, component kind or HTML.
        const caption =
          typeof source.caption === "string" &&
          source.caption.length <= 500 &&
          !/[<>\u0000-\u001f]/.test(source.caption)
            ? source.caption
            : data.label;
        data.background ??= "#ffffff";
        data.palette ??= ["#176d74", "#1e3546"];
        const spec = { ...pristine, caption, data };
        const state = engine.initial(data);
        freeze();
        drafts.set(c.id, spec);
        d = data;
        s = state;
        clock.max = duration = d.duration ?? 10;
        draw();
        controls();
        status.dataset.error = "false";
        status.textContent =
          "已载入「" + data.label + "」，可以继续调校并另存。";
      } catch (error) {
        status.dataset.error = "true";
        status.textContent =
          error instanceof SyntaxError
            ? "无法读取 JSON，已保留原有图层。"
            : error.message;
      }
    };
    action(actions, "载入声明", () => picker.click());
    action(actions, "还原", () => {
      freeze();
      drafts.delete(c.id);
      d = structuredClone(pristine.data);
      clock.max = duration = d.duration ?? 10;
      s = engine.initial(d);
      draw();
      controls();
      status.textContent = "已还原内置配方。";
      status.dataset.error = "false";
    });
    div.append(dom("h4", "", "调色"));
    const themes = dom("div", "vn-tune-editions");
    div.append(themes);
    for (const [title, values] of Object.entries(editions)) {
      const b = dom("button", "", title);
      b.type = "button";
      b.style.background = values[0];
      b.style.color = values[1];
      b.onclick = () => {
        if (
          pauseAndSave((q) => {
            q.background = values[0];
            q.palette = q.palette.map((_, i) => values[i + 1]);
          })
        )
          controls();
      };
      themes.append(b);
    }
    const colors = dom("div", "vn-tune-colors");
    div.append(colors);
    [d.background, ...d.palette].forEach((color, i) =>
      control(colors, i ? "色 " + i : "纸色", "color", color, {}, (q, v) => {
        if (i) {
          q.palette[i - 1] = v;
          for (const button of div.querySelectorAll(
            ".vn-layer-ink button:nth-child(" + i + ")",
          )) {
            button.style.backgroundColor = v;
            button.title = "色 " + i + " · " + v;
          }
        } else q.background = v;
      }),
    );
    div.append(dom("h4", "", "画面与节奏"));
    const p = d.parameter;
    if (p)
      control(
        div,
        p.label,
        "range",
        s.value,
        { min: p.min, max: p.max, step: p.step ?? (p.max - p.min) / 200 },
        (q, v) => {
          q.parameter.value = v;
          q.state.value = v;
        },
      );
    control(
      div,
      "速度",
      "range",
      d.speed ?? 1,
      { min: 0.1, max: 4, step: 0.05 },
      (q, v) => {
        q.speed = v;
      },
    );
    if (
      d.layers.some(
        (l) =>
          ["field", "tiles", "glyphs", "surface", "rays"].includes(l.type) ||
          l.count > 1,
      ) &&
      c.id !== "case-bisect"
    )
      control(
        div,
        "密度",
        "range",
        d.density ?? 1,
        { min: 0.2, max: 2, step: 0.05 },
        (q, v) => {
          q.density = v;
        },
      );
    control(
      div,
      "宽高比",
      "range",
      d.aspect ?? 1.8,
      { min: 0.7, max: 3.5, step: 0.01 },
      (q, v) => {
        q.aspect = v;
      },
    );
    const auto = dom("label", "vn-tune-auto", "打开文档时播放"),
      check = dom("input");
    check.type = "checkbox";
    check.checked = !!d.autoplay;
    check.onchange = () =>
      pauseAndSave((q) => {
        q.autoplay = check.checked;
      });
    auto.prepend(check);
    div.append(auto);
    div.append(dom("h4", "", "图层"));
    d.layers.forEach((layer, i) => {
      const row = dom("details"),
        summary = dom(
          "summary",
          "",
          String(i + 1).padStart(2, "0") +
            "　" +
            names[layer.type] +
            (layer.text ? " · " + layer.text : ""),
        );
      row.append(summary);
      row.open = i === openLayer;
      div.append(row);
      const order = dom("div", "vn-layer-order");
      row.append(order);
      const shift = (to) => {
        const top = panel.scrollTop;
        if (
          !pauseAndSave((q) => q.layers.splice(to, 0, q.layers.splice(i, 1)[0]))
        )
          return;
        controls(to);
        panel.scrollTop = top;
      };
      if (i > 0) action(order, "下移一层", () => shift(i - 1));
      if (i < d.layers.length - 1)
        action(order, "上移一层", () => shift(i + 1));
      if (d.palette.length > 1) {
        const palette = dom("div", "vn-layer-ink");
        palette.setAttribute("role", "group");
        palette.setAttribute("aria-label", "图层起始颜色");
        row.append(palette);
        for (const [slot, color] of d.palette.entries()) {
          const b = dom("button");
          b.type = "button";
          b.style.backgroundColor = color;
          b.title = "色 " + (slot + 1) + " · " + color;
          b.setAttribute("aria-label", "图层起始色 " + (slot + 1));
          b.setAttribute(
            "aria-pressed",
            String((layer.ink ?? 0) % d.palette.length === slot),
          );
          b.onclick = () => {
            if (
              pauseAndSave((q) => {
                q.layers[i].ink = slot;
              })
            )
              for (const node of palette.children)
                node.setAttribute("aria-pressed", String(node === b));
          };
          palette.append(b);
        }
      }
      if (["curve", "field", "rays"].includes(layer.type))
        control(
          row,
          "线宽",
          "range",
          layer.stroke ?? 1,
          { min: 0.2, max: 20, step: 0.1 },
          (q, v) => {
            q.layers[i].stroke = v;
          },
        );
      if (layer.type === "text")
        control(
          row,
          "字号",
          "range",
          layer.size ?? 36,
          { min: 10, max: 210, step: 1 },
          (q, v) => {
            q.layers[i].size = v;
          },
        );
      if (layer.type === "surface")
        control(
          row,
          "倾角",
          "range",
          layer.tilt ?? 32,
          { min: -89, max: 89, step: 1 },
          (q, v) => {
            q.layers[i].tilt = v;
          },
        );
      if (layer.text)
        control(
          row,
          "文字",
          "text",
          layer.text,
          { maxLength: layer.type === "text" ? 92 : 48 },
          (q, v) => {
            q.layers[i].text = v;
          },
        );
      control(
        row,
        "不透明度",
        "range",
        layer.opacity ?? 1,
        { min: 0, max: 1, step: 0.01 },
        (q, v) => {
          q.layers[i].opacity = v;
        },
      );
      control(
        row,
        "比例",
        "range",
        layer.scale ?? 1,
        { min: 0.1, max: 3, step: 0.01 },
        (q, v) => {
          q.layers[i].scale = v;
        },
      );
      for (const [key, label] of [
        ["cx", "水平位置"],
        ["cy", "垂直位置"],
      ])
        control(
          row,
          label,
          "range",
          layer[key] ?? 0.5,
          { min: 0, max: 1, step: 0.01 },
          (q, v) => {
            q.layers[i][key] = v;
          },
        );
    });
  }
  status.textContent = drafts.has(c.id)
    ? "复制与插入使用此调校稿。"
    : "拖动时间轴可设置出版帧。";
  controls();
  draw();
  return () => {
    freeze();
    observer.disconnect();
    resize.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    root.remove();
  };
}
window.VNStudy = {
  attach,
  serialize,
  html,
  current,
  canTune: (c) => !!original(c),
  changed: (id) => drafts.has(id),
};
