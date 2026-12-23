// Conference printing has a different viewing distance and language mix from
// the A4 edition. Compose at trim size, with selectable type and vector marks.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { browserPath } from "../../../server/render/browser.js";
import os from "node:os";
import path from "node:path";
import {
  allGains,
  taskGains,
  modelGains,
  reasoning,
  promptPairs,
  palmArithmetic,
  robots,
  roomAudit,
  papers,
  delta,
  signed,
} from "./evidence.js";

const join = (rows, cell) => rows.map(cell).join("");
const fixed = (x) => x.toFixed(1);
const pair = (zh, en) => `<p>${zh}<span lang="en">${en}</span></p>`;
const heading = (id, zh, en) =>
  `<h2><span><b>${id}</b>${zh}</span><span lang="en">${en}</span></h2>`;
// Static QR modules encode public identifiers only (ISO level Q,
// generated with qrcode-terminal). Use vector paths to preserve the quiet zone.
const links = JSON.parse(
  await fs.readFile(new URL("press-links.json", import.meta.url)),
);
function link(ref) {
  const { uri, modules } = links[ref],
    size = modules.length + 8;
  assert.equal(uri, "https://arxiv.org/abs/" + ref);
  const dots = join(modules, (row, y) =>
    join([...row], (v, x) =>
      v === "1" ? "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z" : "",
    ),
  );
  return `<a class="qr" href="${uri}" aria-label="原论文 ${ref}"><svg viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="white"/><path d="${dots}" fill="#0c1930"/></svg></a>`;
}
const head = (ref, subject, origin, title, english) => `<header>
<div class="run"><strong>${subject}</strong><span>${origin}</span></div>
${link(ref)}<h1>${title}</h1><p class="deck" lang="en">${english}</p>
</header>`;
const footer = (key, ref, locator, note) => `<footer>
<div><b>${papers[key][0]}　${papers[key][1]}.　${papers[key][2]}.</b>
<a href="${papers[key][3]}">arXiv ${ref} ↗</a></div>
<p>${locator}　 ·　 ${note}</p></footer>`;
const cellHead = (labels) =>
  `<thead><tr>${join(labels, (title) => '<th scope="col">' + title + "</th>")}</tr></thead>`;
const mini = (labels, rows) => `<table class="mini">${cellHead(labels)}
<tbody>${join(rows, ([label, ...data]) => `<tr><th scope="row">${label}</th>${join(data, (x) => "<td>" + x + "</td>")}</tr>`)}</tbody></table>`;

