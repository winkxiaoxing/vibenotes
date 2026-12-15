import fs from "node:fs/promises";
import { spawn } from "node:child_process";
await fs.mkdir("qa/logs", { recursive: true });
const commands = [
  ["check", ["run", "check"]],
  ["build", ["run", "build"]],
  ["core-api", ["test"]],
  ["render", ["run", "test:smoke"]],
  ["mcp-sdk", ["run", "test:mcp"]],
  ["v2", ["run", "test:v2"]],
  ["templates", ["run", "test:templates"]],
  ["components", ["run", "test:components"]],
  ["ui", ["run", "test:ui"]],
  ["v2-ui", ["run", "test:v2-ui"]],
  ["acceptance", ["run", "acceptance:v2"]],
  ["offline", ["run", "test:offline"]],
];
const argument = process.argv.slice(2);
if (
  argument.length > 1 ||
  (argument.length && !argument[0].startsWith("--only="))
)
  throw new Error(
    "Usage: npm run verify [-- --only=" +
      commands.map(([key]) => key).join(",") +
      "]",
  );
const selected = argument.length
  ? new Set(argument[0].slice(7).split(","))
  : null;
if (
  selected &&
  [...selected].some((name) => !commands.some(([key]) => key === name))
)
  throw new Error("Unknown verification suite");
// A targeted rerun is independent evidence. It must not turn a historical
// result for an unexecuted suite into a current pass.
const runs = [];
async function run([name, args]) {
  console.log("VERIFY", name);
  const output = [],
    startedAt = new Date().toISOString();
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn("npm", args, { stdio: ["ignore", "pipe", "pipe"] });
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (data) => {
        output.push(data.toString());
        process.stdout.write(data);
      });
    child.on("error", reject);
    child.on("close", resolve);
  });
  const log = `qa/logs/${name}${selected ? "-partial" : ""}.log`;
  await fs.writeFile(log, output.join(""));
  runs.push({
    name,
    log,
    command: "npm " + args.join(" "),
    startedAt,
    finishedAt: new Date().toISOString(),
    exitCode,
  });
  return exitCode;
}

const plan = commands.filter(([name]) => !selected || selected.has(name));
let checkingComponents;
for (const command of plan) {
  const [name] = command;
  if (name === "components" && checkingComponents) await checkingComponents;
  else await run(command);
  if (
    name === "build" &&
    !selected &&
    Number(process.env.VIBENOTES_VERIFY_JOBS) > 1
  ) {
    checkingComponents = run(commands.find(([key]) => key === "components"));
  }
  if (
    name === "components" &&
    !selected &&
    process.env.VIBENOTES_VERIFY_PREVIEWS === "1" &&
    runs.find((r) => r.name === name).exitCode === 0
  )
    await run([
      "previews",
      ["run", "build:previews", "--", "--reuse", "--verified"],
    ]);
}
if (runs.some((r) => r.name === "previews"))
  commands.splice(
    commands.findIndex(([name]) => name === "ui"),
    0,
    ["previews"],
  );
runs.sort(
  (a, b) =>
    commands.findIndex(([name]) => name === a.name) -
    commands.findIndex(([name]) => name === b.name),
);
await fs.writeFile(
  selected ? "qa/verification-partial.json" : "qa/verification.json",
  JSON.stringify(
    {
      runs,
      selection: selected ? [...selected] : "all",
      version: "2.0.0",
      complete: !selected && commands.length === runs.length,
      externalAgent: "not tested; official SDK exercised separately",
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({
    runs: runs.length,
    failed: runs.filter((r) => r.exitCode !== 0),
  }),
);
if (runs.some((r) => r.exitCode !== 0)) process.exitCode = 1;
if (!selected) await import("./reports-v2.js");
