import JSZip from "jszip";
import { pictureFrames } from "./picture-frames.js";
import { embedLettering } from "./folio-fonts.js";
import fs from "node:fs/promises";
import { fail } from "../core/utils.js";

// Only consume Markdown comment tokens. Samples inside fences stay inert.
export function slideMotion(tokens, page) {
  const comments = tokens
    .filter((t) => t.type === "vn_comment")
    .map((t) => t.content.match(/^<!--\s*motion:\s*(.*?)\s*-->\s*$/))
    .filter(Boolean);
  if (!comments.length) return;
  const effect = /^(none|fade|push|wipe)(?:\+(build|objects))?$/.exec(
    comments[0][1],
  );
  if (
    comments.length !== 1 ||
    !effect ||
    (effect[1] === "none" && effect[2] === "build")
  )
    fail(
      "SLIDE_MOTION",
      "每页只用一处 motion。none、fade、push、wipe 可加 +objects 启用对象动画。原有切换仍支持 +build 逐组淡入。",
      422,
      { page },
    );
  if (effect[1] === "none" && !effect[2]) return;
  return {
    transition: effect[1],
    build: !!effect[2],
    objects: effect[2] === "objects",
  };
}

const transitions = {
  none: "",
  fade: "<p:fade/>",
  push: '<p:push dir="l"/>',
  wipe: '<p:wipe dir="r"/>',
};

// Templates name actual DrawingML objects, never XML snippets. Animation
// lengths and effects are closed, including when a document is imported.
const presets = {
  fade: [10, 0, 320, 0],
  lift: [10, 0, 390, 100],
  reveal: [22, 8, 520, 0],
  grow: [22, 4, 550, 0],
  photo: [23, 16, 580, 0],
  number: [23, 16, 410, 65],
  track: [22, 8, 680, 0],
  marker: [10, 0, 680, 0],
  detail: [10, 0, 345, 215],
};
export const cue = (step, effect, label, dx = 0) => {
  if (
    !Number.isInteger(step) ||
    step < 0 ||
    step > 8 ||
    !Object.hasOwn(presets, effect)
  )
    throw Error("未知的演示步序或动作");
  const move =
    effect === "marker"
      ? Math.round(Math.max(0, Math.min(0.9, dx)) * 10000)
      : 0;
  return {
    objectName: `VN:cue:${step}:${effect}:${move}:${String(label).slice(0, 52)}`,
  };
};