const heat = ["#eaf1fb", "#d2e2f8", "#a9c7ed", "#81a9d8", "#436aa3", "#1e3a6e"];
function arithmeticMatrix() {
  return `<div class="legend">
  <span>每格上行是增幅，下行为贪心 → 表决　 /　 Gain (pp) above, greedy → vote (%) below</span>
  <span>0 ${join(heat, (c) => `<i style="background:${c}"></i>`)} 24 pp</span>
  </div>
  <table class="grid">
  ${cellHead(["模型　Model", ...taskGains.map((t) => t.task), "均值　μ"])}
  <tbody>${join(
    modelGains,
    (
      { row, mean },
      i,
    ) => `<tr><th scope="row">${reasoning[i].model}<span>${i < 2 ? "T = 0.5　k = 40" : i === 2 ? "T = 0.7　k = 40" : "T = 0.7　no top-k"}</span></th>
    ${join(row, (change, j) => {
      const shade = Math.round((change / 24) * (heat.length - 1));
      return `<td style="background:${heat[shade]};color:${shade >= 4 ? "white" : "var(--ink)"}">${signed(change)}
        <small>${reasoning[i].math.map((v) => fixed(v[j])).join(" → ")}</small></td>`;
    })}<td>${mean.toFixed(2)}</td></tr>`,
  )}
  </tbody>
  <tfoot>${join(["mean", "median"], (key, i) => `<tr><th scope="row">${i ? "中位数　Median" : "等权均值　Mean"}</th>${join([...taskGains, allGains], (s) => "<td>" + s[key].toFixed(2) + "</td>")}</tr>`)}</tfoot>
  </table>
  <p class="table-note">右列汇总六项任务，底部按五个模型汇总。右下角两值基于全部 30 格。T 为采样温度，k 为候选词截断数。<br>
  Each cell has equal weight. MultiArith has the largest mean gain (11.96 pp), yet three of its five gains fall below 5 pp.</p>`;
}
function paired() {
  return `<table class="paired">
  ${cellHead(["任务 Task", '<div class="axis"><span>0</span><span>50</span><span>100%</span></div>', "Greedy", "Vote", "Δ pp"])}
  <tbody>
  ${join(
    palmArithmetic,
    ({ task, before, after, gain }) => `<tr><th scope="row">${task}</th>
  <td><div class="plot"><i class="link" style="left:${before}%;width:${gain}%"></i><i style="left:${before}%" class="point"></i><i style="left:${after}%" class="point to"></i></div></td>
  <td>${fixed(before)}</td><td>${fixed(after)}</td><td>${signed(gain)}</td></tr>`,
  )}</tbody>
  </table>`;
}
function limits() {
  const colors = ["#1e3a6e", "#c4a4dc", "#ffca75", "#e2e9f5"];
  const a = palmArithmetic.at(-1);
  return `<div class="keys">
    ${join(["都对 Both", "改对 Fixed", "改错 Lost", "都错 Neither"], (v, j) => `<span><i style="background:${colors[j]}"></i>${v}</span>`)}
  </div>
  ${join(["下界 Min", "上界 Max"], (name, i) => {
    const both = delta(a.fixed[i], a.after);
    const parts = [
      both,
      a.fixed[i],
      a.lost[i],
      delta(a.before + a.fixed[i], 100),
    ];
    return `<div class="bands"><b>${name}</b><div class="strip">
      ${join(parts, (x, j) => (x ? `<span style="width:${x}%;background:${colors[j]};color:${j ? "var(--ink)" : "white"}">${fixed(x)}%</span>` : ""))}</div></div>`;
  })}`;
}
function vote() {
  return `${head("2203.11171", "语言模型研究　 /　 LANGUAGE MODEL REASONING", "WANG ET AL.　 ·　 ICLR 2023　 /　 公开结果再分析", "同一题采样 40 次，准确率提高多少？", "How much does voting over 40 reasoning paths improve accuracy?")}
  <section class="metric"><strong>+17.9 <small>pp</small></strong>
  ${pair("PaLM-540B 在 GSM8K 上的准确率从 56.5% 升至 74.4%。", "On GSM8K, voting improves on greedy chain-of-thought decoding by 17.9 percentage points. The gain varies across models and tasks.")}</section>
  <div class="split">
    <section>${heading("A", "两次停靠之间有多远？", "A WORKED EXAMPLE")}
    ${pair("全程 60 英里。第一次停车在第 20 英里，第二次距终点 15 英里。", "A cyclist stops after 20 miles and again 15 miles before the end of a 60-mile ride. How far apart are the stops?")}
    <div class="route"><span><small>起点 → 站一</small>20</span><span><small>站一 → 站二</small>25 miles</span><span><small>至终点</small>15</span></div>
    ${mini(
      ["解码 / Decoding", "推算 / Calculation", "英里 / mi"],
      [
        ["贪心 Greedy", "60 − 20", "40"],
        ["采样 Sample A", "60 − 20 − 15", "25"],
        ["采样 Sample B", "(60 − 15) − 20", "25"],
      ],
    )}
    <p class="caption">原表仅列举两条采样路径。贪心结果单列，未参与表决。<br>The two sampled paths illustrate the method, not the full vote tally.</p></section>
    <section>${heading("B", "同一模型的六项对照", "PaLM-540B　 /　 ACCURACY")}
    ${paired()}
    <p class="caption">圆点为贪心，方点为表决。每轮对同一提示采样 40 次，选出现最多的答案，再对十轮准确率取平均。<br>Circles show greedy decoding. Squares show mean accuracy over ten runs, each taking the modal answer from 40 samples per question.</p></section>
  </div>
  <section>${heading("C", "五种模型配置与六项算术任务", "ACCURACY GAINS　 /　 FIVE CONFIGURATIONS × SIX TASKS")}${arithmeticMatrix()}</section>
  <div class="split">
    <aside>${heading("D", "多少题从错变对？", "GSM8K　 /　 BOUNDS")}
    ${limits()}
    ${pair("两种配对都符合 56.5% 和 74.4%。上界中，43.5% 由错转对，同时 25.6% 由对转错，净增幅仍是 17.9 个百分点。", "Both constructions fit the same two margins. The fraction corrected can range from 17.9% to 43.5%. Item-level outcomes were not reported. These are algebraic bounds, not confidence intervals.")}</aside>
    <aside>${heading("E", "改变示范后的表现", "GSM8K　 /　 PROMPTS")}
    ${mini(
      ["示范 Prompt", "Greedy %", "Vote %", "Δ pp"],
      promptPairs.map(([, i, , a, b], j) => [
        [
          "LaMDA · Standard",
          "LaMDA · Imperfect",
          "LaMDA · Equations",
          "PaLM · Standard",
          "PaLM · Zero-shot",
        ][j],
        fixed(a),
        fixed(b),
        signed(delta(a, b)),
      ]),
    )}
    <p class="caption">LaMDA 使用有误示范时，表决提高 8.5 个百分点，仍比常规示范的表决结果低 4.3 个百分点。<br>With imperfect prompts, the vote trails the standard prompt by 4.3 pp.</p></aside>
  </div>
  ${footer("sc", "2203.11171", "图 A 据表 4 重绘。B–D 根据表 2 整理与推导。E 对读表 2、8。", "Source tables 2, 4 and 8. Reanalysis of published results.")}`;
}

