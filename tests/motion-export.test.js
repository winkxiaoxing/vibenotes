import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import JSZip from "jszip";
import sharp from "sharp";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { PDFDocument, PDFDict, PDFName } from "pdf-lib";
import { harness } from "./harness.js";
import { motionSpec } from "../shared/motion-spec.js";
import { serialQueue, styleScenes } from "../shared/motion-styles.js";
import { sceneSVG } from "../shared/motion.js";
import { publicationFigure } from "../shared/motion-figure.js";
import { assetMotion } from "../server/render/motion-export.js";

test("visual styles accept unrelated content and keep data out of executable markup", () => {
  for(const style of styleScenes){
    const content={title:"任意内容 <script>",items:[{id:"one",label:"物流复核",value:2},{id:"two",label:"知识检索",value:3}],links:[{from:"one",to:"two",label:"交接"}]};
    if(style.id==="geartrain")content.items.forEach((v,i)=>v.value=[18,30][i]);
    const spec=motionSpec({style:style.id,content});
    const svg=sceneSVG(style.id,1.2,{content:spec.content});
    assert.ok(svg.includes("物流复核") && svg.includes("知识检索"));
    assert.ok(svg.includes("&lt;script&gt;"));
    assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
  }
  assert.throws(()=>motionSpec({style:"storyboard",content:{items:[{id:"a",label:"one"},{id:"a",label:"two"}]}}));
  assert.throws(()=>motionSpec({style:"storyboard",fps:120}));
  const state=serialQueue(10,1,[2,3]);
  assert.equal(state.completed,2);
  assert.ok(state.queues[0]>0);
  assert.equal(assetMotion({name:"motion-transport-custom.svg",mime:"image/svg+xml",data:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><text>My own drawing</text></svg>')}),null);
  const authored=assetMotion({mime:"image/svg+xml",data:Buffer.from(publicationFigure("storyboard",1,{speed:.5,content:{title:"Different content $1 & $&",items:[{id:"a",label:"One"},{id:"b",label:"Two"}]}}))});
  assert.equal(authored.parameters.speed,.5);
  assert.equal(authored.content.title,"Different content $1 & $&");
});

test("actual PDF carries OCG animation and actual PPTX carries multiple moving frames", {timeout:120000}, async () => {
  const h=await harness();
  try{
    const p=await h.store.createProject({name:"Animation portability"});
    const spec={style:"transport",duration:2,fps:4,content:{title:"Evidence handover",items:[{id:"a",label:"Measure"},{id:"b",label:"Review"},{id:"c",label:"Publish"}],links:[{from:"a",to:"b"},{from:"b",to:"c"}]}};
    const content="<!-- layout: content -->\n## Animation evidence\n\n```motion\n"+JSON.stringify(spec)+"\n```\n\nNative text remains editable and searchable.";
    for(const type of ["pdf","pptx"]){
      const n=await h.store.createNote(p.id,{title:type+" animation",type,content});
      const r=await h.renderer.render(p.id,n.id,{expectedRevision:n.revision});
      assert.equal(r.motion.length,1);
      const file=await fs.readFile(h.dir+"/"+r.file);
      if(type==="pdf"){
        const doc=await PDFDocument.load(file);
        const props=doc.catalog.lookup(PDFName.of("OCProperties"));
        assert.equal(props.lookup(PDFName.of("OCGs")).size(),8);
        assert.equal(doc.getForm().getFields().length,2);
        assert.equal(r.motion[0].frames,8);
        const names=doc.catalog.lookup(PDFName.of("Names"),PDFDict),actions=names.lookup(PDFName.of("JavaScript"),PDFDict).lookup(PDFName.of("Names"));
        const js=doc.context.lookup(actions.get(1)).lookup(PDFName.of("JS")).decodeText();
        const layers=r.motion[0].names.map((name,i)=>({name,state:i===0})),timers=[];
        const native={getOCGs:()=>layers,app:{setInterval:(expression,delay)=>{timers.push({expression,delay});return 1;},clearInterval:(id)=>assert.equal(id,1)}};
        vm.createContext(native);vm.runInContext(js,native);
        native.VNMotionStep(0,1);
        assert.equal(layers.filter((l)=>l.state).length,1);
        assert.equal(layers[1].state,true);
        native.VNMotionPlay(0);assert.equal(timers[0].delay,250);
        vm.runInContext(timers[0].expression,native);assert.equal(layers[2].state,true);
        native.VNMotionPlay(0);assert.equal(native.VNMotionData[0].timer,null);
      }else{
        const zip=await JSZip.loadAsync(file);
        const gif=Object.keys(zip.files).find((name)=>/^ppt\/media\/.+\.gif$/.test(name));
        assert.ok(gif,"native GIF part is missing");
        const bytes=await zip.file(gif).async("nodebuffer"),meta=await sharp(bytes,{animated:true}).metadata();
        assert.equal(meta.pages,8);
        assert.equal(meta.loop,0);
        const first=await sharp(bytes,{page:0}).png().toBuffer(),last=await sharp(bytes,{page:7}).png().toBuffer();
        assert.notDeepEqual(first,last,"embedded frames must actually change");
        assert.equal(r.pages,1);
      }
    }
  }finally{await h.close();}
});


test("local research manuscript retains five populated pages with playback controls", { timeout: 120000 }, async (t) => {
  const sampleDir = "examples/research-studio";
  const manifest = await fs.readFile(`${sampleDir}/manifest.json`, "utf8").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (manifest === null) return t.skip("Local research manuscript was not supplied");

  const h = await harness();
  try {
    const project = await h.store.createProject({ name: "Manuscript pagination" });
    await h.store.templateAssets(project.id);
    const code = await fs.readFile(`${sampleDir}/image-lab.js`, "utf8");
    const { ImageLab } = vm.runInNewContext(code + "\n;({ImageLab})");
    const image = ImageLab.render(950, 400, Math.PI / 10);
    const pixels = ImageLab.combine(950, 400, image.rgb, image.depth, "split", 0.54);
    const plate = await sharp(Buffer.from(pixels), {
      raw: { width: 950, height: 400, channels: 4 },
    }).png().toBuffer();
    await h.store.uploadAsset(project.id, "render-plate.png", plate);

    const sample = JSON.parse(manifest).notes.find((note) => note.id === "nerf-paper");
    const template = h.store.template(sample.templateId);
    const article = await h.store.createNote(project.id, {
      title: sample.title,
      templateId: sample.templateId,
      content: await fs.readFile(`${sampleDir}/${sample.source}`, "utf8"),
      renderConfig: { ...template.renderConfig, ...sample.layout },
    });
    const result = await h.renderer.render(project.id, article.id, { expectedRevision: article.revision });
    assert.equal(result.pages, 5);
    assert.equal(result.motion.length, 2);
    const text = execFileSync(process.env.PDFTOTEXT_PATH || "/usr/bin/pdftotext", [
      "-layout", `${h.dir}/${result.file}`, "-",
    ], { maxBuffer: 16e6 }).toString();
    assert.ok(text.split("\f").slice(0, -1).every((page) => page.trim().length > 100));
  } finally {
    await h.close();
  }
});
