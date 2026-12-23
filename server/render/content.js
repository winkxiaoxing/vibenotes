import { Dataset, readDataset, DatasetBinding } from "./datasets.js";
import {
  backMatter,
  expandCitations,
  roleOf,
  blockHint,
  citation,
  explanation,
  readHint,
} from "./structure.js";
import { bindings, reading, renderBindings } from "./bindings.js";
// S01. Parse the frozen source before any renderer-specific lowering. Source
// coordinates always refer to the saved Markdown, including the front matter.
import { parseDocument } from "yaml";
import { z } from "zod";
import katex from "katex";
import { fail, hash } from "../core/utils.js";
import { md, splitPages, hint, layouts } from "./markdown.js";
import { literal, resolveExpression, slideSource } from "./expressions.js";
import { chartSpec } from "./charts.js";
import { motionSpec } from "../../shared/motion-spec.js";
import { tableSpec } from "./tables.js";
export { componentManifests } from "./expressions.js";

const name = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^\x00-\x1f]+$/);
export const DocumentDeclaration = z.strictObject({
  subtitle: name.optional(),
  abstract: z.string().trim().min(1).max(8000).optional(),
  language: z
    .string()
    .regex(/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/)
    .optional(),
  provenance: z.string().max(2000).optional(),
  authors: z.array(name).min(1).max(48).optional(),
  datasets: z.array(Dataset).max(32).optional(),
  references: z.array(citation).max(256).optional(),
  endnotes: z.array(explanation).max(256).optional(),
  terms: z.array(explanation).max(256).optional(),
  title: name.optional(),
  shortTitle: name.optional(),
  date: name.optional(),
  author: z.union([name, z.array(name).max(48)]).optional(),
  keywords: z.array(name).max(48).optional(),
  version: z.union([name, z.number()]).optional(),
});
const line = z.number().int().positive();
export const DocumentModel = z.strictObject({
  version: z.literal("2.0.0"),
  metadata: DocumentDeclaration,
  datasets: z.array(Dataset),
  resources: z.array(
    z.object({
      reference: z.string(),
      mime: z.string(),
      sha256: z.string(),
      origin: z.string(),
      source: z.string().optional(),
      dependencies: z.array(z.string()),
    }),
  ),
  groups: z.array(
    z.object({
      id: z.string(),
      line,
      endLine: line,
      layout: blockHint,
      nodes: z.array(z.string()),
    }),
  ),
  bindings: z.array(z.object({ id: z.string(), field: z.string(), line })),
  assets: z.array(z.string()),
  references: z.array(
    z.object({
      target: z.string(),
      line,
      nodeId: z.string().optional(),
      targetId: z.string().optional(),
    }),
  ),
  pages: z.array(
    z.object({
      number: line,
      line,
      layout: z.string(),
      title: z.string(),
      content: z.array(z.string()),
      visuals: z.array(z.string()),
      role: z.string(),
    }),
  ),
  nodes: z.array(
    z.object({
      id: z.string().min(1),
      kind: z.string(),
      file: z.literal("content.md"),
      line,
      endLine: line,
      page: line,
      parent: z.string().optional(),
      level: line.optional(),
      title: z.string().optional(),
      caption: z.string().optional(),
      component: z.string().optional(),
      variant: z.string().optional(),
      preset: z.string().optional(),
      dependencies: z.array(z.string()),
      anchor: z.string().optional(),
      number: line.optional(),
      sectionNumber: z.string().optional(),
      role: z.string().optional(),
      text: z.string().optional(),
      layout: blockHint.optional(),
      group: z.string().optional(),
      alt: z.string().optional(),
      language: z.string().optional(),
      source: z.string().optional(),
      notes: z.string().optional(),
      unit: z.string().optional(),
      binding: DatasetBinding.optional(),
      formula: z.string().optional(),
      equationGroup: z.boolean().optional(),
      header: z.array(z.string()).optional(),
      rows: z.array(z.array(z.string())).optional(),
      list: z
        .object({ kind: z.string(), depth: line, start: z.number().int() })
        .optional(),
      inline: z
        .array(
          z.object({
            kind: z.string(),
            text: z.string().optional(),
            target: z.string().optional(),
            line,
          }),
        )
        .optional(),
    }),
  ),
});
function location(line, rule = "S01-R05") {
  return { rule, file: "content.md", line };
}
function yaml(text, line, rule) {
  const invalid = (message, offset = 0) =>
    fail("YAML_INVALID", message, 422, location(line + offset, rule));
  if (text.length > 65536)
    invalid("单个 YAML 声明超过 64 KiB，请引用 JSON 数据资产");
  try {
    const doc = parseDocument(text, {
      schema: "core",
      strict: true,
      uniqueKeys: true,
      merge: false,
      stringKeys: true,
    });
    const error = doc.errors[0] || doc.warnings[0];
    if (error)
      invalid(
        error.message.split("\n")[0],
        (error.linePos?.[0]?.line || 1) - 1,
      );
    return doc.toJS({ maxAliasCount: 0 });
  } catch (e) {
    if (e.code === "YAML_INVALID") throw e;
    invalid("无法解析 YAML，请检查层级。请勿使用别名或自定义标签");
  }
}
function frontMatter(lines, diagnostics) {
  if (
    !/^---\s*$/.test(lines[0]) ||
    !/^\s*[a-zA-Z][\w-]*:/.test(
      lines.slice(1, 50).find((l) => l.trim() && !l.startsWith("#")) || "",
    )
  )
    return {};
  const end = lines.findIndex((l, i) => i > 0 && /^(?:---|\.\.\.)\s*$/.test(l));
  if (end < 0) fail("YAML_INVALID", "文档元数据没有结束标记", 422, location(1));
  const result = DocumentDeclaration.safeParse(
    yaml(lines.slice(1, end).join("\n"), 2, "S01-R01"),
  );
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path[0] ?? issue.keys?.[0];
    const at = lines.findIndex((l) => l.startsWith(field + ":"));
    fail("METADATA_INVALID", (field || "元数据") + " · " + issue.message, 422, {
      ...location(at < 0 ? 2 : at + 1, "S01-R01"),
      field,
    });
  }
  if (result.data.authors) {
    if (result.data.author)
      fail(
        "METADATA_INVALID",
        "author 与 authors 只能声明一个",
        422,
        location(2),
      );
    result.data.author = result.data.authors;
    delete result.data.authors;
  }
  lines.fill("", 0, end + 1);
  if (result.data.title) {
    const i = lines.findIndex(
      (l, i) => i > end && l.trim() && !/^<!--\s*layout:/.test(l),
    );
    const heading = "# " + literal(result.data.title);
    if (i >= 0 && /^#\s+/.test(lines[i])) {
      const same = lines[i].replace(/^#\s+/, "").trim() === result.data.title;
      diagnostics.push({
        code: "METADATA_TITLE",
        severity: same ? "info" : "warning",
        ...location(i + 1, "S01-R01"),
        message: same
          ? "已合并元数据标题和 H1"
          : "标题不一致，优先使用元数据，旧 H1 保留在源文件中",
        suggestion: "只保留一处正文标题声明",
      });
      lines[i] = heading;
    } else lines[0] = heading;
  }
  return result.data;
}
function kindOf(token, after) {
  if (token.type === "heading_open") return "heading";
  if (token.type === "table_open") return "table";
  if (token.type === "bullet_list_open" || token.type === "ordered_list_open")
    return "list";
  if (token.type === "blockquote_open") return "quote";
  if (token.type === "paragraph_open") {
    if (after?.children?.length === 1 && after.children[0].type === "image")
      return "image";
    if (after?.children?.some((c) => c.type === "footnote_anchor"))
      return "footnote";
    return "paragraph";
  }
  if (token.type === "fence")
    return ["chart", "motion", "mermaid", "component", "table"].includes(
      token.info.trim(),
    )
      ? token.info.trim()
      : "code";
  if (token.type === "code_block") return "code";
  if (token.type.startsWith("math_block")) return "equation";
  if (token.type === "vn_comment")
    return /\btoc\b/.test(token.content) ? "toc" : "directive";
}
const numbered = {
  chart: "figure",
  motion: "figure",
  scene: "figure",
  image: "figure",
  diagram: "figure",
  mermaid: "figure",
  table: "table",
  metrics: "table",
  equation: "equation",
};
function checkMath(t) {
  katex.renderToString(t.content, {
    trust: false,
    maxExpand: 1000,
    displayMode: t.type.includes("block"),
    throwOnError: true,
  });
}
function located(e, where) {
  fail(e.code || "SYNTAX_INVALID", e.message, 422, { ...where, ...e.details });
}
function idFor(base, counts) {
  const count = (counts.get(base) || 0) + 1;
  counts.set(base, count);
  return count === 1 ? base : base + "-" + count;
}
function sourcePosition(start, token) {
  return start + (token.map?.[0] || 0);
}

