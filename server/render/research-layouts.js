// Explicit Markdown layouts only. Older briefing documents keep their original geometry.
export const researchLayouts = new Set([
  "briefing-opener",
  "briefing-plate",
  "briefing-panorama",
  "briefing-register",
  "briefing-findings",
  "briefing-timing",
  "briefing-review",
  "briefing-cover",
  "briefing-profile",
  "briefing-triptych",
]);
export const inverseResearchPage = (layout, label) =>
  layout === "briefing-opener" || layout === "briefing-review" ||
  (label==="VOICE" && layout==="briefing-register");
