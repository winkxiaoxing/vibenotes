# 矢量插画

先确定主对象和坐标系，再划分图层、连接与标注。使用原生 SVG 的 viewBox、path、rect、line、circle 和 text 构图，明确尺寸。保留足够白边，为标签预留最终缩放后的空间。需要真实照片时直接引用原图。

项目写权限下可用 upload_asset 上传 .txt SVG 源码。使用 {{accent}}、{{background}}、{{text}}、{{rule}}、{{wash}}、{{muted}} 表示当前主题颜色。以最新 Note revision、context.hash 和源文件 SHA-256 调用 build_svg，再用 preview_asset 查看真实图像。出图后以返回的 reference 编写 Markdown 图片。源码有变动时用新文件名和 previousId 重建，核对并更新正文引用。科学色标使用明确的固定色。

禁止活动内容、外链、位图套壳和外部字库。记录创作方式与已知许可。矢量源码不含工作区密钥或私有提示。

## 可重建的最小插画

以下 SVG 可以用作 `projection.txt` 的完整内容。以 SVG 坐标定义几何、层级和标注。箭头的含义须在图注中说明。

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 220" width="560" height="220">
  <rect width="560" height="220" fill="{{background}}"/>
  <path d="M60 36V174H504" fill="none" stroke="{{muted}}" stroke-width="2"/>
  <path d="M410 56V174" fill="none" stroke="{{rule}}" stroke-width="2" stroke-dasharray="6 5"/>
  <path d="M60 174L410 56M387 52L410 56L395 74" fill="none" stroke="{{accent}}" stroke-width="5"/>
  <text x="424" y="62" fill="{{text}}" font-size="20">P</text>
</svg>
```

1. 上传源文件。对最终尺寸检查字号、线宽、颜色对比与画面边距。对密集图先分组标出主干，随后添加解释性标注。
2. 将 `sourceId` 设为源资产 id、`sourceHash` 设为该源的 sha256，成品文件名可用 `projection.svg`。录入已知许可。保留构建返回的版本、散列与主题。
3. 预览后用 `![向量 OP 与水平投影](assets/projection.svg)` 引用。若项目实际返回的 reference 不同，以返回值为准。
4. 主题变量在构建时展开。若原始文本与生成图均通过校验，文稿切换主题时会在出版副本中重新解析显式变量，保留原始资产、固定配色和引用。改变图形结构时重新构建并核对引用。

## 同一张图的整体与局部

一幅原图用 `text-image` 的 image 变体及顶层 source。plate 至少两幅，分图各有 source 和 caption。detail 给出百分比 region，顺序为左、上、宽、高，宽高至少 2%，不得越过原图。先确立方向、单位、基准，再用线型与标记强调同一位置。以 case-zoom 为例，纸面可重复引用同一 SVG 的两个区域。演示需要局部特写时额外提供局部图像，避免依赖只在纸面生效的裁切。

