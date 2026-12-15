export function mountOptimizers(root, config) {
  const step = root.querySelector(".lab-step"),
    scenario = root.querySelector("select");
  const nodes = Array.from(root.querySelectorAll(".lab-trajectory"));
  const algorithms = [
    { key: "sgd", name: "SGD", color: "var(--lab-warm)" },
    { key: "momentum", name: "Momentum", color: "var(--lab-accent)" },
    { key: "adam", name: "Adam", color: "var(--lab-teal)" },
  ];
  const center = [146, 73],
    xScale = 46,
    yScale = 32;
  const xy = ([x, y]) => [center[0] + x * xScale, center[1] - y * yScale];
  let paths, curvature;
  function simulate() {
    curvature = config.scenarios[scenario.value];
    paths = algorithms.map(({ key }) => {
      let position = config.start.slice(),
        motion = [0, 0],
        squared = [0, 0];
      const path = [position];
      for (let i = 1; i <= Number(step.max); i++) {
        const gradient = [position[0], curvature * position[1]];
        position = position.map((value, axis) => {
          const g = gradient[axis],
            rate = config.rates[key];
          if (key === "sgd") return value - rate * g;
          if (key === "momentum") {
            motion[axis] = 0.8 * motion[axis] + g;
            return value - rate * motion[axis];
          }
          motion[axis] = 0.9 * motion[axis] + 0.1 * g;
          squared[axis] = 0.999 * squared[axis] + 0.001 * g * g;
          const first = motion[axis] / (1 - 0.9 ** i),
            second = squared[axis] / (1 - 0.999 ** i);
          return value - (rate * first) / (Math.sqrt(second) + 1e-8);
        });
        path.push(position);
      }
      return path;
    });
    draw();
  }
  function draw() {
    const index = Number(step.value);
    root.querySelector("output").value = index;
    const grid = [0.5, 1, 1.5, 2, 2.5, 2.9]
      .map(
        (r, i) =>
          `<ellipse cx="${center[0]}" cy="${center[1]}" rx="${r * xScale}" ry="${(r * yScale) / Math.sqrt(curvature)}" fill="${i % 2 ? "#eef5f9" : "#e3edf4"}" stroke="#c0d2e0"/>`,
      )
      .reverse()
      .join("");
    paths.forEach((path, i) => {
      const value = path[index],
        [x, y] = xy(value),
        loss = (value[0] ** 2 + curvature * value[1] ** 2) / 2,
        points = path
          .slice(0, index + 1)
          .map((point) => xy(point).join(","))
          .join(" "),
        { color } = algorithms[i];
      nodes[i].querySelector("svg").innerHTML =
        `<title>第 ${index} 步，损失 ${loss.toFixed(3)}</title>${grid}
        <path d="M15 73H277M146 18V128" stroke="var(--lab-rule)" fill="none"/>
        <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="white" stroke-width="1.3"/><text x="153" y="88">谷底</text>`;
      nodes[i].querySelector("figcaption").textContent =
        `学习率 ${config.rates[algorithms[i].key]} · 损失 ${loss.toFixed(3)}`;
    });
  }
  step.addEventListener("input", draw);
  scenario.addEventListener("change", simulate);
  simulate();
}
