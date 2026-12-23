# 原位交互与科学计算

先确认读者要改变的对象、保持不变的量、可测反馈和适用范围。新建时选择 `type=vnote`。已保存的 Note 应返回 `type=html` 和 `renderConfig.syntax=markdown`。使用 `describe_expression` 查询 `asset-scene`，通过 `authoring_catalog` 读取 `InteractiveScene`。正文使用 `component` 围栏，不直接注入 HTML。

## 平面实验

下例使用教学坐标。端点初值为 (3, 4)，平方和应为 25。时间 t 的单位为秒。播放 2 s 后 x 应为 0，平方和为 16。试拖动端点并核对三角形、圆弧和正文读数。

```component
component: asset-scene
id: plane
caption: 拖动端点，观察两个分量和平方和。初始长度为 5。
data:
  kind: vector
  x: 3
  y: 4
  drive: {duration: 4, x: [3, t, 1.5, '*', '-'], y: [4]}
  measure: {symbol: q, program: [x, x, '*', y, y, '*', '+']}
  plot:
    domain: [0, 360]
    x: [magnitude, u, rad, cos, '*']
    y: [magnitude, u, rad, sin, '*']
  paths:
    - closed: true
      points: [[0, 0], [[x], 0], [[x], [y]]]
```

端点的平方和为 {{value:plane:reading}}，长度为 {{value:plane:magnitude}}。

坐标轴范围为 −5 到 5。`paths` 最多 12 条，每条 2 到 16 点，闭合图形至少 3 点。每个坐标可为常量或一段计算程序。`tone` 选择 accent、ink 或 muted。任一点无定义或越界时该路径隐藏。`plot` 按 u 等距采样 161 点，越界或大跳变时断开。高频或间断函数先检查采样密度与显示范围。

## 立体实验

在纸面也给出复算条件。假定质量 1 kg，杆长 2 m，零势能面通过关节，重力加速度为 9.81 m/s²。角度是相对水平面的度数。以下匀速示教轨迹由作者指定。

```component
component: asset-scene
id: joint
caption: 从 30° 开始举升，初始高度 1 m，重力势能 9.81 J。
data:
  kind: arm
  length: 2
  angle: 30
  measure: {symbol: U, unit: J, program: [9.81, y, '*']}
  drive: {duration: 6, angle: [30, t, 15, '*', '+']}
```

当前角度为 {{value:joint:angle}}°，高度为 {{value:joint:y}} m，重力势能为 {{value:joint:reading}} J。

拖动背景改变相机。选中杆件、末端部件或端点再拖动改变关节角，检查 L(cos θ, sin θ) 与末端投影。关节范围为 −70° 到 120°，杆长为 0.1 到 100。`model` 可指向项目内的 OBJ，作为末端部件使用。先用 `preview_asset` 检查朝向。网格将按包围盒居中缩放，模型文件的尺寸不能代替杆长输入。提供方向键、Shift 加方向键、加减键和 Home 的操作提示。

## 计算与构建

采用后缀表达式，每段含 1 到 48 个数值或运算符。常量范围为 ±10⁹。支持 `+ - * / ^ sqrt abs sin cos hypot rad pi`，三角函数使用弧度。YAML 中运算符建议加引号。`measure` 可读 x、y、angle，平面另有 magnitude，立体另有 length。`plot` 增加 u。`drive` 只读 t，时长 0.2 到 120 s，可选 repeat。零时刻须与图上初值一致。零向量的方向或无定义的计算显示破折号，轨迹越界会暂停。明确区分运动方程、物理假设与实测数据。

可把数据对象直接存成项目 JSON，用 `source: assets/arm.json` 取代 data。需要可重建版本时，将完整的 `{"component":"asset-scene","data":{"kind":"arm","length":2,"angle":30}}` 作为 UTF-8 的 .txt 源文件上传。取得本次 Note 上下文后调用 `build_expression_asset`，使用返回的 declaration。它也接受已登记的时间动画，源对象可带 variant 或 preset。保留源、模型、许可与 previousId。

运行 `interaction_test` 核对拖动、可见读数、重置和作者时间轴。用独立计算检查至少一个中间状态和一个边界状态。浏览器中的 `sceneController` 提供 snapshot、update、subscribe、pause、play、reset 和 dispose。自定义轨迹可用 seek(秒)。`vnote:state` 事件仅作用于阅读页。离线重开须恢复静态初值，发布前复核窄屏、滚动和键盘焦点。

## 从作品取得声明

品牌用图可从 `describe_expression({"id":"case-imprint"})`、`case-voiceprint` 或 `case-resonance` 开始。研究示意可选 `case-phase-lock` 或 `case-alias`。保留示意与实验读数的区别，调整图内标签时连同正文与图注一起修订。通过 `list_templates({"view":"samples"})` 可找到带原始出处的两篇研读稿、研究简报与交互研究版。

