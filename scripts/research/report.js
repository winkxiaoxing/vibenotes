// Read existing layout receipts and Office relation lists. This report never
// launches a browser, creates projects, or re-renders a manuscript.
import fs from "node:fs/promises";
import JSZip from "jszip";
import assert from "node:assert/strict";
import { DOMParser } from "linkedom";

// Inspect the actual export, including native builds. Each transition is
// attached to the slide, and each timing target must exist on that slide.
async function motionReport(book, run) {
  const rows = run.effects || [];
  let steps = 0, transitions=0, motionPaths=0, scales=0, effects=0;
  const targets = {text:0,picture:0,shape:0,table:0,chart:0};
  for (const effect of rows) {
    const file = book.file("ppt/slides/slide" + effect.page + ".xml");
    assert.ok(file);
    const slide = new DOMParser().parseFromString(
      await file.async("string"),
      "text/xml",
    ).documentElement;
    const all = (name) => [...slide.getElementsByTagName("p:" + name)];
    const ids = (name, attr) =>
      all(name).map((node) => node.getAttribute(attr));
    const transition = all("transition");
    assert.equal(transition.length, Number(effect.transition!=="none"), file.name);
    if (transition.length) {
      transitions++;
      assert.equal(transition[0].parentNode, slide);
      assert.equal(transition[0].firstElementChild.nodeName, "p:" + effect.transition);
    }
    assert.equal(new Set(ids("cNvPr","id")).size,all("cNvPr").length,file.name);
    const shapeIds = new Set(ids("cNvPr", "id"));
    const timingIds = ids("cTn", "id");
    assert.equal(new Set(timingIds).size, timingIds.length, file.name);
    for (const id of ids("spTgt", "spid"))
      assert.ok(shapeIds.has(id), file.name + " -> " + id);
    const clicks = ids("cTn", "nodeType").filter(
      (v) => v === "clickEffect",
    ).length;
    assert.equal(clicks, effect.steps, file.name);
    assert.equal(all("timing").length, clicks || effect.objects?.length ? 1 : 0);
    if (effect.objects) {
      const realIds = all("animEffect").map(node=>node.getElementsByTagName("p:spTgt")[0]?.getAttribute("spid"));
      assert.deepEqual(realIds,effect.objects.map(o=>o.id),file.name);
      assert.equal(new Set(realIds).size,realIds.length,file.name);
      for(const {kind} of effect.objects)targets[kind]++;
      assert.equal(all("animScale").length,effect.objects.filter(o=>["photo","number"].includes(o.name)).length,file.name);
      assert.ok(all("animMotion").length >= effect.objects.filter(o=>o.name==="lift").length,file.name);
    }
    effects+=all("animEffect").length;
    motionPaths+=all("animMotion").length;
    scales+=all("animScale").length;
    if (clicks) assert.ok(all("animEffect").length >= clicks);
    steps += clicks;
  }
  return { transitions,clicks:steps,effects,motionPaths,scales,targets };
}
const json = async (f) => JSON.parse(await fs.readFile(f, "utf8"));
const catalog = await json("qa/foundation/publications.json");
const packed = Object.values(
  (await json("library-previews/foundation.json")).entries,
);
const paper = [],
  decks = [],
  interactive = [];
