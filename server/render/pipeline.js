import { z } from "zod";
import { config, fail } from "../core/utils.js";
import { isArticle } from "../core/contracts.js";
import { resolveDesign } from "./design.js";
import { adaptAssets } from "../core/visual-assets.js";
import { prepareDocument } from "./content.js";

export async function prepareInput(input, diagnostics = []) {
  const { note } = input;
  const design = resolveDesign(config(note.renderConfig), note.type);
  diagnostics.push(...design.diagnostics);
  if (isArticle(note) && note.renderConfig.html?.mode === "pages")
    fail(
      "DESIGN_CONFLICT",
      "增强文档采用连续阅读，请关闭 HTML 章节翻页。",
      422,
    );
  if (
    note.type === "html" &&
    design.tokens &&
    !isArticle(note) &&
    design.mode !== "creative"
  )
    fail("DESIGN_CONFLICT", "原生 HTML 仅可用隔离的 creative 模式。", 422);
  const prepared = await prepareDocument(
    {
      ...input,
      assets: await adaptAssets(input.assets ?? [], design, diagnostics),
      design,
      note: { ...note, renderConfig: design.config },
    },
    diagnostics,
  );
  return prepared;
}
export const ValidationReport = z.strictObject({
  target: z.enum(["pdf", "pptx", "html", "vnote"]),
  status: z.enum(["passed", "review", "needs_revision"]),
  issues: z.array(
    z.looseObject({
      severity: z.enum(["info", "warning", "error"]),
      code: z.string(),
      rule: z.string(),
      message: z.string(),
      page: z.number().nullable(),
      nodeId: z.string().nullable(),
      source: z.strictObject({
        file: z.string(),
        line: z.number().nullable(),
        field: z.string().optional(),
        endLine: z.number().optional(),
      }),
      actual: z.unknown(),
      suggestion: z.string(),
    }),
  ),
});
export function report(target, diagnostics, model) {
  const issues = diagnostics.map((d) => {
    const node = model?.nodes?.find((n) =>
      d.nodeId
        ? n.id === d.nodeId || n.anchor === d.nodeId
        : d.asset
          ? n.dependencies.includes(d.asset)
          : d.line && n.line <= d.line && n.endLine >= d.line,
    );
    const rule =
      d.rule ||
      (/ASSET|COMPONENT|CHART|SVG/.test(d.code)
        ? "S06-R02"
        : /LAYOUT|OVERFLOW|PAG|FOOTNOTE|TEXT_CHECK/.test(d.code)
          ? "S04-R07"
          : /SCENE|VNOTE/.test(d.code)
            ? "S07-R03"
            : /DESIGN|FONT|CONFIG/.test(d.code)
              ? "S02-R03"
              : "S01-R05");
    return {
      ...d,
      rule,
      severity: d.severity || "error",
      page: d.page ?? null,
      nodeId: d.nodeId ?? node?.id ?? null,
      source: {
        file:
          d.file ||
          (/DESIGN|CONFIG/.test(d.code) ? "render.json" : "content.md"),
        line: d.line ?? node?.line ?? null,
        ...(d.field ? { field: d.field } : {}),
        ...(node?.endLine ? { endLine: node.endLine } : {}),
      },
      actual: d.actual ?? d.message,
      suggestion:
        d.suggestion ??
        (d.severity === "info"
          ? "无需修改"
          : "依据诊断定位源字段，修正后重新校验和生成。"),
    };
  });
  return ValidationReport.parse({
    target,
    status: issues.some((d) => d.severity === "error")
      ? "needs_revision"
      : issues.some((d) => d.severity === "warning")
        ? "review"
        : "passed",
    issues,
  });
}
