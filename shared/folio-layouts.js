// Fields are a small declarative vocabulary. Any composition may be used
// with any of these masters, in a copy, or with a custom note theme.
export const folioMasters = {
  BEAM: {
    paper: "FFFFFF",
    ink: "111215",
    accent: "213ACB",
    wash: "E2E6F9",
    other: "847260",
    font: "Times New Roman",
    note: "钴蓝标线与窄幅摄影交错，黑白照片之间留一幅有暖光的作品。",
  },
  ARCANA: {
    paper: "F7F5F0",
    ink: "181617",
    accent: "932626",
    wash: "DCCEC4",
    other: "8F7056",
    font: "Georgia",
    note: "圆拱图窗内保留主体，赭红和黑墨贯穿图版。浅底纸纹和深底反白交替。",
  },
  MODUL: {
    paper: "F6F4EE",
    ink: "121210",
    accent: "CA392B",
    wash: "E5E1D7",
    other: "62686B",
    font: "Arial",
    note: "红、白、黑分区，标题贴齐四分之一分割线。表格按栏对齐，留足行距。",
  },
  OFFSET: {
    hand: "Mr Dafoe",
    paper: "E7E0D6",
    ink: "100F0F",
    accent: "933426",
    wash: "CFB99C",
    other: "73604D",
    font: "Impact",
    note: "用窄体大字和纸纹形成对比。图片尽量保留墨边，展示局部印迹时再裁切。",
  },
  INKFRAME: {
    paper: "F2EDE4",
    ink: "11100F",
    accent: "95342F",
    wash: "D5C7BA",
    other: "665A53",
    font: "Georgia",
    note: "漫画分镜以黑边和留白区分时间。酒红色用在动作转折、索引和重点读数。",
  },
  QUIET: {
    hand: "Sacramento",
    paper: "F4F4F1",
    ink: "191818",
    accent: "713836",
    wash: "E5DAD5",
    other: "565F66",
    font: "Times New Roman",
    note: "保留大面积浅灰纸面。竖排短题、酒红手写体和偏离中心的照片呼应。",
  },
  ROSEWOOD: {
    hand: "Great Vibes",
    paper: "FBF2EE",
    ink: "281C29",
    accent: "7E425C",
    wash: "E9D2DB",
    other: "896748",
    font: "Times New Roman",
    note: "以花卉油画与蕾丝纹样衬托细衬线题字，避免在纹理上叠放正文。",
  },
  ENCORE: {
    hand: "Mr Dafoe",
    paper: "E7E3DD",
    ink: "0D0D0E",
    accent: "97392C",
    wash: "D6C4A9",
    other: "5F625A",
    font: "Impact",
    note: "舞者的运动方向和大字基线相呼应。舞台指令保留时码和动作名称。",
  },
};

