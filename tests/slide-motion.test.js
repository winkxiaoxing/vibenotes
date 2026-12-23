import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import JSZip from "jszip";
import PptxGenJS from "pptxgenjs";
import { md } from "../server/render/markdown.js";
import { applySlideMotion,cue,slideMotion } from "../server/render/slide-motion.js";
import { stepsIn } from "../scripts/foundation/slide-rehearsal.js";
import { checkReviewTable } from "../shared/academic-masters.js";

const parse = s=>slideMotion(md.parse(s,{}),1);
test("Slide motion accepts independent objects, keeps builds, ignores code fences",()=>{
  assert.equal(parse("```md\n<!-- motion: wipe+objects -->\n```"),undefined);
  assert.equal(parse("<!-- motion: none -->"),undefined);
  assert.deepEqual(parse("<!-- motion: none+objects -->"),{transition:"none",build:true,objects:true});
  assert.equal(parse("<!-- motion: wipe+build -->").objects,false);
  for(const s of ["<!-- motion: fade+objects -->\n<!-- motion: push -->","<!-- motion: zoom -->","<!-- motion: none+build -->"])
    assert.throws(()=>parse(s),{code:"SLIDE_MOTION"});
});

test("The native animation target and browser step address the same editable object",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"vn-motion-check-"));
  try{
    const file=path.join(dir,"check.pptx");
    const ppt=new PptxGenJS();
    ppt.layout="LAYOUT_WIDE";
    const first=ppt.addSlide();
    const title={x:1,y:.42,w:10,h:.55,fontSize:28};
    first.addText("位置误差", {...title,...cue(0,"lift","位置误差")});
    first.addTable([["步距","误差"],["0.5°","2.836 mm"]],{x:1,y:1.5,w:5,h:1,autoPage:false,...cue(1,"reveal","核对表")});
    first.addShape(ppt.ShapeType.ellipse,{x:5,y:3,w:.2,h:.2,...cue(1,"marker","阈值",.3)});
    first.addText("2.836 mm",{...title,y:4,...cue(2,"number","峰值")});
    const legacy=ppt.addSlide();
    legacy.addText("旧版",{...title,objectName:"VN:build:1:题名"});
    const plain=ppt.addSlide();
    plain.addText("无模板标题",title);
    plain.addText("新的正文",{...title,y:2,fontSize:16});
    plain.addText("页码",{...title,y:7,fontSize:10});
    const cover=ppt.addSlide();
    cover.addText("自动入场",{...title,...cue(0,"lift","封面")});
    const plan=new Map(["none+objects","wipe+build","push+objects","fade+objects"].map((tag,i)=>[i+1,parse("<!-- motion: "+tag+" -->")]));
    await ppt.writeFile({fileName:file});
    const diagnostics=[];
    const result=await applySlideMotion(file,plan,diagnostics);
    assert.deepEqual(diagnostics,[]);
    assert.deepEqual(result.map(e=>e.steps),[2,1,1,0]);
    const zip=await JSZip.loadAsync(await fs.readFile(file));
    const xml=await zip.file("ppt/slides/slide1.xml").async("string");
    assert.doesNotMatch(xml,/VN:cue|p:transition/);
    const ids=[...xml.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const {id} of result[0].objects) assert.ok(ids.includes(id));
    const {actions,transition}=stepsIn(xml);
    assert.equal(transition,"none");
    assert.deepEqual(actions.map(row=>row.map(o=>o.effect)),[["move"],["right","move"],["scale"]]);
    assert.deepEqual(actions[1][1].from,[-.3,0]);
    assert.deepEqual(actions.flat().map(t=>t.id),result[0].objects.map(o=>o.id));
    const build=stepsIn(await zip.file("ppt/slides/slide2.xml").async("string"));
    assert.equal(build.transition,"wipe");
    assert.equal(build.initial.size,0);
    assert.equal(build.actions[1][0].effect,"fade");
    assert.deepEqual(result[2].objects.map(o=>o.name),["lift","detail"]);
    assert.equal(result[3].objects[0].trigger,"start");
  }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test("Academic tables reject ambiguous denominators, mixed limits and empty totals",()=>{
  const verify=(key,rows)=>checkReviewTable("review-"+key,[rows[0].map(()=> "栏"),...rows.map(r=>r.map(String))]);
  assert.ok(verify("rates",[["甲",0,8,"早","甲"],["乙",8,8,"晚","乙"]]));
  assert.ok(!verify("rates",[["甲",0,0,"早","甲"],["乙",2,1,"晚","乙"]]));
  assert.ok(!verify("trials",[["甲",2,8,"A"],["乙",5,7,"B"],["丙",6,8,"C"]]));
  assert.ok(!verify("mix",[["甲",0,"A","A"],["乙",0,"B","B"],["丙",0,"C","C"]]));
  assert.ok(!verify("sweep",[["A",0,1],["B",2,2],["C",3,2]]));
});