// PptxGenJS 4 numbers table frames independently from the other drawings.
// Repair collisions before looking up timing targets. A shape's relationship
// ID, image reference and slide jump are independent of its drawing ID.
function uniqueIds(xml) {
  const used = new Set();
  let next =
    Math.max(
      1,
      ...[...xml.matchAll(/<p:cNvPr\b[^>]*?\bid="(\d+)"/g)].map((m) =>
        Number(m[1]),
      ),
    ) + 1;
  return xml.replace(/<p:cNvPr\b[^>]*?\bid="(\d+)"/g, (tag, id) => {
    if (used.has(id)) return tag.replace(/\bid="\d+"$/, `id="${next++}"`);
    used.add(id);
    return tag;
  });
}
function groupsIn(xml, objects) {
  const groups = new Map();
  let hasTitle = false;
  const authored = /<p:cNvPr\b[^>]*\bname="VN:(?:cue|build):/.test(xml);
  for (const [block] of xml.matchAll(
    /<p:(sp|pic|graphicFrame|cxnSp)\b[\s\S]*?<\/p:\1>/g,
  )) {
    const tag = block.match(/<p:cNvPr\b[^>]*>/)?.[0];
    const id = tag?.match(/\bid="(\d+)"/)?.[1];
    if (!id) continue;
    const target = tag.match(/\bname="VN:cue:([0-8]):([a-z]+):(\d{1,4}):/);
    const legacy = tag.match(/\bname="VN:build:([1-9]\d?):/);
    let step = Number(target?.[1] ?? legacy?.[1]);
    const kind = block.startsWith("<p:pic")
      ? "picture"
      : block.includes("<c:chart")
        ? "chart"
        : block.includes("<a:tbl>")
          ? "table"
          : block.includes("<a:t>")
            ? "text"
            : "shape";
    let requested = target?.[2];
    // Explicit +objects also works on an ordinary slide or a reflowed
    // template. Leave the running furniture and decorative rules stationary.
    if (objects && !authored) {
      const font = Number(
        block.match(/<a:(?:rPr|defRPr)\b[^>]*\bsz="(\d+)"/)?.[1] || 0,
      );
      if (kind === "shape" || (kind === "text" && font < 1400)) continue;
      const heading = kind === "text" && !hasTitle && font >= 2000;
      if (heading) hasTitle = true;
      step = heading ? 0 : 1;
      requested = heading
        ? "lift"
        : { chart: "grow", picture: "photo", table: "reveal", text: "detail" }[
            kind
          ];
    }
    if (!Number.isInteger(step) || (!objects && !step)) continue;
    const name = !objects
      ? "fade"
      : Object.hasOwn(presets, requested)
        ? requested
        : kind === "text"
          ? "lift"
          : "fade";
    const [preset, subtype, duration, delay] = presets[name];
    const dx =
      name === "marker" ? Math.min(9000, Number(target[3])) / 10000 : 0;
    if (!groups.has(step)) groups.set(step, []);
    groups
      .get(step)
      .push({ id, kind, name, dx, preset, subtype, duration, delay });
  }
  return [...groups.keys()]
    .sort((a, b) => a - b)
    .map((step) => ({ auto: step === 0, targets: groups.get(step) }));
}

function entrance(groups) {
  if (!groups.length) return "";
  let id = 2;
  const par = (attrs, body) =>
    `<p:par><p:cTn id="${++id}" ${attrs}>${body}</p:cTn></p:par>`;
  const start = (t) => `<p:stCondLst><p:cond delay="${t}"/></p:stCondLst>`;
  const children = (body, delay = 0) =>
    start(delay) + "<p:childTnLst>" + body + "</p:childTnLst>";
  const effects = groups
    .map(({ auto, targets }) => {
      const payload = targets
        .map(({ id: spid, preset, subtype, duration, delay, name, dx }, i) => {
          const target = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
          const bhvr = (attrs = "", names = [], dur = duration) =>
            `<p:cBhvr${attrs}><p:cTn id="${++id}" dur="${dur}" fill="hold">${start(0)}</p:cTn>${target}${names.length ? "<p:attrNameLst>" + names.map((n) => "<p:attrName>" + n + "</p:attrName>").join("") + "</p:attrNameLst>" : ""}</p:cBhvr>`;
          const show = `<p:set>${bhvr("", ["style.visibility"], 1)}<p:to><p:strVal val="visible"/></p:to></p:set>`;
          const filter =
            name === "grow"
              ? "wipe(up)"
              : name === "reveal" || name === "track"
                ? "wipe(right)"
                : "fade";
          const mask = `<p:animEffect transition="in" filter="${filter}">${bhvr()}</p:animEffect>`;
          let action = "";
          if (name === "number" || name === "photo") {
            const s = name === "number" ? 85000 : 94200;
            action = `<p:animScale zoomContents="1">${bhvr()}<p:from x="${s}" y="${s}"/><p:to x="100000" y="100000"/></p:animScale>`;
          } else if (name === "lift" || (name === "marker" && dx)) {
            // A short rise of 1.45% of slide height for a heading, or a real
            // data-dependent journey whose endpoint is the final printed mark.
            const path =
              name === "lift" ? "M 0 0.0145 L 0 0 E" : `M -${dx} 0 L 0 0 E`;
            action = `<p:animMotion origin="layout" path="${path}" pathEditMode="relative">${bhvr(' additive="base"', ["ppt_x", "ppt_y"])}</p:animMotion>`;
          }
          return par(
            `presetID="${preset}" presetClass="entr" presetSubtype="${subtype}" fill="hold" nodeType="${i || auto ? "withEffect" : "clickEffect"}"`,
            children(show + mask + action, delay),
          );
        })
        .join("");
      return par(
        'fill="hold"',
        children(
          par('fill="hold"', children(payload)),
          auto ? 0 : "indefinite",
        ),
      );
    })
    .join("");
  const nav = (dir) =>
    `<p:${dir.toLowerCase()}CondLst><p:cond evt="on${dir}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:${dir.toLowerCase()}CondLst>`;
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${effects}</p:childTnLst></p:cTn>${nav("Prev")}${nav("Next")}</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}

export async function applySlideMotion(file, plan, diagnostics, {frames=new Map(),lettering=new Set()}={}) {
  if (!plan.size && !frames.size && !lettering.size) return [];
  const zip = await JSZip.loadAsync(await fs.readFile(file));
  if(lettering.size)await embedLettering(zip,lettering);
  const result = [];
  for (const number of new Set([...plan.keys(),...frames.keys()])) {
    const entry = "ppt/slides/slide" + number + ".xml";
    let xml = uniqueIds(await zip.file(entry).async("string"));
    if (frames.has(number)) xml = pictureFrames(xml, frames.get(number));
    if (!plan.has(number)) {
      zip.file(entry,xml);
      continue;
    }
    const { transition, build, objects } = plan.get(number);
    const groups = build ? groupsIn(xml, objects) : [];
    if (build && !groups.length)
      diagnostics.push({
        code: "SLIDE_BUILD_FALLBACK",
        severity: "info",
        page: number,
        message: "此页没有可依次揭示的内容组，仅保留页面切换。",
      });
    const fx =
      (transition === "none"
        ? ""
        : `<p:transition spd="med" advClick="1">${transitions[transition]}</p:transition>`) +
      entrance(groups);
    if (/<p:(transition|timing)\b/.test(xml)) throw Error("重复的幻灯片动效");
    const edge =
      /<\/p:clrMapOvr>|<p:clrMapOvr\b[^>]*\/>/.exec(xml) ||
      /<\/p:cSld>/.exec(xml);
    if (!edge) throw Error("幻灯片缺少内容节点");
    const offset = edge.index + edge[0].length;
    // PowerPoint's Selection Pane should show the editable object's label.
    const content = xml
      .slice(0, offset)
      .replace(/(name=")VN:(?:cue:[0-8]:[a-z]+:\d{1,4}|build:\d+):/g, "$1");
    zip.file(entry, content + fx + xml.slice(offset));
    result.push({
      page: number,
      transition,
      steps: groups.filter((g) => !g.auto).length,
      ...(objects
        ? {
            objects: groups.flatMap(({ auto, targets }, step) =>
              targets.map(({ id, name, kind, duration, delay }) => ({
                id,
                trigger: auto ? "start" : "click",
                step: auto ? 0 : step + (groups[0].auto ? 0 : 1),
                name,
                kind,
                duration,
                delay,
              })),
            ),
          }
        : {}),
    });
  }
  await fs.writeFile(
    file,
    await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
  );
  return result;
}
