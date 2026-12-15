import { escape, fail } from "../core/utils.js";
import { sceneValues, formatReading } from "./scenes.js";

// Inline value references are recognized only in Markdown text tokens. This
// leaves code, formulas and component source untouched.
const pattern = /\{\{value:([A-Za-z][\w.-]{0,79}):([a-z]+)\}\}/g;
export function bindings(text, line) {
  const matches = Array.from(text.matchAll(pattern), ([, id, field]) => ({
    id,
    field,
    line,
  }));
  if (text.replace(pattern, "").includes("{{value:"))
    fail("BINDING_INVALID", "请使用 {{value:场景ID:变量名}}", 422, {
      line,
      rule: "S07-R04",
    });
  return matches;
}
export function reading(instance, field, line) {
  const state = instance?.kind === "scene" ? sceneValues(instance.data) : {};
  if (!Object.hasOwn(state, field) || field === "kind")
    fail("BINDING_INVALID", "找不到场景或观测量 " + field, 422, {
      line,
      nodeId: instance?.id,
      rule: "S07-R04",
    });
  return formatReading(state[field]);
}
export function renderBindings(text, instances, live = false) {
  if (!instances || !text.includes("{{value:")) return text;
  return (live ? escape(text) : text).replace(pattern, (_, id, field) => {
    const value = reading(instances.get(id), field);
    return live
      ? '<span class="vn-reading" data-vn-bind="' +
          id +
          '" data-field="' +
          field +
          '">' +
          value +
          "</span>"
      : value;
  });
}
