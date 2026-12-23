// An optional, keyboard-accessible proof of a published template. Only the
// current page and its neighbour need to be decoded. No user HTML or Office
// code runs in this page. Each strip ends on the regular PDF preview.
window.VNSlideRehearsal = async function (trigger, template) {
  const root =
    "/api/templates/" + encodeURIComponent(template.id) + "/rehearsal";
  let plan;
  try {
    plan = await api(root);
  } catch {
    return; // Ordinary PDF and download remain available without the pack.
  }
  if (!trigger.isConnected || !plan.slides?.length) return;
  trigger.hidden = false;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.title = "从当前页试放文字、插图和图表动画";
  trigger.onclick = () => {
    const screen = document.createElement("dialog");
    screen.className = "vn-rehearsal";
    screen.setAttribute("aria-labelledby", "vn-rehearsal-title");
    screen.innerHTML = `<header>
      <span id="vn-rehearsal-title"></span><small>浏览器试放</small>
      <select aria-label="跳转到幻灯片" data-slide></select>
      <button type="button" data-replay>重播本页</button>
      <button data-dismiss type="button" aria-label="关闭试放">×</button>
    </header>
    <div class="vn-rehearsal-stage">
      <button type="button" class="vn-rehearsal-page" aria-label="点击画面前进" autofocus></button>
      <div role="alert" hidden>画面加载失败，请重新打开模板或下载放映稿。</div>
    </div>
    <footer>
      <button type="button" data-play>自动播放</button>
      <span role="status" aria-live="polite"></span>
      <button type="button" data-previous>上一步</button>
      <button type="button" data-next>下一步</button>
    </footer>`;
    const get = (selector) => screen.querySelector(selector);
    const stage = get(".vn-rehearsal-page");
    const previous = get("[data-previous]"),
      next = get("[data-next]"),
      play = get("[data-play]");
    const states = plan.slides.flatMap(({ steps, transition }, page) =>
      Array.from({ length: steps + 1 }, (_, step) => ({
        page,
        step,
        steps,
        transition,
      })),
    );
    const last = states.length - 1;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const source = (page) =>
      root + "/" + (page + 1) + "?digest=" + encodeURIComponent(plan.digest);
    const url = (page) => 'url("' + source(page) + '")';
    let index = 0,
      ticket = 0,
      timer,
      playing = false,
      finish = () => {};
    const picker = get("[data-slide]");
    const first = plan.slides.map((slide, i) => {
      picker.add(new Option("第 " + (i + 1) + " 页", String(i)));
      return states.findIndex((state) => state.page === i);
    });
    const pause = () => {
      clearTimeout(timer);
      playing = false;
      play.textContent = "自动播放";
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!playing || document.hidden) return;
      if (index === last) return pause();
      timer = setTimeout(
        () => show(index + 1),
        states[index].step === 0 ? 2800 : 1700,
      );
    };
    // Navigation can race image fetches. A stale decode must never replace
    // the last requested page, especially after closing the modal.
    const show = async (position) => {
      clearTimeout(timer);
      const current = ++ticket,
        old = index;
      index = Math.max(0, Math.min(last, position));
      const { page, step, steps, transition } = states[index];
      const image = new Image();
      image.src = source(page);
      stage.setAttribute("aria-busy", "true");
      try {
        await image.decode();
      } catch {
        if (current !== ticket) return;
        stage.removeAttribute("aria-busy");
        get("[role=alert]").hidden = false;
        pause();
        return;
      }
      if (current !== ticket || !screen.open) return;
      get("[role=alert]").hidden = true;
      stage.removeAttribute("aria-busy");
      finish();
      const before = stage.lastElementChild;
      const slide = plan.slides[page];
      const entry = Number(!!slide.actions?.[0]?.length);
      const settled = step + entry;
      const newPage = !before || +before.dataset.page !== page;
      const playStep =
        !reduce.matches && (step === 0 || (!newPage && index === old + 1));
      const actions = playStep ? slide.actions?.[step] : null;
      const frame = document.createElement("span");
      frame.dataset.page = page;
      const w = image.naturalWidth,
        h = Math.round((w * 9) / 16);
      const layer = (row, [x = 0, y = 0, cw = w, ch = h] = []) => {
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(image, x, h * row + y, cw, ch, 0, 0, cw, ch);
        Object.assign(canvas.style, {
          left: (100 * x) / w + "%",
          top: (100 * y) / h + "%",
          width: (100 * cw) / w + "%",
          height: (100 * ch) / h + "%",
        });
        frame.append(canvas);
        return canvas;
      };
      layer(actions?.length ? settled - 1 : settled);
      stage.append(frame);
      stage.dataset.page = page + 1;
      stage.dataset.step = step;
      picker.value = String(page);
      previous.disabled = !index;
      next.textContent = index === last ? "从头试放" : "下一步";
      stage.setAttribute(
        "aria-label",
        index === last ? "从头试放" : "点击画面前进",
      );
      get("[role=status]").textContent =
        `第 ${page + 1} / ${plan.slides.length} 页` +
        (steps ? `　展开 ${step} / ${steps}` : "");
      const animations = [];
      const tween = (el, keys, ms, delay = 0) =>
        animations.push(
          el.animate(keys, {
            duration: ms,
            delay,
            fill: "both",
            easing: "cubic-bezier(.25,.6,.35,1)",
          }),
        );
      const turn =
        before && newPage && !reduce.matches && transition !== "none";
      if (turn) {
        const direction = index > old ? 1 : -1;
        if (transition === "push") {
          const shift = (k) => ({ transform: `translateX(${100 * k}%)` });
          tween(frame, [shift(direction), shift(0)], 440);
          tween(before, [shift(0), shift(-direction)], 440);
        } else if (transition === "wipe") {
          tween(
            frame,
            [
              {
                clipPath:
                  direction > 0 ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)",
              },
              { clipPath: "inset(0)" },
            ],
            440,
          );
        } else tween(frame, [{ opacity: 0 }, { opacity: 1 }], 400);
      } else before?.remove();

      // Extract independent transparent drawings from the published sheets.
      // A moving marker never carries its chart, title or background with it.
      for (const action of actions || []) {
        const { rect, sheet, effect, from, delay, duration } = action;
        const el = layer(steps + entry + 1 + sheet, rect);
        el.style.zIndex = action.order + 1;
        el.dataset.object = action.kind;
        el.dataset.effect = effect;
        let start = { opacity: 0 },
          end = { opacity: 1 };
        if (effect === "right" || effect === "up") {
          start = {
            clipPath:
              effect === "up" ? "inset(100% 0 0 0)" : "inset(0 100% 0 0)",
          };
          end = { clipPath: "inset(0)" };
        }
        if (effect === "scale") start.transform = `scale(${from})`;
        if (effect === "move") {
          const x = (from[0] * w * 100) / rect[2],
            y = (from[1] * h * 100) / rect[3];
          start.transform = `translate(${x}%,${y}%)`;
        }
        tween(el, [start, end], duration, delay + (turn ? 300 : 0));
      }
      // Always leave one exact rendered state. A rapid click finishes the
      // current beat first, without queued motion or orphaned canvases.
      let active = true;
      finish = () => {
        if (!active) return;
        active = false;
        before?.remove();
        if (actions?.length) {
          frame.replaceChildren();
          layer(settled);
        }
        animations.forEach((a) => a.cancel());
      };
      if (animations.length)
        Promise.allSettled(animations.map((a) => a.finished)).then(finish);
      else finish();

      // Warm only the next page and let the browser manage the image cache.
      if (page + 1 < plan.slides.length && step === steps)
        new Image().src = source(page + 1);
      schedule();
    };
    const go = (where) => {
      pause();
      show(where);
    };
    picker.onchange = () => {
      go(first[+picker.value]);
      stage.focus({ preventScroll: true });
    };
    get("[data-replay]").onclick = () => go(first[states[index].page]);
    stage.onclick = next.onclick = () => go(index === last ? 0 : index + 1);
    previous.onclick = () => go(index - 1);
    play.onclick = () => {
      if (playing) return pause();
      playing = true;
      play.textContent = "暂停";
      if (index === last) show(0);
      else schedule();
    };
    const background = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", background);
    screen.addEventListener("keydown", (event) => {
      if (
        event.target === picker ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      const position = {
        ArrowRight: index + 1,
        PageDown: index + 1,
        ArrowLeft: index - 1,
        PageUp: index - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (!Number.isInteger(position)) return;
      event.stopPropagation();
      event.preventDefault();
      go(position);
    });
    get("[data-dismiss]").onclick = () => screen.close();
    screen.addEventListener(
      "close",
      () => {
        ++ticket;
        finish();
        pause();
        document.removeEventListener("visibilitychange", background);
        screen.remove();
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      },
      { once: true },
    );
    get("#vn-rehearsal-title").textContent = template.name;
    document.body.append(screen);
    const current = +(
      trigger.closest(".vn-lib-preview")?.querySelector(".vn-artifact")?.dataset
        .page || 0
    );
    screen.showModal();
    show(first[current] ?? 0);
  };
};
