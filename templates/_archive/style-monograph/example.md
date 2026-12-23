---
title: 机械传动原理与结构解析
shortTitle: 机械传动
---
<!-- layout: book-cover -->

> 机械原理图鉴　　01　/　定轴轮系

```component
component: text-image
source: assets/vn-gears-cover.svg
variant: frontispiece
data:
  alt: 两个齿轮的分度圆在连心线上相切，斜线穿过切点。
```

从一个相切点读出两根轴的转速，再用两对外啮合齿轮把 600 转每分变为 100 转每分。

开放技术文库　·　基础机械课程

<!-- pagebreak -->

## 01　先找节圆，再看齿顶

沿点画线走一圈。它穿过轮齿，在 P 点碰到另一个圆。沿最外侧的齿顶走，却得到一对相交的圆。哪一对圆决定转速？本章学习选圆、判断转向和识别同轴连接。

```component
component: text-image
variant: image
source: assets/vn-gears.svg
caption: 标准中心距下，节圆与各自的分度圆重合
data:
  alt: 小轮逆时针，大轮顺时针。点画圆切于 P，棕色作用线斜穿 P，中心距为 a。
  notes: 平行定轴、无变位的外啮合直齿轮。模数 2 mm，压力角 20°。图按比例绘制，齿根过渡简化。
```

```component
component: collection
variant: grid
preset: editorial
data:
  columns: 2
  items:
    - {title: 齿数 z, meta: 无量纲, detail: 数一圈完整的齿。小轮有 20 齿，大轮有 40 齿。}
    - {title: 模数 m, meta: mm, detail: 分度圆直径与齿数之比。模数相同的标准直齿轮有相同的分度圆齿距。}
    - {title: 节点 P, meta: 在连心线上, detail: 两节圆的切点。理想节圆在这里作纯滚动。}
    - {title: 中心距 a, meta: mm, detail: 两轴心之间的距离。此例为两个分度圆半径之和。}
```

<!-- pagebreak -->

## 02　一个点，两种速度描述

把 P 附近的轮齿放大。在这个瞬间，两个齿面接触于 P。小轮逆时针转动，最右侧的点向上运动。要让大轮最左侧的点也向上，大轮必须顺时针转动。

```component
component: text-image
variant: detail
preset: plate
caption: 同一对轮齿的全景与节点细节
data:
  panels:
    - {source: assets/vn-gears.svg, caption: 由两根轴的位置判断转向}
    - {source: assets/vn-gears.svg, caption: 经过 P 的斜线为啮合线, region: [26, 30, 25, 39]}
  notes: 右图只放大节点邻域。点画线是节圆。斜线给出接触点的公法线方向，和节圆在 P 的公切线成 20°。
```

### 线速度相等意味着什么

设观察方向固定，逆时针为正。两轮角速度为 $\omega_1,\omega_2$，节圆半径为 $r_1,r_2$。取向上为线速度的正方向。P 在两个轴心的不同侧，故两项符号相反。

$$
v_P=\omega_1 r_1=-\omega_2 r_2
$$

在本例的安装条件下，$r=mz/2$。转速 $n$ 以转每分计，换成角速度时两端同乘 $2\pi/60$。相除后公因子消去。

$$
\frac{n_2}{n_1}=-\frac{r_1}{r_2}=-\frac{z_1}{z_2}=-\frac{20}{40}=-\frac12
$$

### 别把节点的性质推广到整个齿面

理想节圆作纯滚动，实际齿面对在啮合线上的不同位置接触。离开节点时，两齿面沿公切线一般有相对滑动。用节圆计算速比并不意味着忽略润滑和磨损就能判断使用寿命。

<!-- pagebreak -->

## 03　把尺寸与转速分开算

给定小轮转速 $+600$ r/min，先做两次心算。大轮齿数翻倍，转速大小应减半。一次外啮合改变一次方向，因此大轮应得 $-300$ r/min。下面用长度和时间独立复核。

```component
component: text-table
variant: standard
preset: academic
caption: 两个分度圆与两个齿顶圆
data:
  headers: [轮号, 齿数, 分度圆直径, 齿顶圆直径, 节圆周长]
  widths: [16, 12, 25, 23, 24]
  rows:
    - [小轮 1, 20, 40, 44, 125.6637]
    - [大轮 2, 40, 80, 84, 251.3274]
  numbers:
    - {column: 2, precision: 0}
    - {column: 3, unit: mm, precision: 0}
    - {column: 4, unit: mm, precision: 0}
    - {column: 5, unit: mm, precision: 2}
  notes: 标准齿顶高取一个模数。因此齿顶圆直径比分度圆直径大 2m。周长计算使用未舍入的 π。
```

