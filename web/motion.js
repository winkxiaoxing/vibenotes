import * as runtime from "../shared/motion.js";
import { publicationFigure } from "../shared/motion-figure.js";
import { motionSpec, motionOptions } from "../shared/motion-spec.js";
window.VibeNotesMotion = {...runtime, publicationFigure, motionSpec, motionOptions};
const style = document.createElement("style");
style.textContent = `
.vn-motion{min-width:0}
.vn-motion svg{display:block;width:100%;height:auto;max-height:560px}
.vn-motion-study{border-top:1px solid var(--rule,#d9e2dd);padding-top:20px;margin:26px 0 0;max-width:960px}
.vn-motion-study figcaption{margin-bottom:14px}
.vn-motion-study figcaption h3{font-size:18px;margin:0 0 5px}
.vn-motion-study figcaption p{font-size:13px;max-width:72ch;color:var(--muted,#5a706a)}
.vn-motion-study .vn-motion>div:first-child{border:1px solid var(--rule,#d9e2dd);border-radius:5px;overflow:hidden}
.vn-motion-controls{display:flex;align-items:center;flex-wrap:wrap;gap:8px 13px;margin:15px 0}
.vn-motion-controls button{font:inherit;font-size:12px;border:1px solid var(--rule,#d4dedb);background:var(--panel,#fff);color:var(--ink,#25444b);border-radius:5px;padding:7px 11px;cursor:pointer}
.vn-motion-controls button:focus-visible,.vn-motion-controls input:focus-visible{outline:2px solid var(--accent,#287e78);outline-offset:3px}
.vn-motion-controls label{display:flex;align-items:center;gap:9px;font-size:12px;margin:0}
.vn-motion-controls input{width:min(160px,30vw);accent-color:var(--accent,#287e78)}
.vn-motion-controls output{font:12px monospace;color:var(--muted,#596d68)}
.vn-motion-timeline{display:flex;flex-wrap:wrap;gap:9px;align-items:center;padding:10px 0;border-top:1px solid var(--rule,#d9e2dd);font-size:12px}
.vn-motion-timeline label{display:flex;align-items:center;gap:8px;flex:1;min-width:155px}
.vn-motion-timeline input{min-width:85px;flex:1;accent-color:var(--accent,#287e78)}
.vn-motion-timeline output{font:12px monospace;min-width:54px}
.vn-motion-timeline :is(button,select){border:1px solid var(--rule,#d9e2dd);border-radius:4px;background:var(--panel,#fff);color:var(--ink,#25444b);padding:6px 8px;font:inherit;max-width:120px}
.vn-motion-focus-detail{margin:0 0 8px;border-left:2px solid var(--accent,#287e78);padding:4px 9px;color:var(--ink,#25444b);font-size:12px}
.vn-motion-pickable [data-vn-part]{cursor:pointer}
.vn-motion-camera{cursor:grab;touch-action:none;user-select:none}
.vn-motion-camera:active{cursor:grabbing}
.vn-motion-camera:focus-visible{outline:2px solid var(--accent,#287e78);outline-offset:3px}
.vn-motion-note{font-size:11px;color:var(--muted,#596d68);line-height:1.6}
`;
document.head.append(style);
