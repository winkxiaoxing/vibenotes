import {
  folioLayouts,
  folioMedia,
  folioSignatures,
  folioTableValid,
  folioLimits,
} from "../../shared/folio-layouts.js";
import {
  academicLayouts,
  checkReviewTable,
  studyMedia,
  studioLimits,
  splitStudyTitles,
} from "../../shared/academic-masters.js";

// [photographs or diagrams, minimum and maximum number of observations].
// Components outside a page's contract are handled by the flowing renderer.
export const signatures = {
  ...folioSignatures,
  ...academicLayouts,
  "studio-jacket": [1, 0, 0],
  "studio-poster": [1, 0, 2],
  "studio-report": [1, 2, 3],
  "studio-plate": [1, 2, 3],
  "studio-band": [1, 2, 3],
  "studio-steps": [1, 3, 3],
  "studio-comparison": [2, 2, 2],
  "studio-triptych": [3, 3, 3],
  "studio-window": [1, 1, 2],
  "studio-exhibit": [2, 1, 2],
  "studio-type": [1, 1, 2],
  "studio-release": [1, 1, 2],
  "studio-program": [1, 1, 2],
};
export const studioLayouts = new Set(Object.keys(signatures));

const hasPair = (title) => {
  const parts = title.split("｜");
  return parts.length === 2 && parts.every((x) => x.trim().length);
};

export function readStudioPage(parts, layout, plain) {
  const [count, minimum, maximum] = signatures[layout];
  const folio = Object.hasOwn(folioLayouts, layout);
  const media = folio ? folioMedia[layout] : studyMedia[layout];
  const limits = folio ? folioLimits : studioLimits;
  const images = [],
    intro = [],
    points = [];
  let motif = "",
    evidence;
  for (const block of parts.blocks) {
    if (block.type === media && !evidence) evidence = block;
    else if (block.type === "image") images.push(block);
    else if (block.type !== "text" || block.listDepth || block.quote) return;
    else if (block.heading === 3 && !motif && !points.length)
      motif = plain(block.runs);
    else if (block.heading === 4)
      points.push({ title: plain(block.runs), copy: [] });
    else if (block.heading) return;
    else (points.at(-1)?.copy || intro).push(plain(block.runs));
  }
  const lead = intro.join(" ");
  if (
    !!media !== !!evidence ||
    (folio &&
      media === "table" &&
      !folioTableValid(
        layout,
        evidence.rows.map((row) => row.map(plain)),
      )) ||
    (layout.startsWith("review-") &&
      evidence?.type === "table" &&
      !checkReviewTable(
        layout,
        evidence.rows.map((r) => r.map(plain)),
      )) ||
    (layout === "study-matrix" &&
      (evidence.rows.length < 3 ||
        evidence.rows.length > 7 ||
        evidence.rows[0].length < 3 ||
        evidence.rows[0].length > 8 ||
        evidence.rows.some(
          (row, i) =>
            row.length !== evidence.rows[0].length ||
            row.some(
              (s, j) =>
                plain(s).length > 12 ||
                (i && j && !/^-?\d+(?:\.\d+)?$/.test(plain(s))),
            ),
        ))) ||
    images.length !== count ||
    points.length < minimum ||
    points.length > maximum ||
    !motif ||
    motif.length > limits.motif ||
    !lead ||
    lead.length > limits.lead ||
    parts.title.length > limits.title ||
    (layout === "study-front" && !hasPair(parts.title)) ||
    (splitStudyTitles.includes(layout) &&
      points.some((p) => !hasPair(p.title))) ||
    points.some(
      (p) =>
        !p.copy.length ||
        p.title.length > limits.pointTitle ||
        p.copy.join(" ").length > limits.pointBody,
    )
  )
    return;
  return {
    images,
    evidence,
    lead,
    motif,
    points: points.map((p) => ({ ...p, copy: p.copy.join(" ") })),
  };
}