const rules = {
  // images, point groups, layout role, optional evidence
  edge: [1, 0, "竖幅摄影与跨栏标题"],
  arches: [3, 0, "交错拱窗封面"],
  module: [1, 1, "四分区网格封面"],
  zine: [3, 0, "拼贴海报封面"],
  monogram: [1, 0, "首字母扉页"],
  letter: [1, 1, "竖题与手写题签"],
  vows: [2, 0, "花艺与织纹对开"],
  leap: [1, 1, "舞台动作封面"],
  veil: [1, 4, "淡入底图与四节目录"],
  catalogue: [2, 4, "夜色拱窗目录"],
  index: [0, 4, "编号索引与条目"],
  contents: [1, 5, "书页目录"],
  aisle: [1, 4, "通栏照片与导览"],
  triptych: [3, 1, "一大二小组图"],
  mono: [1, 1, "半幅照片与短语"],
  offset: [3, 1, "错落的方形图版"],
  panorama: [2, 2, "双联横幅"],
  botany: [2, 2, "双拱图版与批注"],
  twin: [2, 2, "正反构图对照"],
  orbit: [1, 3, "弧顶中心图与三注"],
  route: [0, 4, "交错动线图"],
  split: [2, 2, "不等宽双栏对读"],
  feat: [1, 1, "大字引言与近景"],
  prints: [4, 0, "四幅横排图录"],
  proofs: [4, 0, "不等宽试样拼版"],
  reach: [1, 1, "半幅动作定格与方向提示"],
  layers: [3, 3, "印样与工序对应"],
  compare: [2, 2, "双联大图和技术说明"],
  story: [4, 2, "连续分镜"],
  border: [2, 1, "画框内外的叙述"],
  cuts: [3, 1, "局部切片与合幅"],
  pair: [2, 2, "留白与旁白"],
  poem: [1, 1, "引句与小幅影像"],
  diptych: [2, 1, "两帧照片与一段独白"],
  clock: [0, 4, "时间轴与四段记录"],
  spare: [1, 1, "中心小像与环形装帧"],
  date: [2, 1, "日期大字与相框"],
  invite: [1, 1, "左画右文邀请页"],
  programme: [2, 3, "横幅花边与三段仪式"],
  contact: [3, 3, "三幅动作索引"],
  sweep: [2, 2, "舞台双声部"],
  // All chart readings come from the Markdown fence and are embedded in
  // separate Office workbooks. Tables below are native cells.
  wave: [0, 2, "全宽曲线与双注", "line"],
  lighting: [0, 2, "灯光曲线与分段提示", "line"],
  tones: [0, 1, "横向占比与影调短评", "stacked"],
  flowers: [0, 2, "分色花材与环形图", "pie"],
  stacks: [0, 1, "图解分段占比", "stacked"],
  iris: [1, 1, "环图与细部对照", "pie"],
  radial: [1, 2, "多轴轮廓与图例", "radar"],
  elevation: [0, 2, "立面分组柱图", "bar"],
  ratio: [0, 1, "分区堆积柱图", "stacked"],
  wash: [0, 1, "面积图与色阶", "area"],
  ring: [0, 2, "环形比例图与明细", "pie"],
  chronicle: [0, 1, "分段时间带", "stacked"],
  signal: [1, 1, "方形参照与折线", "line"],
  pulse: [0, 2, "双线走势与边注", "line"],
  bars: [0, 1, "水平条形图与读数", "bar"],
  ribbon: [0, 1, "横向堆积与节拍分解", "stacked"],
  crop: [2, 1, "双幅照片与规格表", "table"],
  atlas: [4, 1, "图鉴检索表", "table"],
  ledger: [0, 1, "横线明细表", "table"],
  grid: [0, 1, "十二栏模数分布图", "span"],
  gantt: [0, 1, "任务、起止日与甘特图", "gantt"],
  workshop: [1, 1, "材料清单和打样", "table"],
  strip: [4, 1, "分镜条与镜头表", "table"],
  cues: [4, 1, "竖向动作图序与提示表", "table"],
  run: [0, 1, "工序时间带与印制说明", "gantt"],
  rehearsal: [0, 1, "纵向日程与排练分工", "gantt"],
  keepsake: [0, 1, "包装清单与礼物题签", "table"],
  table: [0, 2, "分组对读矩阵", "matrix"],
  print: [1, 1, "单张小照与印制表", "table"],
  negative: [3, 1, "底片索引和参数表", "table"],
  banquet: [1, 1, "花边与席位清单", "table"],
  drift: [1, 0, "回到光影的结束页"],
  aside: [2, 0, "镜像拱窗尾页"],
  exit: [1, 0, "建筑图版与印记"],
  blackout: [1, 0, "大字谢幕"],
  imprint: [1, 0, "通高印样与落款"],
  colophon: [1, 0, "漫画尾声"],
  note: [1, 0, "手写落款与小像"],
  seal: [2, 0, "静物与签名"],
};
export const folioLayouts = Object.fromEntries(
  Object.entries(rules).map(([key, [images, points, role, data]]) => [
    "folio-" + key,
    { key, images, points, role, data },
  ]),
);
export const tableKinds = ["table", "gantt", "span", "matrix"];
export const folioMedia = Object.fromEntries(
  Object.entries(folioLayouts)
    .filter(([, r]) => r.data)
    .map(([k, r]) => [k, tableKinds.includes(r.data) ? "table" : "chart"]),
);
export const folioSignatures = Object.fromEntries(
  Object.entries(folioLayouts).map(([k, r]) => [
    k,
    [r.images, r.points, r.points],
  ]),
);
export const folioLimits = {
  title: 28,
  lead: 60,
  motif: 22,
  pointTitle: 16,
  pointBody: 46,
};
export function folioGuide({ key, role, data, images }) {
  const extra = {
    span: "四列为项目、起栏、止栏、用途。栏号 1–12，含两端。",
    gantt: "四列为任务、起始、结束、负责人。填 1–12 的整数，含首尾两格。",
    matrix:
      "首列为比较项，其余各列为同量纲数字。底色按整表最小值至最大值插值。",
    table: "保留表头，每行 3–6 列，每格不超过 18 字。",
    radar: "至少三条轴，所有系列使用同一单位。",
    pie: "一组非负数，至少一个正值，按比例绘制圆环。",
    stacked: "每个类别用同一单位的 2–4 组非负数，颜色顺序与图例一致。",
  }[data];
  const help =
    key === "contents"
      ? "每组说明可用“小节名称　03”指定页码，调序时更新末尾数字"
      : "";
  const table =
    images === 4 ? "表头下放 4 行，与四幅图一一对应" : "表头下放 3–6 行";
  return [
    role,
    help,
    extra?.replace(/。$/, ""),
    data &&
      (tableKinds.includes(data)
        ? table
        : "chart 使用 " +
          data +
          "，图题至多 26 字，单位 10 字，标签 " +
          (data === "radar" ? "3" : "2") +
          "–6 个且每个至多 10 字，系列至多 4 组，组名至多 12 字"),
  ].filter(Boolean);
}
export function folioTableValid(layout, rows) {
  if (!Array.isArray(rows) || folioMedia[layout] !== "table") return false;
  const { data, images } = folioLayouts[layout];
  const n = rows?.[0]?.length || 0;
  if (
    n < 3 ||
    n > 6 ||
    rows.length < 4 ||
    rows.length > 7 ||
    !rows.every(
      (r) =>
        Array.isArray(r) &&
        r.length === n &&
        r.every(
          (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 18,
        ),
    )
  )
    return false;
  if (data === "span" || data === "gantt")
    return (
      n === 4 &&
      rows
        .slice(1)
        .every(
          ([, a, b]) =>
            /^\d{1,2}$/.test(a) &&
            /^\d{1,2}$/.test(b) &&
            +a >= 1 &&
            +a <= +b &&
            +b <= 12,
        )
    );
  if (data === "matrix")
    return rows
      .slice(1)
      .every((r) =>
        r.slice(1).every((s) => /^-?\d{1,8}(?:\.\d{1,4})?$/.test(s)),
      );
  if (images === 4) return rows.length === images + 1;
  return true;
}
