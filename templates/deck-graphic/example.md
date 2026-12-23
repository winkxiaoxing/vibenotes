<!-- layout: folio-monogram -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 01 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
# NOIR

暗格　夜间画廊的四个镜头

### STORYBOARD

![黑白地砖上的访客](assets/folio-graphic-1.jpg)

<!-- notes: 暗格　夜间画廊的四个镜头 -->

---

<!-- layout: folio-story -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 02 -->
<!-- motion: wipe+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 闭馆后

一封没有写明收件人的信，把最后一位访客留在画廊。

### ACT I

![黑白地砖上的访客](assets/folio-graphic-1.jpg)

![拱廊里的脚步](assets/folio-graphic-2.jpg)

![白手套与信封](assets/folio-graphic-3.jpg)

![铁门后的回望](assets/folio-graphic-4.jpg)

#### 画外

门锁轻响，走廊里只剩脚步声。

#### 画内

她看了看手里的信，又转头望向铁门。

<!-- notes: 一封没有写明收件人的信，把最后一位访客留在画廊。 门锁轻响，走廊里只剩脚步声。 她看了看手里的信，又转头望向铁门。 -->

---

<!-- layout: folio-border -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 03 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 从大厅到长廊

第一格里，人影落在黑白方砖上。转进长廊以后，黑白地砖变成一道道拱门。

### WALK

![黑白地砖上的访客](assets/folio-graphic-1.jpg)

![拱廊里的脚步](assets/folio-graphic-2.jpg)

#### 接动作

前一格伸出去的脚，在后一格踩到亮处。

<!-- notes: 第一格里，人影落在黑白方砖上。转进长廊以后，黑白地砖变成一道道拱门。 前一格伸出去的脚，在后一格踩到亮处。 -->

---

<!-- layout: folio-strip -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 04 -->
<!-- motion: wipe+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 镜头清单

先拉开距离，让信封出现在第三格，再切回人物的脸。

### SHOT LIST

![黑白地砖上的访客](assets/folio-graphic-1.jpg)

![拱廊里的脚步](assets/folio-graphic-2.jpg)

![白手套与信封](assets/folio-graphic-3.jpg)

![铁门后的回望](assets/folio-graphic-4.jpg)

| 镜号 | 景别 | 动作 | 时长 / 秒 | 声音 |
| --- | --- | --- | --- | --- |
| 01 | 远景 | 入画 | 5 | 关门 |
| 02 | 全景 | 行走 | 7 | 脚步 |
| 03 | 特写 | 拿起信 | 3 | 纸响 |
| 04 | 近景 | 回望 | 5 | 静默 |

#### 节奏

四个镜头共 20 秒。把最长的一段留给走廊，手部特写只停三秒。

<!-- notes: 先拉开距离，让信封出现在第三格，再切回人物的脸。 四个镜头共 20 秒。把最长的一段留给走廊，手部特写只停三秒。 镜头时长与动作矩阵采用本故事板的剪辑设定。亮度从对应分镜原图取样。 -->

---

<!-- layout: folio-chronicle -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 05 -->
<!-- motion: wipe+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 脚步消失的时刻

两个版本总长相同。第二版从长廊借出两秒，留给末尾的回望。

### 20 SECONDS

```chart
{
  "type": "stacked",
  "title": "两个剪辑版本",
  "unit": "秒",
  "labels": [
    "长廊版",
    "回望版"
  ],
  "series": [
    {
      "name": "入画",
      "values": [
        5,
        5
      ]
    },
    {
      "name": "行走",
      "values": [
        7,
        5
      ]
    },
    {
      "name": "拿信",
      "values": [
        3,
        3
      ]
    },
    {
      "name": "回望",
      "values": [
        5,
        7
      ]
    }
  ]
}
```

#### 剪辑选择

保留第一版的七秒行走。空镜足够长，纸张的响声才显得突然。