```component
component: steps
variant: vertical
preset: manual
caption: 从长度核对转速
data:
  items:
    - {title: 量中心距, detail: 两个分度圆半径为 20 与 40 mm。轴心相距 60 mm。若搭配的是齿顶圆，半径相加会多出 4 mm。}
    - {title: 算节圆线速度, detail: 小轮每秒转 10 圈。节圆每秒走过 400π mm，约 1.257 m。}
    - {title: 换回大轮转速, detail: 每秒走过的长度除以大轮周长 80π mm，每秒转 5 圈。补上方向，得到每分钟 −300 转。}
```

```component
component: text-image
variant: image
preset: plate
source: assets/vn-pitch.svg
caption: 直径增至两倍，转速大小减半。点画记号用来辨认轮齿数量。
data:
  alt: 直径增至两倍，转速大小减半。点画记号用来辨认轮齿数量。
```

### 一个容易忽略的偏差

误用齿顶圆时，按 $-600\times44/84$ 会算得约 $-314.29$ r/min。两个直径虽然加上了相等的长度，比例却已改变。结果与正确值的差约为每分钟 14.29 转，靠多保留两位小数无法消除。

### 不量长度也能核对

在两轮的同侧端面各做一个记号。经过一秒，小轮转过 10 圈，有 $20\times10=200$ 个齿经过节点。大轮转过 5 圈，数到的也是 $40\times5=200$ 个齿。齿数与转数的乘积相等，只能校验大小，正负号仍要从图中判断。

<!-- pagebreak -->

## 04　两次啮合怎样串起来

把大轮 2 和另一个 18 齿的小轮 3 固定在同一根中间轴上。小轮 3 带动 54 齿的输出轮 4。图中把两级沿轴向展开，灰线两端代表同一根轴的两个截面。

```component
component: text-image
variant: image
source: assets/vn-drive.svg
caption: 复合轮系的两个啮合平面
data:
  alt: 20 齿输入轮与 40 齿轮接触。40 齿轮和 18 齿轮同轴。18 齿轮与 54 齿输出轮接触。
  notes: 仅画节圆。两级模数都取 2 mm，分别有 60 和 72 mm 的中心距。各箭头沿同一观察方向读取。
```

### 一条轴只写一个转速

同轴固连使 $n_3=n_2$，不用再乘 $40/18$。只在接触处乘以带符号的齿数比。两次变号后，输出轴与输入轴同向。

$$
n_4=n_1\left(-\frac{20}{40}\right)\left(-\frac{18}{54}\right)=+100\ \mathrm{r/min}
$$

检验第二级时，主动轮每分钟走过 $300\times36\pi$ mm，从动轮走过 $100\times108\pi$ mm。两者相等。这个检验只在同一对节圆间成立，不能跨过中间轴把两级线速度直接相等。

<!-- pagebreak -->

## 05　能看懂图，也要能改题

先遮住答案。给每一根轴画一个方向箭头，分别标出同轴固连和外啮合。每得到一个数，先看正负号，再看数量级。

### 练习一　换一对齿数

保持第一级不动。第二级改为 24 齿与 48 齿，仍取模数 2 mm。需要移动第二级轴心吗？输出转速如何变化？

**解答。** 第二级齿数和仍为 72，因此标准中心距仍为 $2\times72/2=72$ mm。第二级速比由 3 变为 2。输入 600 r/min 时，输出为 $-300\times(-24/48)=+150$ r/min。中心距相同，速比仍然可以改变。

### 练习二　插入一只中间轮

另取一条单级传动，输入和输出轮各有 20 齿、40 齿。允许重新安排轴的位置，在两者间加入一只独立转动的 30 齿外齿轮，让原两轮不再直接接触。

$$
\frac{n_{\mathrm{out}}}{n_{\mathrm{in}}}
=\left(-\frac{20}{30}\right)\left(-\frac{30}{40}\right)=+\frac12
$$

```component
component: text-image
variant: image
preset: plate
source: assets/vn-transmission.svg
caption: 三轮按齿数示意。相对输入的转速依次为 +1、−2/3 与 +1/2。
data:
  alt: 三轮按齿数示意。相对输入的转速依次为 +1、−2/3 与 +1/2。
```

中间轮有两个接触点，齿数分别进入分母和分子，恰好抵消。它改变了方向。前页的中间轴上却有两个不同齿数，不能照此约去。

```component
component: info-block
variant: tip
preset: rule
data:
  title: 复核一条轮系，按连接关系走一遍
  text: 同轴固连保留角速度，外啮合反向并乘主动齿数与从动齿数之比。圆周长度用于复核。仅靠速比无法给出传动效率、承载能力或实际寿命。
```

### 延伸阅读

查阅 KHK 技术资料 [Calculation of Gear Dimensions，第 4.1 节](https://khkgears.net/new/gear_knowledge/gear_technical_reference/calculation_gear_dimensions.html)，对照标准直齿轮的分度圆、齿顶圆和中心距。继续阅读变位齿轮一节，思考在什么条件下工作节圆不再与分度圆重合。

本章图形与算例为课程自绘，齿形仅用来说明运动关系。实际制造还需齿根过渡、公差和载荷等独立设计。
