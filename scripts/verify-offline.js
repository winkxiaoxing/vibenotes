// Keep the first-party offline check lightweight. Extra installed engines
// can be opted into without downloading a browser during a test run.
import path from "node:path";
import { execFileSync } from "node:child_process";
const engines = (process.env.VIBENOTES_BROWSERS || "chrome")
  .split(",")
  .filter(Boolean);
const extra = (process.env.VIBENOTES_CHROMIUM_PATHS || "")
  .split(path.delimiter)
  .filter(Boolean);
if (!engines.length) throw Error("No browsers requested");
for (const [base, dir] of [
  ["qa/v2/lab", "qa/v2/interop"],
  ["qa/v2/works/lab", "qa/v2/interop/works"],
]) {
  const env = { ...process.env, VNOTE_SAMPLE: base, VNOTE_REPORT: dir };
  const run = (targets, settings) =>
    execFileSync(
      process.execPath,
      ["scripts/verify-v2-browsers.js", ...targets],
      { env: settings, stdio: "inherit" },
    );
  run(engines, env);
  for (const chrome of extra)
    run(["chrome"], { ...env, CHROMIUM_PATH: chrome });
}
if (process.env.VIBENOTES_WEBKITGTK)
  execFileSync(
    process.env.VIBENOTES_WEBKITGTK,
    ["scripts/verify-v2-webkit.py"],
    { stdio: "inherit" },
  );
