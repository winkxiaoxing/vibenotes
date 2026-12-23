import fs from "node:fs/promises";
import path from "node:path";
import { hash, encoded } from "../server/core/utils.js";
import { hasAssetReference } from "../server/core/asset-graph.js";
import { rights, heldTemplates } from "./release/rights.js";
import { checkoutSummary } from "./release/checkout.js";
import {
  files,
  save,
  scan,
  dependencyTable,
  gitStatus,
  json,
  out,
  excluded,
} from "./release/inventory.js";

const flags = process.argv.slice(2);
if (flags.some((x) => x !== "--strict"))
  throw Error("Usage: node scripts/audit-release.js [--strict]");
const strict = flags.includes("--strict");
const issues = [],
  assets = [],
  candidates = [];
const evidence = await json(out + "artwork.json");
const sources = await json("docs/research/upstream/index.json").catch((e) => {
  if (e.code !== "ENOENT") throw e;
  return [];
});
const templates = new Map(),
  verified = new Map();
const check = async (file, expected) => {
  const data = await fs.readFile(file);
  if (hash(data) !== expected)
    issues.push({ file, issue: "EVIDENCE_MISMATCH" });
};
for (const item of await json("vendor/fonts/manifest.json"))
  await check("vendor/fonts/" + item.file, item.sha256);
for (const item of await json("vendor/lettering/manifest.json"))
  await check("vendor/lettering/" + item.file, item.sha256);
const geometry = await json("third_party/anatomy/source.json");
for (const item of geometry.files.filter((x) =>
  ["kit/iso-kit.mjs", "LICENSE"].includes(x.name),
))
  await check("third_party/anatomy/" + path.basename(item.name), item.sha256);
await check(
  "templates/_assets/wall-wave.jpg",
  "cbb9988f2f18b9180a1cc0cf5dbb0e3bbf8f2e85d17930cf6ca9ab36fac36303",
);
const architecture = (
  await fs.readFile("templates/_assets/architecture.svg", "utf8")
).trim();
if (
  !architecture ||
  !(await fs.readFile("reference/index.html", "utf8")).includes(architecture)
)
  issues.push({
    file: "templates/_assets/architecture.svg",
    issue: "EVIDENCE_MISMATCH",
  });
for (const [name, record] of Object.entries(evidence)) {
  await check("templates/_assets/" + name, record.sha256);
  verified.set(name, record.generator);
}
for (const file of await fs.readdir(".", { withFileTypes: true })) {
  if (excluded(file.name)) continue;
  if (file.isSymbolicLink()) issues.push({ file: file.name, issue: "SYMLINK" });
  else if (file.isFile()) candidates.push(file.name);
  else if (file.isDirectory()) {
    if (
      [
        "templates",
        "examples",
        "reference",
        "third_party",
        "vendor",
        "web",
        "shared",
        "server",
        "agent-skills",
        "scripts",
        "tests",
        "docs",
        ".github",
      ].includes(file.name)
    )
      candidates.push(...(await files(file.name, { issues })));
    else issues.push({ file: file.name, issue: "UNCLASSIFIED_DIRECTORY" });
  }
}
const active = (await fs.readdir("templates", { withFileTypes: true })).filter(
  (d) => d.isDirectory() && !d.name.startsWith("_"),
);
for (const { name: id } of active) {
  const dir = "templates/" + id + "/";
  const bodies = await Promise.all(
    (await fs.readdir(dir))
      .filter((f) => /\.(?:md|json|html)$/.test(f))
      .map((f) => fs.readFile(dir + f, "utf8")),
  );
  templates.set(id, bodies.join("\n"));
}
const uses = new Map(templates);
for (const file of candidates.filter((f) =>
  /^(templates\/_archive|examples\/foundation\/classic)\/[^/]+\/(?:starter|example)\./.test(
    f,
  ),
)) {
  const key = path.dirname(file);
  uses.set(
    key,
    (uses.get(key) || "") + "\n" + (await fs.readFile(file, "utf8")),
  );
}
for (const component of await json("shared/components.json"))
  uses.set(
    "component/" + component.id,
    [
      JSON.stringify(component),
      ...(component.assets || []).map((a) => "assets/" + a),
    ].join("\n"),
  );
