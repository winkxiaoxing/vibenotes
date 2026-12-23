// A bounded optical correction for explicitly paged publications. The measured
// article must already be near the target. No synthetic text, stretching,
// CSS transforms, fixed-height gaps or item clipping are used to make a page.
export async function balancePaper(page, design, reserve) {
  const { heightMm, marginMm } = design.layout;
  const height =
    ((heightMm - marginMm.top - marginMm.bottom - reserve) * 96) / 25.4;
  await page.emulateMedia({ media: "print" });
  return page.evaluate(async (available) => {
    await document.fonts.ready;
    const metrics = [];
    const px = (el, key) => parseFloat(getComputedStyle(el)[key]) || 0;
    const rect = (n) => n.getBoundingClientRect();
    const pt = (x) => +(x * 0.75).toFixed(2);
    const ratio = (n, max) => +(n / max).toFixed(3);
    const choose = (root, selector) => [...root.querySelectorAll(selector)];
    const max = available * 0.966;
    for (const [page, paper] of choose(
      document,
      "main.m-doc-stack>article.m-paper",
    ).entries()) {
      const body = paper.querySelector(".m-paper-body");
      if (!body || !body.children.length) continue;
      if (paper.classList.contains("vn-edition")) {
        // The first page is full bleed, its live text is inside the safe box.
        const extent =
          Math.max(...[...body.children].map((el) => rect(el).bottom)) -
          rect(body).top;
        metrics.push({
          group: page,
          mode: "edition",
          fit: ratio(extent, available),
          bottomPt: pt(extent),
        });
        continue;
      }
      // Constrain each drawing independently of the height of neighbouring
      // text. Do not change the aspect ratio or grow a chart to fill a hole.
      const plates = choose(
        body,
        ":scope>figure img:not(.vn-plate-view>img),:scope>figure .vn-plate-view,:scope>figure>svg,:scope>.m-chart>svg,:scope>.m-diagram>svg,:scope>figure .vn-static-program",
      );
      for (const plate of plates) {
        const limit = available * (plate.closest(".m-chart") ? 0.3 : 0.375);
        const { height: h, width: w } = rect(plate);
        if (h > limit && w > 0) {
          // A crop and its annotation anchors scale as one unit. Its image may
          // deliberately be much taller than the visible window.
          if (plate.matches(".vn-static-program,.vn-plate-view")) {
            plate.style.setProperty(
              "max-width",
              (w * limit) / h + "px",
              "important",
            );
            plate.style.marginInline = "auto";
          } else {
            plate.style.setProperty("max-height", limit + "px", "important");
            plate.style.setProperty(
              "max-width",
              Math.min(w, (w * limit) / h) + "px",
              "important",
            );
            plate.style.setProperty("object-fit", "contain", "important");
            plate.style.marginInline = "auto";
          }
        }
      }
      const measure = () =>
        Math.max(rect(paper).height, rect(body).bottom - rect(paper).top);
      const before = measure(),
        row = { group: page, source: ratio(before, available) };
      if (before > available * 1.19 || before < available * 0.49) {
        metrics.push({ ...row, fit: row.source, mode: "flow" });
        continue;
      }
      // Body copy, labels and notes carry different weights. Adjust inter-block
      // rhythm more than type, with a bounded range for both.
      const targets = [];
      const register = (el, key, delta, lo = 0, hi = 1e4) => {
        const start = px(el, key);
        if (!Number.isFinite(start)) return;
        const prop = key.replace(/[A-Z]/g, (l) => "-" + l.toLowerCase());
        targets.push({
          el,
          key: prop,
          start,
          delta,
          lo: Math.min(lo, start),
          hi: Math.max(hi, start),
        });
      };
      const airy = before < available * 0.81;
      for (const el of choose(
        paper,
        ".m-paper-title,.m-paper-body>*,.m-paper-title>h1,.vn-byline,.vn-subtitle",
      )) {
        if (!el.getClientRects().length) continue;
        const heading = el.matches("h1,h2,h3,h4"),
          paragraph = el.matches("p,ul,ol,blockquote"),
          key = el.matches(".m-paper-title,h1,h2,h3,figure,table,section,nav");
        if (
          !el.matches(":first-child") ||
          el.matches(".vn-byline,.vn-subtitle")
        ) {
          const current = px(el, "marginTop");
          register(
            el,
            "marginTop",
            key ? (airy ? 18 : 12) : 7,
            Math.min(current, 3),
            current + (key ? 21 : 13),
          );
        }
        if (!el.matches(":last-child") || el.matches(".m-paper-title")) {
          const current = px(el, "marginBottom");
          register(
            el,
            "marginBottom",
            key ? (airy ? 17 : 10) : 7,
            Math.min(current, 3),
            current + (key ? 20 : 12),
          );
        }
        if (heading || paragraph) {
          const font = px(el, "fontSize"),
            lead = px(el, "lineHeight");
          register(
            el,
            "fontSize",
            font * (heading ? 0.1 : airy ? 0.095 : 0.042),
            Math.max(13, font * 0.95),
            font * (heading ? 1.13 : 1.095),
          );
          if (lead > 0)
            register(
              el,
              "lineHeight",
              lead * (heading ? 0.11 : airy ? 0.16 : 0.105),
              Math.max(font * 1.22, lead * 0.91),
              lead * 1.175,
            );
        }
      }
      for (const el of choose(
        body,
        "li:not(.footnote-item),.vn-info,.vn-figure-note,figcaption,caption,.vn-panel-name,.vn-toc-row",
      )) {
        if (el.matches("li")) register(el, "paddingBottom", 3, 0, 8);
        else register(el, "lineHeight", px(el, "lineHeight") * 0.09, 12, 32);
      }
      for (const t of choose(body, "table")) {
        if (rect(t).height > available * 0.38) continue;
        for (const el of choose(t, "td,th")) {
          register(el, "paddingTop", 1.05, 2, 11);
          register(el, "paddingBottom", 1.05, 2, 11);
        }
      }
      const apply = (a) => {
        for (const { el, key, start, delta, lo, hi } of targets)
          el.style.setProperty(
            key,
            Math.min(hi, Math.max(lo, start + delta * a)).toFixed(3) + "px",
            "important",
          );
        return measure();
      };
      let lo = before > max ? -1.25 : 0,
        hi = before > max ? 0 : 1.2;
      let best = 0,
        chosen = before;
      for (let i = 0; i < 8; i++) {
        const a = (lo + hi) * 0.5,
          h = apply(a);
        if (h > max) hi = a;
        else {
          lo = a;
          if (chosen > max || h > chosen) {
            chosen = h;
            best = a;
          }
        }
      }
      let after = apply(best);
      if (after > max && before < max) after = apply(0);
      const figures = choose(body, "figure,table").map((n) =>
        ratio(rect(n).height, available),
      );
      metrics.push({
        ...row,
        fit: ratio(after, available),
        bottomPt: pt(after),
        largest: Math.max(0, ...figures),
      });
    }
    return metrics;
  }, height);
}
