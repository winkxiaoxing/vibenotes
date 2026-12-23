import { issues, scAbstract, sourceLabels } from "./reading-list.js";
import { sources } from "./datasets.js";

const scope = {
  "study-spectral": "解题路径见图 1，任务百分数见各表。热图的差值由两种解码方式的报告值相减。",
  slides: "首组计时来自 T5 实验。缓存大小按 Llama 3.1 的结构和元素字节数计算，不含其他显存占用。",
  "research-briefing": "两篇论文的任务和测试协议不同。动作时序与逐项用时按各自原表解释，删去一次观测的影响为敏感性分析。",
  "style-paper": "据原始百分数重算各组增量、等权平均和留一分析。未重新训练模型。",
  "edition-methods": "三种拟合方法、训练预算、后续论文的重拟合结果须分别阅读，不能混用估计口径。",
  "paper-rdt": "保留署名的原文节选。随文英文图表由论文成功率还原每八次试验中的成功次数。原文与原图的再发布授权待确认。",
  "paper-pi": "保留署名的原文节选。随文英文图表由原始时延表推算各项耗时占比。原文与原图的再发布授权待确认。",
  "study-acoustics": "数轴解释论文算例。配对差值按相同模型和任务相减，单位为百分点。",
  "study-robot": "图像序列来自原论文，各条件的成功次数由八次试验的百分数还原。原图再发布授权待确认。",
  "study-sound": "两组任务的原始读数见表 2、3。交互切换显示同一组数据及其差值，路径线仅表达表决过程。",
  "style-signal": "实验表据 GQA 原文，缓存计算依据架构参数。交互矩阵用于解释权重和因果掩码，没有引作模型实测。",
  "research-board": "相机序列与成功率取自原论文，本机与异机时延分项依据附录。相位差用正弦函数解释，不代表实测轨迹。",
  "role-service": "以检索工程师的工作底稿组织公开结果。按表 2、4 分别排序，逐题回放需另取原始记录。",
  "role-curator": "按表 2、3 和公开实现复核。五个比例是阈值边界测试。八项评测各取三条曲线末次同一检查点，原始文件摘要见 docs/release/fineweb.json。",
  "annual-city": "以 2024 年公开版本为边界。发布与评测按模型卡记录，跨版本差值为复算，目标业务的回放条件单列。",
  "annual-network": "按初稿提交或公告日期分季。金额取报告中的假设单价乘卡时，不代表项目实际支出。",
  record: "表 1、2、4 分别用于复核样本、检索深度和最终答案。留存率、增量与指标排序为复算。",
  daily: "按闭卷、单段问答和多文档问答分开读表。位置图解释实验条件，数值比较沿用论文口径。",
  test: "原始通过率与复算的组合概率分列。测试变更取自 EvalPlus，未在本地重新评测模型。",
  "style-brief": "投影位置与秩的消融来自两张独立实验表，参数和存储量按矩阵尺寸推导，验收条件供复查使用。",
};

export function withSources(id, instructions) {
  const issue = issues.find(row => row[0] === id);
  if (!issue) return instructions;
  if (!scope[id]) throw Error("缺少证据范围 " + id);
  const links = issue[2].map(key => {
    const [author, , edition, url, where] = sources[key];
    return "- [" + sourceLabels[key] + " · " + author + " (" + edition + ")](" + url + ")　" + where;
  });
  if (issue[2].includes("sc")) links.push("- [同文预印本 · arXiv 2203.11171](" + scAbstract + ")");
  return instructions.split("## 样例依据")[0].trimEnd() +
    "\n\n## 样例依据\n\n" + scope[id] + "\n\n" + links.join("\n");
}
