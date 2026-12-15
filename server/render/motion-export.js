import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { parseHTML } from "linkedom";
import sharp from "sharp";
import { PDFDocument, PDFDict, PDFName, PDFString, PDFHexString } from "pdf-lib";
import { publicationFigure } from "../../shared/motion-figure.js";
import { scenes } from "../../shared/motion.js";
import { motionSpec, motionOptions } from "../../shared/motion-spec.js";
import { styleIds } from "../../shared/motion-styles.js";
import { escape, fail, hash } from "../core/utils.js";
const exec=promisify(execFile), frameCache=new Map();

export function registerMotion(value, input, ctx) {
  let spec;
  try {spec=motionSpec(value);} catch(e){fail("MOTION_INVALID",e.message,422);}
  const cfg = input.note.renderConfig;
  const defaults = styleIds.has(spec.style) ? scenes.find((scene) => scene.id === spec.style).colors
    : { background: "#fffefa", text: "#263b40", accent: "#20685e" };
  const inherit = !styleIds.has(spec.style) || cfg.appearance === "custom";
  spec.theme = Object.fromEntries(Object.entries(defaults).map(([key, color]) =>
    [key, spec.theme[key] ?? (inherit ? cfg[key] : undefined) ?? color]));
  ctx.motions ??=[];
  if(ctx.motions.length>=12)fail("MOTION_LIMIT","每份成品最多 12 个动画组件",422);
  const id=ctx.motions.length;
  ctx.motions.push({id,spec});
  return {id,spec};
}
export function motionMarkup(value,input,ctx) {
  const {id,spec}=registerMotion(value,input,ctx), svg=publicationFigure(spec.style,0,motionOptions(spec));
  return `<figure class="vn-export-motion" data-vn-motion="${id}" style="position:relative;break-inside:avoid;margin:0 0 10px"><span style="position:absolute;left:0;top:0;font:1px/1 sans-serif;color:${spec.theme.background};white-space:nowrap">VNMOTION${id}MARK</span><img class="vn-motion-snapshot" alt="${escape(spec.content.title||scenes.find((s)=>s.id===spec.style).name)}" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" style="display:block;max-width:100%"><figcaption aria-hidden="true" style="height:22pt;margin:0"></figcaption></figure>`;
}
export function assetMotion(asset) {
  // A name is not proof of semantics. Only an explicitly registered snapshot
  // may be animated; arbitrary SVGs retain their actual authored pixels.
  if(!asset || asset.mime!=="image/svg+xml")return null;
  const {document}=parseHTML(asset.data.toString("utf8")),metadata=document.querySelector('metadata#vibenotes-motion');
  if(!metadata)return null;
  let value;
  try{value=JSON.parse(metadata.textContent);if(value.schema!==1)throw new Error();return motionSpec(value.spec);}catch{fail("MOTION_INVALID","动画图版的模型元数据无效",422,{asset:asset.reference});}
}
export async function motionFrames(spec,signal) {
  const key=hash(JSON.stringify(spec));
  if(frameCache.has(key))return frameCache.get(key);
  const count = Math.ceil(spec.duration * spec.fps), frames = new Array(count);
  const workers = Math.min(3, count);
  await Promise.all(Array.from({ length: workers }, async (_, strand) => {
    for (let i = strand; i < count; i += workers) {
      signal?.throwIfAborted();
      const svg = publicationFigure(spec.style, i / spec.fps, motionOptions(spec));
      frames[i] = await sharp(Buffer.from(svg)).resize({ width: 720 }).png().toBuffer();
    }
  }));
  if(frameCache.size>=8)frameCache.delete(frameCache.keys().next().value);
  const result={frames,width:720,height:(await sharp(frames[0]).metadata()).height};
  frameCache.set(key,result);return result;
}
export async function motionGIF(spec,signal) {
  const {frames}=await motionFrames(spec,signal);
  return sharp(frames,{join:{animated:true}}).gif({loop:0,delay:Math.round(1000/spec.fps),colours:128}).toBuffer();
}

