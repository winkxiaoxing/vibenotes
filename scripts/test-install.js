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
  "examples/research-studio",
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
      env: { ...process.env, VIBENOTES_DATA_DIR: path.join(dir, "temporary-data"), VIBENOTES_API_TOKEN: "" },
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
    ...(process.argv.includes("--allow-fetch")
      ? ["--prefer-offline", "--registry=https://registry.npmjs.org", "--ignore-scripts"]
      : ["--offline"]),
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
    `import {createApp} from "./server/app.js";
    import {closeBrowser} from "./server/render/browser.js";
    import assert from "node:assert/strict";
    const h = await createApp();
    const server = h.app.listen(0,"127.0.0.1",async()=>{
      try {
        const base = "http://127.0.0.1:" + server.address().port;
        h.renderer.url = base;
        const get = route => fetch(base + "/api/" + route, {headers: {Authorization:"Bearer " + h.store.adminToken}});
        assert.equal((await get("health")).status,200);
        assert.equal((await (await get("templates?summary=1")).json()).length,65);
        for (const route of ["plates/reader","plates/archive","templates/daily/thumbnail?size=card&v=old","components/case-rotate/preview?format=html&inline=true"]) {
          const r=await get(route);
          assert.equal(r.status,200,route);
          if (route.includes("thumbnail")) assert.match(r.headers.get("cache-control"),/private, no-cache/);
          assert.ok((await r.arrayBuffer()).byteLength>0);
        }
        console.log("Clean startup, galleries and cache fallback passed");
      } finally {
        server.close();
        await closeBrowser();
        await h.store.close();
      }
    });`,
  ]);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await fs.mkdir("qa", { recursive: true });
  await fs.writeFile(
    "qa/clean-install.json",
    JSON.stringify({ results }, null, 2),
  );
  await fs.rm(dir, { recursive: true, force: true });
}
