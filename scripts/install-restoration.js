// Update only the authorized manuscripts and examples through the same API as
// the workbench. Existing histories and unmodified human instructions survive.
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { hash } from "../server/core/utils.js";
import { rewriteAssetReferences } from "../server/core/packages.js";
import { publicationFigure } from "../shared/motion-figure.js";
const url=process.env.VIBENOTES_URL||"http://127.0.0.1:4173",root="examples/research-studio",out="qa/restoration-installed";
const only=process.argv.find((arg)=>arg.startsWith("--only="))?.slice(7).split(",");
await fs.mkdir(out,{recursive:true});
const landing=await fetch(url),cookie=landing.headers.getSetCookie()[0]?.split(";")[0];await landing.text();assert.ok(cookie);
async function request(route,{method="GET",body,type="application/json"}={}){
  const response=await fetch(url+route,{method,headers:{cookie,...(body?{"Content-Type":type}:{})},body:body&&(type==="application/json"?JSON.stringify(body):body),signal:AbortSignal.timeout(130000)});
  if(!response.ok)throw new Error(`${method} ${route}: ${response.status} ${await response.text()}`);
  return response;
}
const installed=JSON.parse(await fs.readFile("qa/showcase/installed.json")),pid=installed.project.id,manifest=JSON.parse(await fs.readFile(root+"/manifest.json")),changes=[];
const project=await (await request(`/api/projects/${pid}`)).json();assert.equal(project.name,manifest.name);
const notes=await (await request(`/api/projects/${pid}/notes`)).json(), assets=new Map((await (await request(`/api/projects/${pid}/assets`)).json()).map((a)=>[a.name,a]));
const jobs=[];
for(const spec of manifest.notes.filter((n)=>n.sourcePages)){
  if (only && !only.includes(spec.id)) continue;
  const record=installed.notes.find((n)=>n.id===spec.id),mapping=new Map();assert.ok(record);
  for(const file of spec.assets){
    const bytes=await fs.readFile(root+"/figures/"+file),sha256=hash(bytes),existing=assets.get(file);
    const name=existing&&existing.sha256!==sha256?path.basename(file,path.extname(file))+"-"+sha256.slice(0,10)+path.extname(file):file;
    if(!assets.has(name))assets.set(name,await (await request(`/api/projects/${pid}/assets?name=${encodeURIComponent(name)}`,{method:"POST",body:bytes,type:"application/octet-stream"})).json());
    else assert.equal(assets.get(name).sha256,sha256);
    if(name!==file)mapping.set(file,name);
  }
  const route=`/api/projects/${pid}/notes/${record.noteId}`,current=await (await request(route)).json();assert.equal(current.title,spec.title);
  const content=rewriteAssetReferences(await fs.readFile(root+"/"+spec.source,"utf8"),mapping),renderConfig={...current.renderConfig,...spec.layout,numbering:{figures:false,tables:false}};
  let note=current;
  if(current.content!==content||!isDeepStrictEqual(current.renderConfig,renderConfig))note=await (await request(route,{method:"PATCH",body:{expectedRevision:current.revision,content,renderConfig}})).json();
  changes.push({id:spec.id,noteId:note.id,previousRevision:current.revision,revision:note.revision,sourcePages:spec.sourcePages});
  jobs.push({id:spec.id,note,route});
}
for(const [type,file,templateId] of [["pdf","style-examples.md","style-paper"],["pptx","style-examples-slides.md","style-clarity"],["html","style-examples.html","style-folio"]]){
  if (only && !only.includes("styles-" + type)) continue;
  const title=`高级动态样式｜${type.toUpperCase()} 可填充示例`,content=await fs.readFile(root+"/"+file,"utf8"),existing=notes.find((n)=>n.title===title);
  let note;
  if(existing){
    const route=`/api/projects/${pid}/notes/${existing.id}`,current=await (await request(route)).json();
    const previous = installed.notes.find((record) => record.noteId === current.id);
    if (current.content !== content && current.revision !== previous?.revision)
      throw new Error(`${title} has an independent revision. Its content was preserved.`);
    note=current.content===content?current:await (await request(route,{method:"PATCH",body:{expectedRevision:current.revision,content}})).json();
  }else note=await (await request(`/api/projects/${pid}/notes`,{method:"POST",body:{title,templateId,content,renderConfig:{columns:1}}})).json();
  jobs.push({id:"styles-"+type,note,route:`/api/projects/${pid}/notes/${note.id}`});
}
// Upgrade only byte-identical, known generated snapshots. A filename alone
// never authorizes replacing a user's image with a reconstructed model.
for(const item of notes){
  if(jobs.some((j)=>j.note.id===item.id)||!["pdf","pptx"].includes(item.type))continue;
  const installedId = installed.notes.find((record) => record.noteId === item.id)?.id || item.id;
  if (only && !only.includes(installedId)) continue;
  const route=`/api/projects/${pid}/notes/${item.id}`;let note=await (await request(route)).json();
  if(!/assets\/motion-|```motion/.test(note.content))continue;
  const fixture=manifest.notes.find((n)=>n.title===note.title),mapping=new Map();
  for(const style of fixture?.models||[]){
    const names=[...note.content.matchAll(/assets\/(motion-[a-z0-9-]+\.svg)/g)].map((m)=>m[1]).filter((name)=>name.startsWith("motion-"+style+"-"));
    for(const name of new Set(names)){
      const previous=assets.get(name);if(!previous)continue;
      const svg=publicationFigure(style,1.6,{theme:fixture.layout}),plain=svg.replace(/<metadata id="vibenotes-motion">[\s\S]*?<\/metadata>/,"");
      if(previous.sha256!==hash(plain))continue;
      const bytes=Buffer.from(svg),newName=path.basename(name,".svg")+"-anim-"+hash(bytes).slice(0,8)+".svg";
      if(!assets.has(newName))assets.set(newName,await (await request(`/api/projects/${pid}/assets?name=${newName}`,{method:"POST",body:bytes,type:"application/octet-stream"})).json());
      mapping.set(name,newName);
    }
  }
  if(mapping.size){const before=note.revision;note=await (await request(route,{method:"PATCH",body:{expectedRevision:note.revision,content:rewriteAssetReferences(note.content,mapping)}})).json();changes.push({id:fixture.id,noteId:note.id,previousRevision:before,revision:note.revision,snapshotMetadataUpgrades:mapping.size});}
  jobs.push({id:installedId,note,route});
}
let previous=[];
if(only)try{previous=JSON.parse(await fs.readFile(out+"/results.json")).receipts;}catch{}
const receipts=[...previous];
for(const job of jobs){
  if(only&&!only.includes(job.id))continue;
  const receipt=await (await request(job.route+"/render",{method:"POST",body:{expectedRevision:job.note.revision}})).json();
  const bytes=Buffer.from(await (await request(receipt.url)).arrayBuffer());assert.equal(hash(bytes),receipt.sha256);
  await fs.writeFile(out+"/"+job.id+"."+job.note.type,bytes);
  const saved={id:job.id,noteId:job.note.id,title:job.note.title,type:job.note.type,pages:receipt.pages,revision:receipt.revision,sha256:receipt.sha256,exportId:receipt.id,engine:receipt.engine.sourceHash,url:receipt.reviewUrl,motionComponents:receipt.motion?.length||0,diagnostics:receipt.diagnostics};
  const before=receipts.findIndex((r)=>r.id===job.id);
  if(before>=0)receipts[before]=saved;else receipts.push(saved);
  const old=installed.notes.findIndex((n)=>n.noteId===job.note.id);
  if(old>=0)installed.notes[old]={...installed.notes[old],...saved};
  else installed.notes.push(saved);
  await fs.writeFile(out+"/results.json",JSON.stringify({project:installed.project,changes,receipts},null,2)+"\n");
  console.log(job.id,`r${receipt.revision}`,receipt.pages,"pages/sections",receipt.motion?.length||0,"animations");
}
installed.activeAssets=assets.size;
await fs.writeFile("qa/showcase/installed.json",JSON.stringify(installed,null,2)+"\n");
console.log("Installed",receipts.length,"verified exports into",pid);