// Locate figure anchors in the actual printed PDF, after all pagination,
// footnote placement and chrome merging. Coordinates are never guessed from
// source page numbers or screen layout.
export async function attachPDFMotion(bytes, placements, outDir, ctx) {
  if(!placements.length)return {bytes,motion:[]};
  const file=outDir+"/motion-locate.pdf";
  await fs.writeFile(file,bytes);
  const {stdout}=await exec(process.env.PDFTOTEXT_PATH||"/usr/bin/pdftotext",["-bbox",file,"-"],{maxBuffer:16*1024*1024,signal:ctx.signal});
  await fs.rm(file,{force:true});
  const {document}=parseHTML(stdout),pages=[...document.querySelectorAll("page")];
  const pdf=await PDFDocument.load(bytes), ocgs=[],initialOn=[],initialOff=[],manifest=[];
  for(const placement of placements){
    const marker="VNMOTION"+placement.id+"MARK";
    let location;
    pages.forEach((p,index)=>{for(const w of p.querySelectorAll("word"))if(w.textContent===marker)location={page:index,x:+w.getAttribute("xMin"),y:+w.getAttribute("yMin")};});
    if(!location)fail("MOTION_PLACEMENT","无法在实际 PDF 定位动画组件",422,{component:placement.id});
    const page=pdf.getPage(location.page),w=placement.width,h=placement.height,x=location.x,y=page.getHeight()-location.y-h;
    if(x<0||y<0||x+w>page.getWidth()+2||y+h>page.getHeight()+2)fail("MOTION_PLACEMENT","动画图版超出物理页",422,{component:placement.id,page:location.page+1});
    const {frames}=await motionFrames(placement.spec,ctx.signal),names=[];
    for(let i=0;i<frames.length;i++){
      const name=`VN_M${placement.id}_F${i}`,ocg=pdf.context.register(pdf.context.obj({Type:"OCG",Name:PDFString.of(name),Usage:{Print:{PrintState:i===0?"ON":"OFF"}}}));
      ocgs.push(ocg);(i===0?initialOn:initialOff).push(ocg);names.push(name);
      const image=await pdf.embedPng(frames[i]),prop=PDFName.of(name),key=page.node.newXObject("VNMotion",image.ref);
      let properties=page.node.Resources().lookupMaybe(PDFName.of("Properties"),PDFDict);
      if(!properties){properties=pdf.context.obj({});page.node.Resources().set(PDFName.of("Properties"),properties);}
      properties.set(prop,ocg);
      const content=`/OC /${name} BDC\nq\n${w} 0 0 ${h} ${x} ${y} cm\n/${key.decodeText()} Do\nQ\nEMC\n`;
      page.node.addContentStream(pdf.context.register(pdf.context.flateStream(content)));
    }
    const step=`this.VNMotionStep(${placement.id},1);`,toggle=`this.VNMotionPlay(${placement.id});`;
    const form=pdf.getForm();
    for(const [label,code,dx] of [["Play / Pause",toggle,0],["Next frame",step,91]]){
      const button=form.createButton(`VNMotion${placement.id}_${dx}`);
      button.addToPage(label,page,{x:x+dx,y:Math.max(2,y-19),width:86,height:16,fontSize:8});
      const js=pdf.context.obj({S:"JavaScript",JS:PDFHexString.fromText(code)});
      button.acroField.getWidgets()[0].dict.set(PDFName.of("A"),js);
    }
    manifest.push({id:placement.id,page:location.page+1,x,y:location.y,width:w,height:h,pageWidth:page.getWidth(),pageHeight:page.getHeight(),spec:placement.spec,frames:frames.length,names});
  }
  pdf.catalog.set(PDFName.of("OCProperties"),pdf.context.obj({OCGs:ocgs,D:{Name:PDFString.of("VibeNotes animation"),BaseState:"OFF",ON:initialOn,OFF:initialOff,Order:ocgs}}));
  const native=manifest.map(({id,names,spec})=>({id,names,delay:Math.round(1000/spec.fps),frame:0,timer:null}));
  const script=`var VNMotionData=${JSON.stringify(native)};var VNMotionDoc=this;function VNMotionStep(id,d){var m=VNMotionData[id];var all=VNMotionDoc.getOCGs();m.frame=(m.frame+d+m.names.length)%m.names.length;for(var i=0;i<all.length;i++){var k=m.names.indexOf(all[i].name);if(k>=0)all[i].state=(k===m.frame);}}function VNMotionPlay(id){var m=VNMotionData[id];if(m.timer){app.clearInterval(m.timer);m.timer=null;}else{m.timer=app.setInterval('VNMotionStep('+id+',1)',m.delay);}}this.VNMotionStep=VNMotionStep;this.VNMotionPlay=VNMotionPlay;`;
  pdf.addJavaScript("VibeNotesMotion",script);
  // The full data + offline interactive renderer travel inside the PDF as well.
  await pdf.attach(Buffer.from(JSON.stringify({schema:1,motion:manifest})),"vibenotes-motion.json",{mimeType:"application/json",description:"Reusable animation styles and content"});
  ctx.diagnostics.push({code:"PDF_MOTION_VIEWER",severity:"info",message:"PDF 已嵌入图层帧和播放按钮；系统预览可播放，外部自动动画需支持 Acrobat JavaScript 的阅读器。"});
  return {bytes:await pdf.save(),motion:manifest};
}
