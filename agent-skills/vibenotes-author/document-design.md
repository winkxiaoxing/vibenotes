# 文档设计

从 design_resolve 获取有效主题、布局和强制约束。按阅读顺序组织内容，每节先给读者问题与结论，再给证据及适用边界。用一个主标题和连续的标题层级。长标题优先用 shortTitle 简化页眉。

说明插图的阅读顺序和单位，在正文中通过 [](#位置标识) 引用。图注解释图中的变化。大表先按列组或时间窗口拆分，保留共同标识、精度和单位。局部通栏仅对需要额外宽度的组件使用 layout.width=full。保留自然分页，出现大段空白时复核上一节末尾及下一图的高度。

主题和纸面以有效契约为准。用 design_properties 按 target 和 mode 查询属性，Markdown 阅读文稿按 vnote 查询。design_resolve 的 design.tokens.semantic 是生效值，design.sources 给出来源，layout 是实际物理尺寸和安全区。

design_patch 默认预检。传 projectId、noteId、expectedRevision、expectedContext，另传 set，例如 `{"layout.id":"journal","numbering.headings":true}`。用 reset 属性名数组或 "all" 恢复。限定在用户授权的任务和当前设计模式内，canWriteDesign 为真时可加 save:true 保存。不可修改设计模式或人工指导。保存后核对最新版本、生成并检查 report.issues 与实际页图。

## 在成品上决定密度

先读取模板的场景、边界、starter、FORMAT 和目标媒介。T01–T08 是分类编号，实际模板 ID 依次为 record、tech、tpl-whitepaper、style-paper、slides、style-brief、style-monograph、lab。产品演示选 style-clarity，可编程图文选 atlas。

先用实际成品核对正文末端、图后解释、整页阅读顺序和页间转折。过早结束的页可将下一节的必要定义、参数、反例、核对读数前移。图面过小时优先放大有效区域，图中标注可移到相邻图注。移除不必要的硬分页，再调段距、栏宽或图文比例。保留清楚的栏间和页边空间，不以填满率作为单独通过标准。

对于带组件的文稿，以 component 围栏包住完整声明。用 `describe_expression` 查结构变体、预设及边界。`C01` 等编号只用于发现能力。`variant` 决定内容如何组织，`preset` 决定该结构在当前主题上的表现。可用原创 SVG 或受控图层表达模板未覆盖的结构。

