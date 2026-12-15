import { scenes } from "./motion.js";
import { styleContent, styleIds } from "./motion-styles.js";

// Portable, bounded data. This never accepts scripts, expressions or URLs.
export function motionSpec(value) {
  const spec = typeof value === "string" ? JSON.parse(value) : value;
  const invalid = (s) => { throw new Error("动画组件：" + s); };
  if (!spec || typeof spec !== "object" || Array.isArray(spec)) invalid("需要 JSON 对象");
  for (const key of Object.keys(spec)) if (!["style","parameters","content","theme","duration","fps"].includes(key)) invalid("未知字段 " + key);
  const scene = scenes.find((s) => s.id === spec.style);
  if (!scene) invalid("未注册的样式");
  const parameters = spec.parameters ?? {};
  const allowed = new Set([scene.parameter.key,"labels","durations"]);
  for (const [key,value] of Object.entries(parameters)) {
    if (!allowed.has(key)) invalid("未知参数 " + key);
    if (key === scene.parameter.key && (!Number.isFinite(value) || value < scene.parameter.min || value > scene.parameter.max)) invalid("参数越界 " + key);
    if (key === "labels" && (!Array.isArray(value) || value.length > 8 || value.some((s)=>typeof s!=="string" || s.length>70))) invalid("labels 需要短字符串数组");
    if (key === "durations" && (!Array.isArray(value) || value.length !== 3 || value.some((n)=>!Number.isFinite(n)||n<.25||n>8))) invalid("durations 需要三个 0.25–8 秒的值");
  }
  const content = spec.content ?? {};
  if (!content || typeof content !== "object" || Array.isArray(content) || JSON.stringify(content).length > 16000) invalid("内容数据超限");
  for(const key of Object.keys(content)) if(!["title","subtitle","unit","items","links"].includes(key)) invalid("未知内容字段 "+key);
  for(const key of ["title","subtitle","unit"]) if(content[key]!==undefined && (typeof content[key]!=="string" || content[key].length>140)) invalid("内容字段过长 "+key);
  if(content.items!==undefined) {
    if(!Array.isArray(content.items)||content.items.length<1||content.items.length>8) invalid("items 需要 1–8 个条目");
    const ids=new Set();
    for(const item of content.items){
      if(!item||typeof item!=="object"||Array.isArray(item))invalid("条目无效");
      for(const key of Object.keys(item))if(!["id","label","detail","value","shape","color"].includes(key))invalid("未知条目字段 "+key);
      if(typeof item.id!=="string"||!item.id||item.id.length>40||ids.has(item.id))invalid("条目 ID 必须唯一");
      ids.add(item.id);
      if(typeof item.label!=="string"||item.label.length>36)invalid("label 最多 36 字符");
      if(item.detail!==undefined&&(typeof item.detail!=="string"||item.detail.length>70))invalid("detail 最多 70 字符");
      if(item.value!==undefined&&(!Number.isFinite(item.value)||item.value<.1||item.value>120))invalid("value 须为 0.1–120");
      if(spec.style==="geartrain" && item.value!==undefined && (!Number.isInteger(item.value)||item.value<8||item.value>80))invalid("齿数须为 8–80 的整数");
      if(item.shape!==undefined&&!["box","cylinder","plate"].includes(item.shape))invalid("未知形状");
      if(item.color!==undefined&&!/^#[a-f0-9]{6}$/i.test(item.color))invalid("颜色需要六位十六进制");
    }
    if(content.links!==undefined){
      if(!Array.isArray(content.links)||content.links.length>24)invalid("links 最多 24 条");
      for(const e of content.links){
        if(!e||!ids.has(e.from)||!ids.has(e.to)||Object.keys(e).some((k)=>!["from","to","label"].includes(k)))invalid("连线端点需要引用已有条目");
        if(e.label!==undefined&&(typeof e.label!=="string"||e.label.length>24))invalid("连线标签最多 24 字符");
      }
    }
  }
  const theme = spec.theme ?? {};
  if(!theme||typeof theme!=="object"||Array.isArray(theme))invalid("主题无效");
  for(const [key,v] of Object.entries(theme))if(!["background","text","accent"].includes(key)||!/^#[a-f0-9]{6}$/i.test(v))invalid("主题颜色无效");
  const duration=spec.duration??6,fps=spec.fps??8;
  if(!Number.isFinite(duration)||duration<1||duration>12||!Number.isInteger(fps)||fps<4||fps>12||duration*fps>96)invalid("时长 1–12 秒，帧率 4–12，至多 96 帧");
  return {style:scene.id,parameters:{[scene.parameter.key]:scene.parameter.value,...parameters},content:styleIds.has(scene.id)?styleContent(scene.id,content):content,theme,duration,fps};
}

export function motionOptions(spec) {
  return {...spec.parameters,content:spec.content,theme:spec.theme};
}
