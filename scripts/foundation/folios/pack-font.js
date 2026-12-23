// Offline preparation of the three reviewed OFL fonts. Feed a released
// static TrueType file; retain the unmodified font, names and permissions in
// the uncompressed EOT v2.1 envelope used by PowerPoint .fntdata parts.
// https://www.w3.org/submissions/EOT/#Version2
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const [file, output] = process.argv.slice(2);
const bytes = await fs.readFile(file);
const u16 = (data, i) => data.readUInt16BE(i);
assert.equal(bytes.readUInt32BE(0), 0x10000);
const sfnt = {};
for (let i = 0; i < u16(bytes, 4); i++) {
  const p = 12 + 16 * i;
  const start = bytes.readUInt32BE(p + 8);
  sfnt[bytes.toString("ascii", p, p + 4)] = bytes.subarray(
    start,
    start + bytes.readUInt32BE(p + 12),
  );
}
const { name, head, "OS/2": os } = sfnt;
assert.equal(
  u16(os, 8),
  0,
  "Only the unmodified, embeddable OFL faces are approved",
);
const family = {};
for (let i = 0; i < u16(name, 2); i++) {
  const p = 6 + 12 * i;
  if (u16(name, p) !== 3 || u16(name, p + 4) !== 0x409) continue;
  const offset = u16(name, 4) + u16(name, p + 10);
  family[u16(name, p + 6)] = Buffer.from(
    name.subarray(offset, offset + u16(name, p + 8)),
  ).swap16();
}
const header = Buffer.alloc(80);
header.writeUInt32LE(bytes.length, 4);
header.writeUInt32LE(0x20001, 8);
os.copy(header, 16, 32, 42);
header[26] = 1;
header[27] = u16(os, 62) & 1;
header.writeUInt32LE(u16(os, 4), 28);
header.writeUInt16LE(0x504c, 34);
for (const [i, p] of [42, 46, 50, 54, 78, 82].entries())
  header.writeUInt32LE(os.readUInt32BE(p), 36 + 4 * i);
header.writeUInt32LE(head.readUInt32BE(8), 60);
const parts = [header];
for (const id of [1, 2, 5, 4]) {
  const field = Buffer.alloc(4);
  field.writeUInt16LE(family[id].length, 2);
  parts.push(field, family[id]);
}
const embedded = Buffer.concat([...parts, Buffer.alloc(4), bytes]);
embedded.writeUInt32LE(embedded.length, 0);
console.log(family[1].toString("utf16le"), output, embedded.length);
await fs.writeFile(output, embedded);