在工作台选定时间、图层与配色后，可保存图层声明或在「编排海报」另存 SVG 与 2× PNG。海报的文字和排版只属于成稿。需要再现运动时使用图层声明。完整 HTML 稿在正文的 `<script type="application/json" data-vn-composition>` 元素中只放声明的 `data` 对象，结束标签写在 JSON 后。用标准 JSON 编码并将小于号转义为 `\u003c`。Markdown 与 VNOTE 使用下方围栏方法。

## 可编程图层与定格

先写下读者要验证的判断和打开时应看到的证据。用 `describe_expression` 查 `case-framechange`、`case-currents`、`case-bisect` 或 `case-passage` 的 `exampleDeclaration`。只将对象本身放进 `component` 围栏。`asset-scene` 的 `variant` 和 `data.kind` 同为 `composition`。完整范围通过 `authoring_catalog({"schema":"GraphicComposition"})` 取得。

```component
component: asset-scene
variant: composition
id: orbit
preset: laboratory
caption: 两个方向的振动频率比为 3 比 2，拖动相位查看闭合轨迹。
data:
  kind: composition
  label: 正弦轨迹
  duration: 12
  aspect: 1.9
  interaction: none
  state: {time: 12}
  loop: false
  parameter: {label: 相位差, min: 0, max: 1, step: 0.01, value: 0.12, unit: 圈}
  cues: [{at: 3, title: 四分之一周期}, {at: 12, title: 闭合}]
  layers:
    - type: curve
      samples: 481
      stroke: 3.2
      x: [u, t, "*", 3, "*", k, "+", tau, "*", sin, 1.55, "*"]
      y: [u, t, "*", 2, "*", tau, "*", sin]
```

正文可写“当前相位差为 {{value:orbit:value}} 圈”。秒数、指针位置分别用 `time`、`px`、`py`。同一文档中的多个场景使用不同 id。一个场景中的各层共用进度、指针、参数和坐标约定。

| 目标 | 图层 | 应主动决定的参数和限制 |
|---|---|---|
| 让文字移动或变成明暗场 | `glyphs`、`text` | `assemble` 重组，`wave` 起伏，`matrix` 按字符顺序编码明暗，首位可以是空格。图内标签保持短，重要读数在正文重复 |
| 沿向量场追踪粒子 | `field` | `vortex` 或 `stream`，先调步幅再调 count 和 steps。轨迹用中点法采样，不能充当实验流场 |
| 认识空间方向 | `surface` | `mobius`、`torus` 或 `wave`，用 tilt、rows、columns 控制视角和网格，交叠处留较强边界。采用采样网格投影与深度排序 |
| 观察光路 | `rays` | 折射率 index 或受限参数 1–2。拖动纵向位置改变光束方向，几何模型仅说明两次折射 |
| 由单元生成连续纹样 | `tiles` | columns、grid、seed 和局部错相。用指针观察局部变化 |
| 画轨迹、点集、矢量、算法或区域 | `curve` | x、y 各一个数值程序。mode 可为 line、points、vector、fill。count 控制线族，samples 控制每条采样数 |

**位置与时间。** 画板宽度为 1000 局部单位，高度由 aspect 决定，取值 0.7–3.5。cx、cy 和指针以左上角为原点，取值 0–1。曲线 y 轴朝上，一个单位为短边的 46% 乘 scale。未设色板时使用文档强调色与墨色。palette 含 1–8 个六位色值，ink 从 0 开始循环。固定 seed 便于复算。

**数值程序。** 每轴 1–48 项逆波兰式。常数、u、v、t、time、k、px、py、pi、tau、seed 压栈。u 沿单条曲线从 0 走到 1，v 是线族索引归一化值，只有一条时为 0。t 是所在层的相对进度，time 是场景的秒数，k 是滑块值或保存值，seed 在每条曲线内固定。sin、cos 按弧度计算。abs、sqrt、floor、fract、neg、exp、log 取一个数。`+ - * / ^ max min atan2 hypot mod` 依次取左右两个数。最后只剩一个结果。非有限值或绝对值大于 8 的坐标断开路径。YAML 中运算符用引号。不能执行任意脚本或访问资源。

**叙事与性能。** 单幅 1–10 层，按数组次序绘制。from 和 to 是相对位置，fade 同时作用于首尾，所以需要显露的最终帧不要在边界淡出。duration 1–90 秒，fps 8–48，speed 0.1–4，density 0.2–2。密度会改变 count 和部分网格列数，精确计数和算法演示固定为 1。cues 按秒严格递增，最多十项。先让定格可读，再考虑 autoplay。指针模式有 drag、hover、scroll、none。滚动跟随可关闭，降动效环境默认暂停。重图过密时先减少点数、线族或步数。单篇最多十幅程序图。

**保存与核对。** 播放后点“记录当前帧”，将 `state` 复制到 `data` 下，保留 time、value、px、py，重新生成。需要打开后持续停在该帧时关闭 autoplay，且使用非滚动模式。读者操作不会回写源稿。用 `interaction_test` 检查实际导出件，再检查窄屏、无脚本 SVG、键盘、复位和终点。PPTX 与 PDF 只显示作者选帧，图注要独立说明操作和结果。

