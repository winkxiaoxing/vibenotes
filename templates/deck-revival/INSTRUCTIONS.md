# 重印 · 粗粝拼贴

适用对象为独立杂志、版画课程和材料设计。先展示纸和油墨的关系，再解释套色、装订与时间安排。

用窄体大字和纸纹形成对比。图片尽量保留墨边，展示局部印迹时再裁切。

## 选页

- 01　REVIVALISM　·　拼贴海报封面　`folio-zine`
- 02　余墨　·　大字引言与近景　`folio-feat`
- 03　纸上的四次动作　·　不等宽试样拼版　`folio-proofs`
- 04　一条笔触留下的灰阶　·　面积图与色阶　`folio-wash`
- 05　桌上的材料　·　材料清单和打样　`folio-workshop`
- 06　三次套色　·　印样与工序对应　`folio-layers`
- 07　一本小册的页数　·　环形比例图与明细　`folio-ring`
- 08　同一道红色　·　双联大图和技术说明　`folio-compare`
- 09　七天完成一本样书　·　工序时间带与印制说明　`folio-run`
- 10　PRESS ON　·　通高印样与落款　`folio-imprint`

## 换成自己的内容

选择“使用模板”新建十页工作稿，或从样例创建副本。按整页复制、删减或调序，页间保留独占一行的三个短横线。请同步修改目录、题签、讲者备注和数据单位。

四张图版保存在本地。替换图像时保留图片语法与次序，建议使用方形或接近方形的原图。调整裁切可在 PowerPoint 的图片格式中完成。图表以数字为准，修改之后还需复核导语与图注。

演示采用对象分步出现，导出的静态预览展示最后一步。删除 motion 注释即可保留构图并关闭动效。

## 样例依据

图版为四种肌理的视觉研究。印刷遍数、纸张开数和工序为小册打样设计，不代表印厂实测。

本套项目使用为此模板生成的图像。图版文件位于 `templates/_assets/folio-revival-1.jpg`、`templates/_assets/folio-revival-2.jpg`、`templates/_assets/folio-revival-3.jpg`、`templates/_assets/folio-revival-4.jpg`。图像生成说明见 docs/PPTX_ARTWORK.md。

页面方案和编辑数据见 `scripts/foundation/folios/stories.js`。图像读数由 `scripts/foundation/folios/measure.js` 在生成样例时计算。按原图逐像素计算 Y′ = 0.2126R + 0.7152G + 0.0722B，取整后用 0–85、86–170、171–255 分为暗、中、亮三档。六档图将每档再分两份。占比保留一位小数，三档图的舍入余数计入中间调。红色像素要求 R 至少为 90，且分别大于 G、B 的 1.5 倍。替换图片后须更新表格和图表。
