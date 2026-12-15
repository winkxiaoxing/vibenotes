# 从向量到关节

在这两个教学算例中，拖动端点，观察长度与方向如何变化。所有坐标都使用同一长度单位。

## 自由端点

拖动端点改变 $x$ 和 $y$。从原点到端点的距离是 $r=\sqrt{x^2+y^2}$。

```component
component: asset-scene
id: vector
caption: 初始坐标 (3, 4)，距离为 5。
data:
  kind: vector
  x: 3
  y: 4
  measure: {symbol: q, program: [x, y, hypot, 2, ^]}
```

当前距离是 **{{value:vector:magnitude}}**，距离的平方是 **{{value:vector:reading}}**。把圆点移到原点，观察方向角的读数。

## 固定长度

拖动机械臂改变方向，拖动画面空白处改变观察角度。关节到端点的距离保持不变。

```component
component: asset-scene
id: joint
caption: 单关节臂长为 2，初始角度 35°。
data: {kind: arm, angle: 35, length: 2}
```
