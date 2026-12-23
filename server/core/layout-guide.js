import { z } from "zod";
import { resolveDesign } from "../render/design.js";
import { splitPages, hint } from "../render/page-sections.js";
import { signatures } from "../render/studio-layouts.js";
import {
  folioMasters,
  folioLayouts,
  folioMedia,
  folioGuide,
  folioLimits,
} from "../../shared/folio-layouts.js";
import { patterns } from "../render/editorial-patterns.js";
import { posterPrints } from "../render/poster-editions.js";
import {
  academicMasters,
  reviewTables,
  studyMedia,
  studioLimits,
  splitStudyTitles,
} from "../../shared/academic-masters.js";

// Freeze an author-facing map from the same layout tables as the renderer.
// FORMAT.md survives local templates, Note history and portable packages.
// Reading never consults the installed template or interprets the map as code.
const start = "<!-- vn:layout-guide -->";
const stop = "<!-- /vn:layout-guide -->";
const text = z.string().max(512);
const layoutGuide = z.object({
  schema: z.literal("vibenotes.layout/1"),
  origin: text,
  target: z.enum(["pdf", "pptx", "html"]),
  master: text,
  palette: z.record(z.string(), text),
  rules: z.array(text).max(16),
  pages: z
    .array(
      z.object({
        layout: text,
        role: text,
        pin: text.optional(),
        sequence: text.optional(),
        motion: text.optional(),
        evidence: text.optional(),
        images: z.number().int().optional(),
        points: z.tuple([z.number(), z.number()]).optional(),
        slots: z.array(text).max(100).optional(),
        controls: z.array(text).max(100).optional(),
        repeatable: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(128),
  maxChars: z.record(z.string(), z.number()).optional(),
});

export function readLayoutGuide(format) {
  if (typeof format !== "string") return;
  const i = format.indexOf(start);
  if (i === -1) return;
  const j = format.indexOf(stop, i + start.length);
  if (j === -1 || j - i > 65536 || format.indexOf(start, i + 1) !== -1) return;
  try {
    // Only declarative, bounded records are exposed on design_resolve.
    const parsed = layoutGuide.safeParse(
      JSON.parse(format.slice(i + start.length, j)),
    );
    if (parsed.success) return parsed.data;
  } catch {
    /* A hand-edited guide remains readable as prose. */
  }
}

const kindLabel = {
  image: "图",
  p: "段落",
  h1: "题名",
  subtitle: "副题",
  byline: "署名",
  h2: "小节",
  h3: "分题",
  table: "表格",
};
const posterSlots = {
  title: "title",
  sub: "subtitle",
  credit: "author",
  issue: "p1",
  flag: "p2",
  description: "p3",
  index: "p4",
};
const firstHeading = (source) =>
  source.match(/^#{1,2}\s+(.+)$/m)?.[1]?.slice(0, 85) || "";
const param = (source, key) =>
  source.match(new RegExp("<!--\\s*" + key + ":\\s*([^\\n]*?)\\s*-->"))?.[1];
const inOwn = (obj, k) => (Object.hasOwn(obj, k) ? obj[k] : undefined);
const unique = (xs) => [...new Set(xs)];

function deckPage(source, i) {
  const layout = hint(source) || "auto";
  const spec = inOwn(signatures, layout);
  const info = {
    layout,
    role:
      (param(source, "chapter") ? firstHeading(source) : "") ||
      param(source, "section") ||
      firstHeading(source) ||
      "演示页",
    motion: param(source, "motion") || "none",
    repeatable: i > 0,
    ...(param(source, "chapter") ? { pin: param(source, "chapter") } : {}),
  };
  if (spec) {
    const folio = inOwn(folioLayouts, layout);
    const media = folio ? folioMedia[layout] : studyMedia[layout];
    const [images, min, max] = spec;
    const heading = layout === "study-front" ? "title｜line2" : "title";
    const point = splitStudyTitles.includes(layout)
      ? "####value｜label"
      : "####point";
    return {
      ...info,
      sequence: [
        heading,
        "lead",
        "###motif",
        ...(images ? Array(images).fill("image") : []),
        ...(media ? [media] : []),
        ...(max ? ["(" + point + " body)*"] : []),
        "notes",
      ].join(" "),
      images,
      points: [min, max],
      evidence: media || (images ? "image" : "text"),
      ...(folio ? { role: folio.role, slots: folioGuide(folio) } : {}),
      ...(layout.startsWith("review-") && inOwn(reviewTables, layout.slice(7))
        ? {
            slots: [
              reviewTables[layout.slice(7)][3],
              "数据行数 " + reviewTables[layout.slice(7)].slice(0, 2).join("–"),
            ],
          }
        : {}),
    };
  }
  // Includes the original research briefing, with distinct evidence shapes.
  const structure = source.split("\n").flatMap((line) => {
    const m = line.match(/^(#{1,4})\s/);
    if (m) return ["h" + m[1].length];
    if (line.startsWith("![")) return ["image"];
    if (line.startsWith("```") && line.length > 3) return [line.slice(3, 25)];
    if (/^\|\s*:?-{2}/.test(line)) return ["table"];
    return [];
  });
  return { ...info, sequence: structure.join(" ") };
}

function htmlPages(source) {
  // IDs are read from the trusted built-in source at catalogue load only.
  const tags = [
    ...source.matchAll(
      /<(?:header|section|article)\b[^>]*\bdata-vn-page=["'][^"']+["'][^>]*>/gi,
    ),
  ];
  if (!tags.length) return [{ layout: "document", role: "离线阅读" }];
  return tags.map(([tag], i) => {
    const excerpt = source.slice(tags[i].index, tags[i + 1]?.index);
    const layout = /data-vn-page=["']([^"']+)/.exec(tag)[1];
    const role = /data-vn-title=["']([^"']+)/.exec(tag)?.[1] || layout;
    const controls = unique(
      [
        ...excerpt.matchAll(
          /<(?:input|select|button|canvas|output)\b[^>]*\bid=["']([^"']+)/gi,
        ),
      ].map((m) => m[1]),
    );
    return { layout, role, controls };
  });
}

function sheetPages(source, config, rules, palette) {
  if (config.paperFlow === "journal") {
    const dual = config.columns === 2;
    rules.push(
      "保留题名、作者行、Abstract 和章节顺序。文献与图表保留出处。换题时同时替换署名、图号、结果与引文。",
      dual
        ? '双栏连续流。通栏图用 ![图注](路径 "wide")，图注紧随图版。'
        : '单栏连续流。并列图放同一行，两图各用 "width=48%"。',
    );
    return [
      {
        layout: config.publicationStyle,
        role: dual ? "双栏论文" : "单栏论文",
        repeatable: true,
        sequence: dual
          ? "h1 author wide-figure caption abstract h2 body table notes"
          : "h1 author abstract h2 figure caption body table notes",
      },
    ];
  }
  if (config.layoutId === "journal") {
    rules.push(
      "题名、作者、摘要与关键词放在文首元数据里。journal 首栏左侧为关键词、右侧为摘要，后接双栏正文。research-wide 跨栏，research 恢复双栏。",
    );
  }
  const edition = /<!-- block: \{"id":"edition-([\w-]+)"/.exec(source)?.[1];
  const plans = inOwn(patterns, edition);
  const print = inOwn(posterPrints, edition?.replace(/^wall-/, ""));
  if (print) {
    Object.assign(palette, {
      paper: print.stock,
      text: print.ink,
      accent: print.accent,
    });
    rules.push(
      "固定竖版海报。改图同时改 alt。p1 至 p4 分别为眉题、展示字、正文、时间或价格。文字安全线在纸边以内 12 mm。",
    );
  }
  if (edition)
    rules.push(
      "保留 edition 与 folio 标记和内容次序。slots 中每项为字段、左上角 x y、宽高，单位为版心百分比，出血图按整页。末项是字号 pt 或裁图方式。",
      "换图先核主体位置与标题明暗。若出现 EDITION_REFLOW，缩短文字或恢复字段次序。正文优先，允许自然分页。",
    );
  return splitPages(source, "pdf").map(({ source: page }, i) => {
    const name = /<!-- block: \{"id":"folio-([\w-]+)"/.exec(page)?.[1];
    const plate = plans && inOwn(plans, i ? name : "front");
    const meta = {
      layout: hint(page) || config.layoutId || "flow",
      role: firstHeading(page) || (!i ? "首页" : "正文"),
      repeatable: !!i,
    };
    if (plate) {
      const slots = plate.fields.map((f) => {
        const size =
          f.css["font-size"] || (f.bleed ? "bleed " : "") + f.css["object-fit"];
        return [f.kind, ...f.box, size].join(" ");
      });
      const sequence = plate.fields
        .map((f) => kindLabel[f.kind] || f.kind)
        .join(" ");
      return {
        ...meta,
        pin: i ? "folio-" + name : "edition-" + edition,
        sequence,
        slots,
      };
    }
    if (!i && edition) {
      const info = {
        ...meta,
        pin: "edition-" + edition,
        sequence: "title subtitle author frontispiece p1 p2 p3 p4",
      };
      if (print)
        info.slots = Object.entries(print.fields).map(([k, [values]]) =>
          [posterSlots[k], ...values.slice(0, 4), values[4] + "pt"].join(" "),
        );
      return info;
    }
    return {
      ...meta,
      sequence: [
        ...page.matchAll(
          /^component:\s*([\w-]+)|^(#{1,4})\s+|^```(\w+)|^\|\s*:?-{2,}/gm,
        ),
      ]
        .map(
          (m) =>
            m[1] ||
            (m[2]
              ? "h" + m[2].length
              : m[3] === "component"
                ? ""
                : m[3] || "table"),
        )
        .filter(Boolean)
        .join(" ")
        .slice(0, 500),
    };
  });
}

// Call once for the catalogue edition, never while saving a Note.
export function withLayoutGuide(t) {
  if (!t.builtin || t.sample || t.format.includes(start)) return t.format;
  const c = t.renderConfig,
    v = c.templateOverrides || c.overrides || {};
  const master =
    v["slide.master.label"] ||
    c.publicationStyle ||
    c.themeId ||
    c.style ||
    t.id;
  const palette = {
    paper: v["color.paper"] || c.background,
    text: v["color.text"] || c.text,
    accent: v["color.accent"] || c.accent,
  };
  const rules = [
    "以下为创建时的版式参考。依当前正文与有效设置编辑，先复制完整同类段落或页，再替换文稿、图注与证据。示例数字不可作为项目事实。",
  ];
  const common = {
    schema: "vibenotes.layout/1",
    origin: t.id + "@" + t.version,
    target: t.type,
    master,
    palette,
    rules,
  };
  let pages;
  if (t.type === "pptx") {
    const m = inOwn(academicMasters, master);
    if (m) {
      Object.assign(palette, {
        accent: palette.accent || "#" + m.brand,
        emphasis: "#" + m.mark,
        reverse: "#" + m.bright,
      });
      rules.push(m.note);
    }
    pages = splitPages(t.example, "pptx").map(({ source }, i) =>
      deckPage(source, i),
    );
    const collection = pages.every((p) => p.layout.startsWith("folio-"));
    if (collection) {
      common.maxChars = folioLimits;
      const folio = inOwn(folioMasters, master);
      if (folio) {
        rules.push(folio.note);
        Object.assign(palette, {
          paper: palette.paper || "#" + folio.paper,
          ink: palette.text || "#" + folio.ink,
          accent: palette.accent || "#" + folio.accent,
          wash: "#" + folio.wash,
        });
      }
      rules.push(
        "每页按题名、导语、三级短题、图片、图或表、四级分题和说明的顺序填写。图片数与说明组数见逐页清单。图片可单独替换，建议保留原比例与主体位置。",
        "修改 chart 数值或表格后重新导出。图例和图表一起更新，正文中的数字和备注需另行核对。+objects 启用分步显示。",
      );
    } else if (pages.some((p) => p.points)) {
      common.maxChars = studioLimits;
      rules.push(
        "每页依次保留一个题目、导语、三级短题、证据与四级标题段。points 是证据解释的最少和最多组数。数字与标签间保留全角竖线。超过长度先分两页。",
      );
      if (pages.some((p) => p.layout === "study-chart"))
        rules.push(
          "对读图仅支持原生折线图和柱图。最多八个类别、三组序列。保留单位、来源、图例与右侧两段解读。",
        );
      if (pages.some((p) => p.layout === "study-matrix"))
        rules.push(
          "数表含表头共 3–7 行、3–8 列。首行首列为标签，各格至多 12 字，数据格只写数字，单位写在导语。",
        );
    }
    if (!collection && pages.some((p) => p.motion.includes("+objects")))
      rules.push(
        "页眉活动章取自 chapter（清单 pin）。+objects 令本页题名、插图、原生图表和解读各自运动，none+objects 可单独保留对象动画。按顺序展示材料、解释与限制，不需要时去掉后缀。",
        "review 页的 slots 给出源表列序和数据行数。表中数字不加千分位或单位，单位放在列名或专栏。修改源表或 chart 数据后重新导出，核对图、汇总、解读和讲者备注。PowerPoint 内单改内嵌工作表不会自动改写说明。",
        "review-compare 取 2–6 类，末组减各基线。review-difference 将原始读数与末组减各基线的差值分置两张表，两侧配图。review-profile 与 review-multiples 按 3–8 类对齐原值图与分差图，三组作相邻差，四组分别算 B−A 和 D−C。这四类对比页均接受 2–4 组同单位序列。review-trend 需两组 3–12 类。review-signal 含 2–3 条等间隔序列，横轴单位写在图名。用 annotation 指定观察点，series 和 point 均从 1 开始。",
      );
    rules.push(
      "独立一行 --- 分页。保留 layout、section、citation 和 notes。每页可选一次 motion，fade / wipe / push 用于切换。支持的分组页追加 +build 逐组显示，none 关闭。",
    );
  } else if (t.type === "html") {
    pages = htmlPages(t.example);
    const css =
      t.example.match(
        /--(?:ink|ink-on|ground|accent|hot|paper|color|soft|red|deep|line)\s*:\s*#[0-9a-f]{3,8}\b/gi,
      ) || [];
    for (const pair of css.slice(0, 8)) {
      const [key, value] = pair.split(":").map((s) => s.trim());
      if (!Object.hasOwn(palette, key)) palette[key] = value;
    }
    rules.push(
      "保留各章节 data-vn-page、锚点、控件 ID 与脚本的配对关系。先换主张，再改同源数据、注释、初始画面和输出。不要引入外链依赖。",
      "宽屏与窄屏各试一次。核对键盘操作、暂停或减少动态、断网阅读与极值。",
    );
  } else pages = sheetPages(t.example, c, rules, palette);
  // A template may inherit its entire palette. Resolve its own layer before
  // recording the colours so a Note-level reset sees the same defaults.
  if (
    t.type !== "html" &&
    c.designVersion &&
    Object.values(palette).some((value) => !value)
  ) {
    const { overrides, ...stored } = c;
    const design = resolveDesign(
      {
        ...stored,
        templateOverrides: { ...stored.templateOverrides, ...overrides },
      },
      t.type,
    );
    for (const key of ["paper", "text", "accent"])
      palette[key] ??= design.tokens.semantic["color." + key];
  }
  const guide = layoutGuide.parse(
    JSON.parse(JSON.stringify({ ...common, pages })),
  );
  return [
    t.format.trim(),
    "",
    "## 复用此版式",
    "",
    ...rules.map((s) => "- " + s),
    "",
    "按示例顺序记录版式与可替换字段。版式清单供 Agent 读取，修改正文和渲染设置即可更新成品。",
    start,
    JSON.stringify(guide),
    stop,
  ].join("\n");
}