export async function prepareDocument(input, diagnostics = []) {
  const { note } = input,
    c = note.renderConfig || {};
  if (input.documentModel || (note.type === "html" && c.syntax !== "markdown"))
    return input;
  const normalized = note.content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n");
  // A horizontal rule in an unversioned V1 Note may precede arbitrary
  // key/value text. Parse YAML only when the V2 language is selected.
  const v2 =
    !!c.designVersion ||
    !!input.design?.authoringVersion ||
    c.syntax === "markdown" ||
    /^(?:\s{0,3})(?:`{3,}|~{3,})\s*component\s*$/m.test(normalized);
  if (!v2) return input;
  const lines = normalized.split("\n");
  const original = [...lines],
    meta = frontMatter(lines, diagnostics);
  const declaredTitle = meta.title;
  meta.language ??= "zh-CN";
  const { refs, positions } = backMatter(
    meta,
    lines,
    original,
    input.design?.tokens?.semantic["bibliography.style"],
    note.type,
  );
  if (refs.size || /\[[@~?][A-Za-z]/.test(normalized)) {
    const active = new Set();
    for (const token of md.parse(lines.join("\n"), {})) {
      if (
        token.type === "inline" &&
        token.map &&
        token.children?.some(
          (c) => c.type === "text" && /\[[@~?][A-Za-z]/.test(c.content),
        )
      )
        for (let n = token.map[0]; n < token.map[1] && n < original.length; n++)
          active.add(n);
    }
    for (const i of active) lines[i] = expandCitations(lines[i], refs, i + 1);
  }
  const prepared = {
    ...input,
    note: { ...note },
    assets: [...input.assets],
    sourceContent: note.content,
    instances: new Map(),
    datasets: new Map(),
    locations: new Map(),
  };
  const model = {
    version: "2.0.0",
    metadata: meta,
    resources: [],
    groups: [],
    datasets: [],
    nodes: [],
    pages: [],
    assets: [],
    references: [],
    bindings: [],
  };
  const deps = new Set(),
    anchors = new Map(),
    ids = new Map(),
    counts = new Map(),
    numbers = { figure: 0, table: 0, equation: 0 };
  const bindingLines = new Set();
  const bibliography = new Set(),
    replacements = [],
    headings = [],
    definitions = new Set(),
    footnotes = [];
  const byRef = new Map();
  for (const a of input.assets) {
    byRef.set(a.reference, a);
    byRef.set("assets/" + a.name, a);
  }
  function depend(ref, node, sourceLine = node.line) {
    const asset = byRef.get(ref);
    if (!asset)
      fail("ASSET_MISSING", "找不到项目资产 " + ref, 422, {
        ...location(sourceLine),
        asset: ref,
        nodeId: node.id,
      });
    deps.add(asset.reference);
    if (!node.dependencies.includes(asset.reference))
      node.dependencies.push(asset.reference);
    return asset;
  }
  function register(key, node, label) {
    if (anchors.has(key) && anchors.get(key).node !== node)
      fail("DUPLICATE_ID", "重复标识 " + key, 422, {
        ...location(node.line),
        nodeId: key,
        firstLine: anchors.get(key).node.line,
      });
    anchors.set(key, { node, label });
  }
  for (const data of meta.datasets ?? []) {
    const line = Math.max(
      1,
      original.findIndex((l) => l.includes("id:") && l.includes(data.id)) + 1,
    );
    if (prepared.datasets.has(data.id))
      fail("DUPLICATE_ID", "数据集重复 " + data.id, 422, {
        ...location(line),
        nodeId: data.id,
      });
    const asset = data.asset
      ? depend(data.asset, { id: data.id, line, dependencies: [] })
      : null;
    const dataset = readDataset(data, asset, line);
    prepared.datasets.set(data.id, dataset);
    model.datasets.push(dataset);
  }
  delete meta.datasets;
  const seenNumbers = new Map(),
    sectionNumbers = [0, 0, 0, 0, 0, 0];
  let pageNo = 0,
    timelines = 0,
    compositionCount=0,
    sceneCount = 0;
  for (const block of splitPages(lines.join("\n"), note.type)) {
    const page = {
      number: ++pageNo,
      line: block.line,
      layout:
        hint(block.source) || (note.type === "pptx" ? "content" : "article"),
      title: "",
      role:
        hint(block.source) ||
        (note.type === "pptx" && pageNo === 1 ? "cover" : "body"),
      content: [],
      visuals: [],
    };
    model.pages.push(page);
    if (note.type === "pptx") headings.length = 0;
    const tokens = md.parse(block.source, {});
    const pageLines = block.source.split("\n");
    const opaque = new Set();
    let node = null,
      pending,
      group;
    for (const [index, t] of tokens.entries()) {
      const line = sourcePosition(block.line, t),
        next = tokens[index + 1];
      if (t.type === "inline") {
        if (!v2) continue;
        let childLine = line;
        for (const child of t.children ?? []) {
          const line = childLine;
          if (child.type === "softbreak" || child.type === "hardbreak")
            childLine++;
          else if (child.content?.includes("\n"))
            childLine += child.content.split("\n").length - 1;
          if (node) {
            const href =
              child.attrGet("href") ??
              child.attrGet("src") ??
              child.meta?.label;
            (node.inline ??= []).push({
              kind: child.type,
              line,
              ...(child.content ? { text: child.content } : {}),
              ...(href ? { target: href } : {}),
            });
          }
          if (
            child.type === "link_open" &&
            child.attrGet("href")?.startsWith("#")
          ) {
            try {
              model.references.push({
                target: decodeURIComponent(child.attrGet("href").slice(1)),
                nodeId: node?.id,
                line: t.map ? line : node?.line || block.line,
              });
            } catch {
              fail("REFERENCE_INVALID", "无效的锚点编码", 422, location(line));
            }
          }
          if (child.type === "image") {
            const src = child.attrGet("src");
            if (node?.kind === "image") {
              node.alt = child.content;
              node.caption ??= child.content;
              if (!child.content?.trim())
                diagnostics.push({
                  code: "FIGURE_ALT",
                  rule: "S01-R03",
                  severity: "warning",
                  line,
                  nodeId: node.id,
                  message: "插图没有替代说明",
                  suggestion: "在图片方括号中填写替代说明",
                });
            }
            if (src.startsWith("data:image/")) continue;
            const asset = depend(src, node, line);
            if (asset.mime.startsWith("video/")) {
              if (
                note.type !== "html" ||
                t.children.length !== 1 ||
                node?.kind !== "image"
              )
                fail(
                  "VIDEO_TARGET",
                  "视频需在增强文档独立成段。静态目标请提供关键帧图片。",
                  422,
                  { ...location(line), asset: src },
                );
              if (!child.content?.trim())
                fail(
                  "VIDEO_CAPTION",
                  "请在方括号中填写视频说明",
                  422,
                  location(line),
                );
            } else if (!asset.mime.startsWith("image/"))
              fail("IMAGE_TYPE", "引用文件不是图片", 422, {
                ...location(line),
                asset: src,
              });
          }
          if (child.type.startsWith("math"))
            try {
              checkMath(child);
            } catch (e) {
              fail("KATEX_ERROR", e.message, 422, location(line));
            }
          if (child.type === "text") {
            if (child.content.includes("{{value:")) {
              bindingLines.add(line);
              model.bindings.push(...bindings(child.content, line));
              if (model.bindings.length > 256)
                fail(
                  "BINDING_LIMIT",
                  "最多 256 个正文观测值",
                  422,
                  location(line, "S07-R04"),
                );
            }
            if (
              /<\s*\/?(?:style|script|iframe|object|embed|base|link)\b|<[^>]*\s(?:style|on\w+)\s*=/i.test(
                child.content,
              )
            )
              fail(
                "CONTENT_STYLE_DENIED",
                "正文仅接受语义声明。代码示例请放在代码块中",
                422,
                location(line, "S01-R04"),
              );
            for (const m of child.content.matchAll(/\[\^([^\]]+)\]/g))
              footnotes.push({ key: m[1], line });
          }
        }
        continue;
      }
      let kind = kindOf(t, next);
      if (!t.map || !kind) continue;
      let endLine = block.line + t.map[1] - 1;
      const raw = pageLines.slice(...t.map).join("\n");
      if (kind === "paragraph" && /^\[\^[^\]]+\]:/.test(raw)) kind = "footnote";
      if (
        [
          "code",
          "component",
          "chart",
          "table",
          "mermaid",
          "motion",
          "equation",
        ].includes(kind) &&
        t.type !== "table_open"
      )
        for (let i = t.map[0]; i < t.map[1]; i++) opaque.add(i);
      if (v2 && t.type === "vn_comment" && hint(raw) && !layouts.has(hint(raw)))
        fail(
          "LAYOUT_UNKNOWN",
          "未注册的版式 " + hint(raw),
          422,
          location(line, "S01-R04"),
        );
      if (v2 && /^<!--\s*vn-instance\b/.test(raw))
        fail("RESERVED_MARKER", "保留的内部组件标记", 422, location(line));
      const directive = t.type === "vn_comment" && readHint(raw, line);
      if (directive) {
        const bad = () =>
          fail(
            "LAYOUT_HINT",
            "布局提示缺少目标、跨页或嵌套冲突",
            422,
            location(line, "S01-R04"),
          );
        if (pending || t.level !== 0) bad();
        if (directive.type === "block") pending = directive;
        else if (directive.type === "group") {
          if (group) bad();
          group = {
            id: "group-" + line,
            line,
            endLine: line,
            layout: directive.value,
            nodes: [],
          };
          model.groups.push(group);
        } else {
          if (!group?.nodes.length) bad();
          group.endLine = line;
          group = undefined;
        }
        continue;
      }
      const local = t.level === 0 ? pending?.value : undefined;
      if (local) pending = undefined;
      if (local && kind === "directive")
        fail(
          "LAYOUT_HINT",
          "块提示应放在目标内容前，与页面声明分开",
          422,
          location(line, "S01-R04"),
        );
      const generated = positions.get(line);
      let instance;
      if (kind === "component") {
        if (t.level !== 0)
          fail(
            "COMPONENT_INVALID",
            "组件应在顶层独立声明",
            422,
            location(line, "S06-R02"),
          );
        if (
          !new RegExp(
            "^ {0,3}" + t.markup[0] + "{" + t.markup.length + ",}\\s*$",
          ).test(pageLines[t.map[1] - 1])
        )
          fail(
            "COMPONENT_INVALID",
            "组件代码块未闭合",
            422,
            location(line, "S06-R02"),
          );
        if (prepared.instances.size >= 256)
          fail(
            "COMPONENT_LIMIT",
            "单篇最多 256 个组件",
            422,
            location(line, "S06-R02"),
          );
        const value = yaml(t.content, line + 1, "S06-R02");
        try {
          instance = await resolveExpression(value, prepared);
        } catch (e) {
          located(e, { ...location(line, "S06-R02"), nodeId: value?.id });
        }
        kind = instance.kind;
        if (kind === "chart" && !instance.data.source)
          diagnostics.push({
            code: "SOURCE_MISSING",
            severity: "warning",
            message: "图表缺少来源",
            suggestion: "为 data.source 填写来源或标注教学数据",
            ...location(line, "S06-R02"),
          });
        if(kind==="scene"&&instance.variant==="composition"&&++compositionCount>10)fail("SCENE_LIMIT","单篇最多 10 个可编程画面",422,location(line,"S07-R05"));
        if (kind === "scene" && ++sceneCount > 24)
          fail(
            "SCENE_LIMIT",
            "单篇最多 24 个交互场景",
            422,
            location(line, "S07-R05"),
          );
      }
      if (kind === "motion" && ++timelines > 12)
        fail(
          "MOTION_LIMIT",
          "单篇最多 12 个动画",
          422,
          location(line, "S07-R05"),
        );
      if (local) {
        for (const [key, allowed] of [
          ["number", kind === "heading" || !!numbered[kind]],
          ["widths", ["metrics", "table"].includes(kind)],
          ["wrap", kind === "image" && note.type !== "pptx"],
          ["lineNumbers", kind === "code"],
          ["toc", kind === "heading"],
          ["role", kind === "heading"],
        ])
          if (local[key] !== undefined && !allowed)
            fail("LAYOUT_HINT", key + " 不适用于 " + kind, 422, {
              ...location(line, "S01-R04"),
              field: key,
              nodeId: local.id || instance?.id,
            });
        if (local.width === "full" && ["left", "right"].includes(local.wrap))
          fail("LAYOUT_HINT", "通栏插图不能同时绕排", 422, {
            ...location(line, "S01-R04"),
            field: "wrap",
            nodeId: local.id,
          });
      }
      if (instance?.id && local?.id && instance.id !== local.id)
        fail("DUPLICATE_ID", "局部 ID 与组件 ID 冲突", 422, location(line));
      const id =
        instance?.id ??
        local?.id ??
        generated?.id ??
        idFor(kind + "-" + hash(raw).slice(0, 16), counts);
      if (ids.has(id))
        fail("DUPLICATE_ID", "重复标识 " + id, 422, {
          ...location(line),
          nodeId: id,
          firstLine: ids.get(id),
        });
      ids.set(id, line);
      node = {
        kind,
        id,
        line: generated?.line || line,
        endLine: generated?.line || endLine,
        page: pageNo,
        ...(local
          ? {
              layout: local,
              caption: local.caption,
              source: local.source,
              unit: local.unit,
              notes: local.notes,
            }
          : {}),
        ...(generated ? { role: generated.role } : {}),
        file: "content.md",
        dependencies: [],
      };
      if (group && !t.level) {
        node.group = group.id;
        group.nodes.push(id);
      }
      if (["paragraph", "quote", "footnote"].includes(kind))
        node.text = next?.content || raw;
      if (kind === "code") {
        node.language = t.info?.trim().split(/\s+/)[0] || "text";
        node.text = t.content;
      }
      if (kind === "list")
        node.list = {
          kind:
            t.type === "ordered_list_open"
              ? "ordered"
              : /\[[ xX]\]/.test(raw)
                ? "task"
                : "unordered",
          depth: 1 + Math.floor(t.level / 2),
          start: Number(t.attrGet("start") ?? 1),
        };
      if (kind === "equation") {
        node.formula = instance?.data.tex ?? t.content;
        node.equationGroup = /\\begin\{(?:aligned|gathered|split|array)\}/.test(
          node.formula,
        );
      }
      if (kind === "table" || kind === "metrics") {
        if (t.type === "table_open") {
          const rows = [];
          for (
            let i = index + 1;
            tokens[i] && tokens[i].type !== "table_close";
            i++
          ) {
            if (tokens[i].type === "tr_open") rows.push([]);
            if (tokens[i].type === "inline")
              rows.at(-1)?.push(tokens[i].content);
          }
          node.header = rows.shift() || [];
          node.rows = rows;
        } else {
          let spec;
          try {
            spec = tableSpec(instance?.data ?? t.content);
          } catch (e) {
            located(e, { ...location(line), nodeId: id });
          }
          node.header = spec.rows[0]?.header ? spec.grid[0] : [];
          node.rows = spec.grid.slice(node.header.length ? 1 : 0);
          for (const k of ["source", "caption", "notes", "unit"])
            if (spec[k]) node[k] = spec[k];
        }
        if (
          local?.widths &&
          (local.widths.length !==
            (node.header.length || node.rows[0]?.length) ||
            Math.abs(local.widths.reduce((a, b) => a + b, 0) - 100) > 0.01)
        )
          fail("LAYOUT_HINT", "列宽数量需要与表格一致且合计为 100%", 422, {
            ...location(line),
            nodeId: id,
          });
      }
      if (kind === "chart") {
        try {
          const spec = instance?.data ?? JSON.parse(t.content);
          node.source = spec.source;
          node.unit = spec.unit;
          node.caption = spec.title;
        } catch {} // chartSpec reports the located syntax error below.
      }
      if (kind === "image" && instance) {
        node.alt = instance.data.alt || instance.caption;
        node.source = instance.data.credit;
        node.notes = instance.data.notes;
      }
      if (generated?.id) {
        node.kind = {
          bibliography: "reference",
          endnotes: "endnote",
          glossary: "term",
        }[generated.role];
        node.anchor = id;
        register(id, node, generated.mark);
      }
      if (kind === "heading") {
        node.level = Number(t.tag[1]);
        node.title = next.content;
        headings.length = node.level - 1;
        node.anchor = local?.id ?? t.attrGet("id");
        node.role =
          local?.role ??
          generated?.role ??
          (node.level === 1
            ? declaredTitle &&
              pageNo === 1 &&
              !page.title &&
              note.type !== "pptx"
              ? "title"
              : page.role
            : node.level === 2
              ? roleOf(node.title)
              : "section");
        if (
          node.level === 2 &&
          ["preface", "appendix", "bibliography", "summary"].includes(
            node.role,
          ) &&
          !page.title
        )
          page.role = node.role;
        if (
          c.numbering?.headings &&
          ![
            "title",
            "cover",
            "book-cover",
            "toc",
            "preface",
            "bibliography",
            "glossary",
            "endnotes",
          ].includes(node.role)
        ) {
          const index = Math.max(0, node.level - (declaredTitle ? 2 : 1));
          for (let k = 0; k < index; k++)
            if (!sectionNumbers[k]) sectionNumbers[k] = 1;
          sectionNumbers[index] = local?.number ?? sectionNumbers[index] + 1;
          sectionNumbers.fill(0, index + 1);
          node.sectionNumber = sectionNumbers.slice(0, index + 1).join(".");
          const key = "heading:" + node.sectionNumber;
          if (seenNumbers.has(key))
            fail(
              "DUPLICATE_NUMBER",
              "重复章节编号 " + node.sectionNumber,
              422,
              {
                ...location(line),
                nodeId: id,
                firstLine: seenNumbers.get(key),
              },
            );
          seenNumbers.set(key, line);
        }
        if (!page.title) page.title = node.title;
        if (!meta.title && node.level === 1 && node.title.trim())
          meta.title = node.title.replace(/\s+/g, " ").slice(0, 300);
        if (v2) {
          let base = node.anchor;
          let suffix = 1;
          while (
            !local?.id &&
            anchors.get(node.anchor)?.node.kind === "heading"
          )
            node.anchor = base + "-" + ++suffix;
          register(
            node.anchor,
            node,
            [node.sectionNumber, node.title].filter(Boolean).join(" "),
          );
        }
      }
      node.parent = headings.findLast(Boolean);
      if (kind === "heading") headings.push(id);
      if (node.parent === undefined) delete node.parent;
      if (
        kind === "paragraph" &&
        !generated &&
        next?.content &&
        /^\[\d+\]\s/.test(next.content) &&
        headings.some((h) => bibliography.has(h))
      ) {
        node.kind = "reference";
        const n = next.content.match(/^\[(\d+)\]/)[1];
        node.anchor = "ref-" + n;
        if (v2) register(node.anchor, node, "[" + n + "]");
      }
      if (
        kind === "heading" &&
        /^(?:\d+\.?\s*)?(?:参考文献|参考资料|References|Bibliography)\s*$/i.test(
          node.title,
        )
      )
        bibliography.add(id);
      const series = kind==="image"&&instance?.variant==="frontispiece" ? null : numbered[kind];
      if (series) {
        node.number = local?.number ?? numbers[series] + 1;
        const counter = series + ":" + node.number;
        if (seenNumbers.has(counter))
          fail("DUPLICATE_NUMBER", "重复编号 " + counter, 422, {
            ...location(line),
            nodeId: id,
            firstLine: seenNumbers.get(counter),
          });
        seenNumbers.set(counter, line);
        numbers[series] = Math.max(node.number, numbers[series]);
        node.anchor = instance || local?.id ? id : series + "-" + node.number;
        if (v2)
          register(
            node.anchor,
            node,
            { figure: "图 ", table: "表 ", equation: "式 " }[series] +
              node.number,
          );
        page.visuals.push(id);
      } else if (!["heading", "directive"].includes(kind))
        page.content.push(id);
      if (local?.id && !series && !instance && kind !== "heading") {
        node.anchor = id;
        register(id, node, node.caption || node.title || id);
      }
      if (instance) {
        if (instance.binding) node.binding = instance.binding;
        if (!series) register(id, node, instance.caption || id);
        Object.assign(node, {
          component: instance.component,
          variant: instance.variant,
          preset: instance.preset,
          caption: instance.caption || node.caption,
        });
        for (const ref of instance.dependencies) depend(ref, node);
        Object.assign(instance, { id, line });
        prepared.instances.set(id, instance);
        let replacement = "<!-- vn-instance:" + id + " -->";
        if (kind === "layout") {
          if (
            pageLines
              .slice(0, t.map[0])
              .some((l) => l.trim() && !l.startsWith("# "))
          )
            fail(
              "LAYOUT_POSITION",
              "页面版式组件只能出现在页面开头",
              422,
              location(line, "S01-R04"),
            );
          page.layout = instance.variant;
          replacement = "<!-- layout: " + instance.variant + " -->";
        }
        if (note.type === "pptx") replacement = slideSource(instance, prepared);
        replacements.push({ line, endLine, replacement });
      } else if (v2) {
        try {
          if (kind === "equation") checkMath(t);
          if (kind === "chart") {
            const spec = JSON.parse(t.content);
            if (spec.data) depend(spec.data, node);
            chartSpec(spec, input.assets);
          }
          if (kind === "motion") motionSpec(t.content);
          if (t.type === "fence" && kind === "table") tableSpec(t.content);
        } catch (e) {
          if (!e.code)
            e.code = {
              chart: "CHART_INVALID",
              motion: "MOTION_INVALID",
              equation: "KATEX_ERROR",
            }[kind];
          located(e, { ...location(line), nodeId: id });
        }
      }
      if (!t.level && kind !== "directive")
        prepared.locations.set(line, node.id);
      model.nodes.push(node);
    }
    if (pending || group)
      fail(
        "LAYOUT_HINT",
        "分页之前请结束内容组，或为布局提示提供正文",
        422,
        location(group?.line || block.line + pageLines.length - 1, "S01-R04"),
      );
    if (v2)
      for (const [i, l] of pageLines.entries()) {
        if (opaque.has(i)) continue;
        if (
          /^ {0,3}<!--\s*(?:layout\b|vn-instance\b)/i.test(l) &&
          !/^ {0,3}<!--\s*layout:\s*[a-z-]+\s*-->\s*$/.test(l)
        )
          fail(
            "LAYOUT_UNKNOWN",
            "无法识别版式标记，请使用已注册的小写版式 ID",
            422,
            location(block.line + i, "S01-R04"),
          );
        const label = l.match(/^\[\^([^\]]+)\]:/)?.[1];
        if (label) {
          if (definitions.has(label))
            fail(
              "DUPLICATE_ID",
              "重复脚注 " + label,
              422,
              location(block.line + i),
            );
          definitions.add(label);
          const line = block.line + i;
          const foot = model.nodes.find(
            (n) => n.line === line && n.kind === "footnote",
          );
          if (foot) foot.anchor = "fn-" + label;
          else
            model.nodes.push({
              id: "footnote-" + hash(label).slice(0, 16),
              kind: "footnote",
              anchor: "fn-" + label,
              file: "content.md",
              line,
              endLine: line,
              page: pageNo,
              text: l.slice(l.indexOf(":") + 1).trim(),
              dependencies: [],
            });
        }
      }
  }
  for (const { key, line } of footnotes)
    if (!definitions.has(key))
      fail("REFERENCE_MISSING", "脚注不存在 " + key, 422, location(line));
  for (const { id, field, line } of model.bindings)
    reading(prepared.instances.get(id), field, line);
  if (note.type === "pptx" && model.bindings.length) {
    for (const line of bindingLines) {
      // Inline code remains literal when a slide also contains a reading.
      lines[line - 1] = lines[line - 1]
        .split(/(`+[^`]*`+)/)
        .map((part, i) =>
          i % 2 ? part : renderBindings(part, prepared.instances),
        )
        .join("");
    }
  }
  for (const reference of model.references) {
    const { target, line, nodeId } = reference;
    if (!target) continue;
    if (!anchors.has(target))
      fail("REFERENCE_MISSING", "交叉引用目标不存在 " + target, 422, {
        ...location(line),
        target,
        nodeId,
      });
    reference.targetId = anchors.get(target).node.id;
    if (note.type === "pptx") {
      const ref = anchors.get(target);
      lines[line - 1] = lines[line - 1].replaceAll(
        "[](#" + target + ")",
        () => "[" + literal(ref.label) + "](#" + target + ")",
      );
    }
  }
  for (const { line, endLine, replacement } of replacements) {
    lines.fill("", line - 1, endLine);
    lines[line - 1] = replacement;
  }
  prepared.note.content = lines.join("\n");
  if (meta.title) prepared.note.title = meta.title;
  model.assets = [...deps];
  model.resources = input.assets.map((a) => {
    const content = /^(?:text\/|application\/json)/.test(a.mime)
      ? a.data.toString("utf8")
      : "";
    const deps = new Set(a.source?.reference ? [a.source.reference] : []);
    if (content)
      for (const b of input.assets)
        if (b !== a && content.includes(b.reference)) deps.add(b.reference);
    return {
      reference: a.reference,
      mime: a.mime,
      origin: a.origin || "upload",
      sha256: a.originalHash || a.sha256 || hash(a.data),
      source: a.source?.reference,
      dependencies: [...deps],
    };
  });
  prepared.documentModel = DocumentModel.parse(model);
  return prepared;
}