const studies = (await json("examples/research-studio/manifest.json")).notes;
const recorded = await fs
  .readFile(out + "pins.json", "utf8")
  .then(JSON.parse)
  .catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return {};
  });
const mirrors = new Map();
for (const file of candidates.sort()) {
  const size = (await fs.stat(file)).size;
  if (size >= 100 * 1024 ** 2) {
    issues.push({ file, issue: "OVERSIZE" });
    continue;
  }
  const data = await fs.readFile(file);
  const isAsset =
    /^(templates|examples|third_party|vendor|reference|docs\/research\/upstream)\//.test(
      file,
    ) ||
    /^web\/(?:vendor\/|editor\.bundle\.js$|reference-ui\.js$|reference\.css$|standards\.html$|vibenotes-mark\.svg$)/.test(
      file,
    ) ||
    /\.(?:woff2?|otf|ttf|svg|png|jpe?g|webp|gif|webm|mp[34]|ico|pdf|pptx)$/i.test(
      file,
    );
  const generated = /^web\/(vendor\/|editor\.bundle\.js$)/.test(file);
  if (!generated && !file.startsWith("docs/research/upstream/"))
    scan(file, data, issues);
  if (!isAsset) continue;
  const name = path.basename(file),
    sha256 = hash(data);
  const usedBy = file.startsWith("templates/_assets/")
    ? [...uses]
        .filter(([, s]) =>
          hasAssetReference(s, { name, reference: "assets/" + encoded(name) }),
        )
        .map(([id]) => id)
        .sort()
        .join(" ")
    : file.startsWith("examples/research-studio/")
      ? studies
          .filter((r) => r.source === name || r.assets.includes(name))
          .map((r) => "study/" + r.id)
          .join(" ")
      : "";
  const item = rights(file, verified, sources, usedBy);
  if (item.action !== "OMIT" && recorded[file] !== sha256)
    issues.push({
      file,
      issue: recorded[file] ? "CHANGED_ASSET" : "UNPINNED_ASSET",
    });
  const sameAs = mirrors.get(sha256) || "";
  if (!sameAs) mirrors.set(sha256, file);
  assets.push({ file, bytes: data.length, sha256, ...item, usedBy, sameAs });
}
for (const file of Object.keys(recorded))
  if (!candidates.includes(file)) issues.push({ file, issue: "MISSING_ASSET" });
const deps = await dependencyTable(issues);
const checkout = await checkoutSummary(issues);
const git = await gitStatus(strict);
const countBy = (items, key) =>
  items.reduce((x, item) => {
    x[item[key]] = (x[item[key]] || 0) + 1;
    return x;
  }, {});
const stats = {
  templates: templates.size,
  heldTemplates,
  filesExamined: candidates.length,
  assets: assets.length,
  artReproduced: verified.size,
  templateAssets: assets.filter((a) => a.file.startsWith("templates/_assets/"))
    .length,
  rights: countBy(assets, "action"),
  lockSha256: hash(await fs.readFile("package-lock.json")),
  dependencies: deps.length,
  dependencyLicenses: countBy(deps, "license"),
  checkout,
  git,
  issues: countBy(issues, "issue"),
  ready: false,
};
// The gate checks the source tree and, in strict mode, local Git history.
// It never publishes, stages or changes Git history.
const blockers = [];
if (git.historySecretScan === "not performed")
  blockers.push("history review required");
if (git.excludedHistory || git.historyCandidates)
  blockers.push("historical findings");
if (!git.available) blockers.push("Git metadata unavailable");
if (git.shallow) blockers.push("incomplete Git history");
if (git.excludedTracked) blockers.push("excluded paths still tracked");
if (stats.rights.HOLD || stats.rights.REVIEW)
  blockers.push("asset permissions outstanding");
if (issues.length) blockers.push("source and integrity findings");
stats.blockers = blockers;
stats.ready = blockers.length === 0;
await save("assets.csv", assets);
await save("dependencies.csv", deps);
await save("summary.json", stats);
await fs.mkdir("qa/release", { recursive: true });
await fs.writeFile(
  "qa/release/findings.json",
  JSON.stringify(issues, null, 2) + "\n",
);
console.log(JSON.stringify(stats, null, 2));
if (strict && blockers.length) process.exitCode = 1;
