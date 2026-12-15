import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
const dir = await fs.mkdtemp(
    path.join(os.tmpdir(), "vibenotes-clean-install-"),
  ),
  results = [];
for (const file of [
  "package.json",
  "package-lock.json",
  "server",
  "web",
  "shared",
  "templates",
  "library-previews",
  "vendor",
  "third_party",
  "agent-skills",
  "scripts",
  "reference",
])
  await fs.cp(file, path.join(dir, file), { recursive: true });
await fs.rm(path.join(dir, "web/vendor"), { recursive: true, force: true });
await fs.rm(path.join(dir, "web/editor.bundle.js"), { force: true });
const run = async (command, args) => {
  const logs = [];
  const code = await new Promise((resolve, reject) => {
    const p = spawn(command, args, {
      cwd: dir,
      stdio: ["ignore", "pipe", "pipe"],
    });
    p.stdout.on("data", (d) => logs.push(d.toString()));
    p.stderr.on("data", (d) => logs.push(d.toString()));
    p.on("error", reject);
    p.on("close", resolve);
  });
  results.push({
    command: [command, ...args].join(" "),
    exitCode: code,
    output: logs.join(""),
  });
  if (code !== 0) throw new Error(results.at(-1).output);
  console.log(command, args.join(" "), "passed");
};
try {
  await run("npm", [
    "ci",
    "--offline",
    "--cache",
    process.env.VIBENOTES_NPM_CACHE ||
      process.env.npm_config_cache ||
      path.join(os.homedir(), ".npm"),
    "--no-fund",
    "--no-audit",
  ]);
  await run("npm", ["run", "build"]);
  await run("npm", ["run", "setup"]);
  await run(process.execPath, [
    "--input-type=module",
    "-e",
    `import {createApp} from './server/app.js';const h=await createApp();const s=h.app.listen(0,'127.0.0.1',async()=>{const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/health');if(!r.ok)process.exitCode=1;console.log(await r.text());s.close();await h.store.close();});`,
  ]);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    "qa/clean-install.json",
    JSON.stringify({ directory: dir, results }, null, 2),
  );
}