const variants = ["Regress", "Small", "Scratch", "Full"];
function counts() {
  const labels = [
    "模型版本<span>RDT variant</span>",
    "洗杯　/　未见杯 2<span>Wash cup · full task</span>",
    "倒水　/　未见房间 3<span>Pour water · full task</span>",
    "左手　/　三分之一杯<span>Left hand · volume only</span>",
  ];
  return `<table class="counts">${cellHead(labels)}
    <tbody>${join(
      robots,
      ([name, ...v], i) => `<tr>
    <th scope="row"><strong>${name}　${variants[i]}</strong><span>${["Deterministic mapping", "166M parameters", "No pre-training", "Diffusion policy"][i]}</span></th>
    ${join(v, (x) => {
      const k = x / 12.5;
      return `<td><div class="trials"><b>${fixed(x)}%</b><span>${k} / 8</span></div>
      <div class="dots" aria-hidden="true">${join(Array.from({ length: 8 }), (_, i) => (i < k ? '<i class="ok"></i>' : "<i></i>"))}</div></td>`;
    })}</tr>`,
    )}</tbody>
  </table>`;
}
async function water() {
  const jpg = await fs.readFile("templates/_assets/rdt-original-water.jpg");
  const differences = robots
    .slice(0, 3)
    .map(([, ...v], i) => [
      variants[i],
      ...v.map((x, j) => signed(delta(x, robots[3][j + 1]))),
    ]);
  return `${head("2410.07864", "机器人学习　 /　 ROBOT LEARNING", "LIU ET AL.　 ·　 ICLR 2025　 /　 公开结果再分析", "倒准水量就算任务成功吗？", "Does pouring the right amount mean the robot completed the task?")}
  <div class="metric">
    <div><strong>8 / 8</strong>${pair("左手倒至三分之一杯", "Correct volume · left hand")}</div>
    <div><strong>5 / 8</strong>${pair("未见房间 3 的整项倒水", "Full pour task · unseen room 3")}</div>
  </div>
  <section>${heading("A", "两条倒水指令，两个目标水位", "INSTRUCTION FOLLOWING　 /　 RDT-1B　 ·　 FIG. 10")}
  <div class="photo">
    <figure><img alt="Left hand, one third full. Right hand, two thirds full." src="data:image/jpeg;base64,${jpg.toString("base64")}">
      <figcaption><b>原论文图 10　/　Liu et al.</b>　每组八次。左侧八次达标，右侧六次达标。右侧两个叉号分别对应空杯和水位偏差。<br>
      Eight trials per instruction. One empty cup and one incorrect level account for the two misses on the right.</figcaption>
    </figure>
    <div>
      ${mini(
        ["试验 / Test", "达标条件 / Criterion", "成功 / Hits"],
        [
          [
            "左手<span>Left hand</span>",
            "倒至三分之一杯<span>One-third full</span>",
            "8 / 8",
          ],
          [
            "右手<span>Right hand</span>",
            "倒至三分之二杯<span>Two-thirds full</span>",
            "6 / 8",
          ],
        ],
      )}
      ${pair("手别与目标水位同时改变。成功次数相差两次，无法单独归因于用哪只手。", "Hand and target level change together. The two-count difference cannot isolate a hand effect.")}
    </div>
  </div></section>
  <section>${heading("B", "整项操作与水量子项分开计分", "ABLATIONS　 /　 FOUR VARIANTS × THREE CRITERIA")}
  ${counts()}
  <p class="table-note">实心圆为成功，空心圆为未成功。按原表百分数乘以 8 换算，点按结果归类，不表示试验顺序。图 A 的右手指令未列入原表 2。<br>
  Each dot represents one trial. Filled dots count successes. Columns one and two score the entire task. Only the final column scores volume alone.</p></section>
  <div class="split">
    <aside>${heading("C", "成功率相差多少？", "FULL − VARIANT　 /　 pp")}
    ${mini(["对照 Variant", "Cup 2", "Room 3", "Volume"], differences)}
    ${pair("完整模型与小模型在房间 3 都成功五次，左手水量却相差六次。两列衡量的能力不同，合并成功率会掩盖差别。", "Full and Small tie on the room task. Their volume scores differ by six trials. Each result changes by 12.5 percentage points (pp) if a single outcome is reversed.")}
    </aside>
    <aside>${heading("D", "少计一次会怎样？", "ROOM 3　 /　 LEAVE ONE OUT")}
    ${mini(
      ["版本 Variant", "原值 %", "删成功 %", "删失败 %"],
      roomAudit.map(([, , , p, a, b], i) => [
        variants[i],
        fixed(p),
        fixed(a),
        fixed(b),
      ]),
    )}
    ${pair("从 5 / 8 中去掉一次成功，剩 4 / 7。去掉一次失败，剩 5 / 7。推算仅用于检查读数对单次试验的敏感性。", "Omitting a success or a failure gives 57.1% or 71.4% for Full. These are sensitivity checks, not uncertainty estimates.")}
    </aside>
  </div>
  ${footer("rdt", "2410.07864", "图 A 取自原论文图 10。B–D 据 §5.1、表 2 重排与换算。", "Original image from Fig. 10. Counts and sensitivity calculations from Table 2.")}`;
}

