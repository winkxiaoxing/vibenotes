import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Store } from "../server/core/store.js";

const app = fileURLToPath(new URL("../", import.meta.url));
const entry = path.resolve(app, "../start.sh");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vibenotes-start-test-"));
  const probe = net.createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const children = [];
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGINT");
        await Promise.race([child.done, delay(5000)]);
        if (child.exitCode === null && child.signalCode === null) {
          child.kill("SIGKILL");
          await child.done;
        }
      }
    }
    await fs.rm(dir, { recursive: true, force: true });
  });
  const launch = () => {
    const child = spawn(entry, [], {
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        VIBENOTES_DATA_DIR: dir,
        VIBENOTES_HOST: "127.0.0.1",
        VIBENOTES_PORT: String(port),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.output = "";
    child.stdout.on("data", (chunk) => (child.output += chunk));
    child.stderr.on("data", (chunk) => (child.output += chunk));
    child.done = once(child, "exit");
    children.push(child);
    return child;
  };
  const url = `http://127.0.0.1:${port}/api/health`;
  return { dir, launch, url };
}

async function ready(child, url) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    assert.equal(child.exitCode, null, child.output);
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(500) })).ok) return;
    } catch {}
    await delay(100);
  }
  assert.fail(`Service did not become ready: ${child.output}`);
}

async function staleRecord() {
  const child = spawn(process.execPath, ["-e", ""], { stdio: "ignore" });
  await once(child, "exit");
  assert.throws(() => process.kill(child.pid, 0), { code: "ESRCH" });
  return JSON.stringify({
    pid: child.pid,
    createdAt: new Date().toISOString(),
  });
}

test("start restores a stale lock and exits cleanly without an optional .env", async (t) => {
  const { dir, launch, url } = await fixture(t);
  const record = await staleRecord();
  await fs.writeFile(path.join(dir, "server.lock"), record);
  await fs.writeFile(path.join(dir, "keep.txt"), "existing user data");
  const child = launch();
  await ready(child, url);
  assert.doesNotMatch(child.output, /\.env not found|AppError:|\n\s+at /);
  const backups = (await fs.readdir(dir)).filter((name) =>
    name.startsWith("server.lock.stale-"),
  );
  assert.equal(backups.length, 1);
  assert.equal(await fs.readFile(path.join(dir, backups[0]), "utf8"), record);
  assert.equal(
    await fs.readFile(path.join(dir, "keep.txt"), "utf8"),
    "existing user data",
  );
  assert.equal(
    JSON.parse(await fs.readFile(path.join(dir, "server.lock"))).pid,
    child.pid,
  );
  child.kill("SIGINT");
  assert.equal((await child.done)[0], 0);
  await assert.rejects(fs.access(path.join(dir, "server.lock")), {
    code: "ENOENT",
  });
});

test("repeated start preserves a running service and its lock", async (t) => {
  const { dir, launch, url } = await fixture(t);
  const first = launch();
  await ready(first, url);
  const lock = await fs.readFile(path.join(dir, "server.lock"), "utf8");
  const second = launch();
  assert.equal((await second.done)[0], 1, second.output);
  assert.match(second.output, /仍在运行/);
  assert.doesNotMatch(second.output, /AppError:|\n\s+at /);
  assert.equal(await fs.readFile(path.join(dir, "server.lock"), "utf8"), lock);
  assert.equal((await fetch(url)).status, 200);
});

test("start also recovers the selected workspace lock", async (t) => {
  const { dir, launch, url } = await fixture(t);
  const root = await new Store(dir, path.join(app, "templates")).init();
  const rootId = root.workspace.id;
  await root.close();
  const relative = "workspaces/w_111111111111111111111111";
  const selectedDir = path.join(dir, relative);
  const selected = await new Store(
    selectedDir,
    path.join(app, "templates"),
  ).init();
  const selectedId = selected.workspace.id;
  await selected.close();
  await fs.writeFile(
    path.join(dir, "workspaces.json"),
    JSON.stringify([
      { id: rootId, name: "Root", relative: "." },
      { id: selectedId, name: "Selected", relative },
    ]),
  );
  await fs.writeFile(
    path.join(dir, "active-workspace.json"),
    JSON.stringify({ id: selectedId }),
  );
  const record = await staleRecord();
  await fs.writeFile(path.join(selectedDir, "server.lock"), record);
  const child = launch();
  await ready(child, url);
  const backups = (await fs.readdir(selectedDir)).filter((name) =>
    name.startsWith("server.lock.stale-"),
  );
  assert.equal(backups.length, 1);
  assert.equal(
    await fs.readFile(path.join(selectedDir, backups[0]), "utf8"),
    record,
  );
  assert.equal(
    JSON.parse(await fs.readFile(path.join(selectedDir, "server.lock"))).pid,
    child.pid,
  );
});

test("invalid locks are preserved with a readable error", async (t) => {
  const { dir, launch } = await fixture(t);
  const file = path.join(dir, "server.lock");
  await fs.writeFile(file, "invalid lock");
  const child = launch();
  assert.equal((await child.done)[0], 1, child.output);
  assert.match(child.output, /无法读取/);
  assert.doesNotMatch(child.output, /AppError:|\n\s+at /);
  assert.equal(await fs.readFile(file, "utf8"), "invalid lock");
});

test("concurrent starts recover a stale lock only once", async (t) => {
  const { dir, launch, url } = await fixture(t);
  const record = await staleRecord();
  await fs.writeFile(path.join(dir, "server.lock"), record);
  const children = [launch(), launch()];
  const deadline = Date.now() + 15000;
  let running;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(500) })).ok) {
        const pid = JSON.parse(
          await fs.readFile(path.join(dir, "server.lock")),
        ).pid;
        running = children.find((child) => child.pid === pid);
        if (running) break;
      }
    } catch {}
    await delay(100);
  }
  assert.ok(running, children.map((child) => child.output).join("\n"));
  const other = children.find((child) => child !== running);
  assert.equal((await other.done)[0], 1, other.output);
  assert.equal((await fetch(url)).status, 200);
  const backups = (await fs.readdir(dir)).filter((name) =>
    name.startsWith("server.lock.stale-"),
  );
  assert.equal(backups.length, 1);
  assert.equal(await fs.readFile(path.join(dir, backups[0]), "utf8"), record);
});