<!-- notes: 两个版本总长相同。第二版从长廊借出两秒，留给末尾的回望。 保留第一版的七秒行走。空镜足够长，纸张的响声才显得突然。 镜头时长与动作矩阵采用本故事板的剪辑设定。亮度从对应分镜原图取样。 -->

---

<!-- layout: folio-cuts -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 06 -->
<!-- motion: wipe+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 信封被打开以前

切近手指，再退回到人物的视线。

### CUT

![白手套与信封](assets/folio-graphic-3.jpg)

![铁门后的回望](assets/folio-graphic-4.jpg)

![拱廊里的脚步](assets/folio-graphic-2.jpg)

#### 信息停在封口

只给观众看纸张的边缘。信上写了什么，留到下一场。

<!-- notes: 切近手指，再退回到人物的视线。 只给观众看纸张的边缘。信上写了什么，留到下一场。 -->

---

<!-- layout: folio-signal -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 07 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 信封是最亮的一格

按分镜顺序，逐幅计算原图每个像素的平均亮度。

### LIGHT

![白手套与信封](assets/folio-graphic-3.jpg)

```chart
{
  "type": "line",
  "title": "各格平均亮度",
  "unit": "0–255",
  "labels": [
    "入画",
    "行走",
    "拿信",
    "回望"
  ],
  "series": [
    {
      "name": "亮度",
      "values": [
        90.1,
        83.1,
        130.5,
        101.4
      ]
    }
  ]
}
```

#### 第三格

手套和信纸占据前景。均值从长廊的 83.1 上升到 130.5。

<!-- notes: 按分镜顺序，逐幅计算原图每个像素的平均亮度。 手套和信纸占据前景。均值从长廊的 83.1 上升到 130.5。 镜头时长与动作矩阵采用本故事板的剪辑设定。亮度从对应分镜原图取样。 -->

---

<!-- layout: folio-table -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 08 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 把响声放在哪一格？

按 0 至 3 级记录混音意图。0 表示静音，3 表示该格的主声部。

### SOUND

| 声部 | 入画 | 行走 | 拿信 | 回望 |
| --- | --- | --- | --- | --- |
| 门锁 | 3 | 1 | 0 | 0 |
| 脚步 | 1 | 3 | 0 | 0 |
| 信纸 | 0 | 0 | 3 | 0 |
| 环境 | 1 | 1 | 1 | 0 |

#### 脚步先行

第二格只让脚步声突出，门响退到远处。

#### 纸响之后

最后一格所有声部归零，给回望留足时间。

<!-- notes: 按 0 至 3 级记录混音意图。0 表示静音，3 表示该格的主声部。 第二格只让脚步声突出，门响退到远处。 最后一格所有声部归零，给回望留足时间。 镜头时长与动作矩阵采用本故事板的剪辑设定。亮度从对应分镜原图取样。 -->

---

<!-- layout: folio-pair -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 09 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## 门里，门外

铁门的竖线与长廊呼应。她明明停下了，眼睛却把故事带回入口。

### CODA

![铁门后的回望](assets/folio-graphic-4.jpg)

![黑白地砖上的访客](assets/folio-graphic-1.jpg)

#### 此刻

人物向画面左侧看。

#### 回声

身后只剩她的影子。

<!-- notes: 铁门的竖线与长廊呼应。她明明停下了，眼睛却把故事带回入口。 人物向画面左侧看。 身后只剩她的影子。 -->

---

<!-- layout: folio-colophon -->
<!-- section: SEQUENTIAL ART -->
<!-- chapter: 10 -->
<!-- motion: fade+objects -->
<!-- citation: MIDNIGHT IN THE GALLERY -->
## FIN.

她没有拆开信。铁门合上时，脚步声停了。

### The last frame

![铁门后的回望](assets/folio-graphic-4.jpg)

<!-- notes: 她没有拆开信。铁门合上时，脚步声停了。 -->