const docs = [
  ...catalog.templates,
  ...catalog.professional,
  ...catalog.samples,
];
const ratio = (x) => Number(x.toFixed(4));
const layout = async (file, type) => {
  const source = file.includes("/showcase/")
    ? file.replace(/document\.[a-z]+$/, "")
    : file.replace(/\.[a-z]+$/, ".");
  return json(source + "layout.json");
};
for (const entry of docs) {
  const file = entry.output,
    type = file.split(".").at(-1);
  const legacy = file.includes("/professional/");
  const id = entry.code || entry.id;
  if (type === "pptx") {
    const book = await JSZip.loadAsync(await fs.readFile(file));
    const xml = Object.keys(book.files);
    const count = (re) => xml.filter((f) => re.test(f)).length;
    const run = await layout(file, type);
    const media = run.objects.filter((o) =>
      ["chart", "image", "table"].includes(o.kind),
    );
    let rehearsal;
    const timing = await motionReport(book, run);
    if (timing.transitions || timing.effects) {
      const row = packed.find(
        (r) => r.kind === "templates" && r.id === entry.id,
      );
      assert.equal(
        row?.artifact?.sha256,
        entry.sha256,
        "Wrong slideshow for " + id,
      );
      assert.equal(
        row.rehearsal?.length,
        run.slides,
        "Missing browser slides for " + id,
      );
      for (const { page, transition, steps, objects } of run.effects) {
        const frame = row.rehearsal[page - 1];
        assert.equal(frame.transition, transition);
        assert.equal(frame.steps, steps);
        if(objects?.length) {
          assert.equal(frame.actions.length,steps+1);
          const real=frame.actions.flatMap((group,step)=>group.map(({id,kind,delay,duration,sheet})=>{
            assert.ok(sheet>=0&&sheet<frame.sheets);
            return {id,kind,delay,duration,step};
          }));
          assert.deepEqual(real,objects.map(({id,kind,delay,duration,step})=>({id,kind,delay,duration,step})),id+" page "+page);
        }
      }
      rehearsal = {
        states: run.slides + timing.clicks,
        bytes: row.rehearsal.reduce((sum, frame) => sum + frame.strip.bytes, 0),
      };
    }
    decks.push({
      id,
      file,
      slides: run.slides,
      ...timing,
      rehearsal,
      notes: count(/^ppt\/notesSlides\/notesSlide\d+.xml$/),
      charts: count(/^ppt\/charts\/chart\d+.xml$/),
      tables: media.filter((o) => o.kind === "table").length,
      workbooks: count(/^ppt\/embeddings\/.+\.xlsx$/),
      largestMediaArea: ratio(
        Math.max(
          0,
          ...media.map((o) => (o.w * o.h) / (run.width * run.height)),
        ),
      ),
      mediaDefinition:
        "按版面回执中独立记录的图片、原生表图外接矩形面积计算。文字分栏和线条不计入。",
    });
  }
  if (type === "html") {
    const report = await json(
      legacy
        ? file.replace(".html", ".report.json")
        : file.includes("/showcase/")
          ? file.replace("document.html", "report.json")
          : entry.report,
    );
    interactive.push({
      id,
      file,
      sections: report.pages,
      mobileWidth: report.mobileWidth,
    });
  }
  if (type === "pdf") {
    const pdf = file;
    const run = await layout(pdf, "pdf");
    if (run.balance) {
      const pages = run.balance;
      paper.push({
        id,
        file: pdf,
        pages: pages.length,
        kind: "balanced",
        minFit: Math.min(...pages.map((p) => p.fit)),
        maxPlateHeight: Math.max(...pages.map((p) => p.largest || 0)),
        fits: pages.map((p) => p.fit),
      });
    } else {
      const m = run.pages;
      paper.push({
        id,
        file: pdf,
        pages: m.length,
        kind: "journal",
        minColumnFill: Math.min(...m.flatMap((p) => p.fill)),
        maxPlateArea: Math.max(
          ...m.flatMap((p) => p.floats.map((f) => f.area)),
        ),
        overflow: m.flatMap((p) => p.overflow),
        footnotes: m.flatMap((p) => p.footnotes).length,
      });
    }
  }
}
const art = await json("qa/foundation/plates.json");
const report = {
  engine: catalog.engine,
  templates: catalog.templates.length + catalog.professional.length,
  research: catalog.samples.length,
  cases: catalog.cases,
  previews: catalog.verifiedPreviews,
  svg: art.artwork.length,
  posters: catalog.professional.filter((t) => t.id.startsWith("poster-"))
    .length,
  graphicExperiments: art.posters.length,
  definitions: {
    minFit: "正文区末端位置与可排高度的比例，不等同于像素覆盖率。",
    maxPlateHeight: "正文图表连同图题相对可排高度的最大比例。",
    minColumnFill: "按每一栏的排字高度测量。",
    maxPlateArea: "单个浮动对象（含图注）与版心的面积比。",
  },
  paper,
  decks,
  interactive,
};
await fs.writeFile(
  "qa/foundation/edition.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  paper.length,
  "print works",
  paper.reduce((a, p) => a + p.pages, 0),
  "pages",
);
console.log(
  decks.map((d) => [
    d.id,
    d.slides,
    d.notes,
    d.charts,
    d.tables,
    d.largestMediaArea,
  ]),
);
console.log(interactive.map((d) => [d.id, d.sections, d.mobileWidth]));
