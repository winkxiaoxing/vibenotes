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
const metadata = z.strictObject({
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
  metadata,
  bindings: z.array(z.object({ id: z.string(), field: z.string(), line })),
  assets: z.array(z.string()),
  references: z.array(z.object({ target: z.string(), line })),
  pages: z.array(
    z.object({
      number: line,
      line,
      layout: z.string(),
      title: z.string(),
      content: z.array(z.string()),
      visuals: z.array(z.string()),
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
      dependencies: z.array(z.string()),
      anchor: z.string().optional(),
      number: line.optional(),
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
  const result = metadata.safeParse(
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
  const meta = frontMatter(lines, diagnostics);
  const prepared = {
    ...input,
    note: { ...note },
    assets: [...input.assets],
    sourceContent: note.content,
    instances: new Map(),
  };
  const model = {
    version: "2.0.0",
    metadata: meta,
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
  let pageNo = 0,
    timelines = 0,
    sceneCount = 0;
  for (const block of splitPages(lines.join("\n"), note.type)) {
    const page = {
      number: ++pageNo,
      line: block.line,
      layout:
        hint(block.source) || (note.type === "pptx" ? "content" : "article"),
      title: "",
      content: [],
      visuals: [],
    };
    model.pages.push(page);
    if (note.type === "pptx") headings.length = 0;
    const tokens = md.parse(block.source, {});
    const pageLines = block.source.split("\n");
    const opaque = new Set();
    let node = null;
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
          if (
            child.type === "link_open" &&
            child.attrGet("href")?.startsWith("#")
          ) {
            try {
              model.references.push({
                target: decodeURIComponent(child.attrGet("href").slice(1)),
                line: t.map ? line : node?.line || block.line,
              });
            } catch {
              fail("REFERENCE_INVALID", "无效的锚点编码", 422, location(line));
            }
          }
          if (child.type === "image") {
            const src = child.attrGet("src");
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
      const id =
        instance?.id ?? idFor(kind + "-" + hash(raw).slice(0, 16), counts);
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
        line,
        endLine,
        page: pageNo,
        file: "content.md",
        dependencies: [],
      };
      if (kind === "heading") {
        node.level = Number(t.tag[1]);
        node.title = next.content;
        headings.length = node.level - 1;
        node.anchor = t.attrGet("id");
        if (!page.title) page.title = node.title;
        if (!meta.title && node.level === 1 && node.title.trim())
          meta.title = node.title.replace(/\s+/g, " ").slice(0, 300);
        if (v2) {
          let base = node.anchor;
          let suffix = 1;
          while (anchors.get(node.anchor)?.node.kind === "heading")
            node.anchor = base + "-" + ++suffix;
          register(node.anchor, node, node.title);
        }
      }
      node.parent = headings.findLast(Boolean);
      if (kind === "heading") headings.push(id);
      if (node.parent === undefined) delete node.parent;
      if (
        kind === "paragraph" &&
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
      const series = numbered[kind];
      if (series) {
        node.number = ++numbers[series];
        node.anchor = instance ? id : series + "-" + node.number;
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
      if (instance) {
        if (!series) register(id, node, instance.caption || id);
        Object.assign(node, {
          component: instance.component,
          variant: instance.variant,
          caption: instance.caption,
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
      model.nodes.push(node);
    }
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
  for (const { target, line } of model.references) {
    if (!target) continue;
    if (!anchors.has(target))
      fail("REFERENCE_MISSING", "交叉引用目标不存在 " + target, 422, {
        ...location(line),
        target,
      });
    if (note.type === "pptx") {
      const ref = anchors.get(target);
      lines[line - 1] = lines[line - 1].replaceAll("[](#" + target + ")", () =>
        literal(ref.label),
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
  prepared.documentModel = DocumentModel.parse(model);
  return prepared;
}
