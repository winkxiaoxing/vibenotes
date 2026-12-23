import { sourceLabels as short, scAbstract } from "./reading-list.js";
import { calendar } from "./logbook.js";
import { datedPages, localDay } from "../../../web/log-dates.js";
// Semantic, script-independent table of contents. All media remain accessible
// as ordinary files if a viewer disables JavaScript on file:// URLs.
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const external = (url, label) =>
  `<a href="${esc(url)}" rel="noopener noreferrer" target="_blank">${esc(label)}<span aria-hidden="true"> ↗</span></a>`;
const ordinal = (n) => String(n).padStart(2, "0");
const first = (editions, key) => editions.find((e) => e.keys.includes(key));
const groupBy = (items, get) => Array.from(Map.groupBy(items, get));

function logForm(editions, kitName) {
  const styles = editions
    .filter((e) => e.purpose === "daily")
    .map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`)
    .join("");
  return `<div hidden id="logbook">
   <div class="log-title"><h3>按日期生成工作日志</h3>${kitName ? `<a download href="${esc(kitName)}">四款日志与空稿 ZIP ↓</a>` : ""}</div>
   <form>
     <label>记录样式<select name="styleId">${styles}</select></label>
     <label>起始日期<input name="date" required type="date" min="0001-01-01" max="9999-12-24"></label>
     <label>页数<select name="span"><option value="one">当天一页</option><option value="workweek">五天，跳过周末</option><option value="week">连续七天</option></select></label>
     <button type="submit">下载日志 Markdown ↓</button>
   </form>
   <output aria-live="polite"></output>
   <p>也可在 VibeNotes 的新建窗口直接选日期和天数。离线生成的 Markdown 可用作同款模板的正文。续写时保留日期间的分页符。五天模式只跳过周六和周日。</p>
 </div>`;
}
const runCalendar = (templates) =>
  `;(${calendar})(document.getElementById("logbook"),${JSON.stringify(templates).replaceAll("<", "\\u003c")},${datedPages},${localDay});`;

export function logPage({ editions, logTemplates, css }) {
  return `<!doctype html>
 <html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>工作日志 · 按日期生成</title><style>${css}</style></head>
 <body><main class="wrap"><div class="heading"><div><h1>工作日志</h1><p>一天一页。日期和星期在本机自动填写，可直接离线使用。</p></div></div>
 ${logForm(editions)}
 <noscript>如需自动填入日期，请在浏览器中启用 JavaScript。也可以打开任一款式目录里的单日空稿。</noscript>
 <section class="manual"><h2>四种记录方式</h2><div class="columns">${editions
   .filter((e) => e.purpose === "daily")
   .map((e) => `<div><h3>${esc(e.name)}</h3><p>${esc(e.note)}</p></div>`)
   .join("")}</div>
 <p class="note">各款文件夹内附有 VibeNotes 模板 ZIP、单日空稿和多页范稿。研读记录按同日的复核顺序编排。</p></section></main>
 <script>${runCalendar(logTemplates)}</script></body></html>`;
}
export function readingRoom(
  {
    editions,
    sources,
    datasets,
    dataCount,
    css,
    script,
    archive,
    pageCounts,
    logTemplates,
    kitName,
    slidesName,
    highlightsName,
    indexName,
  },
  portable,
) {
  const groups = groupBy(editions, (e) => e.purpose);
  const paperKeys = Array.from(new Set(editions.flatMap((t) => t.keys)));
  const mark = (k) => ordinal(paperKeys.indexOf(k) + 1);
  const files = (e) =>
    e.files
      .map(
        (f) =>
          `<a href="${esc(portable ? f.portable : f.href)}"${f.download ? " download" : ' target="_blank" rel="noopener"'} aria-label="${esc(e.name + "　" + f.label)}">${esc(f.label)}</a>`,
      )
      .join("");
  const tile = (e) => {
    const img = e.pagesData[e.focus - 1];
    return `<article class="edition ${e.type}" id="item-${e.id}" data-id="${e.id}" data-focus="${e.focus}" data-count="${e.pages}" data-num="${e.n}" data-unit="${e.unit}">
    <button class="art" type="button" aria-label="浏览${esc(e.name)}的全部${e.pages}${e.unit}">
      <img src="${img.file}" width="${img.width}" height="${img.height}" alt="${esc(e.title)}，第 ${e.focus} ${e.unit}" loading="${+e.n <= 3 ? "eager" : "lazy"}">
    </button>
    <div class="caption">
      <div class="meta"><span>${e.n}　${esc(e.name)}</span><span>${e.type.toUpperCase()}　<span class="counter">${ordinal(e.focus)}</span> / ${ordinal(e.pages)}</span></div>
      <h3>${esc(e.title)}</h3>
      <p>${esc(e.note)}</p>
      <div class="by">${e.keys.map((k) => `<a href="#ref-${k}">[${mark(k)}] ${esc(short[k])}</a>`).join("")}</div>
      <div class="downloads">${files(e)}${e.type === "pptx" ? `<a data-lookup href="${esc(indexName)}#${e.id}/${e.focus}" target="_blank" rel="noopener" aria-label="${esc(e.name)}　按页查数">按页查数</a>` : ""}</div>
    </div></article>`;
  };
  const section = ([
    id,
    group,
  ]) => `<section id="group-${id}" data-group="${id}" class="shelf">
    <div class="rowname"><h2>${group[0].category}</h2><span>${group.length} 份　 /　 ${group[0].type.toUpperCase()}</span></div>
    <div class="tiles ${group[0].type} n${group.length}">${group.map(tile).join("")}</div>
    ${id === "daily" ? logForm(editions, portable ? "" : kitName) : ""}
  </section>`;
  const registers = paperKeys
    .map((k) => {
      const [authors, title, year, url, range] = sources[k];
      const entries = datasets.filter((d) => d.key === k);
      return `<article class="reference" id="ref-${k}">
      <div class="key">${mark(k)}</div>
      <div><h3>${esc(short[k])}</h3><div class="authors">${esc(authors)}　·　${esc(year)}</div>
      <a class="used" href="#item-${first(editions, k).id}">查看相关范稿 ↑</a></div>
      <div class="source"><div lang="en">${external(url, title)}${k === "sc" ? "　" + external(scAbstract, "arXiv 摘要") : ""}</div><p>${esc(range)}</p></div>
      <div class="data">${
        entries.length
          ? entries
              .map(
                (
                  t,
                ) => `<div><a download href="data/${t.id}.csv">${esc(t.title)} <small>CSV ↓</small></a>
      <p>${t.locator}　·　${t.rows.length} 行　 ${esc(t.description)}</p></div>`,
              )
              .join("")
          : "<span>用于背景或方法讨论</span>"
      }</div></article>`;
    })
    .join("");
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>VibeNotes 学术模板　/　语言模型与机器人学习</title>
<style>${css}</style></head>
<body id="top">
<header class="mast"><div class="wrap strip">
  <a class="brand" href="#top">VibeNotes<span>学术模板</span></a>
  <nav><a href="#works">作品目录</a><a href="#references">文献与数据</a><a href="#manual">使用说明</a></nav>
</div></header>
<main class="wrap">
  <div class="heading">
    <div><h1>语言模型与机器人学习</h1><p>20 套学术模板，涵盖论文、报告、壁报与交互阅读。范稿依据公开研究整理，保留实验条件、数据来源和结果的适用范围。</p>
      <div class="links selection"><a href="${esc(indexName)}" target="_blank" rel="noopener">按页查数 · 82 页 ↗</a><a href="${esc(highlightsName)}" target="_blank" rel="noopener">图表精选 · 14 页 PDF ↗</a>${portable ? "" : `<a href="${esc(slidesName)}" download>7 套演示稿与数据 ZIP ↓</a>`}</div></div>
    <div class="tally"><span><b>${pageCounts.pdf}</b> 页论文与记录</span><span><b>${pageCounts.pptx}</b> 页演示稿</span><span><b>${pageCounts.html}</b> 节互动内容</span></div>
  </div>
  <div id="works" class="controls">
    <nav aria-label="按用途查看" class="filter"><button type="button" data-filter="all" aria-pressed="true">全部</button>${groups.map(([k, g]) => `<button type="button" data-filter="${k}" aria-pressed="false">${g[0].category}</button>`).join("")}</nav>
    <div class="switch" role="group" aria-label="选择缩略页"><button type="button" data-view="cover" aria-pressed="false">封面</button><button type="button" data-view="focus" aria-pressed="true">图表页</button></div>
  </div>
  <div id="shelves">${groups.map(section).join("")}</div>
  <section id="manual" class="manual">
    <h2>使用说明</h2><div class="columns">
    <div><h3>打开或导入</h3><p>点击图版可逐页查看。下载单个模板 ZIP 后，在 VibeNotes 的「文档模板」中导入。新建时默认使用起稿，勾选「使用模板中的预览内容」即可带入完整范稿。日志记录研读顺序，述职基于实际论文数据复核，两份年终总结回顾 2024 年的技术进展。</p>
    <p>放映稿包含演讲者备注和原生动画。静态 PDF 呈现每一步都展开后的画面。交互作品可以离线打开，打印版保留默认读数。</p></div>
    <div><h3>署名和制作</h3><p>原始结果归各论文作者。重绘、差值、预算推算和随文英文图表都标明依据。改写时请同步核对图注、表注、页脚与讲者备注。</p>
    <p>壁报另附中英双语 A0 竖版，成品尺寸 841 × 1189 毫米。页脚可扫码查阅论文，双臂操作的连续照片约为 154 ppi。印前请按会场要求确认尺寸与用图许可。</p></div>
    </div>
    <div class="links">${portable ? "" : `<a href="${archive}" download>下载学术合集 ZIP ↓</a>`}<a href="阅读说明.txt" target="_blank" rel="noopener">阅读说明</a><a href="data/sources.csv" download>导出文献目录 CSV ↓</a></div>
  </section>
  <section id="references"><div class="rowname"><h2>文献与图表数据</h2><span>${paperKeys.length} 项来源　 /　 ${datasets.length} 张表　 /　 ${dataCount} 行</span></div>
  <p class="note">原始来源链接需联网，逐表数据可离线下载。每张表都包含出处与定位信息，pp 表示百分点。</p>
  ${registers}</section>
  <footer><span>VibeNotes　 /　 研究出版</span><a href="#top">回到顶部 ↑</a></footer>
</main>
<dialog id="reader" aria-labelledby="view-title">
  <header><strong id="view-title"></strong><div class="actions"><button id="zoom" aria-pressed="false">放大</button><button id="close" aria-label="关闭阅读器">关闭</button></div></header>
  <div class="viewport"><img id="full" alt=""></div>
  <div class="pager"><button id="prev" aria-label="上一页">← <span>上一页</span></button>
  <output aria-live="polite"></output><button id="next" aria-label="下一页"><span>下一页</span> →</button>
  <div class="downloads"></div></div>
</dialog>
<script>${script}\n${runCalendar(logTemplates)}</script>
</body></html>`;
}

