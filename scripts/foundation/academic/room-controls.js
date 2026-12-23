// Deliberately no fetches. The same code runs on file:// after extraction.
(() => {
  const one = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const groups = all("[data-group]");
  const reader = one("#reader"),
    title = one("#view-title"),
    zoom = one("#zoom"),
    viewport = one(".viewport");
  const previous = one("#prev"),
    next = one("#next"),
    image = one("#full");
  const press = (nodes, current) =>
    nodes.forEach((b) => b.setAttribute("aria-pressed", String(b === current)));
  const filters = all("[data-filter]"),
    views = all("[data-view]"),
    cards = all(".edition");
  const file = (entry, page) =>
    "pages/" + entry.dataset.id + "-" + page + ".webp";
  const number = (n) => String(n).padStart(2, "0");
  const caption = (card, page) =>
    card.querySelector("h3").textContent +
    "　/　第 " +
    page +
    " " +
    card.dataset.unit;
  function linkPage(container, card, n) {
    const lookup = container.querySelector("[data-lookup]");
    if (lookup) lookup.hash = card.dataset.id + "/" + n;
  }
  const select = (button) => {
    press(filters, button);
    groups.forEach(
      (s) =>
        (s.hidden =
          button.dataset.filter !== "all" &&
          button.dataset.filter !== s.dataset.group),
    );
  };
  filters.forEach((b) => b.addEventListener("click", () => select(b)));
  views.forEach((btn) =>
    btn.addEventListener("click", () => {
      press(views, btn);
      for (const card of cards) {
        const i = btn.dataset.view === "cover" ? 1 : +card.dataset.focus;
        const img = card.querySelector("img");
        img.src = file(card, i);
        img.alt = caption(card, i);
        linkPage(card, card, i);
        card.querySelector(".counter").textContent = number(i);
      }
    }),
  );
  let entry, current, count;
  const enlarge = (yes) => {
    viewport.classList.toggle("large", yes);
    zoom.setAttribute("aria-pressed", String(yes));
    zoom.textContent = yes ? "适应" : "放大";
    viewport.scrollTo(0, 0);
  };
  function go(i) {
    if (i < 1 || i > count) return;
    current = i;
    image.src = file(entry, i);
    image.alt = caption(entry, i);
    linkPage(reader, entry, i);
    reader.querySelector("output").textContent =
      number(i) + " / " + number(count);
    previous.disabled = i === 1;
    next.disabled = i === count;
    viewport.scrollTo(0, 0);
  }
  for (const card of cards)
    card.querySelector(".art").addEventListener("click", () => {
      entry = card;
      count = +card.dataset.count;
      title.textContent = card.querySelector("h3").textContent;
      reader
        .querySelector(".downloads")
        .replaceChildren(
          ...[...entry.querySelectorAll(".downloads a")].map((a) =>
            a.cloneNode(true),
          ),
        );
      enlarge(false);
      go(+entry.querySelector(".counter").textContent);
      reader.showModal();
    });
  image.addEventListener("click", () => zoom.click());
  zoom.addEventListener("click", () =>
    enlarge(!viewport.classList.contains("large")),
  );
  previous.addEventListener("click", () => go(current - 1));
  next.addEventListener("click", () => go(current + 1));
  one("#close").addEventListener("click", () => reader.close());
  reader.addEventListener("click", (e) => {
    if (e.target !== reader) return;
    const b = reader.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      reader.close();
  });
  reader.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const index = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 1,
      End: count,
    }[e.key];
    if (index) {
      e.preventDefault();
      go(index);
    }
  });
  function reveal() {
    const target = document.getElementById(location.hash.slice(1));
    const group = target?.closest("[data-group]");
    if (group?.hidden) {
      select(filters[0]);
      target.scrollIntoView({ block: "start" });
    }
  }
  addEventListener("hashchange", reveal);
  reveal();
})();
