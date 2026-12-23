// The editorial review is dated. Only a user's new draft gets a calendar slot.
import { mdTable } from "./print.js";
const names = {
  ledger: "检索复核",
  field: "阅读观察",
  lab: "代码评测",
  review: "技术决策",
};
export const stamp = (entry) =>
  entry
    ? "2026-12-20　复核 " + String(entry).padStart(2, "0")
    : "年–月–日　星期几";
export const day = (kind, d, subject, layout = kind) =>
  `<!-- layout: log-${layout} -->\n# *${stamp(d)}　 /　 ${names[kind]}工作日志* ${subject}\n\n`;
export const handoff = (done, next) =>
  `> **本项结果**　${done}\n>\n> **后续核查**　${next}`;
export const guide = (kind) => `
## 一天一页

样例各页标记同一次文献复核的编校日与顺序。原始实验来自论文，表内计算可逐项复核。用户日志的日期由新建时的日历设置决定。

新建时不勾选预览内容即可得到一天的空稿。填上日期和星期，标题写今天要解决的问题。按实际发生顺序更新记录，保留未解决的事。续写时先在独立一行插入 \`<!-- pagebreak -->\`，再复制空稿中从 \`<!-- layout: log-${kind} -->\` 开始的一整天。每个日期只用一个一级标题。更新当天的标题、时段、证据和下一步，保留前一天的原始记录。

新的一天独立起页。若一日写得太长，排版会继续到下一张纸并保留全文。请在预览中按页核对日期，较长的逐条输出可另存文件，再把路径写入日志。

连续一周的空稿使用七种不同的页面编排，工作周使用其中五种。单独修改开头的 layout 即可换版。log-contrast 用分组表对读两套方案，log-scan 在数据表下核查趋势，log-budget 用公式核对用量，log-decision 将验收事项与责任列对齐，log-results 突出交付读数，log-retest 在表格后复核异常。可复制同一种版式续写。`;
export const chrome = {
  "chrome.header.enabled": false,
  "chrome.footer.enabled": false,
  "chrome.pageNumbers.enabled": false,
  "chrome.header.left": "",
  "chrome.header.right": "",
  "chrome.footer.left": "",
  "chrome.footer.right": "",
  "chrome.showOnFirstPage": false,
};
const dailyFields = {
  ledger: [
    "今天要核对的指标或异常",
    "比较对象、样本范围、基线版本与计分单位",
    "分母与输入",
    ["任务／样本", "基线", "候选", "差值与单位", "证据位置"],
    ["主指标", "辅助指标", "例外样本", "排除记录"],
    "哪一行改变了判断？",
    "留下分歧样本编号、计算式、排除项与仍需核对的原始输出。",
    "交付的数据表、核查人和复查条件",
  ],
  field: [
    "我想验证的一个观察",
    "阅读材料、问题编号和证据所在位置",
    "今天固定什么，只改什么？",
    ["材料编号", "原始位置", "改动", "观察结果", "原文位置"],
    ["起始条件", "位置变化", "长度变化", "单段对照"],
    "原先的解释还成立吗？",
    "写下与预期相反的观察和可能的混杂因素。保留材料次序、输出及判定规则。",
    "今天的判断、仍缺的证据与下一次阅读范围",
  ],
  lab: [
    "今天验证的回归用例",
    "模型、测试集版本、采样配置与执行环境",
    "复现步骤与通过条件",
    ["用例", "预期值", "实测值", "判定", "日志位置"],
    ["基准", "边界一", "边界二", "回归"],
    "哪个输入触发了差异？",
    "记录最小失败输入、异常类型、超时处理和回归版本。分开标明公式推算与实测。",
    "测试产物、未关闭的缺陷和复测负责人",
  ],
  review: [
    "今日需要决定的技术问题",
    "当前方案、备选方案、预算与待核实的约束",
    "判断条件与证据",
    ["方案", "固定条件", "改变的变量", "读数与单位", "依据"],
    ["基准组", "候选组", "反例", "未测项"],
    "今天能决定到哪一步？",
    "记下影响选择的一行数据、尚未验证的假设和可能推翻决定的结果。",
    "决定、适用范围、验收标准和回退条件",
  ],
};
export function blankDay(kind) {
  const [question, bounds, task, headers, first, heading, check, done] =
    dailyFields[kind];
  return (
    day(kind, null, question) +
    `**记录人**　________　　 **项目**　________________　　 **进度**　________

**今日目标**　${bounds}。

## 上午　${task}

**____ 时**　记录输入、版本和目标。注明负责人或资料出处。

**____ 时**　写下完成的步骤，保留可以直接复核的编号。

${mdTable([headers, ...first.map((row) => [row, ...headers.slice(1).map(() => "—")])], false)}

## 下午　${heading}

**____ 时**　${check}

**____ 时**　补上处理结果。待确认的项目单列，并记下原因。

### 今日交付

${done}。

**文件与来源**　版本 ________　　页码或记录号 ________　　存放位置 ________________

> **____ 时　收工**　写明已经完成和仍然受阻的事项。
>
> **下个工作日**　从尚未解决的问题开始，写下第一步和完成标准。`
  );
}
