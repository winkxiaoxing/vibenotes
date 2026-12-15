import { createApp } from "./app.js";
import { closeBrowser } from "./render/browser.js";
const host = process.env.VIBENOTES_HOST || "127.0.0.1",
  port = +(process.env.VIBENOTES_PORT || 4173);
if (!["127.0.0.1", "localhost", "::1"].includes(host))
  throw new Error("VibeNotes 仅允许绑定本地回环地址");
const { app, store, renderer } = await createApp({
  url: `http://${host === "::1" ? "[::1]" : host}:${port}`,
});
const server = app.listen(port, host, () =>
  console.log(`VibeNotes http://${host}:${port} · ${store.dir}`),
);
for (const diagnostic of store.recoveryDiagnostics)
  console.warn(diagnostic.code, diagnostic.id, diagnostic.message);
let stopping = false;
const shutdown = async () => {
  if (stopping) return;
  stopping = true;
  app.locals.stopping = true;
  const drained = new Promise((resolve) => server.close(resolve));
  const stopped = renderer.stop();
  await closeBrowser();
  await stopped;
  await drained;
  await store.serial.drain();
  await store.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
server.on("error", async (e) => {
  console.error(e.message);
  await store.close();
  process.exit(1);
});
