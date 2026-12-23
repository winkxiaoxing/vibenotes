# 研究论文 · 双栏与通栏

使用 style-paper 与 journal，正文双栏，标题与署名通栏，关键词窄列置左，摘要宽列置右。沿用公共衬线正文字形、细分隔线和黑白学术用色。较短稿件可将布局改为 article。特定页改为单栏时，在换页标记后使用 `<!-- layout: research-wide -->`。回到双栏用 research。方法和公式可用 paper-protocol，区间比较用 paper-interval，复算附录用 paper-replication。

常规图表在首次提及后出现。text-table 选 academic，列名包含单位，避免竖线。长数字指定 precision，解读最优值时说明方向。分图通过 text-image 的 panels 按阅读顺序给出，一栏放不下的图声明 `layout: {width: full}`。chart-line 用 scientific，黑白发布设置 monochrome。

独立公式前用 `<!-- block: {"id":"eq-main"} -->`，正文写 `[](#eq-main)`。组件的 id 规则相同。脚注用 `[^key]` 和单独的定义段。引用文献采用 numeric。跨页时不拆短表或图题，长代码允许按行分页，密集附录可通栏。不要将截图当作公式、数据表或代码。
