/* Covers present production screenshots or the component's actual animation. */
(() => {
  const active = new Map();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let engine;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (!entry.isIntersecting) stop(entry.target);
  });

  function stop(button) {
    const run = active.get(button);
    if (!run) return;
    active.delete(button);
    observer.unobserve(button);
    cancelAnimationFrame(run.frame);
    clearTimeout(run.delay);
    for (const animation of run.animations) animation.cancel();
    run.layer?.remove();
    button.removeAttribute("data-playing");
    button.removeAttribute("data-clock");
  }

  const stopAll = () => {
    for (const button of active.keys()) stop(button);
  };
  const canPlay = (button, run) =>
    button.isConnected && active.get(button) === run && !document.hidden;

  function componentEngine() {
    engine ||= import("/vendor/motion.js")
      .then(() => window.VibeNotesMotion)
      .catch((error) => {
        engine = undefined;
        throw error;
      });
    return engine;
  }

  async function animateModel(button, run) {
    const motion = await componentEngine();
    if (!canPlay(button, run)) return;
    const model = motion.scenes.find(
      (scene) => scene.id === button.dataset.motion,
    );
    if (!model) return;
    const layer = document.createElement("span");
    layer.className = "vn-cover-stage";
    layer.setAttribute("aria-hidden", "true");
    run.layer = layer;
    button.append(layer);
    const paint = motion.createStage(layer, model.id);
    const sample = vn.componentById.get(button.dataset.key)?.motionOptions || {};
    const initialTime = sample.time ?? model.snapshotTime ?? 1.6;
    let start,
      last = -100;
    const update = (stamp) => {
      if (!canPlay(button, run)) {
        stop(button);
        return;
      }
      start ??= stamp;
      const elapsed = (stamp - start) / 1000;
      if (stamp - last >= 42) {
        // The cover uses the same parameterized geometry and time as the document.
        paint((initialTime + elapsed) % (sample.duration || 24), sample);
        button.dataset.clock = elapsed.toFixed(2);
        last = stamp;
      }
      run.frame = requestAnimationFrame(update);
    };
    button.dataset.playing = "model";
    run.frame = requestAnimationFrame(update);
  }

  function animateHTML(button, run) {
    const frame = document.createElement("iframe");
    const template = button.dataset.cover === "template";
    frame.title = template ? "交互模板预览" : "组件动效";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.setAttribute("tabindex", "-1");
    frame.setAttribute("aria-hidden", "true");
    const kind = template ? "templates" : "components";
    const preview = libraryPreview(kind, button.dataset.key, "html");
    const version = template ? preview?.preview : preview?.animation;
    frame.src = `/api/${kind}/${encodeURIComponent(button.dataset.key)}/preview?format=html&card=true` +
      (version ? "&v=" + version : "");
    const width = template ? 1152 : 900;
    if (template) {
      frame.style.width = width + "px";
      frame.style.height = "648px";
      frame.onload = () => {
        if (canPlay(button, run)) button.dataset.playing = "native";
      };
    }
    frame.style.transform = `scale(${button.clientWidth / width})`;
    run.layer = frame;
    button.append(frame);
  }

  function animatePrint(button, run) {
    const image = button.querySelector("img");
    if (!image.naturalWidth) {
      stop(button);
      return;
    }
    const overlay = image.cloneNode(false);
    overlay.alt = "";
    overlay.className = "vn-cover-ink";
    overlay.setAttribute("aria-hidden", "true");
    button.append(overlay);
    run.layer = overlay;
    const axes = {
      plot: ["inset(0 100% 0 0)", "inset(0 0 0 0)"],
      diagram: ["circle(9% at 14% 55%)", "circle(102% at 55% 55%)"],
      slide: ["inset(0 0 100% 0)", "inset(0 0 0 0)"],
      paper: ["inset(0 0 100% 0)", "inset(0 0 0 0)"],
      passage: ["inset(4% 0 88% 0)", "inset(0 0 0 0)"],
    };
    const [from, to] = axes[button.dataset.cover] ?? axes.passage;
    button.dataset.playing = "print";
    run.animations.push(
      image.animate(
        [
          { opacity: 1 },
          { opacity: 0.32, offset: 0.16 },
          { opacity: 0.32, offset: 0.76 },
          { opacity: 1 },
        ],
        {
          duration: 1330,
          easing: "ease-in-out",
          fill: "both",
        },
      ),
    );
    run.animations.push(
      overlay.animate(
        [
          { clipPath: from, opacity: 0 },
          { clipPath: from, opacity: 1, offset: 0.14 },
          { clipPath: to, opacity: 1, offset: 0.76 },
          { clipPath: to, opacity: 0 },
        ],
        {
          duration: 1330,
          easing: "cubic-bezier(.23,.77,.32,1)",
          fill: "both",
        },
      ),
    );
  }

  function play(button, event) {
    if (
      !button.dataset.cover ||
      event?.pointerType === "touch" ||
      active.has(button) ||
      reducedMotion.matches ||
      document.hidden
    )
      return;
    if (active.size >= 2) stop(active.keys().next().value);
    const run = { animations: [], frame: 0 };
    active.set(button, run);
    observer.observe(button);
    if (button.dataset.cover === "model")
      animateModel(button, run).catch(() => stop(button));
    else if (["native", "template"].includes(button.dataset.cover)) {
      if (event?.type === "pointerenter")
        run.delay = setTimeout(() => {
          if (canPlay(button, run)) animateHTML(button, run);
        }, 150);
      else animateHTML(button, run);
    } else animatePrint(button, run);
  }

  addEventListener("message", (event) => {
    if (event.data?.type !== "vibenotes:component-cover-ready") return;
    for (const [button, run] of active) {
      if (run.layer?.contentWindow !== event.source) continue;
      button.dataset.playing = "native";
      break;
    }
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) stopAll();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAll();
  });
  window.VNComponentCovers = { play, stop, stopAll };
})();
