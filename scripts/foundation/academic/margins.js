import { reasoning, palmArithmetic } from "./evidence.js";
import { tab, fig } from "./print.js";

const average = (row) =>
  (row.reduce((s, v) => s + v, 0) / row.length).toFixed(2);
export const setupTable = tab(
  "配置与采样。末两列是六项算术任务的等权准确率（%），按原表 2 的显示精度复算。",
  [
    ["配置", "温度", "top-k", "路径 / 轮", "轮数", "贪心均值", "表决均值"],
    ...reasoning.map(({ model, math }, i) => [
      model.replace("code-davinci-", "GPT-3 · "),
      i < 2 ? "0.5" : "0.7",
      i < 3 ? "40" : "不限",
      40,
      10,
      ...math.map(average),
    ]),
  ],
  { id: "settings", preset: "academic" },
);
const interval = (numbers) => numbers.map((v) => v.toFixed(1)).join("–");
export const boundsPage = `<!-- layout: paper-interval -->

## 准确率提高，有多少题从错变对？

PaLM 在 GSM8K 上提高了 17.9 个百分点。若所有原先答对的题都仍答对，这个增量就等于改对比例。可只要同时出现新的错误，每新增一个错误，便需要额外改对一道题，才会保持同一净增量。

### 由两列准确率限定可行范围

把题目和采样轮次等权展开，贪心结果在各轮重复。用 $B$、$S$ 表示两种方法的正确比例，用 $u$ 表示原来错、现在对的比例，$v$ 表示原来对、现在错的比例。所有量均以 0 至 100 计。

<!-- block: {"id":"bounds"} -->

$$
u-v=S-B,\\qquad \\max(0,S-B)\\le u\\le\\min(S,100-B).
$$

改对的题目须同时属于贪心错题和表决对题，因此上界取二者中较小的比例。以论文的一位小数读数为给定边际值，可得下列范围。原始读数若有舍入，端点也会相应移动。

${tab(
  "PaLM-540B 的六项算术任务。准确率与转变比例以百分数表示，净增量的单位为百分点。",
  [
    ["任务", "贪心 / %", "表决 / %", "净增量 / pp", "错转对 / %", "对转错 / %"],
    ...palmArithmetic.map(({ task, before, after, gain, fixed, lost }) => [
      task,
      before.toFixed(1),
      after.toFixed(1),
      gain.toFixed(1),
      interval(fixed),
      interval(lost),
    ]),
  ],
  { id: "limits", preset: "analytical" },
)}

${fig("sc-bounds", "GSM8K 的两种可行配对构成。两条带的贪心正确率均为 56.5%，表决正确率均为 74.4%。图中分配由边际数推导，原论文未公布这两种逐题记录。")}

### 上界和下界各对应什么情况

在上界情形中，原先答错的 43.5% 全部改对，同时有 25.6% 从对变错，两者相减仍为 17.9 个百分点。在下界情形中，25.6% 的题在两种方法下都错。仅凭原表，无法区分这两种情况及其间的可能配对。

这组范围描述信息缺失，不衡量统计显著性。若能获得每题每轮的判分，应直接按题号配对，并在跨轮汇总时保留同一题的重复测量结构。`;
