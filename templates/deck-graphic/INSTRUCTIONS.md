# 暗格 · 黑白分镜

适用对象为漫画作者、故事板设计和导演提案。用四个镜头讲完一个小故事，再把时长、明暗与声音分开看。

漫画分镜以黑边和留白区分时间。酒红色用在动作转折、索引和重点读数。

## 选页

- 01　NOIR　·　首字母扉页　`folio-monogram`
- 02　闭馆后　·　连续分镜　`folio-story`
- 03　从大厅到长廊　·　画框内外的叙述　`folio-border`
- 04　镜头清单　·　分镜条与镜头表　`folio-strip`
- 05　脚步消失的时刻　·　分段时间带　`folio-chronicle`
- 06　信封被打开以前　·　局部切片与合幅　`folio-cuts`
- 07　信封是最亮的一格　·　方形参照与折线　`folio-signal`
- 08　把响声放在哪一格？　·　分组对读矩阵　`folio-table`
- 09　门里，门外　·　留白与旁白　`folio-pair`
- 10　FIN.　·　漫画尾声　`folio-colophon`

## 换成自己的内容

选择“使用模板”新建十页工作稿，或从样例创建副本。按整页复制、删减或调序，页间保留独占一行的三个短横线。请同步修改目录、题签、讲者备注和数据单位。

四张图版保存在本地。替换图像时保留图片语法与次序，建议使用方形或接近方形的原图。调整裁切可在 PowerPoint 的图片格式中完成。图表以数字为准，修改之后还需复核导语与图注。

演示采用对象分步出现，导出的静态预览展示最后一步。删除 motion 注释即可保留构图并关闭动效。

## 样例依据

镜头时长与动作矩阵采用本故事板的剪辑设定。亮度从对应分镜原图取样。

本套项目使用为此模板生成的图像。图版文件位于 `templates/_assets/folio-graphic-1.jpg`、`templates/_assets/folio-graphic-2.jpg`、`templates/_assets/folio-graphic-3.jpg`、`templates/_assets/folio-graphic-4.jpg`。图像生成说明见 docs/PPTX_ARTWORK.md。

页面方案和编辑数据见 `scripts/foundation/folios/stories.js`。图像读数由 `scripts/foundation/folios/measure.js` 在生成样例时计算。按原图逐像素计算 Y′ = 0.2126R + 0.7152G + 0.0722B，取整后用 0–85、86–170、171–255 分为暗、中、亮三档。六档图将每档再分两份。占比保留一位小数，三档图的舍入余数计入中间调。红色像素要求 R 至少为 90，且分别大于 G、B 的 1.5 倍。替换图片后须更新表格和图表。
