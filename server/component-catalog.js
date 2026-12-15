import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { expressionType } from "../shared/library-taxonomy.js";

export async function readComponentCatalog() {
  const [records, definitions] = await Promise.all(
    ["shared/components.json", "shared/component-families.json"].map(
      async (file) => JSON.parse(await fs.readFile(file, "utf8")),
    ),
  );
  const byId = new Map(records.map((record) => [record.id, record]));
  assert.equal(byId.size, records.length, "Duplicate component ID");
  const aliases = new Map();
  for (const [id, { variants = [] }] of Object.entries(definitions)) {
    const primary = byId.get(id);
    assert.ok(primary, `Unknown component family: ${id}`);
    for (const variantId of variants) {
      const variant = byId.get(variantId);
      assert.ok(
        variant && !definitions[variantId] && !aliases.has(variantId),
        `Invalid or duplicate variant: ${variantId}`,
      );
      aliases.set(variantId, id);
    }
  }
  const families = records
    .filter(({ id }) => !aliases.has(id))
    .map((record) => {
      const {
        title,
        description,
        tone,
        variants = [],
      } = definitions[record.id] || {};
      const type = expressionType(record);
      assert.ok(type, `Missing expression type for ${record.id}`);
      return {
        id: record.id,
        expressionType: type,
        name: title || record.name,
        description: description || record.description,
        group: record.group,
        category: record.category,
        primaryFormats: record.formats,
        formats: [
          ...new Set([
            ...record.formats,
            ...variants.flatMap((id) => byId.get(id).formats),
          ]),
        ],
        tone,
        variants: variants.map((id) => {
          const { name, description, formats, exampleTitle, exampleStyle } = byId.get(id);
          return { id, name, description, formats, exampleTitle, exampleStyle };
        }),
      };
    });
  return { records, byId, families };
}
