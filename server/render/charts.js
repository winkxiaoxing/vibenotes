import {validatePlot,plotStyle} from './plot-styles.js';
import * as echarts from "echarts";
import { whitelist, fail, escape, hash } from "../core/utils.js";
import {
  lightPalette as palette,
  darkPalette,
  fixedScale,
  contrast,
} from "./standards.js";
export { palette };
const firstSeriesColor = {
  line: 2,
  area: 1,
  pie: 1,
  scatter: 5,
  boxplot: 1,
  radar: 5,
  histogram: 3,
  errorbar: 2,
};
export function chartColors(type, dark = false, accent) {
  const colors = dark ? darkPalette : palette,
    start = firstSeriesColor[type] || 0;
  const series = colors.slice(start).concat(colors.slice(0, start));
  // Keep the fixed scale of heat maps and other scientific colour encodings.
  return accent && !["heatmap", "boxplot"].includes(type)
    ? [
        accent,
        ...series.filter((c) => c.toLowerCase() !== accent.toLowerCase()),
      ]
    : series;
}
export const chartTypes = [
  "bar",
  "line",
  "pie",
  "area",
  "scatter",
  "boxplot",
  "histogram",
  "heatmap",
  "radar",
  "stacked",
  "errorbar",
  "panels",
];
export function chartSpec(c, assets = []) {
  if (c.data) {
    const a = assets.find(
      (a) => a.reference === c.data || "assets/" + a.name === c.data,
    );
    if (!a) fail("ASSET_MISSING", "图表数据资产不存在", 422, { asset: c.data });
    try {
      c = { ...JSON.parse(a.data.toString("utf8")), ...c };
      delete c.data;
    } catch {
      fail("CHART_INVALID", "图表 JSON 数据无效", 422);
    }
  }
  whitelist(c, [
    "type",
    "scale",
    "title",
    "labels",
    "values",
    "series",
    "unit",
    "source",
    "points",
    "rows",
    "xLabel",
    "yLabel","preset","monochrome","precision","focus","annotation","interval","intervalLabel","note",
  ]);
  validatePlot(c);
  if (
    c.type === undefined &&
    Array.isArray(c.labels) &&
    Array.isArray(c.values) &&
    c.series === undefined
  )
    c = { ...c, type: "bar" };
  if (
    c.scale !== undefined &&
    (c.type !== "heatmap" ||
      !["fixed", "sequential", "diverging"].includes(c.scale))
  )
    fail("CHART_INVALID", "热力图色标应为 fixed、sequential 或 diverging", 422);
  if (!chartTypes.includes(c.type))
    fail("CHART_INVALID", "不支持的图表类型", 422);
  for (const key of ["unit", "source", "xLabel", "yLabel"])
    if (
      c[key] !== undefined &&
      (typeof c[key] !== "string" || c[key].length > 1000)
    )
      fail("CHART_INVALID", key + " 必须为不超过 1000 字符的文字", 422);
  const finite = (x) => typeof x === "number" && Number.isFinite(x),
    array = (x, max = 60) =>
      Array.isArray(x) && x.length > 0 && x.length <= max;
  if (
    c.title !== undefined &&
    (typeof c.title !== "string" || c.title.length > 200)
  )
    fail("CHART_INVALID", "图表标题过长", 422);
  if (c.type === "scatter") {
    if (
      !array(c.points, 2000) ||
      c.points.some(
        (p) => !Array.isArray(p) || p.length !== 2 || !p.every(finite),
      )
    )
      fail("CHART_INVALID", "散点必须为有限数字的二维坐标", 422);
    return c;
  }
  if (
    !array(c.labels) ||
    c.labels.some((x) => typeof x !== "string" || x.length > 80)
  )
    fail("CHART_INVALID", "分类标签须为 1～60 项文字", 422);
  if (c.type === "heatmap") {
    if (
      !array(c.rows) ||
      c.rows.some((row) => typeof row !== "string" || row.length > 80) ||
      !array(c.values) ||
      c.values.length !== c.rows.length ||
      c.values.some(
        (r) =>
          !Array.isArray(r) || r.length !== c.labels.length || !r.every(finite),
      )
    )
      fail("CHART_INVALID", "热力图矩阵尺寸或数值无效", 422);
    return c;
  }
  if (["boxplot", "errorbar"].includes(c.type)) {
    const count = c.type === "boxplot" ? 5 : 3;
    if (
      !array(c.values) ||
      c.values.length !== c.labels.length ||
      c.values.some(
        (r) =>
          !Array.isArray(r) ||
          r.length !== count ||
          !r.every(finite) ||
          (c.type === "boxplot"
            ? r.some((v, i) => i > 0 && v < r[i - 1])
            : r[1] > r[0] || r[0] > r[2]),
      )
    )
      fail("CHART_INVALID", "区间数据必须有序且维度正确", 422);
    return c;
  }
  if (c.values && c.series)
    fail("CHART_INVALID", "values 和 series 不能同时指定", 422);
  const series = c.series || [{ name: c.title || "数值", values: c.values }];
  if (
    !array(series, 8) ||
    series.some(
      (s) =>
        !s ||
        typeof s !== "object" ||
        (s.name !== undefined &&
          (typeof s.name !== "string" || s.name.length > 80)) ||
        !array(s.values) ||
        s.values.length !== c.labels.length ||
        !s.values.every(finite),
    )
  )
    fail("CHART_INVALID", "系列数据长度不匹配或包含无效数字", 422);
  if (
    c.type === "pie" &&
    (series.length !== 1 ||
      series[0].values.some((v) => v < 0) ||
      series[0].values.reduce((a, b) => a + b, 0) <= 0)
  )
    fail("CHART_INVALID", "饼图必须为一组非负数据，总和大于零", 422);
  return c;
}
export function chartOption(c,dark=false,accent,tokens,narrow=false) {
  return plotStyle(baseOption(c,dark,accent,tokens),c,tokens,narrow);
}
function baseOption(c, dark = false, accent, tokens) {
  const v = tokens?.semantic || {},
    p = tokens?.color;
  const colors = p?.data ?? chartColors(c.type, dark, accent),
    ink = p?.text ?? (dark ? "#e3eff7" : "#243b51"),
    muted = p?.muted ?? (dark ? "#b6cbdc" : "#536b81"),
    rule = p?.rule ?? (dark ? "#36536b" : "#dce6eb"),
    px = v["paper.size"] ? 96 / 72 : 1,
    fontSize = (v["chart.label.size"] ?? 12) * px;
  const ss = c.series || [{ name: c.title || "数值", values: c.values }],
    base = {
      animation: false,
      color: colors,
      backgroundColor: "transparent",
      textStyle: {
        fontFamily: "Noto Sans CJK SC, sans-serif",
        fontSize,
        color: ink,
      },
      tooltip: { trigger: "axis" },
      legend: {
        show:
          v["chart.legend"] === "always" ||
          (v["chart.legend"] !== "none" &&
            (!v["chart.legend"] || ss.length > 1)),
        top: 0,
        textStyle: { color: muted, fontSize },
      },
      grid: { left: 60, right: 24, top: 40, bottom: 45, containLabel: true },
      xAxis: {
        type: "category",
        data: c.labels,
        axisLabel: { color: muted, fontSize },
        axisLine: { lineStyle: { color: v["chart.axis.line"] ?? rule } },
        name: c.xLabel || "",
      },
      yAxis: {
        type: "value",
        name: c.unit || "",
        axisLabel: { color: muted, fontSize },
        splitLine: {
          show: v["chart.grid"] ?? true,
          lineStyle: { color: rule },
        },
      },
    };
  if (c.type === "pie")
    return {
      ...base,
      xAxis: undefined,
      yAxis: undefined,
      tooltip: { trigger: "item" },
      legend: {
        show: v["chart.legend"] !== "none",
        orient: "vertical",
        right: 10,
        top: "center",
        textStyle: { color: ink },
      },
      series: [
        {
          type: "pie",
          radius: ["42%", "70%"],
          center: ["36%", "50%"],
          label: { color: ink, formatter: "{b}: {d}%" },
          data: c.labels.map((name, i) => ({ name, value: ss[0].values[i] })),
        },
      ],
    };
  if (c.type === "radar")
    return {
      ...base,
      xAxis: undefined,
      yAxis: undefined,
      radar: {
        indicator: c.labels.map((name) => ({
          name,
          max: Math.max(100, ...ss.flatMap((s) => s.values)),
        })),
        axisName: { color: ink },
        splitArea: { show: false },
      },
      series: [
        {
          type: "radar",
          data: ss.map((s) => ({ name: s.name, value: s.values })),
          areaStyle: { opacity: 0.15 },
        },
      ],
    };
  if (c.type === "scatter")
    return {
      ...base,
      xAxis: { ...base.xAxis, type: "value", data: undefined },
      series: [{ type: "scatter", data: c.points, symbolSize: 9 }],
    };
  if (c.type === "heatmap") {
    const vs = c.values.flat(),
      min = Math.min(...vs),
      max = Math.max(...vs);
    // No declared scale means the measurement colors are fixed, including
    // on dark paper. Only explicit sequential/diverging encodings are themed.
    const scale = v["data.palette." + c.scale] ?? fixedScale;
    const data = c.values.flatMap((row, y) =>
      row.map((value, x) => {
        const index = Math.round(
          ((value - min) / (max - min || 1)) * (scale.length - 1),
        );
        const color =
          contrast("#ffffff", scale[index]) > contrast("#111111", scale[index])
            ? "#ffffff"
            : "#111111";
        return { value: [x, y, value], label: { color } };
      }),
    );
    return {
      ...base,
      yAxis: {
        type: "category",
        data: c.rows,
        axisLabel: { color: muted, fontSize },
      },
      visualMap: {
        min,
        max,
        show: false,
        inRange: {
          color: scale,
        },
      },
      series: [{ type: "heatmap", data, label: { show: true, color: ink } }],
    };
  }
  if (c.type === "boxplot")
    return {
      ...base,
      series: [
        {
          type: "boxplot",
          data: c.values,
          itemStyle: {
            color: dark ? "#284b64" : "#dfedf0",
            borderColor: colors[0],
          },
        },
      ],
    };
  if (c.type === "errorbar")
    return {
      ...base,
      series: [
        {
          type: "custom",
          renderItem: (params, api) => {
            const x = api.value(0),
              low = api.coord([x, api.value(1)]),
              mid = api.coord([x, api.value(2)]),
              high = api.coord([x, api.value(3)]);
            return {
              type: "group",
              children: [
                {
                  type: "line",
                  shape: { x1: low[0], y1: low[1], x2: high[0], y2: high[1] },
                  style: { stroke: colors[1], lineWidth: 2 },
                },
                ...[low, high].map((p) => ({
                  type: "line",
                  shape: { x1: p[0] - 8, y1: p[1], x2: p[0] + 8, y2: p[1] },
                  style: { stroke: colors[1], lineWidth: 2 },
                })),
                {
                  type: "circle",
                  shape: { cx: mid[0], cy: mid[1], r: 4 },
                  style: { fill: colors[0] },
                },
              ],
            };
          },
          data: c.values.map((r, i) => [i, r[1], r[0], r[2]]),
        },
      ],
    };
  return {
    ...base,
    series: ss.map((s) => ({
      name: s.name,
      type: ["line", "area"].includes(c.type) ? "line" : "bar",
      data: s.values,
      stack: c.type === "stacked" ? "total" : undefined,
      areaStyle: c.type === "area" ? { opacity: 0.2 } : undefined,
      barMaxWidth: 42,
      symbolSize: 7,
      showSymbol:
        v["chart.marker"] === "always" ||
        (v["chart.marker"] !== "none" && c.labels.length <= 24),
      lineStyle: { width: (v["chart.series.stroke"] ?? 2.5) * px },
      label: {
        show: c.labels.length <= 8 && (!tokens || ss.length === 1),
        position: "top",
        color: ink,
        fontSize,
      },
      labelLayout: { hideOverlap: true },
    })),
  };
}
const svgCache = new Map();
export function chartSVG(c, dark = false, accent, shape = "standard", tokens) {
  const narrow = shape === "mobile",
    compact =
      shape === "journal" &&
      ["line", "area", "bar", "stacked", "histogram"].includes(c.type);
  const key = hash(JSON.stringify({ c, dark, accent, shape, tokens }));
  if (svgCache.has(key)) return svgCache.get(key);
  const chart = echarts.init(null, null, {
    renderer: "svg",
    ssr: true,
    width: narrow ? 330 : 560,
    height: c.type==="panels" ? (narrow ? 173*c.series.length : 205*Math.ceil(c.series.length/2)) : narrow ? 244 : compact ? 198 : 228,
  });
  try {
    const option = chartOption(c, dark, accent, tokens,narrow);
    if (narrow && option.grid && !Array.isArray(option.grid))
      Object.assign(option.grid, { left: 24, right: 20, bottom: 34 });
    // Keep the plot and labels at full scale. A journal chart spans both
    // columns, so remove unused canvas below the x-axis in short series.
    if (compact && !c.preset && option.grid && !Array.isArray(option.grid))
      option.grid.bottom = c.xLabel ? 29 : 15;
    chart.setOption(option);
    const svg = chart.renderToSVGString();
    svgCache.set(key, svg);
    if (svgCache.size > 96) svgCache.delete(svgCache.keys().next().value);
    return svg;
  } finally {
    chart.dispose();
  }
}
export const chartFigure = (c, svg) =>
  `<figure class="m-chart"><figcaption><strong>${escape(c.title || "数据图表")}</strong><span>单位 ${escape(c.unit || "未标明")}</span></figcaption>${svg}${[c.interval?.label,c.intervalLabel,c.note].filter(Boolean).map(msg=>'<small class="vn-chart-note">'+escape(msg)+'</small>').join("")}<small class="m-source">来源：${escape(c.source || "未提供来源")}</small></figure>`;
