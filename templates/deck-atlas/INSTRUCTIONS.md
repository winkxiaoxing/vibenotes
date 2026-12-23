# 绛月图谱 · 红黑版画

适用对象为插画师、平面设计师和策展人。把每一幅小图当作一件标本，从图版和颜色两条线索展开。

圆拱图窗内保留主体，赭红和黑墨贯穿图版。浅底纸纹和深底反白交替。

## 选页

- 01　PORTFOLIO　·　交错拱窗封面　`folio-arches`
- 02　四件夜行标本　·　夜色拱窗目录　`folio-catalogue`
- 03　从菌褶到鹤羽　·　双拱图版与批注　`folio-botany`
- 04　朱红占了多少？　·　环图与细部对照　`folio-iris`
- 05　图版检索　·　图鉴检索表　`folio-atlas`
- 06　两种月色　·　正反构图对照　`folio-twin`
- 07　两幅图的明暗轮廓　·　多轴轮廓与图例　`folio-radial`
- 08　三次打样　·　横线明细表　`folio-ledger`
- 09　月下行舟　·　弧顶中心图与三注　`folio-orbit`
- 10　MOONRISE　·　镜像拱窗尾页　`folio-aside`

## 换成自己的内容

选择“使用模板”新建十页工作稿，或从样例创建副本。按整页复制、删减或调序，页间保留独占一行的三个短横线。请同步修改目录、题签、讲者备注和数据单位。

四张图版保存在本地。替换图像时保留图片语法与次序，建议使用方形或接近方形的原图。调整裁切可在 PowerPoint 的图片格式中完成。图表以数字为准，修改之后还需复核导语与图注。

演示采用对象分步出现，导出的静态预览展示最后一步。删除 motion 注释即可保留构图并关闭动效。

## 样例依据

图鉴中的影调和色彩均从本套图像读取。装帧和套印次序属于本册的制版提案。

本套项目使用为此模板生成的图像。图版文件位于 `templates/_assets/folio-atlas-1.jpg`、`templates/_assets/folio-atlas-2.jpg`、`templates/_assets/folio-atlas-3.jpg`、`templates/_assets/folio-atlas-4.jpg`。图像生成说明见 docs/PPTX_ARTWORK.md。

页面方案和编辑数据见 `scripts/foundation/folios/stories.js`。图像读数由 `scripts/foundation/folios/measure.js` 在生成样例时计算。按原图逐像素计算 Y′ = 0.2126R + 0.7152G + 0.0722B，取整后用 0–85、86–170、171–255 分为暗、中、亮三档。六档图将每档再分两份。占比保留一位小数，三档图的舍入余数计入中间调。红色像素要求 R 至少为 90，且分别大于 G、B 的 1.5 倍。替换图片后须更新表格和图表。
