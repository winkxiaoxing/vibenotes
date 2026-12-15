export function mountScheduling(root, config) {
  const picker = root.querySelector("input"),
    status = root.querySelector(".lab-status"),
    groups = [...root.querySelectorAll(".lab-schedule")];
  if (
    !Number.isInteger(config.slots) ||
    config.slots < 1 ||
    config.slots > 4 ||
    !Array.isArray(config.jobs) ||
    !config.jobs.length ||
    config.jobs.length > 10 ||
    config.jobs.some(
      (job) =>
        !/^[A-Z]$/.test(job.id) ||
        !Number.isInteger(job.arrival) ||
        job.arrival < 0 ||
        job.arrival > 15 ||
        !Number.isInteger(job.steps) ||
        job.steps < 1 ||
        job.steps > 12,
    ) ||
    new Set(config.jobs.map((job) => job.id)).size !== config.jobs.length
  )
    throw new Error("以 A–Z 标记不同请求，使用 1–4 个槽，填入有限整数步数");
  const palette = [
    ["#e2edf9", "#234e82"],
    ["#dbefe9", "#18594d"],
    ["#f9e4d8", "#803f29"],
    ["#ede4f6", "#5a477b"],
    ["#f6edce", "#64501f"],
  ];
  const byId = new Map(
    config.jobs.map((job, i) => [
      job.id,
      { job, color: palette[i % palette.length] },
    ]),
  );
  function run(continuous) {
    const waiting = config.jobs.slice().sort((a, b) => a.arrival - b.arrival),
      slots = Array(config.slots).fill(null),
      timeline = [],
      completed = [];
    for (let time = 0; waiting.length || slots.some(Boolean); time++) {
      if (continuous || slots.every((slot) => !slot)) {
        for (let i = 0; i < slots.length; i++) {
          if (!slots[i] && waiting[0]?.arrival <= time) {
            const job = waiting.shift();
            slots[i] = { id: job.id, left: job.steps };
          }
        }
      }
      timeline.push(slots.map((slot) => slot?.id || null));
      slots.forEach((slot, i) => {
        if (slot && --slot.left === 0) {
          completed.push({ id: slot.id, time: time + 1 });
          slots[i] = null;
        }
      });
    }
    return { timeline, completed };
  }
  const schedules = [run(false), run(true)],
    columns = Math.max(...schedules.map(({ timeline }) => timeline.length));
  picker.max = columns;
  const make = (tag, text) =>
    Object.assign(document.createElement(tag), { textContent: text });
  function draw() {
    const tick = Number(picker.value) - 1;
    root.querySelector("output").value = tick + 1;
    groups.forEach((node, i) => {
      const { timeline, completed } = schedules[i],
        table = node.querySelector("table"),
        thead = document.createElement("thead"),
        tbody = document.createElement("tbody"),
        header = thead.insertRow();
      header.append(make("th", "步"));
      for (let t = 0; t < columns; t++) {
        const th = make("th", t + 1);
        th.scope = "col";
        th.classList.toggle("lab-current", t === tick);
        header.append(th);
      }
      for (let i = 0; i < config.slots; i++) {
        const row = tbody.insertRow(),
          label = make("th", `槽 ${i + 1}`);
        label.scope = "row";
        row.append(label);
        for (let t = 0; t < columns; t++) {
          const id = timeline[t]?.[i],
            cell = row.insertCell();
          cell.textContent = id || "–";
          cell.classList.toggle("lab-current", t === tick);
          if (!id) continue;
          cell.classList.add("lab-job");
          const {
            color: [tint, ink],
          } = byId.get(id);
          cell.style.setProperty("--job-tint", tint);
          cell.style.setProperty("--job-ink", ink);
        }
      }
      table.style.minWidth = Math.max(columns * 23 + 44, 200) + "px";
      table.replaceChildren(thead, tbody);
      const remaining =
          config.jobs.filter((job) => job.arrival <= tick).length -
          new Set(
            timeline
              .slice(0, tick + 1)
              .flat()
              .filter(Boolean),
          ).size,
        done = completed.filter(({ time }) => time <= tick + 1).length;
      node.querySelector("figcaption").textContent =
        `第 ${tick + 1} 步后：完成 ${done}/${config.jobs.length} · 队列等待 ${remaining} · 本轮时长 ${timeline.length} 步`;
    });
    const utilization = ({ timeline }) =>
      Math.round(
        (100 * timeline.flat().filter(Boolean).length) /
          (timeline.length * config.slots),
      );
    status.textContent = `按各自从第一步到全部请求完成的时长计，静态批利用率 ${utilization(schedules[0])}%，连续批 ${utilization(schedules[1])}%。`;
  }
  picker.addEventListener("input", draw);
  draw();
}
