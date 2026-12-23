import fs from "node:fs/promises";
import { styleScenes } from "../shared/motion-styles.js";
import { motionExamples } from "../shared/motion-examples.js";
import { escape } from "../server/core/utils.js";
const chosen = [...styleScenes.map((scene) => [scene, motionExamples[scene.id][0]]),
  [styleScenes[0], motionExamples.storyboard[1]]];
const specs = chosen.map(([scene, sample]) => ({
  scene, title: sample.content.title, description: sample.usage,
  time: sample.time,
  spec: { style: scene.id, content: sample.content, theme: sample.theme, parameters: sample.parameters,
    duration: sample.duration, fps: 8 },
}));
const root="qa/components/style-reference";
await fs.mkdir(root,{recursive:true});
await fs.writeFile(root+"/style-examples.md",specs.map(({scene,title,description,spec},i)=>`# ${i+1}. ${scene.name}\n\n${description}\n\n\`\`\`motion\n${JSON.stringify(spec,null,2)}\n\`\`\`\n\n**填充内容：** ${title}。数据与视觉样式分别维护。`).join("\n\n<!-- pagebreak -->\n\n")+"\n");
await fs.writeFile(root+"/style-examples-slides.md",specs.map(({scene,title,description,spec},i)=>`<!-- layout: content -->\n## ${i+1}. ${scene.name}\n\n\`\`\`motion\n${JSON.stringify(spec,null,2)}\n\`\`\`\n\n${title}。${description}`).join("\n\n---\n\n")+"\n");
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>可填充的高级动态样式</title><style>body{margin:0;background:#f7f5ef;color:#263e40;font:15px/1.7 'Noto Sans CJK SC',sans-serif}main{max-width:1100px;margin:auto;padding:32px}header{padding-bottom:25px;border-bottom:1px solid #c4d3c8}h1{font-size:34px}h2{font-size:25px;margin:0 0 8px}section{padding:32px 0;border-bottom:1px solid #c4d3c8}p{max-width:72ch;color:#5a706a}.vn-motion{max-width:960px}@media(max-width:600px){main{padding:18px}h1{font-size:27px}}</style><script src="vibenotes:motion"></script></head><body><main><header><h1>可填充的高级动态样式</h1><p>八种视觉规则，九组可替换的内容。第一章与第九章复用同一个手绘组件，分别表达采样交接与课程评审。</p></header>${specs.map(({scene,title,description},i)=>`<section data-vn-page="style-${i}" data-vn-title="${escape(scene.name)}"><h2>${i+1}. ${escape(scene.name)}</h2><p>${escape(description)}</p><div id="style-${i}"></div></section>`).join("")}</main><script>const styles=${JSON.stringify(specs.map(({spec})=>spec)).replace(/</g,"\\u003c")};window.__VIBENOTES_READY__=Promise.resolve().then(()=>styles.forEach((s,i)=>VibeNotesMotion.mount('#style-'+i,s.style,{...s.parameters,content:s.content,theme:s.theme,autoplay:false,time:0,duration:s.duration})));</script></body></html>`;
await fs.writeFile(root+"/style-examples.html",html+"\n");
console.log("Wrote 9 examples using 8 reusable styles, including the same style with unrelated content.");
