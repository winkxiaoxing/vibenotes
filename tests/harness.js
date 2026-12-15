import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../server/app.js";
import { closeBrowser } from "../server/render/browser.js";
export async function harness({ hidden = false } = {}) {
  const prefix = hidden ? ".vibenotes-api-" : "vibenotes-api-";
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix)),
    app = await createApp({ dataDir: dir });
  const server = await new Promise((r) => {
      const s = app.app.listen(0, "127.0.0.1", () => r(s));
    }),
    url = "http://127.0.0.1:" + server.address().port;
  app.renderer.url = url;
  return {
    ...app,
    dir,
    url,
    server,
    async close() {
      app.app.locals.stopping = true;
      await closeBrowser();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
      await app.store.close();
    },
  };
}
