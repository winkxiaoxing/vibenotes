import { C, box, ln, path, pt, label, text, many } from "./art.js";
import {
  robots,
  timing,
  roomAudit,
  remote,
  durationShare,
} from "./evidence.js";
import { mdTable } from "./print.js";

const navy = "#173965",
  teal = "#0C675F",
  rust = "#A84425";
const variants = ["Regress", "Small", "Scratch", "Full"];
function trials() {
  const tones = [navy, teal, rust];
  return (
    label(12, 40, "RDT", 28, C.ink) +
    ["Wash cup · new cup 2", "Pour water · room 3", "Left hand · fill to ⅓"]
      .map((h, j) => label(396 + 389 * j, 40, h, 28, tones[j], "middle"))
      .join("") +
    ln(12, 62, 1392, 62, C.ink, 2.4) +
    robots
      .map(([, ...v], i) => {
        const y = 99 + 62 * i;
        return (
          label(
            12,
            y + 10,
            variants[i],
            29,
            C.ink,
            "start",
            i === 3 ? 700 : 400,
          ) +
          ln(12, y + 31, 1392, y + 31, C.line, 1.3) +
          v
            .map((a, j) => {
              const x = 239 + 389 * j,
                n = (a * 8) / 100;
              return (
                many(8, (k) =>
                  pt(
                    x + k * 32,
                    y,
                    11.4,
                    k < n ? tones[j] : C.white,
                    k < n ? tones[j] : "#9aa9bd",
                    2.2,
                  ),
                ) + label(x + 323, y + 10, n + " / 8", 28, tones[j], "end")
              );
            })
            .join("")
        );
      })
      .join("") +
    pt(22, 352, 9, navy) +
    label(44, 361, "Success", 25, C.ink, "start", 500) +
    pt(197, 352, 9, C.white, "#9aa9bd", 2) +
    label(218, 361, "Failure", 25, C.ink, "start", 500) +
    label(
      1383,
      361,
      "Liu et al.    /    Table 2     ·     n = 8 per condition",
      25,
      C.stone,
      "end",
      500,
    )
  );
}
const phases = [navy, "#4078a2", teal, rust];
function timetable() {
  const x = 210,
    s = 5.18;
  const y = [168, 255];
  const left = () =>
    text(14, 55, "A   Inference time", 30, C.ink, 700) +
    label(686, 55, "ms", 27, C.stone, "end") +
    [0, 20, 40, 60, 80]
      .map(
        (t) =>
          ln(x + s * t, 118, x + s * t, 302, C.line, 1.5) +
          label(x + s * t, 106, t, 24, C.stone, "middle", 400),
      )
      .join("") +
    [3, 4]
      .map((limit, i) => {
        let from = 0;
        const band = timing
          .slice(0, limit)
          .map((v, j) => {
            const xx = x + from * s;
            from += v;
            return (
              box(xx, y[i] - 29, s * v - 1, 58, phases[j]) +
              label(xx + (s * v) / 2, y[i] + 10, v, 27, C.white, "middle")
            );
          })
          .join("");
        return (
          text(14, y[i] + 9, i ? "Remote" : "Local", 28, C.ink, 500) +
          band +
          label(x + from * s + 15, y[i] + 10, from, 29, C.ink)
        );
      })
      .join("") +
    ["Vision", "State", "Action × 10", "Network"]
      .map((v, j) => {
        const at = [14, 168, 318, 539][j];
        return (
          box(at, 347, 21, 21, phases[j]) +
          text(at + 30, 366, v, 25, C.ink, 500)
        );
      })
      .join("");
  const right = () =>
    text(781, 55, "B   Action window", 30, C.ink, 700) +
    label(1450, 55, "ms", 27, C.stone, "end") +
    [0, 200, 400, 600, 800]
      .map(
        (t) =>
          ln(924 + t * 0.56, 118, 924 + t * 0.56, 302, C.line, 1.5) +
          label(924 + t * 0.56, 106, t, 24, C.stone, "middle", 400),
      )
      .join("") +
    [
      [50, 25],
      [20, 16],
    ]
      .map(([hz, n], i) => {
        const width = 560 / hz;
        return (
          label(781, y[i] + 10, hz + " Hz", 28, C.ink) +
          many(n, (k) =>
            box(924 + width * k, y[i] - 29, width - 1.9, 58, i ? teal : navy),
          ) +
          label(
            936 + width * n,
            y[i] + 10,
            (1000 * n) / hz,
            29,
            i ? teal : navy,
          )
        );
      })
      .join("") +
    text(781, 366, "Each segment spans one control cycle.", 25, C.stone, 500);
  return (
    left() +
    ln(730, 11, 730, 389, C.line, 2) +
    right() +
    ln(14, 412, 1450, 412, C.ink, 2)
  );
}
export const weightRatio = (r) => r ** 0.43;
function samplingWeights() {
  const ticks = [1, 2, 5, 10, 20, 50, 100];
  const x = (r) => 100 + 362 * Math.log10(r);
  // Both plots use the same log abscissa. The lower curve is the mass
  // assigned to a group divided by its number of training samples.
  function panel(top, tickValues, color, title, formula, sample) {
    const base = top + 190;
    const y = (v) => base - (190 * v) / tickValues.at(-1);
    const value = (r) => (sample ? weightRatio(r) / r : weightRatio(r));
    const plot = (r) => x(r) + " " + y(value(r));
    return (
      text(6, top - 26, title, 28, navy, 700) +
      label(851, top - 26, formula, 27, color, "end") +
      tickValues
        .map(
          (n) =>
            ln(x(1), y(n), x(100), y(n), C.line, 1.45) +
            label(78, y(n) + 8, n + "×", 23, C.stone, "end", 500),
        )
        .join("") +
      ticks
        .map((r) =>
          path(
            "M" + x(r) + " " + top + "V" + base,
            r === 10 ? rust : C.line,
            r === 10 ? 2.2 : 1.35,
            "none",
            1,
            r === 10 ? "7 5" : "3 6",
          ),
        )
        .join("") +
      ln(x(1), top, x(1), base, C.ink, 1.9) +
      ln(x(1), base, x(100), base, C.ink, 1.9) +
      path(
        many(181, (i) => (i ? "L" : "M") + plot(10 ** (i / 90)) + " "),
        color,
        4.8,
      ) +
      ticks
        .map((r) =>
          pt(
            x(r),
            y(value(r)),
            r === 10 ? 10 : 7,
            r === 10 ? rust : color,
            C.white,
            2.2,
          ),
        )
        .join("") +
      label(
        x(10) + (sample ? 20 : -16),
        y(value(10)) - 24,
        value(10).toFixed(sample ? 3 : 2) + "×",
        30,
        rust,
        sample ? "start" : "end",
        700,
      ) +
      label(
        x(100) - 19,
        y(value(100)) - (sample ? 24 : 8),
        value(100).toFixed(sample ? 3 : 2) + "×",
        26,
        color,
        "end",
        690,
      )
    );
  }
  return (
    panel(
      72,
      [0, 2, 4, 6, 8],
      teal,
      "a  整组的相对采样权重",
      "r ^ 0.43",
      false,
    ) +
    panel(
      363,
      [0, 0.25, 0.5, 0.75, 1],
      navy,
      "b  平均到一份样本的权重",
      "r ^ (−0.57)",
      true,
    ) +
    ticks.map((r) => label(x(r), 589, r, 23, C.stone, "middle", 540)).join("") +
    text(466, 635, "样本量之比  r（对数刻度）", 26, C.ink, 590, "middle")
  );
}
export const companionArt = {
  "pi-weight": [
    "样本量相差十倍时，整组采样权重之比约为 2.69，每份样本的平均权重之比约为 0.269。",
    900,
    656,
    samplingWeights,
  ],
  "rdt-trials": [
    "Eight trials per task and model. Solid dots mark successes.",
    1410,
    374,
    trials,
  ],
  "pi-timing": [
    "Inference time by stage and action duration by frequency.",
    1470,
    430,
    timetable,
  ],
};
// Keep the comparison material next to the source it explains, with its
// own lettered labels, distinct from the original numbered exhibits.
const rdtFig = `![Success counts by task and model](assets/vn-rdt-trials.svg "tallies")

**Figure A.** **Editorial counts from [Table 2](https://arxiv.org/pdf/2410.07864v2#page=9).** The first two columns score entire tasks. The last scores water level alone. Dots are grouped by outcome. Trial order is unknown.`;

