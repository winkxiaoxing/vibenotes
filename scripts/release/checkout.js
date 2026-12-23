import fs from "node:fs/promises";
import path from "node:path";
import { hash } from "../../server/core/utils.js";
import { scan } from "./inventory.js";

// This checkout may have a wrapper project outside the npm app. Recognize
// its launcher before examining only the known, non-private wrapper inputs.
const regular = async (file) =>
  fs.lstat(file).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
export async function checkoutSummary(issues) {
  const wrapper =
    path.basename(process.cwd()) === "VibeNotes" &&
    (await regular("../start.sh"))?.isFile() &&
    (await fs.readFile("../start.sh", "utf8")).includes("/VibeNotes/start.sh");
  const groups = {},
    records = [],
    large = [];
  const add = async (group, file, read = false) => {
    const stat = await regular(file);
    if (!stat || stat.isSymbolicLink()) return;
    if (stat.isDirectory()) {
      for (const child of (await fs.readdir(file)).sort()) {
        if (
          child.startsWith(".") ||
          [
            "data",
            "node_modules",
            "bindings",
            "auth-token",
            "backups",
          ].includes(child) ||
          (file === "qa" && child === "release")
        )
          continue;
        await add(group, path.posix.join(file, child), read);
      }
    } else if (stat.isFile()) {
      const g = (groups[group] ??= { count: 0, bytes: 0 });
      g.count++;
      g.bytes += stat.size;
      const item = { file, bytes: stat.size };
      // No archive is unpacked. Reports and cached previews get metadata only.
      if (read && stat.size < 4 * 1024 ** 2) {
        const data = await fs.readFile(file);
        item.sha256 = hash(data);
        if (group === "wrapper") scan(file, data, issues);
      }
      if (stat.size >= 100 * 1024 ** 2) {
        large.push(item);
        if (group === "wrapper") issues.push({ file, issue: "OVERSIZE" });
      }
      records.push({
        ...item,
        group,
        action: group === "wrapper" ? "source" : "omit",
      });
    }
  };
  if (wrapper) {
    for (const file of [
      ".editorconfig",
      ".env.example",
      ".gitattributes",
      ".gitignore",
      ".github",
      "start.sh",
    ])
      await add("wrapper", "../" + file, true);
    await add("designHandoff", "../base_docs", true);
    for (const file of [
      "baseline-v1",
      "VibeNotes.zip",
      "VibeNotes_v1.0.tar.xz",
    ])
      await add("archives", "../" + file);
  }
  await add("localReports", "qa");
  await add("previews", "library-previews");
  await fs.mkdir("qa/release", { recursive: true });
  await fs.writeFile(
    "qa/release/checkout.json",
    JSON.stringify({ groups, large, records }, null, 2) + "\n",
  );
  return {
    wrapperFiles: groups.wrapper?.count || 0,
    designHandoffFiles: groups.designHandoff?.count || 0,
    excludedArchiveFiles: groups.archives?.count || 0,
    excludedLargeFiles: large.length,
  };
}
