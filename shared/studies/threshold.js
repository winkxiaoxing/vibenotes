export function mountThreshold(root, config) {
  const slider = root.querySelector("input"),
    population = root.querySelector("select"),
    plot = root.querySelector(".lab-pr"),
    score = root.querySelector("output"),
    matrix = root.querySelector(".lab-matrix"),
    readouts = root.querySelector(".lab-readouts");

  function metrics(samples, threshold) {
    let tp = 0,
      fp = 0,
      fn = 0,
      tn = 0;
    for (const [score, positive] of samples) {
      if (score >= threshold) positive ? tp++ : fp++;
      else positive ? fn++ : tn++;
    }
    return {
      tp,
      fp,
      fn,
      tn,
      values: [
        (tp + tn) / samples.length,
        tp / (tp + fp || 1),
        tp / (tp + fn || 1),
        (2 * tp) / (2 * tp + fp + fn || 1),
      ],
    };
  }
  function draw() {
    const samples = config.samples[population.value],
      threshold = Number(slider.value),
      base = samples.filter(([, positive]) => positive).length / samples.length,
      result = metrics(samples, threshold),
      [accuracy, precision, recall, f1] = result.values,
      thresholds = [...new Set(samples.map(([score]) => score))].sort(
        (a, b) => b - a,
      ),
      xy = (x, y) => [35 + 259 * x, 123 - 107 * y],
      points = [
        [0, 1],
        ...thresholds.map((level) => {
          const {
            values: [, p, r],
          } = metrics(samples, level);
          return [r, p];
        }),
      ],
      area = points
        .slice(1)
        .reduce((sum, [r, p], i) => sum + (r - points[i][0]) * p, 0),
      [x, y] = xy(recall, precision);
    score.value = threshold.toFixed(2);
    [...readouts.querySelectorAll("b")].forEach(
      (el, i) =>
        (el.textContent = [accuracy, precision, recall, f1][i].toFixed(2)),
    );
    for (const key of ["tp", "fn", "fp", "tn"])
      matrix.querySelector('[data-count="' + key + '"]').textContent =
        result[key];
    const steps = points
      .slice(1)
      .map(([r, p], i) => [xy(points[i][0], p), xy(r, p)])
      .flat();
    plot.innerHTML = `<title>精确率召回率曲线。当前召回率 ${recall.toFixed(2)}，精确率 ${precision.toFixed(2)}</title>
      <path d="M35 16V123H294 M35 69.5H294" fill="none" stroke="var(--lab-rule)"/>
      <path d="M35 ${xy(0, base)[1]}H294" fill="none" stroke="var(--lab-warm)" stroke-dasharray="4 4"/>
      <polyline points="${[xy(0, 1), ...steps].map((p) => p.join(",")).join(" ")}" fill="none" stroke="var(--lab-teal)" stroke-width="2.4"/>
      <circle cx="${x}" cy="${y}" r="4.5" fill="var(--lab-accent)" stroke="white" stroke-width="1.3"/>
      <text x="10" y="22">1.0</text><text x="10" y="127">0.0</text><text x="35" y="141">0</text><text x="249" y="141">召回率</text>`;
    root.querySelector(".lab-status").textContent =
      `正类占比 ${base.toFixed(2)} · AP ${area.toFixed(2)} · 虚线为正类占比`;
  }
  slider.addEventListener("input", draw);
  population.addEventListener("change", draw);
  draw();
}
