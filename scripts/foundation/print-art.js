// Original deterministic illustrations. The disc is an interpretation, not a NASA image.
import sharp from "sharp";
const out = "templates/_assets/wall-";
let seed = 1977;
function noise() {
  seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
  return seed / 4294967296;
}
const width = 1680, height = 2376, channels = 3;
const ring = Buffer.alloc(width * height * channels);
const {cos, sin, exp, abs, hypot, atan2, round, min, max, pow, PI} = Math;
const cx = width * .755, cy = height * .518, r = 773;
const track = [0.31,0.353,0.48,0.49,0.538,0.64,0.77,0.8,0.9,.932,.955,.976,.98,.989];
const gold = [[20,10,5],[115,61,17],[190,114,28],[235,168,53],[251,211,110],[255,246,186],[255,254,242]];
for (let y = 0; y < height; y++) {
  for(let x = 0; x < width; x++) {
    const dist = hypot(x-cx,y-cy)/r;
    const k = (x+y*width)*channels;
    const grain = noise()-.5;
    if (dist>1 || dist < .021) {
      let glow = 1.5*grain + 11*exp(-10*abs(dist-1)) + (noise()>.99924 ? noise()*105 : 0);
      ring[k] = 8+glow*1.2; ring[k+1]=12+glow; ring[k+2]=20+glow*.85;
      continue;
    }
    const a = atan2(y-cy, x-cx);
    const light = .38 + .135*cos(2*a-.25) + .095*cos(8*a+.9)
      + .36*pow(abs(cos(a+.42)),100) + .53*pow(abs(sin(a+.41)),150)
      + .35*pow(abs(cos(a-.67)),25) + .4*pow(abs(sin(a-.54)),100);
    const t = dist*r;
    const polished = track.some(v=>abs(dist-v)<.0035) || dist>.95;
    const grooves = polished ? .065*cos(t*3) : .095*cos(t*1.81)+.085*cos(t*3.21+a)+.032*sin(t*.437);
    let v = light+grooves+.095*grain+(polished?.095:0);
    if(dist < .305) {
      const band = dist < .23 ? .0 : .104;
      v = .64 + .038*sin(2*a) + .1*grain + .071*(x-cx)/r + band;
      if (dist<.061 || dist > .294 || abs(dist-.219)<.0015) v = light+.16;
      // Equal angular tick marks form an abstract time scale.
      if(dist > .233 && dist < .284 && sin(a*120)>.83) v *= .4;
      if(dist > .105 && dist < .206 && sin(a*55)>.69 && dist < .152+.047*sin(5*a)) v *= .4;
    }
    if (dist > .994) v = .85+.13*cos(a);
    if (dist < .025) v *= .52;
    const shade = max(0,min(5.999,v*5.3)), i = Math.floor(shade);
    for (let c=0;c<3;c++) ring[k+c]=round(gold[i][c]+(gold[i+1][c]-gold[i][c])*(shade-i));
  }
}
const vector = content => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`);
const lines = Array.from({length: 3},(_,i)=>`<circle cx="${cx}" cy="${cy}" r="${r + 60 + i*80}" stroke-width="${i ? 1 : 2}" stroke-dasharray="${i === 2 ? '2 11':'none'}"/>`).join("");
const orbit = vector(`<g stroke="#e5c989" fill="none">${lines}
  <path d="M60 ${cy}H423m-108 -14v28M120 831v54m-27 -27h54M181 1537v44m-22 -22h44" stroke-width="2"/>
  <circle cx="354" cy="1580" r="11" fill="#e5c989" /></g>`);
await sharp(ring,{raw:{width,height,channels}}).composite([{input:orbit}]).webp({quality:94}).toFile(out+'voyager.webp');

// A score of phase-shifted loops, each swept around a different axis.
let curves = "";
for(let i=0;i<152;i++){
  const q=i/151;
  let points="";
  for(let j=0;j<481;j++){
    const a=j*PI/240;
    const rr=615+145*cos(a*3+q*8.7)+91*sin(2*a+q*3);
    const x=860+rr*cos(a)+416*sin(q*5.8+a);
    const y=1220+.685*rr*sin(a)+232*cos(2*a+q*6.1)+155*(q-.5);
    points+=(j?"L":"M")+x.toFixed(1)+" "+y.toFixed(1);
  }
  curves+=`<path d="${points}Z" stroke="url(#glow)" stroke-width="${i%19===0?6.8:2.55}"/>`;
}
const waves = vector(`<defs><linearGradient id="glow" x1="0" x2="1" y1=".1" y2=".95">
  <stop stop-color="#4bfff2"/><stop offset=".25" stop-color="#82abff"/><stop offset=".51" stop-color="#f6c3ff"/><stop offset=".73" stop-color="#ff64a6"/><stop offset="1" stop-color="#fffb70"/></linearGradient>
  <radialGradient id="base"><stop stop-color="#5716e5"/><stop offset="1" stop-color="#221283"/></radialGradient></defs>
  <rect width="1680" height="2376" fill="url(#base)"/><g fill="none" opacity=".97">${curves}</g>`);
await sharp(waves).webp({quality:96}).toFile(out+'sonic.webp');
