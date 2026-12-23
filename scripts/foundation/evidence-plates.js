// Data plates used in case studies. Rebuild with node scripts/foundation/evidence-plates.js
import { apple, audioModel, rotunda } from "../../shared/publication-data.js";
import fs from "node:fs/promises";
const root = "templates/_assets/studio-";
const w = 1200;
const save = (id, height, title, art) =>
  fs.writeFile(
    root + id + ".svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"><title>${title}</title>\n${art}\n</svg>\n`,
  );
const line = (d, stroke, w = 2, attr = "") =>
  `<path d="${d}" stroke="${stroke}" fill="none" stroke-width="${w}" ${attr}/>`;
const box = (x, y, w, h, fill, stroke = "none", sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const disc = (x, y, r, f, s = "none", w = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const array = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mono = "Liberation Mono",
  sans = "Noto Sans CJK SC",
  roman = "Noto Serif CJK SC",
  display = "DejaVu Sans";
const type = (x, y, txt, size, c, w = 500, face = sans, anchor = "start") =>
  `<text x="${x}" y="${y}" font-family="${face},sans-serif" font-weight="${w}" font-size="${size}" fill="${c}" text-anchor="${anchor}">${txt}</text>`;
const grp = (x, y, txt, scale = 1) =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${txt}</g>`;
const ink = "#142839",
  warm = "#efece4",
  red = "#b4371b",
  stone = "#595649",
  jade = "#003d31",
  mint = "#ceff78",
  cream = "#fffcee",
  sky = "#99f1f0",
  navy = "#051a32",
  orange = "#ff8849";

const fmt = n=>n.toLocaleString("en-US");
const pp = (n,base)=>(n*100/base).toFixed(1)+"%";
const total = d=>d.product+d.service, gross=d=>d.productGross+d.serviceGross;
const [first,prior,current] = apple;
const bridge = [
  ["FY23  /  净销售额", total(prior)], ["产品变动",current.product-prior.product],
  ["服务变动",current.service-prior.service],["FY24  /  净销售额",total(current)]
];
await save("sales-bridge",224,"净销售额调节表，百万美元",
  bridge.map(([label,v],i)=>{
    const x=300*i,highlight=i===3,color=highlight?mint:jade;
    return box(x,0,300,224,highlight?jade:["#dceadf","#f9e9d9","#dbf3c4"][i])+
      type(x+24,56,label,27,color,600)+type(x+24,139,(i===2?"+":"")+fmt(v),54,i===1?red:color,700,display)+type(x+24,194,["BASE","PRODUCTS","SERVICES","TOTAL"][i],22,color,600,mono)
  }).join(""));
await save("gross-split",404,"产品与服务毛利，百万美元",
  box(0,0,1200,404,"#e9f0e8")+
  type(38,54,"毛利构成    /    百万美元",29,jade,700)+
  box(736,32,24,24,jade)+type(775,55,"产品",25,jade)+
  box(899,32,24,24,"#bbdf77")+type(937,55,"服务",25,jade)+
  apple.map((d,i)=>{
    const y=93+i*98,k=820/190000,w1=d.productGross*k,w2=d.serviceGross*k;
    return type(39,y+44,"FY"+d.year,29,jade,700,mono)+
      box(186,y,w1,68,jade)+box(186+w1,y,w2,68,"#bbdf77")+
      type(186+w1/2,y+44,fmt(d.productGross),31,cream,600,mono,"middle")+
      type(186+w1+w2/2,y+44,fmt(d.serviceGross),31,jade,600,mono,"middle")+
      type(1164,y+44,fmt(gross(d)),32,jade,700,mono,"end");
  }).join(""));
await save("margin-rates",323,"总毛利率和服务毛利率的年度对照",
  apple.map((d,i)=>{
   const x=i*400;
   return box(x,0,400,323,i===2?jade:"#ecf2e6")+
      type(x+31,56,"FY "+d.year,26,i===2?mint:jade,700,mono)+
      type(x+26,156,pp(gross(d),total(d)),82,i===2?mint:jade,700,display)+
      line("M"+(x+32)+" 194h328",i===2?mint:jade)+
      type(x+31,248,"服务毛利率    "+pp(d.serviceGross,d.service),27,i===2?cream:jade,600)+
      type(x+31,290,"产品毛利率    "+pp(d.productGross,d.product),27,i===2?cream:jade,600);
  }).join(""));

// The plan is a reflected ceiling diagram, not a survey of the portico.
const {diameter:D, oculus:O, tiers, segments} = rotunda;
const pitch=Math.PI*2/segments;
const pt=(r,a)=>[+(r*Math.cos(a)).toFixed(2), +(r*Math.sin(a)).toFixed(2)];
function archTile(radius1,radius2,a,b,fill,stroke){
  return `<path d="M${pt(radius1,a)} A${radius1} ${radius1} 0 0 1 ${pt(radius1,b)} L${pt(radius2,b)} A${radius2} ${radius2} 0 0 0 ${pt(radius2,a)} Z" stroke="${stroke}" stroke-width="1.45" fill="${fill}"/>`;
}
const theta=i=>.42+(Math.PI/2-.48)*i/tiers;
const stonePaper="#f6f0e0", shade="#44372c";
const diagram=disc(0,0,280,stonePaper,shade,4)+
  array(tiers,i=>array(segments,j=>{
    const a=j*pitch;
    const start=280*Math.sin(theta(i+.075)),end=280*Math.sin(theta(i+.925));
    return archTile(start,end,a+.01,a+pitch-.01,"#d1b38a",shade)+
      archTile(start+(end-start)*.12,end-(end-start)*.12,a+.022,a+pitch-.022,"#f5e6ce","#8b6847");
  }))+disc(0,0,280*O/D,"#bb4c2b",shade,2)+
  line("M-313 0h626M0 -296v592",shade,2,'stroke-dasharray="12 6"');
await save("rotunda",668,"罗马万神殿，穹顶仰视几何分析",
 box(0,0,1200,668,stonePaper)+grp(355,316,diagram)+
 line("M75 606v27m0 -10h560m0 -17v27",shade,2)+
 type(355,655,"Ø  43.44 m",27,shade,700,mono,"middle")+
 type(708,92,"PANTHEON",48,shade,700,roman)+
 type(708,136,"ROMA   /   COFFERS",26,red,600,mono)+
 line("M708 169h440",shade)+
 [["01","穹顶分五圈"],["02","每圈二十八格"],["03","天眼直径约九米"]].map(([k,txt],i)=>type(708,245+i*83,k,31,red,500,mono)+type(774,245+i*83,txt,32,shade,700)).join("")+
 type(708,538,"A — A     /     剖切过圆心",27,shade,700)+type(708,597,"仰视分析图 · 分格位置简化",26,shade));
const r=161, opening=O*r/D, rise=Math.sqrt(r*r-opening*opening),z=211-rise;
await save("rotunda-cut",427,"剖面模型，内径与室内总高相等，顶部中央开口",
 box(0,0,1200,427,stonePaper)+
 disc(344,211,161,"#f2e0c4")+
 line("M183 211a161 161 0 0 0 322 0",red,2,'stroke-dasharray="7 6"')+
 box(183,211,322,161,"#f2e0c4")+line("M183 211a161 161 0 0 0 322 0",red,2,'stroke-dasharray="7 6"')+
 box(344-opening,25,opening*2,195,"#fffded")+
 line(`M183 372V211A161 161 0 0 1 ${344-opening} ${z}M${344+opening} ${z}A161 161 0 0 1 505 211V372`,shade,10)+
 line("M158 375h372M183 211h322",shade,3)+
 line("M344 12v378",red,1.8,'stroke-dasharray="10 6"')+
 line("M126 50h36m-18 0v322m-18 0h36M183 388v22m0 -11h322m0 -11v22",shade)+
 type(23,218,"43.44",31,shade,700,mono)+
 type(392,36,"≈ 9 m",28,red,700,mono)+
 type(644,81,"A — A    /    SECTION",34,red,600,mono)+
 line("M644 112h495",shade)+type(644,185,"H   =   Ø    43.44 m",43,shade,700,roman)+
 type(644,254,"半球与圆柱共用一道起拱线",29,shade,600)+
 type(644,314,"虚线为内切球的下半部",27,shade)+type(644,373,"几何示意 · 忽略墙厚与构造",24,shade));

// Audio durations are identities, not empirical latency observations.
const {frames:F,rates}=audioModel;
const ms=(hz,blocks=1)=>1000*F*blocks/hz;
const axis=(k,h)=>array(k,i=>line("M"+(70+i*50)+" 24v"+(h-48),"#1e4260",1));
await save("quanta",289,"连续三个 128 帧的音频块，采样率 48 kHz",
  box(0,0,1200,289,navy)+axis(22,289)+
  array(3,i=>box(51+i*354,83,348,82,i%2?orange:sky)+
    type(224+i*354,136,"128 frames",31,navy,700,mono,"middle"))+
  array(4,i=>type(51+i*354,220,ms(48000,i).toFixed(3),29,sky,600,mono,i===3?"end":"start"))+
  type(51,55,"48 kHz     /     BLOCK BOUNDARIES",27,cream,700,mono)+
  type(1104,265,"TIME   /   ms",23,cream,500,mono,"end"));
await save("clock-rates",400,"计算一个渲染量子的音频时长，单位毫秒",
  box(0,0,1200,400,navy)+type(42,53,"T  =  128 000  /  f      ·      ms",31,sky,600,mono)+
  rates.map((hz,i)=>{
    const y=88+60*i;
    return type(41,y+28,fmt(hz)+" Hz",28,cream,700,mono)+
      box(262,y,ms(hz)*125,32,hz===48000?orange:sky)+
      type(1150,y+28,ms(hz).toFixed(3),29,cream,600,mono,"end");
  }).join(""));
await save("audio-chain",248,"从音频图到设备的三个边界",
  ["Audio graph","Destination","Audio system"].map((k,i)=>{
    const x=i*400;
    return box(x,0,400,248,i===1?"#153e59":navy)+type(x+25,55,"0"+(i+1),27,orange,700,mono)+
      type(x+25,121,k,37,cream,600,display)+type(x+25,190,["处理与合成","图的输出节点","系统与输出设备"][i],30,sky,600);
  }).join(""));
for (const hz of [44100,48000,96000]) {
  const w=1010*ms(hz)/3;
  await save("quantum-"+hz,366,"128 帧在 "+hz+" Hz 下对应的音频时长",
    box(0,0,1200,366,navy)+
    type(72,85,fmt(hz)+" Hz",49,cream,600,mono)+
    type(1100,85,ms(hz).toFixed(3)+" ms",49,sky,600,mono,"end")+
    box(72,133,w,98,hz===48000?orange:sky)+
    array(4,j=>line("M"+(72+1010*j/3)+" 254v19",cream,3)+type(72+1010*j/3,328,j+"",45,cream,600,mono,"middle")));
}

// Counts from the two catalogue snapshots, excluding personal and archived entries.
const counts=[{before:true,pdf:25,all:49,posters:8},{before:false,pdf:33,all:57,posters:16}];
const blue="#113771";
await save("release-count",288,"57 款模板中有 16 张海报，均为 PDF",
  ["PDF","PPTX","HTML","TOTAL"].map((k,i)=>{
    const x=i*300;
    return box(x,0,300,288,i===3?blue:i===0?"#d4e3fb":"#edf2fa")+
      type(x+29,63,k,34,i===3?cream:blue,700,mono)+
      type(x+26,179,[33,14,10,57][i],99,i===3?cream:blue,700,display)+
      type(x+30,251,["含 16 款海报","演示文稿","交互页面","内置模板"][i],30,i===3?cream:blue,600)
  }).join(""));
await save("release-shift",384,"内置模板从 49 套增至 57 套",
 counts.map(({all,posters,before},i)=>{
  const x=i*600;
  return box(x,0,600,384,before?"#e3edf9":blue)+
    type(x+35,64,(before?"更新前   ":"更新后   ")+posters+" / "+all,37,before?blue:cream,700)+
    type(x+555,64,pp(posters,all),40,before?blue:cream,700,mono,"end")+
    array(all,j=>disc(x+54+(j%12)*44,123+Math.floor(j/12)*52,14,j<posters?(before?blue:sky):"none",before?blue:cream,2.3));
 }).join(""));
