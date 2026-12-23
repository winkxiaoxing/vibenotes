// The reader shares a frame clock. Offscreen canvases are released. Restoring a
// visible canvas replays the numeric state, never a saved script or bitmap.
export function mountCompositions(engine) {
  const hosts = Array.from(document.querySelectorAll("[data-vn-program]"));
  if (!hosts.length || hosts.length > 10) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const active = new Map(),
    controllers = new Map(),
    events = new AbortController();
  const listen = (target, name, fn, options = {}) =>
    target.addEventListener(name, fn, { ...options, signal: events.signal });
  let request = 0;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function wake() {
    if (
      !request &&
      !document.hidden &&
      [...active.values()].some((c) => c.pending())
    )
      request = requestAnimationFrame(frame);
  }
  function frame(at) {
    request = 0;
    for (const c of active.values()) c.tick(at);
    wake();
  }
  function prepare(host) {
    const d = JSON.parse(host.dataset.vnProgram),
      stage = host.querySelector("[data-frame]"),
      poster = stage.querySelector("svg");
    const button = host.querySelector("[data-play]"),
      slider = host.querySelector("[data-clock]"),
      control = host.querySelector("[data-variable]");
    const tools = host.querySelector("[data-tools]"),
      seconds = host.querySelector("[data-seconds]"),
      result = host.querySelector("[data-result]");
    const details = host.querySelector("details"),
      record = host.querySelector("[data-record]");
    const links = [...host.querySelectorAll("[data-jump]")],
      duration = d.duration ?? 10,
      p = d.parameter,
      interaction = d.interaction ?? "drag";
    const anchor = host.closest("figure")?.id;
    const bound = anchor
      ? [...document.querySelectorAll("[data-vn-bind]")].filter(
          (el) => el.dataset.vnBind === anchor,
        )
      : [];
    const s = engine.initial(d),
      base = { ...s };
    let canvas,
      ctx,
      last = 0,
      visible = false,
      dirty = true,
      grab = null,
      stopped = false,
      frames = 0;
    let playing = !!d.autoplay && !reduce.matches && interaction !== "scroll",
      follow = interaction === "scroll" && !reduce.matches;
    const local = new AbortController(),
      on = (el, name, fn, opts = {}) =>
        el.addEventListener(name, fn, { ...opts, signal: local.signal });
    const snapshot = () => ({ ...s, playing, follow });
    function updateUI() {
      button.textContent = playing ? "暂停" : "播放";
      button.setAttribute("aria-pressed", String(playing));
      slider.value = String(s.time);
      seconds.textContent = s.time.toFixed(2) + " s";
      if (p) {
        control.value = String(s.value);
        result.textContent =
          String(+s.value.toFixed(4)) + (p.unit ? " " + p.unit : "");
      }
      const act = links
        .filter((el) => Number(el.dataset.jump) <= s.time)
        .at(-1);
      for (const link of links)
        link.setAttribute("aria-current", String(link === act));
      for (const el of bound)
        if (Object.hasOwn(s, el.dataset.field))
          el.textContent = s[el.dataset.field].toFixed(2);
      if (details.open) record.textContent = "state: " + JSON.stringify(s);
      host.dispatchEvent(
        new CustomEvent("vnote:state", { bubbles: true, detail: snapshot() }),
      );
    }
    function draw() {
      if (stopped || !ctx) return;
      const w = Math.max(
        1,
        Math.min(
          1920,
          Math.round(
            stage.clientWidth * Math.min(window.devicePixelRatio || 1, 2),
          ),
        ),
      );
      const h = Math.max(1, Math.min(1920, Math.round(w / (d.aspect ?? 1.8))));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      engine.paint(ctx, d, s);
      dirty = false;
      frames++;
      updateUI();
    }
    function invalidate() {
      dirty = true;
      wake();
    }
    function seek(time) {
      playing = follow = false;
      last = 0;
      if (Number.isFinite(time)) s.time = clamp(time, 0, duration);
      invalidate();
    }
    function toggle(start) {
      follow = false;
      playing = start;
      last = 0;
      if (start && s.time >= duration) s.time = 0;
      invalidate();
    }
    function reset() {
      seek(base.time);
      Object.assign(s, base);
      grab = null;
      if (followButton) followButton.setAttribute("aria-pressed", "false");
    }
    function tick(at) {
      if (!dirty && (!playing || at - last < 1000 / (d.fps ?? 24) - 1)) return;
      if (playing && last) {
        s.time += Math.min(0.2, (at - last) / 1000) * (d.speed ?? 1);
        if (s.time >= duration) {
          if (d.loop === false) {
            s.time = duration;
            playing = false;
          } else s.time %= duration;
        }
      }
      last = at;
      draw();
    }
    function scroll() {
      if (!follow || !visible) return;
      const b = stage.getBoundingClientRect();
      s.time =
        duration *
        clamp((innerHeight - b.top) / (innerHeight + b.height), 0, 1);
      invalidate();
    }
    const refresh = () => {
      if (visible) invalidate();
    };
    const ro = new ResizeObserver(refresh);
    function release() {
      last = 0;
      visible = false;
      ro.disconnect();
      active.delete(host);
      if (canvas) {
        canvas.width = canvas.height = 1;
        canvas.remove();
        canvas = ctx = null;
      }
      poster.style.removeProperty("display");
    }
    function activate() {
      if (stopped || visible || !stage.isConnected) return;
      canvas = document.createElement("canvas");
      canvas.setAttribute("aria-label", d.label);
      canvas.setAttribute("role", "img");
      ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) {
        canvas = null;
        return;
      }
      stage.append(canvas);
      visible = true;
      try {
        scroll();
        draw();
      } catch {
        release();
        return;
      }
      poster.style.display = "none";
      tools.hidden = false;
      active.set(host, api);
      ro.observe(stage);
      wake();
    }
    function pointer(e) {
      if (!visible || interaction === "none" || interaction === "scroll")
        return;
      const box = stage.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) {
        s.px = clamp((e.clientX - box.left) / box.width, 0, 1);
        s.py = clamp((e.clientY - box.top) / box.height, 0, 1);
        invalidate();
      }
    }
    if (["drag", "hover"].includes(interaction)) {
      stage.tabIndex = 0;
      stage.dataset.touch = interaction;
      stage.setAttribute(
        "aria-label",
        d.label + "。拖动或用方向键调整，空格切换播放，Home 重置。",
      );
      on(stage, "pointerdown", (e) => {
        if (e.button !== 0 || !e.isPrimary) return;
        grab = e.pointerId;
        stage.setPointerCapture(grab);
        pointer(e);
      });
      on(stage, "pointermove", (e) => {
        if (grab === e.pointerId || interaction === "hover") pointer(e);
      });
      for (const name of ["pointercancel", "pointerup", "lostpointercapture"])
        on(stage, name, () => {
          grab = null;
        });
      on(stage, "keydown", (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const delta = {
          ArrowLeft: [-0.025, 0],
          ArrowRight: [0.025, 0],
          ArrowDown: [0, 0.025],
          ArrowUp: [0, -0.025],
        }[e.key];
        if (delta) {
          s.px = clamp(s.px + delta[0], 0, 1);
          s.py = clamp(s.py + delta[1], 0, 1);
          invalidate();
        } else if (e.key === "Home") reset();
        else if (e.key === " ") toggle(!playing);
        else return;
        e.preventDefault();
      });
    }
    let followButton;
    if (interaction === "scroll") {
      followButton = document.createElement("button");
      followButton.type = "button";
      followButton.textContent = "跟随滚动";
      button.after(followButton);
      on(window, "scroll", scroll, { passive: true });
      on(followButton, "click", () => {
        playing = false;
        follow = !follow;
        last = 0;
        scroll();
        invalidate();
      });
      on(host, "vnote:state", () =>
        followButton.setAttribute("aria-pressed", String(follow)),
      );
    }
    on(details, "toggle", () => {
      if (details.open) {
        toggle(false);
        updateUI();
      }
    });
    on(button, "click", () => toggle(!playing));
    on(host.querySelector("[data-reset]"), "click", reset);
    on(slider, "input", () => seek(slider.valueAsNumber));
    if (control)
      on(control, "input", () => {
        s.value = clamp(control.valueAsNumber, p.min, p.max);
        invalidate();
      });
    for (const b of links) on(b, "click", () => seek(Number(b.dataset.jump)));
    on(reduce, "change", (e) => {
      if (e.matches) toggle(false);
    });
    function dispose() {
      if (stopped) return;
      stopped = true;
      playing = follow = false;
      local.abort();
      release();
      observer?.unobserve(host);
      controllers.delete(host);
      delete host.sceneController;
      tools.hidden = true;
    }
    const api = Object.freeze({
      activate,
      release,
      pending: () => dirty || playing,
      tick,
      scroll,
      dispose,
      halt: () => {
        last = 0;
      },
    });
    host.sceneController = Object.freeze({
      snapshot,
      reset,
      seek,
      dispose,
      play: () => toggle(true),
      pause: () => toggle(false),
      diagnostics: () => ({
        visible,
        frames,
        pixels: canvas ? canvas.width * canvas.height : 0,
      }),
    });
    controllers.set(host, api);
    if (observer) observer.observe(host);
    else activate();
  }
  const observer = window.IntersectionObserver
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          const c = controllers.get(e.target);
          if (!c) continue;
          if (e.isIntersecting) c.activate();
          else c.release();
        }
      })
    : null;
  for (const host of hosts)
    try {
      prepare(host);
    } catch {
      host.dataset.fallback = "poster";
    }
  function halt() {
    if (request) cancelAnimationFrame(request);
    request = 0;
    for (const c of active.values()) c.halt();
  }
  listen(document, "visibilitychange", () => {
    if (document.hidden) halt();
    else wake();
  });
  listen(window, "pagehide", (e) => {
    halt();
    if (!e.persisted) {
      observer?.disconnect();
      for (const c of controllers.values()) c.dispose();
      events.abort();
    }
  });
  listen(window, "pageshow", wake);
}
