// Public contracts are projected from the same adapters that validate Note
// content. Avoid maintaining an independent list of variants or example IDs.
import { z } from "zod";
import { componentManifests } from "./render/expressions.js";
import { sceneSchema } from "./render/scenes.js";
import { TemplateSpec } from "./core/contracts.js";
import { AssetRef, AssetProvenance } from "./core/asset-graph.js";
import { ThemeSpec, LayoutSpec, DesignTokens } from "./render/design.js";
import { DocumentModel } from "./render/content.js";
import { VNoteManifest, VNoteDocument } from "./render/vnote.js";
import { ValidationReport } from "./render/pipeline.js";

const name = z.string().min(1);
const target = z.enum(["pdf", "pptx", "html", "vnote"]);
const object = z.record(z.string(), z.unknown());
const ComponentManifest = z.strictObject({
  id: name,
  version: z.literal("2.0.0"),
  name,
  description: name,
  kind: name,
  targets: z.array(target).nonempty(),
  variants: z.array(name).nonempty(),
  examples: z.array(name),
  theme: z.literal("inherit"),
  presets: z.array(
    z.strictObject({
      id: name,
      name,
      variant: name,
      parameters: z.record(z.string(), z.number().finite()),
      duration: z.number().positive().optional(),
      fps: z.number().positive().optional(),
    }),
  ),
  sizing: z.strictObject({
    width: z.array(z.enum(["column", "full"])),
    maxWidth: z.literal("100%"),
  }),
  parameters: object.optional(),
  output: z.record(
    z.string(),
    z.enum(["snapshot", "gif", "animation", "interactive", "static"]),
  ),
  capabilities: z
    .array(z.enum(["L0", "L1", "L2", "L3", "L4", "L5"]))
    .nonempty(),
  schema: object,
});
const examples = new Set();
const variants = componentManifests.map((entry) => {
  const m = ComponentManifest.parse(entry);
  if (
    m.targets.some((t) => !Object.hasOwn(m.output, t)) ||
    m.presets.some((p) => !m.variants.includes(p.variant))
  ) {
    throw Error("Inconsistent component contract " + m.id);
  }
  for (const id of m.examples) {
    if (examples.has(id)) throw Error("Duplicate component example " + id);
    examples.add(id);
  }
  const { $schema, ...instance } = m.schema;
  return instance;
});
const typed = {
  DocumentModel,
  DesignTokens,
  ThemeSpec,
  LayoutSpec,
  TemplateSpec,
  ComponentManifest,
  AssetRef,
  AssetProvenance,
  VNoteManifest,
  VNoteDocument,
  ValidationReport,
};
const draft = "https://json-schema.org/draft/2020-12/schema";
export const schemas = Object.freeze({
  ...Object.fromEntries(
    Object.entries(typed).map(([key, value]) => [key, z.toJSONSchema(value)]),
  ),
  ComponentInstance: { $schema: draft, oneOf: variants },
  InteractiveScene: { $schema: draft, ...sceneSchema },
});
