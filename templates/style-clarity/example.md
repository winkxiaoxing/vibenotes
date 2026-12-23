<!-- layout: studio-jacket -->
<!-- section: PRODUCT TOUR    /    VIBENOTES -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
# 一份更新说明的旅程

八款新海报加入模板库。怎样把变动写进文档，交给 Agent 协作，再核对读者手里的成品？

### VibeNotes

![放在蓝色工作台上的校样、红笔与键盘](assets/edition-proofdesk.webp)

<!-- notes: 先在工作台确认内置模板数量。示例使用本次新增八款海报的真实目录差异。 -->

---

<!-- layout: studio-program -->
<!-- section: 01   /   CATALOGUE -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
## 新增海报，两个数字都要变

内置模板总数从 49 增到 57。海报从 8 增到 16，占比也随之变化。

### ＋8

![实心点为海报，空心点为其余模板。共 49 和 57 套。](assets/studio-release-shift.svg)

#### 更新前

8 除以 49，海报占比约为 16.3%。

#### 更新后

16 除以 57，海报占比约为 28.1%。

<!-- notes: 只统计在架内置模板。使用未舍入的比率计算，差约为 11.7 个百分点。 -->

---

<!-- layout: studio-plate -->
<!-- section: 02   /   WORKSPACE -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
## 在工作台里校对一份说明

左栏定位项目和文档，中间编辑 Markdown，右侧查看生成后的 PDF。

### 57

![本地隔离项目，更新说明和实际导出的 PDF](assets/studio-release-screen.png)

#### 中间　/　源稿

摘要写清本次更新，表格列出每一种交付格式。

#### 右侧　/　成品

核对实际生成的修订，注意表格、图注和数字。

<!-- notes: 这幅图来自隔离的本机服务。示例项目以公开内置目录为依据，不包含私人记录。 -->

---

<!-- layout: timeline -->
<!-- section: 协作　/　Agent 读写 -->
## 把修改范围交代清楚，再让 Agent 动笔

```component
component: steps
variant: horizontal
preset: manual
data:
  items:
    - {title: 作者划定范围, detail: 选项目或单篇文稿，明确只读或可写。}
    - {title: Agent 读取上下文, detail: 取回正文、规范与修订号，按要求起草更正。}
    - {title: 提交前再核对, detail: 文稿或规则已变化就停下，重读并合并改动。}
```

复制单篇编写链接，只交给能访问本机的可信 Agent。

**给 Agent 的指令**　增加 8 款 PDF 海报。更新总数和海报占比。

<!-- notes: 可以通过本地 API 或 MCP 读取资料。写入请求带 expectedRevision 和 expectedContext，分别约束修订和上下文。允许改稿不自动授予设计写入，设计授权单独决定。 -->

---

<!-- layout: studio-band -->
<!-- section: PROOF    /    编辑复核 -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
## 在下载的文件里重新求和

请同事核对每个格式，再看海报有没有被重复相加。

### 33 + 14 + 10

![三种主格式共五十七套，十六套海报已在 PDF 中。](assets/studio-release-count.svg)

#### 01　核对 PDF

原有 25 套，新增 8 套，共 33 套。

#### 02　核对其他格式

PPTX 14 套，HTML 10 套。

#### 03　核对合计

主格式相加得到 57。

<!-- notes: 请读者分别说出海报和 PDF 的数量，说明两者关系。 -->

---

<!-- layout: studio-plate -->
<!-- section: 05   /   COMPONENTS -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
## 同一条结论，选择合适的表达

打开表达组件库。从标题和正文开始，选择表格或图，按当前格式阅读使用说明。

### Table

![实际组件库中的基础表达分类和样例](assets/studio-catalog-screen.png)

#### 先看懂

确认组件支持当前文档类型，检查示例源码。

#### 再带走

用自己的资料替换内容和图注，再生成校样。

<!-- notes: 在正文写一遍合计并不会修改独立图表中的数据。接下来观察交互组件在演示稿中的定格效果。 -->

---

<!-- layout: evidence -->
<!-- section: 阅读体验　/　从纸面到屏幕 -->
## 转动向量和转动坐标轴，结果相同吗？