export function references({
  editions,
  sources,
  datasets,
  dataCount,
  archive,
  pageCounts,
  kitName,
  slidesName,
  highlightsName,
  indexName,
}) {
  const base = "../../qa/foundation/academic/";
  const refIds = Array.from(new Set(editions.flatMap((e) => e.keys)));
  const index = (k) => ordinal(refIds.indexOf(k) + 1);
  const ref = (k) => "[“" + short[k] + "”](#ref-" + k + ")";
  const text = [
    "# 学术模板和公开研究索引",
    "",
    "[逐页阅读](" +
      base +
      "index.html) · [学术模板与成品](" +
      base +
      archive +
      ") · [封面总览](../../qa/foundation/gallery/academic.jpg) · [图表选页](../../qa/foundation/gallery/academic-insides.jpg)",
    "",
    `[演示稿按页查数](${base}${indexName}) · [图表精选 · 14 页 PDF](${base}${highlightsName}) · [7 套演示稿、完整静态版与数据](${base}${slidesName})`,
    "",
    "在 VibeNotes 中选择「文档模板 → 学术」。新建时默认从起稿开始，勾选「使用模板中的预览内容」可带入完整范稿。离线合集解压后打开 `index.html`，导入模板时选择相应目录里的单个 ZIP。",
    "",
    "同一组公开研究可用不同形式阅读。推理路径的答辩由一道算术题展开，双栏论文给出敏感性分析，壁报呈现配对差值，交互稿可复查逐格读数。两份机器人研读稿保留英文节选和原署名，第 11 页单列中文研读附页。讲者备注给出可直接打开的论文链接。",
    "",
    "**报告范围**　这些范稿是公开研究的研读、译注或再分析。含论文图片、节选的成品仅供本机核对，发布前须确认[再分发许可](../release/PRE_PUBLICATION_REVIEW.md)。图表中的换算没有增加原始样本量。不得把公开实验写成使用者的新发现。改稿时同步核对署名、样本、版本、图表、页脚与讲者备注。正式投稿另核对会方的纸幅、匿名、页数及用图要求。",
    "",
    "**按页查数**　在浏览器中打开「按页查数.html」，按 / 查指标、模型或页码。表格保留演示页的行列与显示精度，图表数据取自嵌入的 Excel，资料另列文献读数与复算方法。三者都可下载为 CSV。放大后点图中细节可继续放大。左右键翻页，Esc 返回。",
    "",
    "**放映与改数**　图表精选从七份演示稿各取两页。每组读数与派生差值分表列示。雷达图按任务读各轴，点图按表头定位，缓存对数图按档位比较倍数。百分点差与相对变化率分开。先在 VibeNotes 中修改源表或 chart 数据块，然后同步检查 SVG、结论与备注。PowerPoint 内直接编辑图表工作簿时，旁边的独立表格和文本不会自动更新。",
    "",
    "**日常使用**　[四款工作日志与空稿](" +
      base +
      kitName +
      ") 内有离线工具、单日空稿和多页范稿。在工作台新建这四款日志也可直接选起始日期，生成当天一页、五天或连续七天。可自填文档名，留空时使用首末记录日期自动命名。日期留空模式保留手填栏。五天模式跳过周末，不计算节假日调休。四份范例共 14 页，按 2026 年 12 月 20 日复核原始资料的顺序编号。述职与年报按评测任务和公开结果复盘，未为具体个人或单位虚构履历和计划。",
    "",
    `**制作规格**　10 份 PDF 共 ${pageCounts.pdf} 页，7 份 16∶9 演示稿共 ${pageCounts.pptx} 页，3 份交互作品共 ${pageCounts.html} 节。演示稿的静态 PDF 由 LibreOffice 生成，停在完成态。交互作品有独立的打印副本。两张壁报保留模板原纸幅，另附中英双语 A0 竖版，841 × 1189 毫米。页脚二维码可查阅原文，双臂操作照片在 A0 上的有效分辨率约为 154 ppi。`,
    "",
    "## 作品目录",
    "",
    "| 用途 | 稿件 | 规模 | 阅读与导入 | 依据 |",
    "|---|---|---:|---|---|",
    ...editions.map((e) =>
      [
        "",
        e.category,
        e.title,
        e.pages + e.unit,
        e.files
          .map((f) => "[" + f.label + "](" + base + f.href + ")")
          .concat(
            e.type === "pptx"
              ? [
                  "[按页查数](" +
                    base +
                    indexName +
                    "#" +
                    e.id +
                    "/" +
                    e.focus +
                    ")",
                ]
              : [],
          )
          .join(" · "),
        e.keys.map(ref).join("、"),
        "",
      ]
        .join(" | ")
        .trim(),
    ),
    "",
    "## 论文定位与图表底数",
    "",
    "共 " +
      refIds.length +
      " 项来源和 " +
      datasets.length +
      " 张数据表，" +
      dataCount +
      " 行。每个 CSV 都附有原文定位与链接。[下载文献目录](" +
      base +
      "data/sources.csv)。",
    "",
    ...refIds.flatMap((k) => {
      const [who, title, venue, url, range] = sources[k];
      return [
        '<a id="ref-' + k + '"></a>',
        "",
        "### " + index(k) + "　" + short[k],
        "",
        who +
          "　[" +
          title +
          "](" +
          url +
          ")　" +
          venue +
          "。" +
          range +
          "。" +
          (k === "sc" ? "另见 [arXiv 摘要](" + scAbstract + ")。" : ""),
        "",
        ...datasets
          .filter((t) => t.key === k)
          .map(
            (t) =>
              "- [" +
              t.title +
              "](" +
              base +
              "data/" +
              t.id +
              ".csv)　" +
              t.locator +
              "，" +
              t.rows.length +
              " 行。" +
              t.description,
          ),
        "",
      ];
    }),
    "## 重建与核验",
    "",
    "出版输入保存于 [academic](../../scripts/foundation/academic) 目录。[evidence.js](../../scripts/foundation/academic/evidence.js) 记录原表读数与复算函数，[datasets.js](../../scripts/foundation/academic/datasets.js) 声明逐列口径。数据、表格和 SVG 使用同一份输入。新图中将颜色与标记、坐标或数值标签并用。",
    "",
    "生成 A0 壁报时，另需本机 Python 3 的 fontTools 与 Brotli、Fontconfig 和 Chromium。印前检查使用 Poppler 的 pdftotext、pdfimages 与 pdffonts。日常使用模板无需执行这些出版步骤。",
    "",
    "从工程根目录依次执行下列命令。重新生成模板前，请将直接编辑过的范稿同步到相应作者脚本，避免覆盖。",
    "",
    "```sh",
    "node scripts/foundation/academic/build.js",
    "npm run build",
    "npm run publish:local",
    "node scripts/foundation/catalog-evidence.js",
    "npm run build:gallery",
    "node scripts/foundation/template-set.js",
    "node scripts/foundation/template-gallery.js",
    "node scripts/foundation/academic/check-imports.js",
    "node scripts/foundation/academic/check-drafts.js",
    "node scripts/foundation/academic/check-logbook.js",
    "node scripts/foundation/academic/check-readers.js",
    "node scripts/foundation/academic/rehearse.js",
    "node scripts/foundation/academic/collection.js",
    "node scripts/foundation/academic/check-collection.js",

    "```",
    "",
    "[预览和成品校验值](" +
      base +
      "collection.json) · [交互检查](" +
      base +
      "readers.json)",
    "",
    "2026-12-19 旧版记录　[导入检查](" +
      base +
      "imports.json) · [起稿检查](" +
      base +
      "drafts.json) · [新建日志](" +
      base +
      "logbook.json) · [离线合集检查](" +
      base +
      "verification.json)",
    "",
  ];
  return text.join("\n");
}
