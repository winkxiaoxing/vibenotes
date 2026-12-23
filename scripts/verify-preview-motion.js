import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import vm from "node:vm";
import sharp from "sharp";
import { harness } from "../tests/harness.js";
import { getBrowser } from "../server/render/browser.js";
const h=await harness(), results=[],out="qa/preview-motion";
await fs.mkdir(out,{recursive:true});
let page;
try{
  const p=await h.store.createProject({name:"Preview geometry regression"});
  for(const name of ["image-lab.js"])
    await h.store.uploadAsset(p.id,name,await fs.readFile("tests/fixtures/render-lab/"+name));
  const {ImageLab}=vm.runInNewContext((await fs.readFile("tests/fixtures/render-lab/image-lab.js","utf8"))+"\n;({ImageLab})");
  const sample=ImageLab.render(950,400,Math.PI/10),pixels=ImageLab.combine(950,400,sample.rgb,sample.depth,"split",.54);
  await h.store.uploadAsset(p.id,"render-plate.png",await sharp(Buffer.from(pixels),{raw:{width:950,height:400,channels:4}}).png().toBuffer());
  // Other illustrative pictures are not needed for this canvas-based document.
  const html=await fs.readFile("tests/fixtures/render-lab/optics.html","utf8");
  const n=await h.store.createNote(p.id,{title:"成像实验室缩放回归",templateId:"style-observatory",content:html});
  const r=await h.renderer.render(p.id,n.id,{expectedRevision:n.revision});
  page=await (await getBrowser()).newPage({viewport:{width:1600,height:1000}});
  const errors=[];page.on("pageerror",(e)=>errors.push(e.stack || e.message));
  await page.goto(h.url+`/?project=${p.id}&note=${n.id}&export=${r.id}`);
  await page.waitForFunction(()=>!!document.querySelector('.vn-artifact-frame'));
  const frame=page.frameLocator('.vn-artifact-frame');
  await frame.locator('#scene').waitFor();
  await frame.locator('html').evaluate(()=>window.__VIBENOTES_READY__);
  const logical=await frame.locator('html').evaluate(()=>innerWidth);
  for(const zoom of [100,70,40,130,100]){
    await page.evaluate((zoom)=>{const host=document.querySelector('.vn-artifact[data-mime="text/html"]');host.dataset.zoom=zoom;host.vnApplyZoom();},zoom);
    await page.evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await frame.locator('html').evaluate(()=>innerWidth),logical,"Magnification must not reflow the logical document");
    const geometry=await page.locator('.vn-artifact-frame').evaluate((f)=>{const r=f.getBoundingClientRect(),host=f.closest('.vn-artifact'),p=host.getBoundingClientRect();return {width:r.width,height:r.height,logicalWidth:f.clientWidth,border:f.offsetWidth-f.clientWidth,hostWidth:host.clientWidth,hostHeight:host.clientHeight,x:r.x,hostX:p.x};});
    assert.ok(Math.abs(geometry.width-(logical+geometry.border)*zoom/100)<2,JSON.stringify({zoom,logical,geometry}));
    assert.ok(Math.abs(geometry.height-geometry.hostHeight)<2);
    if(zoom<=100)assert.ok(geometry.x>=geometry.hostX && geometry.x+geometry.width<=geometry.hostX+geometry.hostWidth+2);
    results.push({case:"html-fixed-viewport",zoom,logicalWidth:logical,geometry,status:"passed"});
    if(zoom===70)await page.screenshot({path:out+"/html-70.png"});
  }
  await page.evaluate(()=>{const host=document.querySelector('.vn-artifact');host.dataset.zoom=70;host.vnApplyZoom();});
  await page.evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const scene=frame.locator("#scene"), before=await scene.evaluate((e)=>e.toDataURL());
  const depthButton=frame.getByRole('button',{name:'深度',exact:true});
  await depthButton.evaluate((button)=>button.scrollIntoView({block:'center',behavior:'instant'}));
  await frame.locator('html').evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const target=await depthButton.evaluate((button)=>{const r=button.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
  const viewport=await page.locator('.vn-artifact-frame').evaluate((f)=>{const r=f.getBoundingClientRect();return {x:r.x,y:r.y,scale:r.width/f.offsetWidth,border:f.clientLeft};});
  await page.mouse.click(viewport.x+(target.x+viewport.border)*viewport.scale,viewport.y+(target.y+viewport.border)*viewport.scale);
  await frame.locator('html').evaluate(()=>new Promise((r)=>requestAnimationFrame(r)));
  assert.equal(await depthButton.getAttribute('aria-pressed'),'true',JSON.stringify({target,viewport,errors}));
  await frame.locator('html').evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.notEqual(await scene.evaluate((e)=>e.toDataURL()),before);
  await frame.locator("#yaw").fill("-30");
  await frame.locator('html').evaluate(()=>new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  assert.notEqual(await scene.evaluate((e)=>e.toDataURL()),before);
  results.push({case:"scaled-html-still-interactive",status:"passed"});
  const spec={style:"transport",duration:4,fps:6,content:{title:"同一样式，不同内容",items:[{id:"a",label:"取样"},{id:"b",label:"复核"},{id:"c",label:"归档"}],links:[{from:"a",to:"b"},{from:"b",to:"c"}]}};
  for(const type of ["pdf","pptx"]){
    const note=await h.store.createNote(p.id,{title:type+" portable animation",type,content:"<!-- layout: content -->\n## 可填充的动态样式\n\n```motion\n"+JSON.stringify(spec)+"\n```\n\n同一份源数据控制画面、动画和导出。"});
    const receipt=await h.renderer.render(p.id,note.id,{expectedRevision:note.revision});
    await fs.copyFile(path.join(h.dir,receipt.file),out+"/dynamic-example."+type);
    await page.goto(h.url+`/?project=${p.id}&note=${note.id}&export=${receipt.id}`);
    await page.locator('.vn-pdf-motion').waitFor({timeout:5000});
    const stage=page.locator('.vn-pdf-motion').first();
    await stage.hover();
    const first=await stage.locator('svg').innerHTML();
    await stage.getByRole('button',{name:'播放',exact:true}).click();
    await page.waitForFunction(()=>+(document.querySelector('.vn-pdf-motion')?.dataset.time||0)>.4);
    assert.notEqual(await stage.locator('svg').innerHTML(),first);
    await stage.getByRole('button',{name:'暂停',exact:true}).click();
    for(const zoom of [70,40,130,100]){
      await page.evaluate((zoom)=>{const host=document.querySelector('.vn-artifact');host.dataset.zoom=zoom;host.vnApplyZoom();},zoom);
      await page.locator('.vn-pdf-motion').waitFor();
      const geometry=await page.locator('.vn-pdf-motion').first().evaluate((e)=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return {left:r.x-p.x,top:r.y-p.y,right:r.right-p.x,bottom:r.bottom-p.y,pageWidth:p.width,pageHeight:p.height};});
      assert.ok(geometry.left>=-1&&geometry.top>=-1&&geometry.right<=geometry.pageWidth+1&&geometry.bottom<=geometry.pageHeight+1);
      if(zoom===70){
        const scaled=page.locator('.vn-pdf-motion').first();await scaled.hover();
        const at=+(await scaled.getAttribute('data-time'));
        await scaled.getByRole('button',{name:'播放',exact:true}).click();
        await page.waitForFunction((before)=>+(document.querySelector('.vn-pdf-motion')?.dataset.time||0)>before+.2,at);
        await scaled.getByRole('button',{name:'暂停',exact:true}).click();
      }
      results.push({case:type+"-animation-follows-physical-page",zoom,geometry,status:"passed"});
    }
    await page.screenshot({path:out+"/"+type+"-animation.png"});
    const layer=page.locator('.vn-pdf-motion').first(), previous=await layer.locator('svg').innerHTML();
    await layer.getByRole('slider',{name:'传输速度'}).fill("2");
    assert.notEqual(await layer.locator('svg').innerHTML(),previous);
    results.push({case:type+"-animation-parameter-control",status:"passed"});
  }
  assert.deepEqual(errors,[]);
  results.push({case:"browser-errors",errors,status:"passed"});
}catch(error){
  if(page){
    await page.screenshot({path:out+"/failure.png"}).catch(()=>{});
    console.error(await page.evaluate(async()=>{
      const host=document.querySelector('.vn-artifact'), canvas=host?.querySelector('canvas');
      let attachments;
      if(host?.dataset.mime==='application/pdf'){
        const lib=await import('/vendor/pdf.mjs');
        const pdf=await lib.getDocument({data:new Uint8Array(await (await fetch(host.dataset.url)).arrayBuffer())}).promise;
        const all=await pdf.getAttachments();
        attachments=Object.fromEntries(Object.entries(all||{}).map(([k,v])=>[k,{filename:v.filename,length:v.content?.length,preview:new TextDecoder().decode(v.content).slice(0,250)}]));
      }
      return {mime:host?.dataset.mime,ready:canvas?.dataset.ready,errors:[...document.querySelectorAll('.vn-error,#toastroot')].map((e)=>e.textContent),attachments};
    }));
  }
  throw error;
}finally{
  await fs.writeFile(out+"/results.json",JSON.stringify(results,null,2)+"\n");
  await page?.close();await h.close();
}
console.log(JSON.stringify({cases:results.length,failed:results.filter((r)=>r.status!=="passed")}));