const contrasts = `**Table A.** **Editorial differences.** Successful trials gained by the full model over each variant. The final column gives the difference for room 3 in percentage points.

${mdTable([
  ["Variant", "Pre-trained", "Change", "Cup", "Room 3", "Level", "Room 3 (pp)"],
  ...robots.slice(0, 3).map(([, ...r], i) => [
    variants[i],
    i === 2 ? "No" : "Yes",
    ["Regression", "166M weights", "No pre-training"][i],
    ...r.map((v, j) => {
      const d = ((robots[3][j + 1] - v) * 8) / 100;
      return d > 0 ? "+" + d : String(d);
    }),
    robots[3][2] === r[1] ? "0.0" : "+" + (robots[3][2] - r[1]).toFixed(1),
  ]),
])}`;
const omission = `**Table B.** **Editorial sensitivity check.** Room 3 success rates after omitting one trial. Both the small and full models recorded five successes, so omitting a success leaves 4/7 and omitting a failure leaves 5/7.

${mdTable([
  [
    "RDT",
    "Successes",
    "Failures",
    "Rate (%)",
    "Omit a success (%)",
    "Omit a failure (%)",
  ],
  ...roomAudit.map(([, n, f, ...xs], i) => [
    variants[i],
    n,
    f,
    ...xs.map((x) => x.toFixed(1)),
  ]),
])}`;

