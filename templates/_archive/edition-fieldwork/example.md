---
title: 字母的轨迹
shortTitle: 字母的轨迹
subtitle: 一幅动态图的三次观察
author: VibeNotes 图版室
version: "第 05 期"
date: 2026-12-17
---
<!-- layout: cover -->

<!-- block: {"id":"edition-collage"} -->
```component
component: text-image
variant: frontispiece
source: assets/edition-atlas.webp
data:
  alt: 在星图下查阅研究笔记的宇航员剪贴画
```

VIBENOTES     /     MOTION STUDIES                                      ISSUE 05

Fieldwork

把 VibeNotes 的九个字母从一片流线中找出来。沿同一段十四秒的动画，拆开看它怎样聚拢、定格，又怎样回到起点。

No. 5

<!-- pagebreak -->

## 01　观察图层　把目光放在哪儿

<!-- block: {"wrap":"right"} -->
![标本卡上叠着一只蓝蝶。遮住彩色的翅膀，仍能辨认下面的轮廓。](assets/edition-lens.webp)

先看蓝蝶，再沿放大镜的边缘往下看。翅纹、手稿和镜片叠在一起，眼睛会自动追随颜色最亮的一层。读一幅运动图时，最快的那层也会吸走注意力。

这次，我们在 VibeNotes 中用九个字母做了相似的实验。画面里有一层细小的流线，有一行可以散开的字母，还有始终留在原位的题签。

### 先找到不动的东西

用手指在纸上比出一条水平线，让它经过左右两条题签的中点。下一页，看看字母的中心有没有落到这条线上。等九枚字母排齐，背景里的曲线还会向前走。

### 给每一层一个任务

<!-- block: {"caption":"本期图版的阅读顺序与复作入口"} -->
| 图层 | 读者可以观察什么 | 在源稿中找什么 |
|---|---|---|
| 流线 | 短线朝向与局部密度 | field 中的 count 与 steps |
| 字标 | 字母离开基线的距离 | glyphs 中的 assemble |
| 题签 | 上下边缘是否一直稳定 | text 中的 cx 与 cy |

> **读图约定**　沿时间轴移动时，把指针留在画心。换一次观察条件，就先回到原时刻，避免把指针引起的偏移误记成时间变化。

**观察记录**　右上图是为本文制作的拼贴插图。接下来的两幅图直接由 VibeNotes 的图层声明绘制。它们采用同一组字形、随机种子和配色，便于逐字核对。

<!-- pagebreak -->

## 02　观察时间　字母何时能读成一行

把时间条拉到第 6.2 秒。先读单词，再看背景。字母已经立直，暗绿底色里仍能看出一束束流线。给画面加一条经过中心的假想横线，检查每个字母的中心位置。

```component
component: asset-scene
variant: composition
preset: laboratory
caption: 第 6.2 秒，字母排列整齐。题签固定在上下两端，提供位置参照。
layout: {width: full}
data:
  kind: composition
  label: VibeNotes 字标聚拢
  seed: 737
  palette: ["#fff4d7", "#80dcce", "#ff8049"]
  background: "#073d3e"
  aspect: 2.65
  duration: 14
  interaction: hover
  state: {time: 6.2}
  parameter: {label: 散开程度, min: 0.1, max: 1.7, value: 1, step: 0.05}
  layers:
    - {type: field, mode: stream, count: 390, steps: 18, opacity: 0.48, stroke: 1.2}
    - {type: text, text: "图版研究    /    05", cy: 0.11, size: 24, ink: 1, cx: 0.052, align: start}
    - {type: glyphs, mode: assemble, text: VibeNotes, size: 132}
    - {type: text, text: "MOTION    STUDIES", cy: 0.89, size: 24, ink: 0, cx: 0.948, align: end}
id: aligned
```

### 一次只改一个数

在 VibeNotes 中复制这段图版声明，给它另取一个编号。先保留 14 秒的总时长，把初始时刻换成 0.8 秒。两个时间点相隔 5.4 秒，字形的朝向和间距会一起变。

<!-- block: {"caption":"复作时需要保留的条件"} -->
| 条件 | 本次取值 | 改动后影响 |
|---|---|---|
| 随机种子 | 737 | 每个字母沿途分散的方向 |
| 画面比例 | 2.65 ∶ 1 | 可用的画面高度与移动距离 |
| 散开程度 | 1.00 | 字母离开中心位置的幅度 |
| 片段时长 | 14 秒 | 同一秒数对应的动画进度 |

### 纸面上的证据

静态稿能证明选定时刻的排列。要确认先后顺序，仍需打开交互版沿时间轴往返。缓慢拖动时盯住大写的 V，等它归位，再看末尾的 s 是否也已停下。

**阅读提示**　用字符中心而非笔画下缘对齐。圆形小写字母和直线大写字母的字面高度不同，肉眼看到的边缘会有轻微高低差。

<!-- pagebreak -->

## 03　观察差异　回到第一个瞬间

把画面退到 0.8 秒。最初连成一行的字符散向附近的几条轨迹。先找大写 V 和 N，再找紧靠 N 两边的 e 和 o。观察两条题签，它们仍留在原处。

```component
component: asset-scene
variant: composition
preset: laboratory
caption: 第 0.8 秒。与前页相比只改变起始时刻，字母的位置、朝向与颜色随时间变化。
layout: {width: full}
data:
  kind: composition
  label: VibeNotes 字标散开
  seed: 737
  palette: ["#fff4d7", "#80dcce", "#ff8049"]
  background: "#073d3e"
  aspect: 2.65
  duration: 14
  interaction: hover
  state: {time: 0.8}
  parameter: {label: 散开程度, min: 0.1, max: 1.7, value: 1, step: 0.05}
  layers:
    - {type: field, mode: stream, count: 390, steps: 18, opacity: 0.48, stroke: 1.2}
    - {type: text, text: "图版研究    /    05", cy: 0.11, size: 24, ink: 1, cx: 0.052, align: start}
    - {type: glyphs, mode: assemble, text: VibeNotes, size: 132}
    - {type: text, text: "MOTION    STUDIES", cy: 0.89, size: 24, ink: 0, cx: 0.948, align: end}
id: scattered
```

![在十四秒的时间轴上，A 与 B 标出两张图的取样位置。](assets/vn-type-timeline.svg)

### 复做一遍

1. 在 VibeNotes 的 HTML 源稿中用 data-vn-composition 声明图版，填入上图的 data 对象。初始时刻为 0.8 秒。
2. 暂停后把散开程度从 1.00 降到 0.50。每个字母相对目标位置的偏移随之减半，题签和画幅都留在原处。
3. 移到第 6.2 秒，再来回拖动同一滑块。字母已经回到目标位置，继续减小偏移量也很难看出差别。

> **可以推翻的判断**　如果第二步中题签也跟着移动，先检查是否拖动了整幅画布。若相邻字母的路径完全变了，核对两幅图的种子和图层顺序。

### 把观察交给下一位读者

纸面讲义保留两个时刻，交互稿保留时间条。换成自己的字标时，先用九个字符作比较，再调整字号。

**图版出处**　VibeNotes 动态组件实验。两幅图的完整参数保存在本稿的图版声明中。
