// A composition is a bounded draw list, never JavaScript supplied by a note.
// Server, offline reader and poster all use the same geometry and time base.
import { validateComposition as check } from "../../shared/composition-contract.js";
export { compositionSchema } from "../../shared/composition-contract.js";
import { escape, fail } from "../core/utils.js";
import { drawingEngine } from "./drawing.js";
import { mountCompositions } from "./composition-reader.js";

export function validateComposition(raw) {
  try {
    return check(raw);
  } catch (error) {
    if (error.code !== "SCENE_INVALID") throw error;
    fail(error.code, error.message, 422, { field: error.field });
  }
}
const engine = drawingEngine();
export function compositionState(data) {
  return engine.initial(data);
}
export function compositionMarkup(data, { interactive, colors }) {
  const d = validateComposition(data);
  d.background ??= colors.background || "#ffffff";
  d.palette ??= [colors.accent || "#176d74", colors.text || "#1e3546"];
  const state = engine.initial(d),
    poster = engine.svg(d, state);
  if (!interactive) return poster;
  const option = d.parameter,
    secs = d.duration ?? 10;
  const slider = option
    ? `<label>${escape(option.label)}<input type="range" data-variable min="${option.min}" max="${option.max}" step="${option.step ?? (option.max - option.min) / 200}" value="${state.value}"><output data-result>${state.value}${escape(option.unit || "")}</output></label>`
    : "";
  const cues = (d.cues ?? [])
    .map(
      ({ at, title }) =>
        `<button data-jump="${at}" type="button">${escape(title)}</button>`,
    )
    .join("");
  return `<div class="vn-composition" data-vn-program="${escape(JSON.stringify(d))}">
  <div data-frame role="group" aria-label="${escape(d.label)}" style="aspect-ratio:${d.aspect ?? 1.8}">${poster}</div>
  <div data-tools hidden>
    <div data-transport><button type="button" data-play>播放</button><button type="button" data-reset>重置</button>
    <label>时间<input type="range" data-clock min="0" max="${secs}" step="0.01" value="${state.time}"><output data-seconds></output></label></div>
    ${slider}${cues ? "<div data-cues>" + cues + "</div>" : ""}
    <details><summary>记录当前帧</summary><div>把下面的 state 替换到组件 data 中，可从当前状态重新出版。</div><code data-record></code></details>
  </div>
 </div>`;
}
export const compositionRuntime =
  "(" +
  mountCompositions.toString() +
  ")((" +
  drawingEngine.toString() +
  ")());";
