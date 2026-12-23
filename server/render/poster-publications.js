// Live type rectangles are relative to the text area. QR coordinates and
// sizes are independent of the hero and only used for a linked last paragraph.
const end = "justify-content:end;text-align:right";
const center = "justify-content:center;text-align:center";
const ink = "#142a43";
export const publications = {
  wave: {
    stock:"#f7f0de", ink, accent:"#9f3724", qr:[88,91.7,21],
    art:"left:6%;top:26%;width:88%;height:42%;object-fit:contain",
    fields:{
      issue:[[0,0,100,4.1,10,"mono",600],"border-bottom:.75pt solid;letter-spacing:.105em"],
      title:[[0,5,75,12.4,51,"serif",700],"letter-spacing:.025em"],
      index:[[76,5.3,24,11.6,18,"roman",400],end+";color:#99341e"],
      sub:[[0,17.7,100,5,13,"serif",500],"letter-spacing:.22em"],
      flag:[[0,70.2,100,15,91,"roman"],"letter-spacing:-.057em;line-height:.97"],
      description:[[0,86,84,9.3,12.1,"serif",500],"line-height:1.6;border-top:.7pt solid"],
      credit:[[0,95.7,85,4,9.7,"mono",500],"letter-spacing:.062em;color:#704b39"],
    },
  },
  palace: {
    stock:"#931713", ink:"#ffe8b8", accent:"#ffce83", qr:[88,91.7,21],
    art:"inset:0;width:100%;height:100%;object-position:50% 0",
    shade:"linear-gradient(#4d040500 81%,#490507ed 90%,#3a0505c9)",
    fields:{
      issue:[[0,0,55,3.8,10.5,"mono"],"letter-spacing:.18em"],
      title:[[78,2,21,55,68,"serif",500],"writing-mode:vertical-rl;letter-spacing:.16em;justify-content:start"],
      sub:[[66,2.5,8,48,15.5,"serif"],"writing-mode:vertical-rl;letter-spacing:.3em;justify-content:start;border-left:.55pt solid #e9ae68"],
      flag:[[61,47.4,39,7,23,"roman"],end+";letter-spacing:.02em;font-style:italic"],
      index:[[68,54.5,32,4.2,12.3,"mono"],end+";letter-spacing:.11em"],
      description:[[0,91.2,81,6.6,11.8,"serif"],"line-height:1.58"],
      credit:[[0,97.8,81,2.7,9.1,"sans",400],"letter-spacing:.15em;color:#ecc18d"],
    },
  },
  alice:{
    stock:"#faebd5", ink:"#301813", accent:"#a11f13",qr:[88,91.8,21],
    art:"left:5%;top:1%;width:90%;height:93%;object-position:center 50%;mask-image:linear-gradient(90deg,transparent,#000 2%,#000 98%,transparent),linear-gradient(transparent,#000 9%,#000 87%,transparent 96%);mask-composite:intersect",
    fields:{
      issue:[[0,-.3,48,3.2,10.5,"roman",400],"letter-spacing:.15em"],
      index:[[70,-.3,30,3.2,12,"roman",500],end+";letter-spacing:.18em"],
      flag:[[0,1,100,14,101,"roman",400],center+";letter-spacing:-.052em;color:#9d1b10;font-style:italic;line-height:.92"],
      title:[[0,84.8,85,7.4,32,"serif",700],"letter-spacing:.105em;color:#9d1b10"],
      sub:[[74,86.5,26,4,12,"roman"],end+";font-style:italic"],
      description:[[0,92.4,83.5,5.2,10.9,"serif",500],"line-height:1.52;border-top:.55pt solid"],
      credit:[[0,97.8,84,2.9,9.4,"sans",500],"letter-spacing:.09em"],
    },
  },
  ocean:{
    stock:"#001431",ink:"#eff9ff",accent:"#73d7fe",qr:[88,91.8,21],
    shade:"linear-gradient(170deg,#0316316b,transparent 40%,transparent 71%,#001139b5)",
    fields:{
      issue:[[0,0,100,3.5,10.5,"mono",500],"letter-spacing:.15em"],
      flag:[[0,3,100,16,113,"roman"],"letter-spacing:-.045em;line-height:.97"],
      title:[[0,19.7,82,7,26,"serif"],"letter-spacing:.32em"],
      sub:[[0,26.8,70,4.5,12,"sans",400],"letter-spacing:.14em;color:#abe4ff"],
      index:[[0,83.9,45,9.7,45,"roman"],"letter-spacing:.045em;line-height:1.06"],
      description:[[34.5,84.4,65.5,6.5,11.9,"sans"],"line-height:1.6"],
      credit:[[0,95,83,5,10,"sans",500],"letter-spacing:.13em;border-top:.6pt solid #7aaec8"],
    },
  },
  merlin:{
    stock:"#ffdd00",ink:"#10202d",accent:"#153158",qr:[88,91.9,21],
    art:"left:0;top:0;width:100%;height:91%;object-position:center 26%",
    shade:"linear-gradient(#ffdc0000 80%,#ffdc00 89%,#ffdc00)",
    fields:{
      issue:[[0,0,100,3.5,9.7,"mono",700],"letter-spacing:.12em;border-top:2pt solid"],
      flag:[[0,3.6,77,12.6,86,"grotesk",700],"letter-spacing:-.082em;line-height:.93"],
      index:[[77,5,23,9.6,18.4,"grotesk",700],"border-radius:50%;border:1.4pt solid;transform:rotate(12deg);justify-content:center;letter-spacing:-.05em"],
      title:[[0,61,45,8,29,"sans",900],"letter-spacing:-.015em"],
      sub:[[0,69,45,5.5,13,"sans",500],"letter-spacing:.06em"],
      description:[[0,91.5,83.2,5.3,11.4,"sans",500],"line-height:1.53;border-top:1pt solid"],
      credit:[[0,97.8,83.2,2.6,9.2,"sans",600],"letter-spacing:.07em"],
    },
  },
  blender:{
    stock:"#f8f5ec",ink:"#251f1e",accent:"#a7440a",qr:[88,91.8,21],
    art:"left:0;top:25%;width:100%;height:52.95%;object-position:center",
    fields:{
      issue:[[0,0,100,4,10.6,"mono",600],"border-bottom:.7pt solid;letter-spacing:.1em"],
      flag:[[0,4.3,100,16.5,113,"grotesk",700],"line-height:.98;letter-spacing:-.075em"],
      title:[[0,81.4,72,8.8,34,"sans",900],"letter-spacing:-.04em"],
      index:[[72,81.4,28,8.8,33,"roman",400],end+";color:#ad4617;font-style:italic"],
      sub:[[0,90.6,33,4.6,11.3,"sans",600],"border-top:1pt solid"],
      description:[[35.5,90.6,47.1,9.3,11.3,"sans"],"border-top:1pt solid;line-height:1.65"],
      credit:[[0,95.8,33,3.8,9.4,"mono",500],"letter-spacing:.02em"],
    },
  },
  voyager:{
    stock:"#080c14",ink:"#f9e6be",accent:"#eebe6c",qr:[88,91.8,21],
    fields:{
      issue:[[0,0,100,3.7,10.3,"mono"],"letter-spacing:.15em"],
      flag:[[0,3.3,87,13.2,89,"roman",400],"letter-spacing:-.065em;line-height:.96"],
      index:[[83,3.5,17,9.6,22,"roman"],end+";color:#ffd488"],
      title:[[0,19.1,19.4,13,29,"serif",500],"line-height:1.38;letter-spacing:.12em"],
      sub:[[0,35.7,19,8,12.2,"sans",400],"border-top:.6pt solid;line-height:1.7;color:#ffda91"],
      description:[[0,87.1,64,9.4,12.2,"serif",500],"line-height:1.7"],
      credit:[[0,96.9,83,3,9.5,"mono"],"letter-spacing:.1em;color:#e9cb9a"],
    },
  },
  sonic:{
    stock:"#221283",ink:"#f6ff78",accent:"#ffa5f0",qr:[88,91.7,21],
    fields:{
      issue:[[0,0,100,4.2,11,"mono",700],"letter-spacing:.13em;border-top:2.4pt solid"],
      flag:[[0,5,100,16.8,113,"grotesk",700],"letter-spacing:-.09em;line-height:.96"],
      index:[[0,75.8,44,7.3,28.5,"mono",700],"letter-spacing:-.03em"],
      title:[[38,76,62,7.3,29,"sans",900],end+";letter-spacing:.02em"],
      sub:[[0,84.6,100,5,12.5,"mono"],"border-top:1pt solid;letter-spacing:.08em"],
      description:[[0,90.6,82.6,6,12,"sans",400],"color:white;line-height:1.58"],
      credit:[[0,97.3,82.6,3.3,9.4,"sans"],"letter-spacing:.12em;color:#cacbff"],
    },
  },
};
