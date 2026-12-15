import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const script = fileURLToPath(import.meta.url);

async function readJSON(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw new Error(`无法读取 ${file}，请检查文件是否完整。`);
  }
}

function assertStopped(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 1)
    throw new Error("锁文件中的进程编号无效，已保留原锁，请人工检查。");
  try {
    process.kill(pid, 0);
  } catch (error) {
    if (error.code === "ESRCH") return;
    throw new Error(`无法确认进程 ${pid} 是否已停止，已保留原锁。`);
  }
  throw new Error(
    `工作区锁记录的进程 ${pid} 仍在运行。请继续使用原服务；如需重启，先在原终端按 Ctrl+C。`,
  );
}

async function recoverLock(dir) {
  const lock = path.join(dir, "server.lock");
  let before;
  try {
    before = await fs.lstat(lock);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  if (!before.isFile())
    throw new Error(`工作区锁不是普通文件，已保留 ${lock}。`);
  const record = await readJSON(lock, null);
  if (!record) return;
  assertStopped(record.pid);
  const after = await fs.lstat(lock);
  if (
    before.ino !== after.ino ||
    before.dev !== after.dev ||
    before.mtimeMs !== after.mtimeMs ||
    before.size !== after.size
  )
    throw new Error("工作区锁已变化，请重新运行启动脚本。");
  assertStopped(record.pid);
  const backup = `${lock}.stale-${Date.now()}-${process.pid}`;
  await fs.rename(lock, backup);
  console.log(`已确认旧进程 ${record.pid} 不存在，残留锁已备份至 ${backup}。`);
}

async function prepare() {
  const root = path.resolve(process.env.VIBENOTES_DATA_DIR || "data");
  const dirs = new Set([root]);
  const active = await readJSON(path.join(root, "active-workspace.json"), null);
  if (active) {
    const registry = await readJSON(path.join(root, "workspaces.json"), []);
    const selected = registry.find((workspace) => workspace.id === active.id);
    if (selected && selected.relative !== ".") {
      if (!/^workspaces\/w_[a-f0-9]{24}$/.test(selected.relative))
        throw new Error("当前工作空间的注册路径无效。");
      dirs.add(path.join(root, selected.relative));
    }
  }
  for (const dir of dirs) {
    if (
      (
        await fs.lstat(dir).catch((error) => {
          if (error.code === "ENOENT") return null;
          throw error;
        })
      )?.isSymbolicLink()
    )
      throw new Error(`工作区不允许符号链接 ${dir}。`);
    try {
      await fs.lstat(path.join(dir, "server.lock"));
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }
    // Serialize recovery on the directory inode, without creating another lock file.
    const result = spawnSync(
      "flock",
      ["-n", "-E", "73", dir, process.execPath, script, "--recover-lock", dir],
      { stdio: "inherit" },
    );
    if (result.error)
      throw new Error(
        "无法安全检查残留锁，请确认系统已安装 util-linux 的 flock 命令。原锁已保留。",
      );
    if (result.status === 73)
      throw new Error("另一个启动实例正在检查工作区，请稍后重试。");
    if (result.status !== 0) return false;
  }
  return true;
}

try {
  if (process.argv[2] === "--recover-lock") {
    await recoverLock(path.resolve(process.argv[3]));
  } else if (await prepare()) {
    await import("../server/index.js");
  } else {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
