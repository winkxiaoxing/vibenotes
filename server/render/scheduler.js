// One process-wide renderer slot. User documents run before gallery cache work.
const pending = [];
let running = false,
  sequence = 0;
function next() {
  if (running || !pending.length) return;
  pending.sort(
    (a, b) => b.priority() - a.priority() || a.sequence - b.sequence,
  );
  const task = pending.shift();
  running = true;
  Promise.resolve()
    .then(task.execute)
    .then(task.resolve, task.reject)
    .finally(() => {
      running = false;
      next();
    });
}
export function scheduledRender(execute, priority = 1) {
  return new Promise((resolve, reject) => {
    pending.push({
      execute,
      priority: typeof priority === "function" ? priority : () => priority,
      resolve,
      reject,
      sequence: sequence++,
    });
    next();
  });
}
