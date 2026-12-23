// Exercise "use template" without loading the publication. Temporary project
// and PDFs never point at a live user's workspace.
import { datedPages } from "../../../web/log-dates.js";
import JSZip from "jszip";
import { checkOffice, checkPrint } from "./check-exhibits.js";
import { exhibitFloors } from "./exhibit-floors.js";
import { auditText } from "./check-type.js";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { harness } from "../../../tests/harness.js";
import { templateFacets } from "../../../shared/library-taxonomy.js";
import { getBrowser } from "../../../server/render/browser.js";
import { hash } from "../../../server/core/utils.js";
import { readLayoutGuide } from "../../../server/core/layout-guide.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);
const h = await harness({ hidden: true });
const out = "qa/foundation/academic";
await fs.mkdir(out + "/logs", { recursive: true });
await fs.mkdir(out + "/proofs", { recursive: true });
const requested = new Set(process.argv.slice(2));
const failures = [],
  result = [];
try {
  const p = await h.store.createProject({ name: "学术初稿检查" });
  const members = [...h.store.templates.values()].filter(
    (t) => t.builtin && templateFacets(t).visualStyle === "grid",
  );
  assert.equal(members.length, 20);
  for (const t of members) {
    if (requested.size && !requested.has(t.id)) continue;
    try {
      const n = await h.store.createNote(p.id, {
        templateId: t.id,
        type: t.type,
        title: t.name + " 工作稿",
      });
      assert.equal(n.content, t.starter);
      assert.notEqual(n.content, t.example);
      const receipt = await h.renderer.render(p.id, n.id, {
        expectedRevision: n.revision,
      });
      assert.ok(receipt.pages > 0);
      assert.equal(receipt.previewStatus, "ready");
      const warnings = receipt.diagnostics.filter((v) => v.severity !== "info");
      assert.ok(
        !warnings.some(
          (v) =>
            v.severity === "error" || /OVERFLOW|REFLOW|FALLBACK/.test(v.code),
        ),
        JSON.stringify(warnings),
      );
      const dir = path.join(h.dir, "exports", receipt.id);
      const proof = async (r) =>
        JSON.parse(
          await fs.readFile(
            path.join(h.dir, "exports", r.id, "layout.json"),
            "utf8",
          ),
        );
      let exhibits;
      if (t.type === "pptx") {
        assert.equal(receipt.pages, t.examplePages);
        const guide = readLayoutGuide(t.format);
        assert.equal(guide.pages.length, t.examplePages);
        // The blank must keep the full editable page inventory; its example
        // measurements are intentionally different from the published paper.
        const floor = { ...exhibitFloors[t.id], readings: {} };
        const zip = await JSZip.loadAsync(
          await fs.readFile(path.join(dir, "document.pptx")),
          { checkCRC32: true },
        );
        const stats = await checkOffice(zip, await proof(receipt), floor, t.id);
        await auditText(
          path.join(dir, "preview/document.pdf"),
          zip,
          receipt.pages,
        );
        exhibits = {
          pictures: stats.pictures,
          charts: stats.charts,
          tables: stats.tables,
        };
      } else if (t.type === "pdf") {
        const { exhibits: shown } = await proof(receipt);
        const matches = (re) => Array.from(n.content.matchAll(re)).length;
        const minimum = {
          pages: receipt.pages,
          figures: matches(
            /!\[|^component: (?:text-image|diagram)$|^\x60\x60\x60(?:mermaid|chart)/gm,
          ),
          tables: matches(
            /^component: text-table$|^\| *:?-{2}|^\x60\x60\x60table/gm,
          ),
        };
        exhibits = checkPrint(shown, minimum, t.id);
      }
      if (t.type === "html") {
        const page = await (
          await getBrowser()
        ).newPage({ viewport: { width: 390, height: 844 } });
        const errors = [];
        try {
          page.on("pageerror", (e) => errors.push(e.message));
          await page.setContent(
            await fs.readFile(path.join(dir, "document.html"), "utf8"),
          );
          await page.evaluate(async () => {
            await window.__VIBENOTES_READY__;
            await document.fonts.ready;
          });
          assert.equal(
            await page.locator("[data-vn-page]").count(),
            t.examplePages,
          );
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      } else {
        const file = path.join(
          dir,
          t.type === "pptx" ? "preview/document.pdf" : "document.pdf",
        );
        await fs.copyFile(file, out + "/proofs/" + t.id + ".pdf");
        const { stdout } = await exec("/usr/bin/pdftotext", [file, "-"]);
        const pages = stdout.split("\f").slice(0, -1);
        assert.equal(pages.length, receipt.pages);
        if (["paper-rdt", "paper-pi"].includes(t.id)) {
          assert.doesNotMatch(n.content, /\p{Script=Han}/u, t.id);
          assert.doesNotMatch(stdout, /\p{Script=Han}/u, t.id);
          const { exhibits } = await proof(receipt);
          for (const k of ["table", "image"]) {
            assert.ok(
              exhibits.some((e) => e.kind === k),
              t.id + " " + k,
            );
          }
          await fs.copyFile(file, out + "/" + t.id + "-draft.pdf");
        }
        if (templateFacets(t).purpose === "daily") {
          assert.equal(receipt.pages, 1, t.id);
          assert.match(pages[0], /收工/);
          assert.match(pages[0], /下个工作日/);
          const starter = await fs.readFile(file);
          await fs.writeFile(out + "/logs/" + t.id + "-blank.pdf", starter);
          const content = datedPages(t.starter, "2026-12-31", "workweek")
            .replaceAll("________　　 **项目**", "陈同学　　 **项目**")
            .replaceAll("____ 时", "10:20");
          const edited = await h.store.updateNote(p.id, n.id, {
            expectedRevision: n.revision,
            content,
          });
          const week = await h.renderer.render(p.id, n.id, {
            expectedRevision: edited.revision,
          });
          assert.equal(week.pages, 5, t.id + " repeat");
          const pathToWeek = path.join(
            h.dir,
            "exports",
            week.id,
            "document.pdf",
          );
          const { stdout: text } = await exec("/usr/bin/pdftotext", [
            "-layout",
            pathToWeek,
            "-",
          ]);
          const entries = text.split("\f").slice(0, -1);
          assert.equal(entries.length, 5);
          for (const [i, stamp] of [
            "2026-12-31周四",
            "2027-01-01周五",
            "2027-01-04周一",
            "2027-01-05周二",
            "2027-01-06周三",
          ].entries()) {
            const actual = entries[i].replace(/\s/g, "");
            assert.ok(
              actual.includes(stamp.slice(0, 10)) &&
                actual.includes(stamp.slice(10)),
              t.id + " " + stamp + " " + actual.slice(0, 60),
            );
            assert.equal(actual.match(/\d{4}-\d\d-\d\d/g)?.length, 1);
            assert.ok(
              actual.includes("陈同学") &&
                actual.includes("收工") &&
                actual.includes("下个工作日"),
              actual.slice(0, 60),
            );
          }
          assert.ok(
            !week.diagnostics.some((d) =>
              /OVERFLOW|REFLOW|FALLBACK/.test(d.code),
            ),
          );
          await fs.copyFile(
            pathToWeek,
            out + "/logs/" + t.id + "-workweek.pdf",
          );
          const full = await h.store.updateNote(p.id, n.id, {
            expectedRevision: edited.revision,
            content: datedPages(t.starter, "2028-02-28", "week"),
          });
          const seven = await h.renderer.render(p.id, n.id, {
            expectedRevision: full.revision,
          });
          assert.equal(seven.pages, 7, t.id + " calendar week");
          const { exhibits } = await proof(seven);
          const rows = exhibits.filter((e) => e.kind === "table");
          assert.deepEqual(
            rows.map((e) => e.section),
            [1, 2, 3, 4, 5, 6, 7],
            t.id,
          );
          for (const key of ["content", "style"]) {
            assert.equal(
              new Set(rows.map((e) => e[key])).size,
              7,
              t.id + " " + key + " of daily registers",
            );
          }
          assert.ok(
            !seven.diagnostics.some(
              (w) =>
                w.severity === "error" ||
                /OVERFLOW|REFLOW|FALLBACK/.test(w.code),
            ),
          );
          await fs.copyFile(
            path.join(h.dir, "exports", seven.id, "document.pdf"),
            out + "/logs/" + t.id + "-week.pdf",
          );
        }
        if (["edition-methods", "style-paper"].includes(t.id)) {
          assert.equal(receipt.pages, 2, t.id);
          assert.match(pages[0], /示例/);
          assert.match(pages[1], /核查|复核/);
          await fs.copyFile(file, out + "/" + t.id + "-draft.pdf");
        }
        if (t.type === "pdf") {
          // New manuscripts must not silently credit the example's authors
          // or attach a published result to the new user's work.
          assert.doesNotMatch(
            stdout.replace(/\s+/g, " "),
            /Wang et al\.|Hu et al\.|Hoffmann et al\.|Hu 等，ICLR|HumanEval · 评测方法|Karpukhin 等/,
            t.id,
          );
        }
        assert.ok(
          pages.every((page) => page.trim().length > 18),
          "Empty page",
        );
      }
      result.push({
        id: t.id,
        version: t.version,
        sha256: hash(n.content),
        pages: receipt.pages,
        format: t.type,
        warnings,
        exhibits,
        ...(templateFacets(t).purpose === "daily"
          ? { repeatedPages: 5, calendarPages: 7 }
          : {}),
      });
      console.log(t.id, receipt.pages, warnings.map((d) => d.code).join(" "));
    } catch (e) {
      failures.push(t.id);
      console.error(
        t.id,
        e.code,
        e.message.slice(0, 450),
        e.details || "",
        e.stack?.split("\n").slice(1, 3).join(" "),
      );
    }
  }
  assert.deepEqual(failures, []);
  if (!requested.size) {
    await fs.mkdir(out, { recursive: true });
    await fs.writeFile(
      out + "/drafts.json",
      JSON.stringify(result, null, 2) + "\n",
    );
  }
} finally {
  await h.close();
  await fs.rm(h.dir, { recursive: true, force: true });
}