```component
{"component":"asset-scene","variant":"composition","preset":"laboratory","layout":{"width":"full"},"data":{"kind":"composition","label":"旋转与换基的共同时间轴","seed":737,"palette":["#164b73","#cc5636","#142526","#87978d"],"background":"#f6f2e9","interaction":"none","aspect":1.85,"duration":8,"loop":false,"cues":[{"at":0,"title":"0°　重合"},{"at":4,"title":"45°　分开"},{"at":8,"title":"90°　反向"}],"state":{"time":4},"layers":[{"type":"curve","samples":241,"x":["u","tau","*","cos"],"y":["u","tau","*","sin"],"scale":0.91,"cx":0.34,"ink":3,"stroke":1.65},{"type":"curve","samples":2,"x":["u",2.35,"*",1.175,"-"],"y":[0],"ink":3,"cx":0.34,"stroke":1.25},{"type":"curve","samples":2,"y":["u",2.25,"*",1.125,"-"],"x":[0],"ink":3,"cx":0.34,"stroke":1.25},{"type":"curve","mode":"vector","samples":2,"ink":2,"stroke":4.4,"radius":4.2,"x":["u",4,3,"atan2","cos","*"],"y":["u",4,3,"atan2","sin","*"],"scale":0.91,"cx":0.34},{"type":"curve","mode":"vector","samples":2,"ink":0,"stroke":4.4,"radius":4.2,"x":["u",4,3,"atan2","t","pi","*",2,"/","+","cos","*"],"y":["u",4,3,"atan2","t","pi","*",2,"/","+","sin","*"],"scale":0.91,"cx":0.34},{"type":"curve","mode":"vector","samples":2,"ink":1,"stroke":4.4,"radius":4.2,"x":["u",4,3,"atan2","t","pi","*",2,"/","-","cos","*"],"y":["u",4,3,"atan2","t","pi","*",2,"/","-","sin","*"],"scale":0.91,"cx":0.34},{"type":"text","text":"原向量  p","cy":0.32,"size":31,"ink":2,"cx":0.68,"align":"start"},{"type":"text","text":"转向量  R p","cy":0.5,"size":31,"ink":0,"cx":0.68,"align":"start","weight":"bold"},{"type":"text","text":"换坐标  Rᵀ p","cy":0.68,"size":31,"ink":1,"cx":0.68,"align":"start","weight":"bold"}]}}
```

### 用操作检验判断

两根箭头各转 **45°**，夹角正好是直角。

纸面和投影片保留这一帧。离线文稿可以拖动时间条，观察从重合到反向的过程。

<!-- notes: 图来自本页的 VibeNotes 场景声明，同一条声明在演示稿中生成初始帧。黑色向量起点为原点，方向比为 3 比 4。让向量转动和转动坐标基底用的是互为转置的矩阵。 -->

---

<!-- layout: comparison -->
<!-- section: 交付选择　/　按读者的任务决定 -->
## 先问对方要审阅、讲解，还是亲手实验

```component
component: comparison
variant: paired
preset: parallel
data:
  options: [PDF 与 PPTX, 离线 HTML]
  rows:
    - {label: 使用场合, values: [逐页评阅、会议讲解, 自学、复盘与交互实验]}
    - {label: 同一个场景, values: [保留指定帧与解释, 操作参数、定位时刻、复位]}
    - {label: 交付检查, values: [字体、页码、图例和讲者备注, 断网、窄屏和键盘操作]}
    - {label: 继续创作, values: [保留源稿与模板资产, 另选含源码的创作包]}
```

<!-- notes: 每种交付形态要按用途排版。文稿类型决定生成通道。PPTX 可以保留可编辑文字、基础图表和备注，复杂程序图形以静态图交付。发布包和含源文件的创作包用途不同，请在分享前检查资料权限。 -->

---

<!-- layout: showcase -->
<!-- section: 技术边界　/　从文稿到版本 -->
## 一次任务的技术结构

![一次任务的产品责任层](assets/motion-layers-clarity.svg)

### 逐层追问

**审阅界面**　这幅图是哪版？

**任务执行**　生成时使用了什么输入？

**证据与版本**　能否找到修订、资产和成品记录？

**交付时**　从成品核对海报数量及所属格式。

<!-- notes: 分层图用来说明作者如何查证一次交接。工作台、本地接口和 MCP 走同一套核心能力。生成时按修订冻结输入，成品与回执记录版本和摘要。签发仍由人负责。 -->

---

<!-- layout: studio-release -->
<!-- section: FIRST DELIVERY    /    团队试用 -->
<!-- citation: VibeNotes　/　工作台与内置模板目录　　2026 年 12 月 -->
## 把文件和授权分开

交付时确认读者能打开文件。协作结束后撤销编写链接，下一次按需签发新的权限。

### 16 / 57

![两位编辑在同一张桌上复核纸质成品](assets/edition-council.webp)

#### 给读者

交付能直接打开的文件，确认图、表和正文一致。

#### 给下一位作者

保存源稿、理由与旧版，让这次改动仍能回查。

<!-- notes: 演示在本机服务进行。拿到编写链接的人在有效期内可按范围操作。不要把链接放进导出的公开成品。 -->
