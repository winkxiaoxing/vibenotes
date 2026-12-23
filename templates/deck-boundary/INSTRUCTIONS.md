# 光影边界 · 钴蓝摄影志

适用对象为摄影师、艺术院校和独立出版人。用一束光串起四个地点，先展示相片，再比较用光。

钴蓝标线与窄幅摄影交错，黑白照片之间留一幅有暖光的作品。

## 选页

- 01　BOUNDARY　·　竖幅摄影与跨栏标题　`folio-edge`
- 02　光落下的地方　·　淡入底图与四节目录　`folio-veil`
- 03　窗边那盏灯　·　一大二小组图　`folio-triptych`
- 04　两道影子重合时　·　半幅照片与短语　`folio-mono`
- 05　窗边的暗部，街上的亮部　·　全宽曲线与双注　`folio-wave`
- 06　人影在不同画幅里　·　双幅照片与规格表　`folio-crop`
- 07　墙上长出一棵树　·　错落的方形图版　`folio-offset`
- 08　哪一幅留给暗场？　·　图解分段占比　`folio-stacks`
- 09　最后一束斜光　·　双联横幅　`folio-panorama`
- 10　AFTERGLOW　·　回到光影的结束页　`folio-drift`

## 换成自己的内容

选择“使用模板”新建十页工作稿，或从样例创建副本。按整页复制、删减或调序，页间保留独占一行的三个短横线。请同步修改目录、题签、讲者备注和数据单位。

四张图版保存在本地。替换图像时保留图片语法与次序，建议使用方形或接近方形的原图。调整裁切可在 PowerPoint 的图片格式中完成。图表以数字为准，修改之后还需复核导语与图注。

演示采用对象分步出现，导出的静态预览展示最后一步。删除 motion 注释即可保留构图并关闭动效。

## 样例依据

图中影调从随附的四张图版读取。输出尺寸为摄影志的版心方案，未包含出血。

本套项目使用为此模板生成的图像。图版文件位于 `templates/_assets/folio-boundary-1.jpg`、`templates/_assets/folio-boundary-2.jpg`、`templates/_assets/folio-boundary-3.jpg`、`templates/_assets/folio-boundary-4.jpg`。图像生成说明见 docs/PPTX_ARTWORK.md。

页面方案和编辑数据见 `scripts/foundation/folios/stories.js`。图像读数由 `scripts/foundation/folios/measure.js` 在生成样例时计算。按原图逐像素计算 Y′ = 0.2126R + 0.7152G + 0.0722B，取整后用 0–85、86–170、171–255 分为暗、中、亮三档。六档图将每档再分两份。占比保留一位小数，三档图的舍入余数计入中间调。红色像素要求 R 至少为 90，且分别大于 G、B 的 1.5 倍。替换图片后须更新表格和图表。