const timingTable = `**Table A.** **Editorial calculation from [Appendix D, Table I](https://arxiv.org/pdf/2410.24164v4#page=16).** Time per inference on a GeForce RTX 4090. The remote total supplies the denominator.

${mdTable([
  ["Stage", "Local (ms)", "Remote (ms)", "Share (%)"],
  ...["Image encoding", "Observation", "10 action steps", "Network"].map(
    (s, j) => [
      s,
      j === 3 ? "—" : timing[j],
      timing[j],
      durationShare(timing[j], remote),
    ],
  ),
  ["Total", timing.slice(0, 3).reduce((a, b) => a + b), remote, "100.00"],
])}`;

const clocks = `![Two time scales for inference and control](assets/vn-pi-timing.svg "wide-timing")

**Figure A.** **Editorial time scales.** Inference comprises three compute stages and, for a remote deployment, a network transfer. On the right, each interval represents one action. The panels have independent time scales and do not imply synchronized starts.`;
const periods = `**Table B.** **Editorial control windows.** Time to execute the initial sequence of actions at each controller frequency.

${mdTable([
  ["Platform", "Steps / Hz", "ms per step", "Window (ms)"],
  ["UR5e, Franka", "16 / 20", 50, 800],
  ["Other robots", "25 / 50", 20, 500],
])}`;
const ratios = `**Table C.** **Editorial ratios.** Inference time divided by the action window. These ratios describe relative durations. Queueing and overlap would affect actual utilization.

${mdTable([
  ["Duration", "500 ms (%)", "800 ms (%)"],
  ...[
    ["Local", remote - timing[3]],
    ["Remote", remote],
    ["Network only", timing[3]],
  ].map(([name, v]) => [name, durationShare(v, 500), durationShare(v, 800)]),
])}`;
export function integrateReadings(text, dual) {
  const before = (key, addition) => {
    if (!text.includes(key)) throw Error("Missing manuscript anchor " + key);
    text = text.replace(key, () => addition + "\n\n" + key);
  };
  if (dual) {
    before("While in principle our model", timingTable);
    before("### C  Robot system details", clocks);
    before("**Bimanual Trossen.**", periods);
    before("## VI  Experimental Evaluation", ratios);
  } else {
    // The source extraction left two unresolved references to Fig. 4
    // and escaped column separators inside the structured table.
    text = text
      .replaceAll("[fig:necessity:a]", "4a")
      .replaceAll("[fig:necessity:b]", "4b")
      .replaceAll("$\\\\vert $", "│");
    before("#### Ablation Study.", rdtFig);
    before("\x60\x60\x60table", contrasts + "\n\n" + omission);
  }
  // Source images remain whole and unmodified. Give each exhibit an explicit
  // placement hint and meaningful alt text, independent of the file name.
  const plates = dual
    ? [
        ["wide", "Overview of the policy, robot embodiments and tasks"],
        ["wide-strip", "The mobile manipulator folds laundry"],
        ["wide-system", "Training mixture, model and robot platforms"],
        ["distribution", "Shares of data by robot and task"],
        ["catalogue", "Single-arm, bimanual and mobile robot platforms"],
        ["sequences", "Five families of evaluation tasks"],
        ["benchmark", "Performance after pre-training"],
        ["wide-instructions", "Three language-conditioned tasks"],
        ["paired-tests", "Instruction following under alternative policies"],
        ["fine-tuning", "Visual examples for downstream adaptation"],
        ["wide-curves", "Learning curves by task and amount of data"],
        ["multi-stage", "Examples of long-horizon evaluation tasks"],
        ["outcomes", "Post-training scores across complex tasks"],
      ]
    : [
        ["overview", "Bimanual tasks and the RDT training procedure"],
        ["width=48%", "Cameras and arms of the ALOHA configuration"],
        ["width=48%", "Alternative actions in the same scene"],
        ["architecture", "RDT inputs, joint representation and output"],
        ["paired-traces", "Training loss with and without QK normalization"],
        ["width=48%", "Success rates under two ablations"],
        ["protocol", "Definition and stages of seven manipulation tasks"],
      ];
  let position = 0;
  const marked = text.replace(
    /!\[(?:Original figure|image)\]\((assets\/[\w-]+\.jpg)(?: "[^"]+")?\)/g,
    (_, src) => {
      const [hint, alt] = plates[position++];
      return "![" + alt + "](" + src + ' "' + hint + '")';
    },
  );
  if (position !== plates.length)
    throw Error("Unexpected number of source plates");
  return marked;
}
