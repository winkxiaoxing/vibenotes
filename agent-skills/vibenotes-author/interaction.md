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
