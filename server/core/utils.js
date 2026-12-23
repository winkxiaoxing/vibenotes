import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export class AppError extends Error {
  constructor(code, message, status = 400, details = {}) {
    super(message);
    Object.assign(this, { code, status, details });
  }
}
export const fail = (code, message, status = 400, details = {}) => {
  throw new AppError(code, message, status, details);
};
export const id = (prefix) =>
  prefix + "_" + crypto.randomBytes(12).toString("hex");
export const now = () => new Date().toISOString();
export const hash = (data) =>
  crypto.createHash("sha256").update(data).digest("hex");
export const clone = (x) => structuredClone(x);
export async function readJSON(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT" && fallback !== undefined) return clone(fallback);
    throw e;
  }
}
export async function atomic(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + "." + crypto.randomBytes(6).toString("hex") + ".tmp";
  let fh,
    committed = false;
  try {
    fh = await fs.open(tmp, "wx", 0o600);
    await fh.writeFile(
      typeof value === "string" || Buffer.isBuffer(value)
        ? value
        : JSON.stringify(value, null, 2),
    );
    await fh.sync();
    await fh.close();
    fh = null;
    await fs.rename(tmp, file);
    committed = true;
    const d = await fs.open(path.dirname(file), "r");
    try {
      await d.sync();
    } finally {
      await d.close();
    }
  } catch (e) {
    e.committed = committed;
    if (fh) await fh.close();
    await fs.rm(tmp, { force: true });
    throw e;
  }
}
export function safeId(value, prefix) {
  if (
    typeof value !== "string" ||
    !new RegExp("^" + prefix + "_[a-f0-9]{24}$").test(value)
  )
    fail("INVALID_ID", "资源标识无效");
  return value;
}
export function name(value, asset = false) {
  if (typeof value !== "string") fail("INVALID_NAME", "名称必须是文字");
  value = value.trim().normalize("NFC");
  if (
    !value ||
    Buffer.byteLength(value) > (asset ? 200 : 300) ||
    /[\x00-\x1f\x7f/\\<>:"|?*]/.test(value) ||
    value.startsWith(".") ||
    /[. ]$/.test(value) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value) ||
    /%(?:2e|2f|5c|00|25)/i.test(value)
  )
    fail("INVALID_NAME", "名称不允许路径、控制字符、保留名或重复编码");
  if (!asset && /\.(md|pptx|html|mmd|tex|docx|xlsx)$/i.test(value))
    fail("INVALID_NAME", "名称请勿包含文档类型后缀");
  return value;
}
export function revision(current, expected) {
  if (!Number.isInteger(expected) || expected !== current.revision)
    fail("REVISION_CONFLICT", "版本已变化，请重读合并", 409, {
      currentRevision: current.revision,
    });
}
export function whitelist(obj, keys) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj))
    fail("INVALID_INPUT", "需要 JSON 对象");
  for (const k of Object.keys(obj))
    if (!keys.includes(k)) fail("UNKNOWN_FIELD", "不允许的字段：" + k);
}
export function textField(value, max = 2 * 1024 * 1024) {
  if (typeof value !== "string" || Buffer.byteLength(value) > max)
    fail("INVALID_TEXT", "文本无效或超过容量限制");
  return value;
}
export function config(c = {}) {
  whitelist(c, [
    "style",
    "accent",
    "background",
    "text",
    "font",
    "columns",
    "numbering",
    "chrome",
    "html",
    "diagramTheme",
    "diagramThemes",
    "revision",
    "appearance",
    "originalAppearance",
    "publicationStyle",
    "paperFlow",
    "designVersion",
    "overrides",
    "templateOverrides",
    "themeId",
    "layoutId",
    "mode",
    "syntax",
  ]);
  if (c.designVersion !== undefined && c.designVersion !== "2.0.0")
    fail("DESIGN_VERSION", "不受支持的设计版本", 422);
  if (
    [
      "themeId",
      "layoutId",
      "syntax",
      "mode",
      "overrides",
      "templateOverrides",
    ].some((k) => c[k] !== undefined && !c.designVersion)
  )
    fail("DESIGN_VERSION", "请指定 designVersion 2.0.0", 422);
  for (const k of ["themeId", "layoutId"])
    if (
      c[k] !== undefined &&
      (typeof c[k] !== "string" || !/^[a-z][a-z-]{0,40}$/.test(c[k]))
    )
      fail("DESIGN_ID", "主题或布局标识无效", 422);
  if (c.paperFlow !== undefined && !(c.paperFlow === "balanced" && c.designVersion==="2.0.0")
    && !(c.paperFlow === "journal" && ["iclr","robotics"].includes(c.publicationStyle)))
    fail("CONFIG_INVALID", "期刊流排需要 iclr 或 robotics。均衡排版需要版本化设计。");
  if (c.syntax !== undefined && c.syntax !== "markdown")
    fail("DESIGN_SYNTAX", "仅支持 markdown 语义模式", 422);
  if (
    c.mode !== undefined &&
    !["standard", "flexible", "creative"].includes(c.mode)
  )
    fail("DESIGN_MODE", "设计模式无效", 422);
  if (
    c.publicationStyle !== undefined &&
    !["lncs", "cvpr", "iclr", "robotics"].includes(c.publicationStyle)
  )
    fail("CONFIG_INVALID", "论文样式仅支持 lncs、cvpr、iclr、robotics");
  if (
    c.appearance !== undefined &&
    !["original", "custom"].includes(c.appearance)
  )
    fail("CONFIG_INVALID", "外观模式仅支持 original/custom");
  if (c.originalAppearance !== undefined) {
    whitelist(c.originalAppearance, ["accent", "background", "text", "font"]);
    config(c.originalAppearance);
  }
  if (
    c.revision !== undefined &&
    (!Number.isInteger(c.revision) || c.revision < 1)
  )
    fail("CONFIG_INVALID", "样式修订须为正整数");
  for (const k of ["accent", "background", "text"])
    if (c[k] !== undefined && !/^#[0-9a-f]{6}$/i.test(c[k]))
      fail("CONFIG_INVALID", "颜色须为六位十六进制");
  if (c.font && !["serif", "sans"].includes(c.font))
    fail("CONFIG_INVALID", "字体仅支持 serif/sans");
  if (c.columns !== undefined && ![1, 2].includes(c.columns))
    fail("CONFIG_INVALID", "列数仅支持 1/2");
  if (c.numbering !== undefined) {
    whitelist(c.numbering, ["headings", "figures", "tables", "equations"]);
    for (const value of Object.values(c.numbering))
      if (typeof value !== "boolean")
        fail("CONFIG_INVALID", "自动编号开关须为布尔值");
  }
  if (c.style !== undefined && !/^[a-z-]{1,40}$/.test(c.style))
    fail("CONFIG_INVALID", "样式标识无效");
  if (
    c.style !== undefined &&
    ![
      "default",
      "field",
      "monograph",
      "paper",
      "balance",
      "clarity",
      "meridian",
      "prism",
      "signal",
      "observatory",
      "kinetic",
      "folio",
    ].includes(c.style)
  )
    fail("CONFIG_INVALID", "未注册的模板样式：" + c.style);
  const themes = ["blue", "mint", "sand", "mono", "dark"];
  if (c.diagramTheme !== undefined && !themes.includes(c.diagramTheme))
    fail("CONFIG_INVALID", "图示主题仅支持 blue/mint/sand/mono/dark");
  if (c.diagramThemes !== undefined) {
    if (
      !c.diagramThemes ||
      typeof c.diagramThemes !== "object" ||
      Array.isArray(c.diagramThemes) ||
      Object.keys(c.diagramThemes).length > 200
    )
      fail("CONFIG_INVALID", "图示独立主题映射无效");
    for (const [key, value] of Object.entries(c.diagramThemes))
      if (!/^[a-f0-9]{64}$/.test(key) || !themes.includes(value))
        fail("CONFIG_INVALID", "图示独立主题须使用源码 SHA-256 和已注册主题");
  }
  if (c.html) {
    whitelist(c.html, ["mode", "fonts"]);
    if (c.html.mode !== undefined && !["scroll", "pages"].includes(c.html.mode))
      fail("CONFIG_INVALID", "HTML 阅读方式无效");
    if (
      c.html.fonts !== undefined &&
      !["subset", "full"].includes(c.html.fonts)
    )
      fail("CONFIG_INVALID", "HTML 字体打包仅支持 subset/full");
  }
  if (c.chrome !== undefined) {
    whitelist(c.chrome, ["header", "footer", "pageNumbers", "showOnFirstPage"]);
    for (const k of ["header", "footer"])
      if (c.chrome[k] !== undefined) {
        whitelist(
          c.chrome[k],
          c.designVersion
            ? ["enabled", "left", "center", "right", "height", "offset", "rule"]
            : ["enabled", "left", "right"],
        );
        if (
          (!c.designVersion || c.chrome[k].enabled !== undefined) &&
          typeof c.chrome[k].enabled !== "boolean"
        )
          fail("CONFIG_INVALID", "开关须为布尔值");
        for (const side of ["left", "center", "right"])
          if (c.chrome[k][side] !== undefined)
            textField(c.chrome[k][side], 500);
      }
    if (c.chrome.pageNumbers !== undefined) {
      whitelist(
        c.chrome.pageNumbers,
        c.designVersion
          ? ["enabled", "start", "format", "position"]
          : ["enabled"],
      );
      if (
        (!c.designVersion || c.chrome.pageNumbers.enabled !== undefined) &&
        typeof c.chrome.pageNumbers.enabled !== "boolean"
      )
        fail("CONFIG_INVALID", "页码开关无效");
    }
    if (
      c.chrome.showOnFirstPage !== undefined &&
      typeof c.chrome.showOnFirstPage !== "boolean"
    )
      fail("CONFIG_INVALID", "首页开关无效");
  }
  if (
    JSON.stringify(c).length > 65536 ||
    /"(?:__proto__|prototype|constructor)"\s*:/.test(JSON.stringify(c))
  )
    fail("CONFIG_INVALID", "配置过大或含危险键");
  return clone(c);
}
export class Serial {
  #pending = new Map();
  async drain() {
    await Promise.allSettled([...this.#pending.values()]);
  }
  async run(key, fn) {
    const old = this.#pending.get(key) || Promise.resolve();
    const next = old.catch(() => {}).then(fn);
    this.#pending.set(key, next);
    try {
      return await next;
    } finally {
      if (this.#pending.get(key) === next) this.#pending.delete(key);
    }
  }
}
export const encoded = (s) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
export const escape = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
