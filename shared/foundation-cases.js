import { graphicStudies } from "./graphic-studies.js";
// Source material for the public component catalogue. All numbers below are
// worked examples or expressly labelled simulation, never customer records.
const sample = (id, name, variant, preset, caption, data, extra = {}) => ({
  id: "case-" + id,
  name,
  declaration: { variant, preset, caption, data, ...extra },
});
const group = (code, id, group, name, description, boundary, cases) => ({
  code,
  id,
  group,
  name,
  description,
  boundary,
  cases: cases.map((c) => ({
    ...c,
    declaration: { component: id, ...c.declaration },
  })),
});
export const categories = {
  A: "表格与数据",
  B: "信息组织",
  C: "时间与过程",
  D: "图形与关系",
  E: "专业知识",
  F: "动态表达",
};
const numeric = (column, unit, precision = 1, best) => ({
  column,
  ...(unit ? { unit } : {}),
  precision,
  ...(best ? { best } : {}),
});
const epochs = ["0", "5", "10", "15", "20", "25", "30"];
const labels = ["1", "2", "4", "8", "16", "32"];
const groups = (...list) => list.map(([title, span]) => ({ title, span }));
const latency = labels.map((x, i) => [+x, +(4 + 2 ** i * 0.4).toFixed(1)]);
export const foundationCases = [
  group(
    "C01",
    "text-table",
    "A",
    "专业表格",
    "并读参数、实验数据和成组结果。按列统一精度、单位与最优方向。",
    "按 1 起算指定列号。跨页表重排表头，超宽表拆列或改用横页。区分缺测和零。",
    [
      sample(
        "retrieval",
        "检索算法的召回率与用时",
        "standard",
        "academic",
        "固定 200 条查询的离线回放",
        {
          headers: ["检索方式", "命中数", "Recall@5", "P95 用时"],
          rows: [
            ["词项匹配", 140, 70, 18.2],
            ["向量近邻", 158, 79, 31.5],
            ["混合召回", 167, 83.5, 47.7],
          ],
          numbers: [
            numeric(2, "条", 0),
            numeric(3, "%", 1, "max"),
            numeric(4, "ms", 1, "min"),
          ],
          widths: [34, 18, 23, 25],
          notes:
            "教学模拟。每条查询只有一份正确文档。前五条结果包含该文档即记一次命中。粗体标出各列最优值。",
        },
      ),
      sample(
        "sensor",
        "采集模块接口参数",
        "parameters",
        "technical",
        "双通道位移采集器的设计输入",
        {
          headers: ["参数", "约束与换算"],
          rows: [
            ["采样方式", "两路同步，单通道 2 kHz"],
            ["量化范围", "0–10 V，16 位无符号整数"],
            ["理想量化步长", "10 V / 65 536，约 152.6 μV"],
            ["净数据率", "2 × 2 000 × 2 B/s，共 8 000 B/s"],
            ["缓冲要求", "连续保存 30 s 的原始载荷，至少 240 000 B"],
          ],
          notes: "预算未计报文头、校验码和时间戳。实际误差还需单独标定。",
        },
      ),
      sample(
        "models",
        "同一验证集上的多模型对照",
        "grouped",
        "analytical",
        "编码器与量化方案的权衡",
        {
          groups: groups(["实现", 2], ["命中与覆盖", 2], ["资源开销", 2]),
          headers: ["编码器", "精度", "P@10", "R@10", "索引", "时延"],
          rows: [
            ["小型", "FP16", 68.42, 72.6, 2.48, 15],
            ["小型", "INT8", 67.98, 71.9, 1.29, 12],
            ["基准", "FP16", 73.01, 78.2, 4.96, 28],
            ["基准", "INT8", 72.53, 77.7, 2.61, 21],
          ],
          groupStarts: [3],
          numbers: [
            numeric(3, "%", 2, "max"),
            numeric(4, "%", 2, "max"),
            numeric(5, "GiB", 2, "min"),
            numeric(6, "ms", 0, "min"),
          ],
          notes:
            "模拟的固定并发回放。P@10 和 R@10 按查询取宏平均，时延为中位数。每一行使用相同语料和分块。",
        },
      ),
      sample(
        "log",
        "跨页校准记录",
        "long",
        "technical",
        "直线位移编码器的双向标定",
        {
          groups: groups(["扫描条件", 2], ["位移与残差", 2]),
          headers: ["方向", "给定位置", "读数", "读数减给定"],
          rows: Array.from({ length: 50 }, (_, i) => {
            const x = (i < 25 ? i : 49 - i) * 2,
              r = Math.round(4 * Math.sin(x * 0.32)) + (i < 25 ? 2 : -2);
            return [i < 25 ? "正向" : "反向", x, x + r / 1000, r];
          }),
          groupStarts: [26],
          numbers: [
            numeric(2, "mm", 0),
            numeric(3, "mm", 3),
            numeric(4, "μm", 0),
          ],
          notes: "仿真记录。各位置残差为正弦偏差四舍五入后叠加方向项 ±2 μm。",
        },
      ),
    ],
  ),
  group(
    "C02",
    "chart-line",
    "A",
    "专业数据图表",
    "呈现趋势、误差、分布、相关性及共享尺度的多幅比较。",
    "系列需等长。说明区间定义。直方图接收等宽分箱后的频数。子图使用同单位，热力图保留科学色标。",
    [
      sample(
        "training",
        "训练与验证损失",
        "line",
        "scientific",
        "验证误差从第 20 轮起不再下降",
        {
          labels: epochs,
          series: [
            { name: "训练", values: [1.1, 0.73, 0.52, 0.4, 0.3, 0.24, 0.21] },
            { name: "验证", values: [1.14, 0.8, 0.62, 0.55, 0.51, 0.53, 0.56] },
          ],
          interval: {
            series: 2,
            lower: [1.09, 0.76, 0.58, 0.51, 0.48, 0.49, 0.52],
            upper: [1.19, 0.84, 0.66, 0.59, 0.54, 0.57, 0.6],
            label: "阴影为五次模拟运行的验证损失极差",
          },
          xLabel: "训练轮次",
          unit: "交叉熵",
          source: "合成学习曲线，各点为五次运行均值",
        },
      ),
      sample(
        "rank",
        "排序算法性能",
        "bar",
        "analytical",
        "索引常驻内存时的批次耗时",
        {
          labels: ["32 条", "64 条", "128 条", "256 条"],
          series: [
            { name: "全量排序", values: [11, 25, 57, 130] },
            { name: "只取前十", values: [8, 15, 31, 63] },
          ],
          focus: 2,
          annotation: { series: 2, point: 4, text: "63" },
          unit: "μs",
          source: "教学模拟，同一输入顺序，按批次取中位数",
        },
      ),
      sample(
        "hist",
        "残差分布",
        "histogram",
        "scientific",
        "48 次测距的残差频数",
        {
          labels: ["−3", "−2", "−1", "0", "1", "2", "3"],
          xLabel: "组中值 / mm",
          values: [2, 4, 10, 15, 11, 5, 1],
          unit: "次",
          monochrome: true,
          source: "等宽分箱模拟，组距 1 mm，左闭右开",
        },
      ),
      sample(
        "correlation",
        "批量与时延的关系",
        "scatter",
        "editorial",
        "固定调度成本下的批量与耗时",
        {
          points: latency,
          unit: "ms",
          xLabel: "批量 / 条",
          yLabel: "耗时 / ms",
          source: "解析模型，每批固定 4 ms，每条增加 0.4 ms",
          note: "六个设计点来自同一函数，不能用来估计真实运行中的随机波动。",
        },
      ),
      sample(
        "panels",
        "两种缓存策略的同时段回放",
        "panels",
        "scientific",
        "分别观察冷缓存和预热后的等待",
        {
          labels: ["09", "10", "11", "12", "13", "14"],
          series: [
            { name: "冷启动", values: [36, 24, 17, 21, 16, 13] },
            { name: "预热", values: [18, 16, 14, 17, 13, 12] },
          ],
          unit: "ms",
          source:
            "逐小时模拟的 P95 请求等待，两幅图共用纵轴范围，横轴为本地整点",
        },
      ),
      sample(
        "heat",
        "关键字分类混淆矩阵",
        "heatmap",
        "analytical",
        "120 条问题的分类去向",
        {
          labels: ["配置", "接口", "计费"],
          rows: ["配置", "接口", "计费"],
          values: [
            [32, 6, 2],
            [4, 35, 1],
            [1, 3, 36],
          ],
          scale: "sequential",
          unit: "条",
          source: "构造分类集，行是真值，列是预测，每行 40 条",
        },
      ),
      sample(
        "capacity",
        "存储水位与配额",
        "area",
        "editorial",
        "清理归档后释放了多少空间",
        {
          labels: ["一", "二", "三", "四", "五", "六", "日"],
          series: [
            { name: "在线占用", values: [35, 41, 53, 66, 75, 49, 51] },
            { name: "硬配额", values: [90, 90, 90, 90, 90, 90, 90] },
          ],
          unit: "GiB",
          source: "周度演算，每日 22 时取样。两条曲线均从零基线量起",
        },
      ),
      sample(
        "stack",
        "请求耗时的阶段分解",
        "stacked",
        "analytical",
        "排队时间抵消了部分计算收益",
        {
          labels: ["基线", "优化算子", "合并请求"],
          series: [
            { name: "排队", values: [2, 2, 7] },
            { name: "计算", values: [24, 14, 10] },
            { name: "传输", values: [4, 4, 4] },
          ],
          unit: "ms",
          source: "互不重叠的三段模拟时长，按相同数量的请求取平均",
        },
      ),
    ],
  ),
  group(
    "C03",
    "info-block",
    "B",
    "信息块",
    "区分判断、证据、提示和限制，为正文提供阅读停顿。",
    "每块只陈述一个重点。连续论证写入正文，原文引语继续使用 Markdown 引用。",
    [
      sample(
        "finding",
        "检索质量的改进幅度",
        "finding",
        "editorial",
        "研究发现",
        {
          title: "增加重排后，多命中 9 条",
          text: "固定的 200 条模拟查询中，前五位命中数从 158 增至 167，绝对增幅为 4.5 个百分点。",
          evidence:
            "两种方法使用同一批查询。要判断差异的稳定性，还需保留逐条配对结果。",
        },
      ),
      sample("risk", "离线采集的丢帧风险", "risk", "rule", "工程风险", {
        title: "平均带宽足够，写盘仍可能中断",
        text: "每秒写入 8 000 B 时，240 000 B 的空闲缓冲只能吸收 30 s 的停顿。若连续阻塞 40 s，会少 80 000 B。",
        evidence: "验收时注入持续阻塞，记录首个丢失的序号及恢复时间。",
      }),
      sample("units", "角度与弧度的约定", "tip", "wash", "复算提示", {
        title: "先统一角度单位",
        text: "在调用以弧度为输入的正弦函数前，将角度乘 π/180。以 90° 检查，转换后应得到 sin(π/2) = 1。",
      }),
    ],
  ),

  group(
    "C04",
    "shared-metrics",
    "B",
    "指标",
    "突出读数、单位、变化基准与目标。",
    "每组至多八项。明确分母和时段，目标值不默认代表越大越好。旧 metrics 与 timeline 仍可读。",
    [
      sample(
        "service",
        "服务预算的三项读数",
        "row",
        "ruled",
        "每秒 80 次请求的容量演算",
        {
          items: [
            {
              label: "平均响应",
              value: 125,
              unit: "ms",
              detail: "含排队和传输",
            },
            {
              label: "在途请求",
              value: 10,
              unit: "条",
              detail: "稳态均值，80 × 0.125",
            },
            {
              label: "每小时完成",
              value: "288 000",
              unit: "条",
              detail: "假定无超时或重试",
            },
          ],
        },
      ),
      sample(
        "tolerance",
        "三档指令的误差余量",
        "row",
        "ruled",
        "固定半径 0.65 m 的几何仿真，共用 0–6 mm 刻度。竖线为验收线。",
        {
          scale: { max: 6, mark: 2 },
          items: [
            {
              label: "步距 1°",
              value: 5.672,
              unit: "mm",
              detail: "高出 3.672 mm",
            },
            {
              label: "步距 0.5°",
              value: 2.836,
              unit: "mm",
              detail: "高出 0.836 mm",
            },
            {
              label: "步距 0.25°",
              value: 1.418,
              unit: "mm",
              detail: "余量 0.582 mm",
            },
          ],
        },
      ),
      sample(
        "acceptance",
        "验收目标与缺口",
        "target",
        "display",
        "发布前的离线复核",
        {
          columns: 2,
          items: [
            {
              label: "已覆盖需求",
              value: 18,
              unit: "项",
              target: 20,
              detail: "余下两项等待补齐输入样本",
            },
            {
              label: "通过的离线用例",
              value: 46,
              unit: "例",
              target: 48,
              detail: "缺失资源和空目录各一例未通过",
            },
          ],
        },
      ),
      sample(
        "drift",
        "版本变化与比较口径",
        "change",
        "ledger",
        "同一批 200 条查询的模拟回放",
        {
          items: [
            {
              label: "前五命中",
              value: 83.5,
              unit: "%",
              period: "较上一版本",
              change: "+4.5 个百分点",
              detail: "167 条对 158 条",
            },
            {
              label: "P95 用时",
              value: 47.7,
              unit: "ms",
              period: "较上一版本",
              change: "+16.2 ms",
              detail: "同一并发数与计时边界",
            },
          ],
        },
      ),
    ],
  ),
  group(
    "C05",
    "comparison",
    "B",
    "对比",
    "将解释性选择放在相同维度下，展示差异及其代价。",
    "两到四个对象，每行都回答相同问题。只有数字时优先用专业表格。",
    [
      sample(
        "storage",
        "离线索引的技术选择",
        "paired",
        "parallel",
        "两种检索方式如何处理同义表达",
        {
          options: ["倒排索引", "向量近邻"],
          focus: 2,
          rows: [
            {
              label: "适用提问",
              values: ["精确型号、错误码和短语。", "描述现象但叫不出术语。"],
            },
            {
              label: "更新代价",
              values: [
                "切词后写入新增文档的倒排项。",
                "重算变更片段的向量，模型更新还可能要求全量重建。",
              ],
            },
            {
              label: "核查办法",
              values: [
                "逐条检查命中的字段和原句。",
                "保留原文定位，抽查语义相似但结论相反的负例。",
              ],
            },
          ],
          conclusion: "将型号查询单独分层，避免总体召回率掩盖精确匹配的退化。",
        },
      ),
      sample(
        "release",
        "发布流程改造",
        "before-after",
        "editorial",
        "复现一次历史发布",
        {
          options: ["读取工作副本", "冻结输入清单"],
          rows: [
            {
              label: "源文稿",
              values: [
                "按文件名打开当前内容，难以确定历史版本。",
                "按修订号读取发布当时的副本。",
              ],
            },
            {
              label: "插图",
              values: [
                "同名文件被替换后，回放可能呈现新图。",
                "跟随清单读取内容哈希匹配的原始文件。",
              ],
            },
            {
              label: "维护成本",
              values: ["只维护工作目录。", "还需保管历史输入与引擎版本。"],
            },
          ],
        },
      ),
    ],
  ),
  group(
    "C06",
    "collection",
    "B",
    "信息集合",
    "用稳定的标题、摘要和辅助信息组织术语、模块与设备。",
    "条目以作者给出的次序展示，连续同组共享标题。简单列举用正文项目符号。",
    [
      sample(
        "contracts",
        "发布数据流的模块索引",
        "groups",
        "directory",
        "按职责查找中间产物",
        {
          items: [
            {
              group: "创作",
              title: "文稿解析",
              meta: "输入 · Markdown",
              detail: "识别标题、脚注和组件声明，保留源行号。",
            },
            {
              group: "创作",
              title: "资产解析",
              meta: "输入 · 相对路径",
              detail: "核对每个引用的类型和指纹，缺失时定位原始声明。",
            },
            {
              group: "出版",
              title: "分页",
              meta: "输出 · 版面记录",
              detail: "分配图号，确定续表起点，并关联页内锚点。",
            },
            {
              group: "出版",
              title: "复核",
              meta: "输出 · 诊断清单",
              detail: "比较源内容和实际输出中的读数、图题与页数。",
            },
          ],
        },
      ),
      sample(
        "glossary",
        "速度、位移与路程",
        "grid",
        "editorial",
        "运动学的四个易混概念",
        {
          columns: 2,
          items: [
            {
              title: "位移",
              meta: "向量 · m",
              detail: "终点与起点的位置之差。沿闭合路径回到原处，位移为零。",
            },
            {
              title: "路程",
              meta: "标量 · m",
              detail: "沿路径累计的长度。绕行一周仍可得到正数。",
            },
            {
              title: "平均速度",
              meta: "向量 · m/s",
              detail: "位移除以经过的时间。正方形绕行一周时为零。",
            },
            {
              title: "平均速率",
              meta: "标量 · m/s",
              detail: "路程除以经过的时间。以 4 s 走完 8 m，结果为 2 m/s。",
            },
          ],
        },
      ),
    ],
  ),
  group(
    "C07",
    "steps",
    "C",
    "步骤",
    "表达有顺序的操作与研究过程，区分当前步骤及交接物。",
    "短操作可横排。超过五步回到纵排。标注交接物时每步都要有输入和输出。",
    [
      sample(
        "stable",
        "稳定计算归一化权重",
        "horizontal",
        "guide",
        "如何处理两个很大的分数",
        {
          current: 2,
          items: [
            {
              title: "平移",
              detail: "从 1000 与 1001 同时减去最大值，得到 −1 与 0。",
            },
            { title: "取指数", detail: "两项变成 1/e 与 1，均不超过 1。" },
            {
              title: "归一化",
              detail: "除以两项之和，保留三位小数为 0.269 与 0.731。",
            },
          ],
        },
      ),
      sample(
        "protocol",
        "标定实验的交接物",
        "io",
        "manual",
        "从采样记录到可复查的残差",
        {
          items: [
            {
              title: "统一量纲",
              input: "给定值（mm）和读数（μm）",
              detail: "将给定位置乘 1 000，保留原始列。",
              output: "单位均为 μm 的位置对",
            },
            {
              title: "配对",
              input: "通道号、位置对、运动方向",
              detail: "对每一段按时间排序，只保留稳定后的读数。",
              output: "按方向分组的有效记录",
            },
            {
              title: "计算残差",
              input: "相同给定位置的正反向记录",
              detail: "逐行计算读数减给定值，再比较同一点的两次残差。",
              output: "残差曲线和方向差表",
            },
          ],
        },
      ),
    ],
  ),
  group(
    "C08",
    "timeline",
    "C",
    "时间轴",
    "区分时间点和阶段区间，把事件、里程碑与计划放回时间尺度。",
    "普通事件按输入顺序排列。plan 使用日历日，含首尾两天，长条表示持续时间。",
    [
      sample(
        "gates",
        "版本审核里程碑",
        "milestones",
        "chronicle",
        "一次离线发布的四道检查",
        {
          current: 3,
          items: [
            {
              time: "第 1 周",
              title: "锁定范围",
              detail: "冻结输入、预期结果与不支持的格式。",
            },
            {
              time: "第 2 周",
              title: "完成样章",
              detail: "以同一内容比较两套排版，选定正文规则。",
            },
            {
              time: "第 3 周",
              title: "独立复现",
              detail: "作者在空项目中按公开说明重建文稿。",
            },
            {
              time: "第 4 周",
              title: "归档",
              detail: "保留源文稿、资产指纹及离线阅读件。",
            },
          ],
        },
      ),
      sample(
        "parallel",
        "交叉进行的标定与评审",
        "plan",
        "schedule",
        "实验室排期方案 · 12 月 1 日至 20 日",
        {
          current: 2,
          items: [
            {
              time: "2026-12-01",
              end: "2026-12-05",
              title: "校验采集通道",
              detail: "核对量程与时间戳。",
            },
            {
              time: "2026-12-04",
              end: "2026-12-13",
              title: "双向扫描",
              detail: "已核验的通道先启动。",
            },
            {
              time: "2026-12-11",
              end: "2026-12-17",
              title: "拟合与留出检验",
              detail: "只读已封存的批次。",
            },
            {
              time: "2026-12-18",
              end: "2026-12-20",
              title: "复查残差与签收",
              milestone: true,
            },
          ],
        },
      ),
    ],
  ),

  group(
    "C09",
    "diagram-flow",
    "D",
    "关系图",
    "说明系统边界、工作流、树、依赖网络和按时间发生的消息。",
    "使用简短节点名。边的端点须存在。时序图按节点顺序排布，每条消息均需标签。复杂图先分层。",
    [
      sample(
        "workflow",
        "带复核回路的 Agent 工作流",
        "process",
        "editorial",
        "复核失败时只返回需要修订的段落",
        {
          nodes: [
            { id: "cite", label: "查证" },
            { id: "draft", label: "起草" },
            { id: "check", label: "核对", emphasis: true },
            { id: "publish", label: "提交" },
          ],
          edges: [
            { from: "cite", to: "draft" },
            { from: "draft", to: "check" },
            { from: "check", to: "publish", label: "通过" },
            { from: "check", to: "draft", label: "修订", dashed: true },
          ],
        },
      ),
      sample(
        "architecture",
        "项目与渲染服务的边界",
        "architecture",
        "technical",
        "只有冻结后的输入进入出版流程",
        {
          nodes: [
            { id: "a", label: "编辑器", group: "创作端" },
            { id: "b", label: "项目资产", group: "创作端" },
            { id: "c", label: "冻结输入", emphasis: true },
            { id: "d", label: "排版", group: "出版端" },
            { id: "e", label: "离线封装", group: "出版端" },
          ],
          edges: [
            { from: "a", to: "c", label: "修订号" },
            { from: "b", to: "c", label: "内容指纹" },
            { from: "c", to: "d" },
            { from: "c", to: "e" },
          ],
        },
      ),
      sample(
        "sequence",
        "修订冲突的时序",
        "sequence",
        "compact",
        "旧版本写入被拒绝后重新读取",
        {
          nodes: [
            { id: "u", label: "作者" },
            { id: "s", label: "文稿服务" },
            { id: "r", label: "版本库" },
          ],
          edges: [
            { from: "u", to: "s", label: "提交修订 7" },
            { from: "s", to: "r", label: "读取最新修订" },
            { from: "r", to: "s", label: "修订 8", dashed: true },
            { from: "s", to: "u", label: "冲突，返回当前版本", dashed: true },
            { from: "u", to: "s", label: "合并后提交修订 8" },
          ],
        },
      ),
    ],
  ),
  group(
    "C10",
    "text-image",
    "D",
    "技术插图",
    "将原创矢量图与解释、引线、细节和分图编号组合。",
    "region 是相对原图的 [左,上,宽,高] 百分比。引线坐标相对于当前取景。需将图片安装到项目。",
    [
      sample(
        "encoder",
        "编码器与解码器的协作",
        "explained",
        "editorial",
        "原始 Transformer 的两条信息路径",
        {
          alt: "源序列在上，目标前缀在下，箭头指向跨注意力。",
          explanation:
            "先沿上排读出编码结果 H。下排的查询来自目标前缀，键和值则由 H 提供。两排在跨注意力处汇合。",
          credit: "根据 Vaswani 等，2017，图 1 重新绘制。省略残差与归一化。",
        },
        { source: "assets/vn-transformer.svg" },
      ),
      sample(
        "frames",
        "二连杆的基坐标系和局部系",
        "annotated",
        "annotated",
        "局部坐标系随第一根连杆转动",
        {
          labels: [
            { point: [48, 45], to: [15, 15], text: "肘关节 O₁" },
            { point: [77.1, 73], to: [95, 81], text: "末端 P" },
          ],
          alt: "两根杆相连，第一杆与水平线成 30°，第二杆相对第一杆转 −60°。",
        },
        { source: "assets/vn-planar.svg" },
      ),
      sample(
        "zoom",
        "同一结构的全景与放大",
        "detail",
        "plate",
        "局部第二关节的角度从第一杆延长线起算",
        {
          panels: [
            { source: "assets/vn-planar.svg", caption: "基座、肘关节与末端" },
            {
              source: "assets/vn-planar.svg",
              caption: "沿第一杆延长线量取负角",
              region: [39, 20, 39, 39],
            },
          ],
          notes: "两图采用同一原始 SVG，右图约放大 2.56 倍。",
        },
      ),
    ],
  ),
  group(
    "C11",
    "algorithm",
    "E",
    "算法",
    "以输入、输出、缩进和逐行旁注定义可复查的计算过程。",
    "伪代码仅供阅读。indent 允许 0–8。长过程按行分页，执行代码和公式使用正文能力。",
    [
      sample(
        "binary",
        "返回第一个满足界限的位置",
        "annotated",
        "academic",
        "有序数组的下界查找",
        {
          input: "非递减数组 A[0…n) 和阈值 x",
          output: "最小的 i 使 A[i] ≥ x。不存在时返回 n",
          complexity: "时间 O(log(n+1))，额外空间 O(1)",
          lines: [
            { text: "lo ← 0,  hi ← n" },
            { text: "while lo < hi", comment: "维持左闭右开区间" },
            { indent: 1, text: "mid ← lo + floor((hi − lo) / 2)" },
            { indent: 1, text: "if A[mid] < x" },
            { indent: 2, text: "lo ← mid + 1", comment: "排除 mid" },
            { indent: 1, text: "else" },
            {
              indent: 2,
              text: "hi ← mid",
              focus: true,
              comment: "保留相等时的左端候选",
            },
            { text: "return lo" },
          ],
        },
      ),
      sample(
        "weighted",
        "单头加权读取",
        "numbered",
        "technical",
        "给定可见位置的一次稳定读取",
        {
          input: "等维查询 q、键 K、值 V，非空可见集 J，键维数 d > 0",
          output: "值向量的加权和",
          lines: [
            { text: "for j ∈ J" },
            { text: "s[j] ← dot(q, K[j]) / √d", indent: 1 },
            { text: "m ← max(s[j] for j ∈ J)", comment: "避免指数溢出" },
            { text: "for j ∈ J" },
            { text: "u[j] ← exp(s[j] − m)", indent: 1 },
            { text: "w ← Σⱼ u[j]", comment: "至少有一项等于 1" },
            { text: "return Σⱼ u[j] V[j] / w" },
          ],
        },
      ),
    ],
  ),
  group(
    "C12",
    "asset-scene",
    "F",
    "交互场景",
    "把可拖动的几何对象、曲线、参数驱动与实时计算放到同一实验中。",
    "交互运行于离线 HTML 与 VNOTE。PDF 和演示保留初值图。数值程序按栈求值，只接受注册运算符。",
    [
      ...graphicStudies,
      sample(
        "rotate",
        "向量与它的四分之一转",
        "vector",
        "laboratory",
        "拖动端点，观察另一条线段始终与它垂直。读数为点积。",
        {
          kind: "vector",
          x: 3,
          y: 2,
          paths: [
            {
              tone: "ink",
              points: [
                [0, 0],
                [["y", -1, "*"], ["x"]],
              ],
            },
          ],
          measure: {
            symbol: "dot",
            program: ["x", "y", "*", -1, "*", "y", "x", "*", "+"],
          },
        },
      ),
      sample(
        "quadratic",
        "移动抛物线的顶点",
        "vector",
        "compact",
        "拖动顶点 (x, y)，曲线为 y + (u − x)²/4。读数 f0 是纵截距。",
        {
          kind: "vector",
          x: 2,
          y: -2,
          measure: { symbol: "f0", program: ["x", 2, "^", 4, "/", "y", "+"] },
          plot: {
            x: ["u"],
            y: ["u", "x", "-", 2, "^", 4, "/", "y", "+"],
            domain: [-5, 5],
          },
        },
      ),
      sample(
        "joint",
        "关节投影与水平位移",
        "arm",
        "guided",
        "转动关节后对照水平投影。起始角 0°，端点距关节 2 m。",
        {
          kind: "arm",
          angle: 0,
          length: 2,
          measure: {
            symbol: "dx",
            unit: "m",
            program: ["angle", "rad", "cos", "length", "*"],
          },
          drive: { duration: 6, angle: ["t", 15, "*"] },
        },
      ),
    ],
  ),
];
