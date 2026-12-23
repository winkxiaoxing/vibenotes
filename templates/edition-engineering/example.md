---
title: 一块声音有多长
shortTitle: 一块声音有多长
subtitle: Web Audio 渲染量子图解
author: Web Audio　/　技术规范研读
version: "W3C REC 1.0"
date: 2021-06-17
---
<!-- layout: cover -->

<!-- block: {"id":"edition-engineering"} -->
```component
component: text-image
variant: frontispiece
source: assets/studio-wave.svg
data:
  alt: 青色与琥珀色曲线组成声音传播的示意波面
```

WEB AUDIO    /    RENDER QUANTUM                          W3C    1.0

128

在 48 kHz 下，一个渲染量子包含 128 个采样帧，对应约 2.667 毫秒的音频。这个时长能说明什么？

1.0

<!-- pagebreak -->

<!-- block: {"id":"folio-trace"} -->
```component
component: text-image
variant: frontispiece
source: assets/edition-acoustic.webp
data:
  alt: "以耳机振膜和格栅代表播放终点，声学设备局部概念照片。"
```

WEB AUDIO    /    48 kHz

8 ms

## 三个量子，八毫秒

01    /    CLOCK

Web Audio 1.0 以 128 个采样帧为一块处理音频。采样率为每秒 48,000 帧时，三块共有 384 帧。以第一帧为起点，算出各块边界。

```component
component: text-image
variant: frontispiece
source: assets/studio-quanta.svg
data:
  alt: 三个连续渲染量子。每块 128 帧，横轴为对应音频时长。
```

### 先累计帧数，再取整

用累计帧数除以采样率，再乘 1,000 换成毫秒。若逐块先取三位小数，三次 2.667 会得到 8.001。

<!-- block: {"caption":"48 kHz，块边界相对起点的偏移"} -->
| 位置 | 累计帧数 | 偏移 / ms |
|---|---:|---|
| 起点 | 0 | 0.000 |
| 第一块末 | 128 | 2.667 |
| 第二块末 | 256 | 5.333 |
| 第三块末 | 384 | 8.000 |

02　　/　　W3C Web Audio API 1.0　·　2021-06-17　　表内时长由帧数与采样率换算。

<!-- pagebreak -->

02   /   SAMPLE RATE      +      OUTPUT

## 采样率改变，量子时长怎么变

<!-- block: {"id":"folio-isolation"} -->
```component
component: text-image
variant: frontispiece
source: assets/studio-clock-rates.svg
data:
  alt: 从 22,050 到 96,000 Hz，单个量子的音频时长依次缩短。
```

½

采样率从 48 kHz 提到 96 kHz，同样的 128 帧从 2.667 ms 缩至 1.333 ms。

图 01　五档采样率为计算输入。条长表示一块音频的时长，与处理器耗时分开记录。

### 从输出节点到扬声器

I/O

```component
component: text-image
variant: frontispiece
source: assets/studio-audio-chain.svg
data:
  alt: 音频图、输出节点、系统音频子系统三个边界。
```

baseLatency 以秒报告从输出节点向系统音频子系统交付的处理延迟，不包含音频图自身的处理时间。要估计听者何时听见声音，还要考虑输出设备。

03    /    W3C　§1.2.2

复核时保存浏览器版本、实际采样率和输出设备。若需端到端延迟，另做回环测量，保留触发信号与录音。
