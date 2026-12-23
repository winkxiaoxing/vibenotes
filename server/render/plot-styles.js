import { z } from "zod";
import { fail } from "../core/utils.js";
import { mix } from "./theme.js";
const label = z.string().trim().min(1).max(160),
  index = z.number().int().min(1).max(8);
const values = z.array(z.number().finite()).min(1).max(60);
export const chartFields = {
  monochrome: z.boolean().optional(),
  precision: z.number().int().min(0).max(6).optional(),
  focus: index.optional(),
  annotation: z
    .strictObject({
      series: index,
      point: z.number().int().min(1).max(60),
      text: label.max(40),
    })
    .optional(),
  interval: z
    .strictObject({ series: index, lower: values, upper: values, label })
    .optional(),
  intervalLabel: label.optional(),
  note: label.optional(),
};
const opts = z.object({
  ...chartFields,
  preset: z.enum(["scientific", "analytical", "editorial"]).optional(),
});
export function validatePlot(c) {
  const parsed = opts.safeParse(c);
  const bad = (message, field) =>
    fail("CHART_INVALID", message, 422, { field });
  if (!parsed.success)
    bad("图表参数无效", parsed.error.issues[0].path.join("."));
  const lines = ["line", "area"],
    ordinary = [...lines, "bar", "stacked", "histogram"];
  const series = Array.isArray(c.series) ? c.series : [{ values: c.values }];
  if (c.interval) {
    const { upper, lower, series: n } = c.interval,
      main = series[n - 1]?.values;
    if (
      !lines.includes(c.type) ||
      !Array.isArray(main) ||
      main.length !== upper.length ||
      main.length !== lower.length ||
      main.some((v, i) => !(lower[i] <= v && v <= upper[i]))
    )
      bad("区间带需逐点包含折线或面积图的中心值，并与系列等长", "interval");
  }
  if (c.focus && (!ordinary.includes(c.type) || !series[c.focus - 1]))
    bad("焦点需指向有效分类系列", "focus");
  if (
    c.annotation &&
    (!ordinary.includes(c.type) ||
      c.annotation.point > (c.labels?.length ?? 0) ||
      !series[c.annotation.series - 1])
  )
    bad("标记只能指向有效的系列和数据点", "annotation");
  if (
    c.type === "panels" &&
    (!Array.isArray(c.series) || c.series.length < 2 || c.series.length > 4)
  )
    bad("多图比较需要两至四个同单位系列", "series");
  if (
    c.type === "histogram" &&
    series.some((s) => s?.values?.some?.((v) => v < 0))
  )
    bad("直方图频数不能是负数", "values");
  if (c.type === "heatmap" && c.monochrome && (!c.scale || c.scale === "fixed"))
    bad("不能以单色覆盖固定的科学色标", "monochrome");
  if (c.type === "band") bad("请在折线或面积图内指定 interval", "type");
}
const symbols = [
  "circle",
  "rect",
  "triangle",
  "diamond",
  "roundRect",
  "pin",
  "arrow",
  "emptyCircle",
];
const lines = [
  "solid",
  "dashed",
  "dotted",
  [8, 3, 2, 3],
  [12, 4],
  [2, 5],
  [4, 2, 2, 2],
  [10, 3, 3, 3],
];
export function plotStyle(option, c, tokens, narrow) {
  const v = tokens?.semantic || {},
    p = tokens?.color || {};
  const ink = option.textStyle.color,
    muted = p.muted || ink,
    paper = p.background || "#ffffff",
    colors = option.color;
  const scientific = c.preset === "scientific",
    editorial = c.preset === "editorial",
    analytical = c.preset === "analytical";
  const font = option.textStyle.fontSize;
  const fmt = (x) =>
    c.precision === undefined ? String(x) : Number(x).toFixed(c.precision);
  const getColor = (i, n) =>
    c.monochrome
      ? mix(ink, paper, 1 - (i * 0.58) / Math.max(1, n - 1))
      : analytical && i !== (c.focus ?? 1) - 1
        ? mix(colors[i % colors.length], paper, 0.62)
        : colors[i % colors.length];
  const n = c.series?.length || 1;
  if (c.monochrome)
    option.color = Array.from(
      { length: Math.max(n, c.labels?.length || 0, 2) },
      (_, i) => i,
    ).map((i, _, a) => getColor(i, a.length));
  if (option.yAxis?.type === "value") {
    option.yAxis.name = c.yLabel || (!c.preset ? c.unit || "" : "");
    option.yAxis.nameTextStyle = {
      color: muted,
      fontSize: font,
      align: "left",
      width: narrow ? 250 : 440,
      overflow: "break",
    };
    if (c.precision !== undefined) option.yAxis.axisLabel.formatter = fmt;
    option.yAxis.axisLabel.hideOverlap = true;
  }
  if (option.xAxis) {
    Object.assign(option.xAxis, {
      nameLocation: "middle",
      nameGap: 26,
      nameTextStyle: { color: muted, fontSize: font },
    });
    option.xAxis.axisLabel.hideOverlap = true;
  }
  if (c.type === "panels") {
    const values = c.series.flatMap((s) => s.values);
    const min = Math.min(0, ...values),
      max = Math.max(0, ...values),
      range = max - min || 1;
    const base = 10 ** Math.floor(Math.log10(range / 4));
    const step = base * [1, 2, 2.5, 5, 10].find((w) => w * base >= range / 4);
    const extent = {
      min: Math.floor(min / step) * step,
      max: Math.ceil(max / step) * step || step,
      interval: step,
    };
    const grid = [],
      xAxis = [],
      yAxis = [],
      series = [],
      title = [];
    const cols = narrow ? 1 : 2,
      rows = Math.ceil(n / cols);
    for (const [i, line] of c.series.entries()) {
      const x = i % cols,
        y = Math.floor(i / cols),
        rowH = 100 / rows,
        colW = 100 / cols;
      grid.push({
        left: x * colW + 1 + "%",
        width: colW - 4 + "%",
        top: y * rowH + 0.21 * rowH + "%",
        height: rowH * 0.72 + "%",
        containLabel: true,
      });
      xAxis.push({
        ...option.xAxis,
        gridIndex: i,
        name: "",
        boundaryGap: false,
        axisLabel: {
          ...option.xAxis.axisLabel,
          interval: "auto",
          hideOverlap: true,
        },
      });
      yAxis.push({
        ...option.yAxis,
        ...extent,
        gridIndex: i,
        name: "",
        splitNumber: 3,
      });
      title.push({
        left: x * colW + 1 + "%",
        top: y * rowH + "%",
        text: "(" + String.fromCharCode(i + 97) + ") " + line.name,
        textStyle: {
          color: ink,
          fontSize: font,
          fontWeight: 600,
          overflow: "truncate",
          width: narrow ? 290 : 260,
        },
      });
      series.push({
        type: "line",
        name: line.name,
        data: line.values,
        xAxisIndex: i,
        yAxisIndex: i,
        symbol: symbols[i],
        showSymbol: line.values.length < 17,
        symbolSize: 6,
        lineStyle: { width: 2.1, type: scientific ? lines[i] : "solid" },
        color: getColor(i, n),
      });
    }
    return {
      ...option,
      grid,
      xAxis,
      yAxis,
      series,
      title,
      legend: { show: false },
    };
  }
  if (
    !c.preset &&
    !c.monochrome &&
    !c.interval &&
    !c.annotation &&
    c.precision === undefined
  )
    return option;
  if (c.type === "heatmap") {
    if (c.monochrome) option.visualMap.inRange.color = [paper, ink];
    if (c.precision !== undefined)
      option.series[0].label.formatter = (x) => fmt(x.value[2]);
    return option;
  }
  if (["scatter", "errorbar", "boxplot", "pie", "radar"].includes(c.type))
    return option;
  const isLine = ["line", "area"].includes(c.type),
    direct =
      editorial &&
      isLine &&
      n > 1 &&
      !narrow &&
      n <= 4 &&
      v["chart.legend"] !== "always" &&
      c.series.every((s) => s.name?.length <= 9);
  Object.assign(option.grid, {
    left: narrow ? 12 : 16,
    right: direct
      ? Math.min(
          148,
          Math.max(...c.series.map((s) => s.name.length)) * font + 28,
        )
      : narrow
        ? 16
        : 26,
    top: c.annotation ? 52 : option.legend.show && !direct ? 36 : 22,
    bottom: c.xLabel ? 36 : 14,
  });
  if (c.yLabel) option.grid.top += 14;
  if (direct) option.legend.show = false;
  if (isLine) option.xAxis.boundaryGap = false;
  if (editorial) option.yAxis.splitNumber = 3;
  if (scientific) option.yAxis.splitLine.lineStyle.type = "dashed";
  for (const [i, s] of option.series.entries()) {
    const color = getColor(i, n),
      focus = analytical && i === (c.focus ?? 1) - 1;
    s.itemStyle = { color, borderWidth: 0 };
    if (s.type === "line") {
      s.symbol = scientific || c.monochrome ? symbols[i] : "circle";
      s.lineStyle = {
        ...s.lineStyle,
        type: scientific || c.monochrome ? lines[i] : "solid",
        color,
        width: (s.lineStyle.width || 2) * (focus ? 1.28 : 1),
      };
      if (direct) {
        s.endLabel = {
          show: true,
          formatter: s.name,
          color,
          fontSize: font,
          fontWeight: 500,
          distance: 9,
        };
        s.labelLayout = { moveOverlap: "shiftY" };
      }
      if (editorial) s.showSymbol = false;
    }
    if (c.type === "histogram")
      Object.assign(s, { barCategoryGap: "1%", barMaxWidth: undefined });
    if (c.monochrome && s.type === "bar" && i > 0)
      s.itemStyle.decal = {
        symbol: "rect",
        dashArrayX: [1, 0],
        dashArrayY: [1, 3 + i],
        rotation: i % 2 ? 0.73 : -0.73,
        color: paper,
      };
    const show =
      c.type !== "stacked" &&
      ((n === 1 && c.labels.length <= 8) || (focus && c.labels.length <= 7));
    s.label = {
      ...s.label,
      show: show && !scientific && !c.annotation,
      fontSize: font,
      color: ink,
      formatter: (a) => fmt(a.value),
    };
    if (c.annotation?.series === i + 1) {
      const index = c.annotation.point - 1;
      if (s.type === "bar") {
        const inside =
          c.annotation.text.length <= 7 &&
          s.data[index] > 0 &&
          s.data[index] >
            0.28 * Math.max(...option.series.flatMap((serie) => serie.data));
        s.label = {
          show: true,
          position: inside ? "insideTop" : "top",
          ...(inside
            ? {}
            : { color: ink, backgroundColor: paper, padding: [2, 3] }),
          fontSize: font,
          formatter: (p) => (p.dataIndex === index ? c.annotation.text : ""),
        };
        continue;
      }
      s.markPoint = {
        symbol: "circle",
        symbolSize: 9,
        itemStyle: { color },
        label: {
          show: true,
          position: "top",
          formatter: () => c.annotation.text,
          color: ink,
          fontSize: font,
          align:
            index === 0
              ? "left"
              : index === c.labels.length - 1
                ? "right"
                : "center",
          backgroundColor: paper,
          padding: [2, 4],
        },
        data: [{ coord: [index, s.data[index]] }],
      };
    }
  }
  if (c.interval) {
    const { lower, upper, series } = c.interval,
      color = getColor(series - 1, n);
    // An explicit polygon works across zero. Stacked area baselines do not.
    option.series.unshift({
      type: "custom",
      silent: true,
      z: 1,
      encode: { x: 0, y: [1, 2] },
      data: lower.map((y, i) => [i, y, upper[i]]),
      renderItem(params, api) {
        if (params.dataIndex) return;
        const path = lower
          .map((y, i) => api.coord([i, y]))
          .concat(upper.map((y, i) => api.coord([i, y])).reverse());
        return {
          type: "polygon",
          shape: { points: path },
          style: { fill: color, opacity: 0.16 },
        };
      },
    });
  }
  return option;
}
