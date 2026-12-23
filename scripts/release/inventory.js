import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { hash } from "../../server/core/utils.js";

const run = promisify(execFile);
export const json = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
export const out = "docs/release/";
export async function save(name, rows) {
  await fs.mkdir(out, { recursive: true });
  if (name.endsWith(".json"))
    return fs.writeFile(out + name, JSON.stringify(rows, null, 2) + "\n");
  const escape = (cell) => {
    let text = String(cell ?? "");
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  await fs.writeFile(
    out + name,
    "\uFEFF" +
      [Object.keys(rows[0]), ...rows.map(Object.values)]
        .map((row) => row.map(escape).join(","))
        .join("\r\n") +
      "\r\n",
  );
}

// Only regular files in the source roots. Never follow symlinks, traverse
// user workspaces, or upload any bytes to a scanner.
const privateName =
  /^(?:\.git|\.agents|\.aws|\.codex|\.npmrc|\.cache|\.local|\.env(?!\.example$).*|auth-token.*|bindings|data|node_modules|backups|qa|library-previews|coverage|dist|build|server\.lock.*|workspace|test-results|playwright-report)$/;
const privateFile =
  /\.(?:p12|pfx|pem|key|jks|kdbx|vnote|sqlite.*|zip|tgz|tar|tar\.(?:xz|gz)|log|bak)$/i;
export const excluded = (file) =>
  file.split("/").some((p) => privateName.test(p) || privateFile.test(p));
const omittedFromGit = (file) =>
  excluded(file) ||
  /^(?:base_docs|baseline-v1)\//.test(file) ||
  /^(?:VibeNotes\/)?(?:web\/(?:vendor\/|editor\.bundle\.js$)|docs\/research\/upstream\/|templates\/_assets\/latency\.json$)/.test(
    file,
  );
export async function files(dir, { metadataOnly = false, issues = [] } = {}) {
  const entries = [];
  for (const d of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.posix.join(dir, d.name);
    if (d.isSymbolicLink()) {
      if (!metadataOnly) issues.push({ file, issue: "SYMLINK" });
      continue;
    }
    if (
      !metadataOnly &&
      (excluded(file) ||
        /^docs\/release\/(?:assets\.csv|dependencies\.csv|summary\.json)$/.test(
          file,
        ))
    )
      continue;
    if (d.isDirectory())
      entries.push(...(await files(file, { metadataOnly, issues })));
    else if (d.isFile()) entries.push(file);
  }
  return entries.sort();
}
export async function dependencyTable(issues) {
  const rows = [],
    lock = await json("package-lock.json"),
    root = lock.packages[""];
  for (const [location, info] of Object.entries(lock.packages)) {
    if (!location) continue;
    const name = location.split("node_modules/").at(-1);
    let license = info.license,
      evidence = "package-lock.json";
    if (!license && name === "khroma" && info.version === "2.1.0") {
      const data = await fs
        .readFile(location + "/license", "utf8")
        .catch(() => "");
      if (
        data.includes("The MIT License") &&
        data.includes("Fabio Spampinato, Andrew Maney")
      ) {
        license = "MIT";
        evidence = "node_modules/khroma/license · sha256 " + hash(data);
      }
    }
    const official = info.resolved?.startsWith("https://registry.npmjs.org/");
    if (!license || !official || !info.integrity)
      issues.push({ file: location, issue: "DEPENDENCY_METADATA" });
    const type = root.dependencies[name]
      ? "direct"
      : root.devDependencies[name]
        ? "dev"
        : info.optional
          ? "optional"
          : "transitive";
    rows.push({
      name,
      version: info.version,
      location,
      type,
      license: license || "UNKNOWN",
      evidence,
      packaging: /GPL|EPL|MPL/.test(license)
        ? "review binary or dual license"
        : "retain upstream terms",
      resolved: official ? info.resolved : "check source",
      integrity: info.integrity,
    });
  }
  return rows;
}

// Do not print matched credentials or any matching source line.
const redFlags = [
  ["PRIVATE_KEY", /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  [
    "TOKEN",
    /\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{60,}|sk-(?:proj-)?[\w-]{35,}|vn1_[a-f\d]{64}|AKIA[A-Z\d]{16})\b/,
  ],
  [
    "SECRET_ASSIGNMENT",
    /\b(?:VIBENOTES_(?:TOKEN|LINK|API_TOKEN)|OPENAI_API_KEY|GITHUB_TOKEN|NPM_TOKEN)\s*[:=]\s*["']?[\w+/.:-]{32,}/,
  ],
  ["USER_PATH", /\/(?:home|Users)\/[a-zA-Z0-9._-]{2,}\//],
];
export function scan(file, data, issues) {
  if (data.includes(0)) return;
  const text = data.toString("utf8");
  for (const [issue, pattern] of redFlags) {
    const index = text.search(pattern);
    if (index !== -1)
      issues.push({
        file,
        issue,
        line: text.slice(0, index).split("\n").length,
      });
  }
}
export async function gitStatus(strict) {
  const git = async (...args) =>
    (await run("git", args, { maxBuffer: 32 << 20 })).stdout;
  try {
    // A larger parent monorepo is outside the intended checkout scope.
    const prefix = (await git("rev-parse", "--show-prefix")).trim();
    if (!["", "VibeNotes/"].includes(prefix))
      return {
        available: false,
        historySecretScan: "not performed",
        reason: "unknown repository root",
      };
    const tracked = (await git("ls-files", "-z", "--full-name", "--", ":/"))
      .split("\0")
      .filter(Boolean);
    const count = Number((await git("rev-list", "--all", "--count")).trim());
    const report = {
      available: true,
      commits: count,
      tracked: tracked.length,
      shallow:
        (await git("rev-parse", "--is-shallow-repository")).trim() === "true",
      excludedTracked: tracked.filter(omittedFromGit).length,
      historySecretScan: "not performed",
    };
    if (strict) {
      // Ask Git for counts only. Neither matching content nor commit messages
      // ever go into the release reports. Include the wrapper when present.
      const paths = (
        await git(
          "log",
          "--all",
          "--no-renames",
          "--format=",
          "--name-only",
          "-z",
          "--",
          ":/",
        )
      )
        .split("\0")
        .filter(Boolean);
      report.excludedHistory = new Set(paths.filter(omittedFromGit)).size;
      const pattern =
        "(BEGIN [A-Z0-9 ]*PRIVATE KEY|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{60,}|vn1_[a-f0-9]{64}|AKIA[A-Z0-9]{16}|sk-(proj-)?[A-Za-z0-9_-]{35,})";
      const skip = [
        "data",
        "qa",
        "library-previews",
        "node_modules",
        ".aws",
        ".codex",
        ".agents",
        "backups",
      ].map((dir) => ":(top,exclude,glob)**/" + dir + "/**");
      const commits = await git(
        "log",
        "--all",
        "--no-ext-diff",
        "--no-textconv",
        "--format=%H",
        "-G",
        pattern,
        "--",
        ":/",
        ...skip,
      );
      report.historySecretScan = "tracked app diff patterns";
      report.historyCandidates = commits
        .trim()
        .split("\n")
        .filter(Boolean).length;
    }
    return report;
  } catch {
    return { available: false, historySecretScan: "not performed" };
  }
}
