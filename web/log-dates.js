// Shared by the creation dialog, offline reading room and Core rehearsal. The ISO
// date is a calendar selection, never a timestamp or a timezone conversion.
export function datedPages(source, start, span) {
  const token = "年–月–日　星期几";
  if (!source.includes(token)) throw Error("空稿缺少日期栏");
  const date = new Date(start + "T00:00:00Z");
  if (
    !Number.isFinite(date.getTime()) ||
    start < "0001-01-01" ||
    start > "9999-12-24" ||
    date.toISOString().slice(0, 10) !== start
  )
    throw Error("请选择有效的日期");
  const count = { one: 1, workweek: 5, week: 7 }[span];
  if (!Number.isInteger(count)) throw Error("请选择天数");
  // Only rotate the four undecorated daily-entry layouts. A custom layout
  // selected by an author is repeated verbatim. This helper is also embedded
  // in the offline reading room, so it must remain self-contained.
  const base = /^<!-- layout: log-(ledger|field|lab|review) -->/.exec(
    source.trim(),
  )?.[1];
  const options = {
    ledger: [
      "ledger",
      "contrast",
      "results",
      "retest",
      "decision",
      "budget",
      "scan",
    ],
    field: [
      "field",
      "scan",
      "contrast",
      "results",
      "retest",
      "decision",
      "budget",
    ],
    lab: ["lab", "budget", "retest", "contrast", "results", "scan", "decision"],
    review: [
      "review",
      "contrast",
      "scan",
      "budget",
      "decision",
      "retest",
      "results",
    ],
  }[base];
  // Keep a user's own table intact. Only the built-in, wholly blank
  // five-column register has interchangeable prompts for subsequent days.
  const headings = {
    ledger: "任务／样本 | 基线 | 候选 | 差值与单位 | 证据位置",
    field: "材料编号 | 原始位置 | 改动 | 观察结果 | 原文位置",
    lab: "用例 | 预期值 | 实测值 | 判定 | 日志位置",
    review: "方案 | 固定条件 | 改变的变量 | 读数与单位 | 依据",
  };
  const blank = source.match(
    /^\| (?:任务／样本|材料编号|用例|方案) \| [^\n]+\n\| :--- (?:\| :--- ){4}\|(?:\n\| [^|\n]+ (?:\| — ){4}\|){4}(?=\n\n)/m,
  )?.[0];
  const fields = {
    contrast: ["对照条件", "处理条件", "差值", "单位", "核查人"],
    results: ["样本量", "目标值", "完成值", "是否达标"],
    retest: ["异常记录", "复现方法", "修正措施", "复测结果", "待办"],
    scan: ["第一轮", "第二轮", "第三轮", "极差", "解释"],
    budget: ["计量单位", "预计用量", "实际用量", "偏差"],
    decision: ["已有证据", "验收标准", "责任人", "下一步", "截止日"],
  };
  function pageFor(stamp, index) {
    const entry = source.trim().replace(token, stamp);
    if (!options || !index) return entry;
    const layout = options[index];
    const page = entry.replace(
      /^<!-- layout: log-[a-z]+ -->/,
      "<!-- layout: log-" + layout + " -->",
    );
    if (!blank?.startsWith("| " + headings[base] + " |\n")) return page;
    const [head, , ...rows] = blank
      .split("\n")
      .map((line) => line.split("|")[1].trim());
    const columns = [head, ...fields[layout]];
    const table = [
      columns,
      columns.map(() => ":---"),
      ...rows.map((key) => [key, ...fields[layout].map(() => "—")]),
    ];
    return page.replace(blank, () =>
      table.map((row) => "| " + row.join(" | ") + " |").join("\n"),
    );
  }
  const days = [];
  while (days.length < count) {
    const weekday = date.getUTCDay();
    if (span !== "workweek" || (weekday > 0 && weekday < 6)) {
      const stamp =
        date.toISOString().slice(0, 10) + "　周" + "日一二三四五六"[weekday];
      days.push(pageFor(stamp, days.length));
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days.join("\n\n<!-- pagebreak -->\n\n") + "\n";
}

// Accept the one-day blank rather than a published example or a draft already in use.
export function isDailyLog(template) {
  if (template?.type !== "pdf" || !template.starterBody) return false;
  return (
    /^<!-- layout: log-[a-z]+ -->\s*# \*年–月–日　星期几/.test(
      template.starterBody.trimStart(),
    ) && !template.starterBody.includes("<!-- pagebreak -->")
  );
}

export function localDay(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function logDraft(template, start, span) {
  const content = datedPages(template.starterBody, start, span);
  const days = Array.from(
    content.matchAll(/^# \*(\d{4}-\d\d-\d\d)　周./gm),
    (m) => m[1],
  );
  const range = days.length === 1 ? days[0] : days[0] + " 至 " + days.at(-1);
  return {
    content,
    title: template.name.split(" · ")[0].slice(0, 36) + " " + range,
  };
}