export async function pressFiles() {
  const css = await fs.readFile(new URL("press.css", import.meta.url), "utf8");
  const panels = [
    ["study-acoustics", "sc", vote()],
    ["study-robot", "rdt", await water()],
  ];
  const text = panels
    .map(([, , markup]) => markup.replace(/<[^>]*>/g, ""))
    .join("");
  const files = {};
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vn-press-"));
  let browser;
  try {
    // Expose fonts only to this Chromium process. Chromium draws web fonts
    // as Type 3 on some systems even if the supplied outlines are TrueType.
    const config = path.join(dir, "fonts.conf");
    const safeDir = dir.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    await fs.writeFile(
      config,
      `<fontconfig><dir>${safeDir}</dir><cachedir>${safeDir}/cache</cachedir><include>/etc/fonts/fonts.conf</include></fontconfig>`,
    );
    await promisify(execFile)("/usr/bin/python3", [
      "-I",
      fileURLToPath(new URL("press-fonts.py", import.meta.url)),
      [...new Set(text)].join(""),
      dir,
    ]);
    browser = await chromium.launch({
      executablePath: browserPath(),
      headless: true,
      env: { ...process.env, FONTCONFIG_FILE: config },
    });
    const page = await browser.newPage({
      offline: true,
      javaScriptEnabled: false,
      serviceWorkers: "block",
    });
    await page.route("**/*", (r) =>
      r.request().url().startsWith("data:") ? r.continue() : r.abort(),
    );
    page.on("console", (message) => {
      if (message.type() === "warning" || message.type() === "error")
        console.warn(message.text().slice(0, 120));
    });
    await page.emulateMedia({ media: "print" });
    for (const [id, theme, html] of panels) {
      const title = papers[theme][1] + " · 中英双语壁报 / A0";
      await page.setContent(
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body class="${theme}"><main>${html.replaceAll("　", "&nbsp;&nbsp;")}</main></body></html>`,
      );
      const proof = await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (i) => i.decode()));
        const page = document.querySelector("main");
        const rect = (n) => n.getBoundingClientRect();
        const mm = (px) => +((px * 25.4) / 96).toFixed(2);
        const sections = [...page.children].map((n) => ({
          top: mm(rect(n).top),
          bottom: mm(rect(n).bottom),
        }));
        // Dot centres use the entire axis. Endpoint marks may extend into the
        // cell gutter, but never into an adjacent value.
        for (const point of page.querySelectorAll(".point")) {
          const axis = rect(point.closest("td")),
            mark = rect(point);
          if (mark.left < axis.left || mark.right > axis.right)
            throw Error("Point outside its column");
        }
        const over = [
          ...page.querySelectorAll("h1,h2,p,div:not(.plot),td,th,table"),
        ]
          .filter((n) => n.scrollWidth > n.clientWidth + 2)
          .map((n) => [
            n.tagName,
            n.innerText.slice(0, 32),
            n.scrollWidth - n.clientWidth,
          ]);
        return {
          sections,
          over,
          foot: mm(rect(page).bottom - rect(page.lastElementChild).bottom),
          image: document.images[0]?.naturalWidth,
        };
      });
      console.log(id, JSON.stringify(proof));
      const pdf = await PDFDocument.load(
        await page.pdf({ printBackground: true, preferCSSPageSize: true }),
      );
      pdf.setTitle(title);
      pdf.setSubject("文献再分析 / Bilingual research poster, 841 × 1189 mm");
      assert.equal(pdf.getPageCount(), 1, id + " overflow");
      assert.ok(
        proof.foot >= 24.5 && proof.over.length === 0,
        id + " trim or line overflow",
      );
      assert.ok(
        proof.sections.every(
          (v, i, all) => !i || v.top - all[i - 1].bottom >= 6,
        ),
        id + " panel clearance",
      );
      const sheet = pdf.getPage(0);
      for (const [actual, target] of [
        [sheet.getWidth(), 841],
        [sheet.getHeight(), 1189],
      ])
        assert.ok(
          Math.abs((actual * 25.4) / 72 - target) < 0.4,
          id + " sheet size",
        );
      files[id] = Buffer.from(await pdf.save());
    }
    return files;
  } finally {
    await browser?.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const out = process.argv[2] || "qa/foundation/academic";
  await fs.mkdir(out, { recursive: true });
  for (const [id, bytes] of Object.entries(await pressFiles()))
    await fs.writeFile(out + "/" + id + "-A0.pdf", bytes);
}
