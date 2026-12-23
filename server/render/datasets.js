// S01. Tabular data stays typed in DocumentModel. Components receive projections,
// never a second author-maintained copy of the source arrays.
import { z } from "zod";
import { fail } from "../core/utils.js";
export const identifier = z
  .string()
  .regex(/^[A-Za-z][\w.-]{0,79}$/)
  .refine((k) => !["constructor", "prototype", "__proto__"].includes(k));
const label = z.string().trim().min(1).max(200);
const row = z.record(
  z.string(),
  z.union([z.string().max(2000), z.number().finite(), z.boolean(), z.null()]),
);
export const Dataset = z.strictObject({
  id: identifier,
  source: label,
  asset: z.string().startsWith("assets/").max(700).optional(),
  fields: z
    .array(
      z.strictObject({
        key: identifier,
        label: label.optional(),
        unit: label.optional(),
        type: z.enum(["number", "string", "boolean"]),
      }),
    )
    .min(1)
    .max(48),
  rows: z.array(row).min(1).max(2000).optional(),
});
export const DatasetBinding = z.strictObject({
  dataset: identifier,
  fields: z.array(identifier).min(1).max(24),
});
function issue(message, detail) {
  fail("DATASET_INVALID", message, 422, {
    rule: "S01-R02",
    file: "content.md",
    suggestion: "检查数据集 ID、列名、单位、数据类型和资产引用",
    ...detail,
  });
}
function csv(text, fields, detail) {
  const rows = [];
  let cells = [],
    field = "",
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? "\n";
    if (quoted && ch === '"' && text[i + 1] === '"') {
      field += '"';
      i++;
    } else if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "," || ch === "\n")) {
      cells.push(field.trim());
      field = "";
      if (ch === "\n") {
        if (cells.length > 1 || cells[0]) rows.push(cells);
        cells = [];
        if (rows.length > 2001) issue("CSV 超过 2000 行", detail);
      }
    } else field += ch;
  }
  const header = rows.shift() || [];
  if (
    quoted ||
    header.length !== fields.length ||
    !fields.every((f) => header.includes(f.key))
  )
    issue("CSV 引号未闭合或表头不符", detail);
  return rows.map((cells, i) => {
    if (cells.length !== header.length)
      issue("CSV 行字段数不匹配", { ...detail, row: i + 2 });
    return Object.fromEntries(
      fields.map((f) => {
        const v = cells[header.indexOf(f.key)];
        return [
          f.key,
          !v
            ? null
            : f.type === "number"
              ? Number(v)
              : f.type === "boolean" && /^(true|false)$/.test(v)
                ? v === "true"
                : v,
        ];
      }),
    );
  });
}
export function readDataset(declaration, asset, line) {
  const { id, fields } = declaration;
  const detail = { line, nodeId: id, asset: declaration.asset };
  let rows = declaration.rows;
  if (!!rows === !!asset)
    issue("请在 rows 和 asset 中选择一个数据来源", detail);
  if (new Set(fields.map((f) => f.key)).size !== fields.length)
    issue("重复字段", detail);
  if (asset) {
    if (
      asset.data.length > 2 * 1024 * 1024 ||
      !["text/csv", "application/json"].includes(asset.mime)
    )
      issue("数据资产须为 2 MiB 以内的 JSON 或 CSV", detail);
    const text = asset.data.toString("utf8").replace(/^\uFEFF/, "");
    try {
      rows =
        asset.mime === "text/csv"
          ? csv(text, fields, detail)
          : JSON.parse(text);
    } catch (e) {
      if (e.code) throw e;
      issue("无法读取 JSON 数据行", detail);
    }
  }
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 2000 ||
    rows.length * fields.length > 48000
  )
    issue("数据量超出范围", detail);
  for (const [i, r] of rows.entries()) {
    if (!row.safeParse(r).success || Object.keys(r).length !== fields.length)
      issue("行结构与声明不一致", { ...detail, row: i + 1 });
    for (const f of fields)
      if (
        !Object.hasOwn(r, f.key) ||
        (r[f.key] !== null && typeof r[f.key] !== f.type)
      )
        issue("字段类型不匹配 " + f.key, {
          ...detail,
          row: i + 1,
          field: f.key,
          expected: f.type,
        });
  }
  return { ...declaration, rows };
}
export function boundData(binding, datasets, kind) {
  const dataset = datasets?.get(binding.dataset);
  if (!dataset)
    issue("未声明的数据集 " + binding.dataset, { field: "binding.dataset" });
  const { rows, fields, source, asset } = dataset;
  const selected = binding.fields.map((key) =>
    fields.find((f) => f.key === key),
  );
  if (
    selected.some((f) => !f) ||
    new Set(binding.fields).size !== selected.length
  )
    issue("字段不存在或重复", { field: "binding.fields" });
  const label = (f) => (f.label || f.key) + (f.unit ? " / " + f.unit : "");
  if (kind === "table")
    return {
      data: {
        headers: selected.map(label),
        rows: rows.map((r) => selected.map((f) => r[f.key] ?? "—")),
        source,
      },
      asset,
    };
  const [x, ...ys] = selected;
  if (
    kind !== "chart" ||
    !ys.length ||
    ys.some((f) => f.type !== "number") ||
    new Set(ys.map((f) => f.unit)).size > 1 ||
    rows.some((r) => selected.some((f) => r[f.key] === null))
  )
    issue("图表需一个标签字段及同单位、无缺失值的数值列", {
      field: "binding.fields",
    });
  return {
    data: {
      labels: rows.map((r) => String(r[x.key])),
      unit: ys[0].unit,
      source,
      series: ys.map((f) => ({
        name: f.label || f.key,
        values: rows.map((r) => r[f.key]),
      })),
    },
    asset,
  };
}
