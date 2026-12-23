// Contact sheets for visual reading only. Third-party pages stay in the
// researcher’s private working directory and never enter the gallery pack.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { hash } from "../../server/core/utils.js";
const run = promisify(execFile);
const reference = process.argv.includes("--references");
const root = process.env.VN_RESEARCH_ROOT || "/tmp/vn-bench";
const qa = "qa/foundation",
  works = qa + "/works",
  before = qa + "/before";
const out = reference ? path.join(root, "pairs") : qa + "/compare";
await fs.mkdir(out, { recursive: true });
const gray = "#d9dfe1";
async function sheet(files, file, cols, w, h) {
  const views = await Promise.all(
    files.map(async (f, i) => {
      const { data, info } = await sharp(f)
        .resize(w, h, { fit: "inside" })
        .png()
        .toBuffer({ resolveWithObject: true });
      return {
        input: data,
        left: 5 + (i % cols) * (w + 5) + Math.round((w - info.width) / 2),
        top: 5 + Math.floor(i / cols) * (h + 5),
      };
    }),
  );
  await sharp({
    create: {
      width: cols * (w + 5) + 5,
      height: Math.ceil(files.length / cols) * (h + 5) + 5,
      channels: 3,
      background: gray,
    },
  })
    .composite(views)
    .png()
    .toFile(file);
}
if (reference) {
  const sources = JSON.parse(
    await fs.readFile("docs/foundation/references/sources.json"),
  );
  const index = Object.fromEntries(sources.map((s) => [s.id, s]));
  for (const s of sources)
    if (
      hash(await fs.readFile(path.join(root, path.basename(s.file)))) !==
      s.sha256
    )
      throw Error("Reference differs: " + s.id);
  const list = {
    T01: ["servo 2", "webkit 1", "T01-1"],
    T04: ["attention 8", "paging 10", "T04-3"],
    T05: ["distserve 17", "sarathi 17", "T05-5"],
    T06: ["doclinks 3", "rustdoc 3", "T06-3"],
    P01: ["jupyter 5", "quarto 33", "P01-03"],
  };
  for (const [id, trio] of Object.entries(list)) {
    const landscape = id === "T05" || id === "P01";
    const files = trio.map((x) => {
      const [key, n] = x.split(" ");
      if (!n) return works + "/" + key + ".png";
      const s = index[key],
        pdf = s.format === "pdf";
      const num = String(Number(n) - (pdf ? 0 : 1)).padStart(2, "0");
      return path.join(
        root,
        key,
        pdf ? "p-" + num + ".png" : "p" + num + ".jpg",
      );
    });
    await sheet(
      files,
      path.join(out, id + ".png"),
      3,
      landscape ? 480 : 338,
      landscape ? 276 : 460,
    );
  }
  await fs.writeFile(
    path.join(out, "order.json"),
    JSON.stringify(list, null, 2) + "\n",
  );
} else {
  for (const [key, page] of Object.entries({
    T01: 1,
    T04: 2,
    T05: 8,
    T06: 5,
  })) {
    const deck = key === "T05";
    const { stdout } = await run(
      "/usr/bin/pdftoppm",
      [
        "-f",
        String(page),
        "-singlefile",
        "-scale-to",
        "1320",
        "-png",
        before + "/" + key + (deck ? "-preview" : "") + ".pdf",
      ],
      { encoding: "buffer", maxBuffer: 5 * 1024 * 1024 },
    );
    await sheet(
      [stdout, works + "/" + key + "-" + page + ".png"],
      path.join(out, key + ".png"),
      2,
      deck ? 930 : 660,
      deck ? 525 : 934,
    );
  }
  for (const key of ["T01", "T04", "T05", "T06", "P01"]) {
    const deck = key === "T05" || key === "P01";
    const { pages } = JSON.parse(
      await fs.readFile(works + "/" + key + ".report.json"),
    );
    const pagesToView = Array.from(
      { length: pages },
      (_, i) =>
        works +
        "/" +
        key +
        "-" +
        String(i + 1).padStart(String(pages).length, "0") +
        ".png",
    );
    await sheet(
      pagesToView,
      path.join(out, key + "-all.png"),
      deck ? 2 : Math.min(pages, 3 + (pages === 8)),
      deck ? 740 : 420,
      deck ? 418 : 595,
    );
  }
}
