# 数据可视化

比较类别用条形，显示连续变化用折线，比较两个量的关系用散点。比例图须有明确分母。交代时间窗口、单位、来源及缺失值处理，未经测量的数据标作教学示例。检查截断坐标轴、精度、色标和重复图例。

用 describe_expression 查询 chart-line。示例声明如下，写入 component 围栏前应替换数据。

    component: chart-line
    variant: bar
    id: measured
    caption: 两次观测
    data: {labels: [A, B], values: [2, 5], unit: m, source: 教学算例}

较大数据用 source 指向项目内 JSON，文件内容为 data 对象。输出后对照源数据复核极值、单位和标签。PDF 中关注图例可读性，PPTX 中验证原生图表和工作簿内容。
