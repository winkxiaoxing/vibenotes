// File-specific findings for the local release inventory. Neither a filename
// nor a hash conveys permission. The audit pins the reviewed bytes separately.
import path from "node:path";

export const heldTemplates = [
  "paper-rdt",
  "paper-pi",
  "study-robot",
  "research-briefing",
  "research-board",
];
const project = "VibeNotes";
const papers = {
  rdt: "https://arxiv.org/abs/2410.07864",
  pi0: "https://arxiv.org/abs/2410.24164",
};
const images = new Set([
  "wall-merlin.webp",
  "wall-palace.webp",
  "wall-ocean.webp",
  "wall-alice.webp",
  "wall-blender.webp",
  "studio-rotunda.webp",
]);
const illustrations = "docs/foundation/ART-DIRECTION.md";
const reviewed = (action, source, terms, reason) => ({
  action,
  source,
  terms,
  reason,
});

export function rights(file, assetMap, sources, usedBy) {
  const name = path.basename(file);
  const omit = (source, terms, why) => reviewed("OMIT", source, terms, why);
  const hold = (source, why, terms = "未确认") =>
    reviewed("HOLD", source, terms, why);
  const confirm = (source, why) =>
    reviewed("REVIEW", source, "待权利人确认", why);
  const notice = (source, terms, why) => reviewed("NOTICE", source, terms, why);
  const own = (source, why) => reviewed("PROJECT", source, "项目自有部分", why);
  if (file.startsWith("web/vendor/") || name === "editor.bundle.js") {
    if (file.includes("/cmaps/"))
      return omit(
        "pdfjs-dist/cmaps",
        "Adobe · cmaps/LICENSE",
        "本地构建复制，保留 Adobe 声明",
      );
    if (file.includes("/standard_fonts/")) {
      const liberation = /Liberation/i.test(name);
      return omit(
        "pdfjs-dist/standard_fonts",
        liberation
          ? "GPL-2.0 + font exception · LICENSE_LIBERATION"
          : "PDFium · LICENSE_FOXIT",
        "保留所附字体许可，单独核对二进制发行条件",
      );
    }
    const upstream = name.startsWith("pdf")
      ? "pdfjs-dist"
      : name.startsWith("mermaid")
        ? "mermaid"
        : name.startsWith("motion")
          ? "web/motion.js + third_party/anatomy"
          : "web/editor.js + CodeMirror";
    return omit(
      upstream,
      "见依赖表及生成文件声明",
      "由 npm run build 重建，公开源码包排除预编译脚本",
    );
  }
  if (file.startsWith("vendor/lettering/"))
    return notice(
      "vendor/lettering/manifest.json",
      "OFL-1.1 · vendor/lettering/*-OFL.txt",
      "三款题签字体，保留字体原名、版权和对应的许可文件",
    );
  if (file.startsWith("vendor/fonts/"))
    return notice(
      "vendor/fonts/README.md",
      "OFL-1.1 · LICENSE-Noto-CJK.txt",
      "四个 WOFF2 为 TTC 提取转换件，保留声明并复查字体命名",
    );
  if (file.startsWith("third_party/anatomy/"))
    return notice(
      "third_party/anatomy/source.json",
      "MIT",
      "固定提交的源码、版权及许可须一同保留",
    );
  if (file.startsWith("docs/research/upstream/")) {
    const info = sources.find(
      (s) => s.repository.replace("/", "--") === file.split("/")[3],
    );
    return omit(
      info
        ? "https://github.com/" +
            info.repository +
            (info.commit ? "/tree/" + info.commit : "")
        : "docs/research/upstream/index.json",
      info?.license === "NOASSERTION"
        ? "所附 LICENSE 为 MIT，仓库标签未识别"
        : info?.license || "元数据",
      "仅作本地调研，公开版保留链接与分析即可",
    );
  }
  if (
    file.startsWith("reference/") ||
    file === "web/reference-ui.js" ||
    file === "web/reference.css" ||
    file === "web/standards.html"
  )
    return confirm(
      "项目设计交付原稿及衍生文件",
      "核对原始交付物与内嵌资源授权，参考文件保持只读",
    );
  if (file === "web/vibenotes-mark.svg")
    return confirm(
      "项目品牌原稿",
      "确认图标著作权和品牌使用条件，单列于代码许可之外",
    );
  if (
    file.startsWith("examples/research-studio/figures/") ||
    /^(pi0|rdt)-(method|original-)/.test(name)
  ) {
    const key = name.startsWith("rdt") ? "rdt" : "pi0";
    return hold(
      papers[key],
      name.includes("original")
        ? "论文原图，未取得仓库再分发依据"
        : "论文相关图，需找到独立重绘或许可记录",
      "见论文及 arXiv 非独占分发条款",
    );
  }
  if (file.startsWith("examples/research-studio/")) {
    if (name === "rdt-reference.md" || name === "pi0-reference.md")
      return hold(
        papers[name.split("-")[0]],
        "复排原文及图表。需授权或改写为独立导读",
        "权利归原作者",
      );
    if (/^robotics-/.test(name))
      return hold(
        "examples/research-studio/manuscript-provenance.json",
        "成品依赖论文原图，应连同原图替换或授权",
      );
    return own(
      "examples/research-studio/README.md",
      "研究样例的元数据和来源记录，不构成再发布授权",
    );
  }
  if (file.startsWith("templates/_assets/")) {
    if (
      /^folio-(boundary|atlas|form|revival|graphic|hush|vow|stage)-[1-4]\.jpg$/.test(
        name,
      )
    )
      return confirm(
        "本次生成图版 · docs/PPTX_ARTWORK.md",
        "独立图版，不作纪实照片。公开前按使用条款核实分发及标示要求",
      );
    if (name === "wall-wave.jpg")
      return notice(
        "https://www.metmuseum.org/art/collection/search/45434",
        "CC0 · The Met Open Access",
        "JP1847，馆藏页标注 Public Domain，保留馆藏号与出处",
      );
    if (name === "architecture.svg")
      return confirm(
        "reference/index.html · p1SVG",
        "与参考视觉稿内嵌插图相同，一同确认原始交付授权",
      );
    if (name === "wall-sonic.webp" || name === "wall-voyager.webp")
      return own(
        "scripts/foundation/print-art.js",
        "程序绘制的独立图形，未使用宣传对象的官方原图",
      );
    if (images.has(name))
      return confirm(
        "本次生成插画 · docs/release/IMAGE_ORIGINS.md",
        "独立构图，按使用条款核实公开权利和标示要求。不可作为纪实照片",
      );
    if (/^(press-|edition-).*\.webp$/.test(name))
      return confirm(
        illustrations,
        "历史生成图。已有美术说明，缺少逐张生成及可分发授权记录",
      );
    if (name.endsWith(".png"))
      return confirm(
        name.startsWith("studio-")
          ? "scripts/foundation/product-screen.js"
          : illustrations,
        "界面截图，复核可见素材、品牌权属及隐私",
      );
    if (name.startsWith("motion-") && assetMap.has(name))
      return notice(
        assetMap.get(name),
        "项目图形 + Anatomy MIT",
        "保留第三方几何实现许可，输出边界见来源文件",
      );
    if (assetMap.has(name))
      return own(
        assetMap.get(name),
        "本地脚本绘图，文献数据见相应模板的样例依据",
      );
    if (name === "latency.json")
      return omit("兼容样例", "教学参数", "历史素材，无对应生产测量记录");
    return hold(usedBy || "未找到对应引用", "补充制图来源、输入与授权记录");
  }
  if (
    file.startsWith("templates/_archive/") ||
    file.startsWith("examples/foundation/classic/")
  )
    return confirm("历史兼容资料", "保持本地兼容，旧样例未经本次在架范稿核对");
  if (file.startsWith("templates/")) {
    const id = file.split("/")[1];
    const source = "templates/" + id + "/INSTRUCTIONS.md";
    if (/^(example|starter)\./.test(name) && heldTemplates.includes(id))
      return hold(
        source,
        "原文、原图或依赖原图的文档。需同步处理范稿、起稿及生成成品",
      );
    if (/^(example|starter)\./.test(name))
      return own(source, "文稿和版式由项目维护，引用资料、名称及图像另核");
    return own(source, "模板结构和写作规范，图像权利另核");
  }
  if (file.startsWith("examples/"))
    return confirm("项目既有示例", "独立核对历史示例，不计入在架模板");
  return hold(project, "尚未归类，请补充来源和许可");
}
