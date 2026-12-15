import fs from "node:fs/promises";
import path from "node:path";
import { Store } from "../server/core/store.js";
import { restoreBackup } from "../server/core/backup.js";
const [
  operation = "export",
  directory = process.env.VIBENOTES_DATA_DIR || "data",
  file = "VibeNotes-backup.zip",
] = process.argv.slice(2);
if (operation === "restore") {
  const w = await restoreBackup(
    await fs.readFile(path.resolve(file)),
    path.resolve(directory),
  );
  console.log("Restored workspace:", w.name, "to", path.resolve(directory));
} else if (operation === "export") {
  const store = await new Store(path.resolve(directory)).init();
  try {
    await fs.writeFile(path.resolve(file), await store.backup());
    console.log("Backup saved:", path.resolve(file));
  } finally {
    await store.close();
  }
} else
  throw new Error(
    "Usage: npm run backup -- export|restore <workspace-directory> <backup.zip>",
  );
