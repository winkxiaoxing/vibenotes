export function mountNormalization(root, { tensor, epsilon }) {
  const method = root.querySelector("select"),
    picker = root.querySelector("input"),
    output = root.querySelector("output"),
    status = root.querySelector(".lab-status"),
    plotted = [...root.querySelectorAll(".lab-tensors")];
  const cells = tensor.flatMap((channels, n) =>
    channels.flatMap((positions, c) =>
      positions.map((value, p) => ({ n, c, p, value })),
    ),
  );
  const groupKey = ({ n, c }) => (method.value === "batch" ? c : n);
  const avg = (items, read) =>
    items.reduce((sum, cell) => sum + read(cell), 0) / items.length;
  function draw() {
    picker.max = method.value === "batch" ? tensor[0].length : tensor.length;
    const focus = Number(picker.value) - 1,
      rms = method.value === "rms",
      groups = Array.from({ length: Number(picker.max) }, (_, i) => {
        const same = cells.filter((cell) => groupKey(cell) === i),
          mean = avg(same, ({ value }) => value),
          scale = Math.sqrt(
            avg(same, ({ value }) => (value - (rms ? 0 : mean)) ** 2),
          );
        return { mean, scale };
      });
    output.value = (method.value === "batch" ? "通道 " : "样本 ") + (focus + 1);
    status.textContent = rms
      ? `第 ${focus + 1} 个样本的 RMS 为 ${groups[focus].scale.toFixed(2)}，归一化时保留输入的均值信息。`
      : `${output.value} 的均值 ${groups[focus].mean.toFixed(2)}，总体标准差 ${groups[focus].scale.toFixed(2)}。描边显示此次一起计算的格子。`;
    plotted.forEach((node, index) => {
      node.replaceChildren(
        ...tensor.map((_, n) => {
          const sample = document.createElement("div"),
            grid = document.createElement("div"),
            label = document.createElement("div");
          grid.className = "lab-tensor";
          grid.style.gridTemplateColumns = `repeat(${tensor[n][0].length},minmax(0,1fr))`;
          label.className = "lab-tensor-label";
          label.textContent = `样本 ${n + 1} · 行为通道`;
          for (const cell of cells.filter((cell) => cell.n === n)) {
            const key = groupKey(cell),
              { mean, scale } = groups[key],
              value = index
                ? (cell.value - (rms ? 0 : mean)) /
                  Math.sqrt(scale ** 2 + epsilon)
                : cell.value,
              strength = Math.min(Math.abs(value) / (index ? 2.15 : 6), 1),
              span = document.createElement("span");
            span.textContent = index ? value.toFixed(1) : value;
            span.title = `样本 ${n + 1}，通道 ${cell.c + 1}，位置 ${cell.p + 1}，值 ${value.toFixed(2)}`;
            span.classList.toggle("is-selected", key === focus);
            span.style.backgroundColor =
              value < 0
                ? `rgb(52 103 166 / ${0.13 + strength * 0.53})`
                : `rgb(227 153 88 / ${0.13 + strength * 0.52})`;
            span.style.color = value < 0 ? "#112844" : "#482614";
            grid.append(span);
          }
          sample.append(label, grid);
          return sample;
        }),
      );
    });
  }
  picker.addEventListener("input", draw);
  method.addEventListener("change", draw);
  draw();
}
