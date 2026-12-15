import { context } from "./browser.js";
import { fail } from "../core/utils.js";
import { scheduledRender } from "./scheduler.js";

// Run against a verified publication only. Drive pointer events through the
// browser's input system, then independently check the observed calculations.
export async function interactionCheck(html) {
  return scheduledRender(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    let browser;
    try {
      browser = await context({
        signal: controller.signal,
        resources: new Set(),
      });
      await browser.setOffline(true);
      const page = await browser.newPage();
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setContent(html);
      await page.evaluate(() => document.fonts.ready);
      const hosts = page.locator("[data-vn-scene]");
      const checks = [];
      for (const host of await hosts.all()) {
        const snapshot = () =>
          host.evaluate((el) => el.sceneController?.snapshot());
        await host.scrollIntoViewIfNeeded();
        await host.evaluate(async (node) => {
          for (let i = 0; !node.sceneController && i < 6; i++)
            await new Promise(requestAnimationFrame);
        });
        const before = await snapshot();
        if (!before) fail("SCENE_MOUNT", "场景未能初始化", 422);
        const box = await host.locator("[data-object=tip]").boundingBox();
        const view = await host.locator("svg").boundingBox();
        if (!box || !view) fail("SCENE_PICK", "没有可见的操作对象", 422);
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        const scale = await host
          .locator("svg")
          .first()
          .evaluate((svg) => svg.getScreenCTM().a);
        const vector = before.kind === "vector";
        let delta = [before.x > 0 ? -36 : 36, before.y > 0 ? 26 : -26];
        if (!vector) {
          // Aim toward the interior at either joint limit. Compute this
          // projection independently from the reader's inverse picking.
          const rad = Math.PI / 180;
          const yaw = before.yaw * rad,
            pitch = before.pitch * rad;
          const target = (before.angle + (before.angle > 25 ? -30 : 30)) * rad;
          const offsetX = 109 * before.zoom * Math.cos(yaw) * Math.cos(target);
          const offsetY =
            -109 *
            before.zoom *
            (Math.sin(pitch) * Math.sin(yaw) * Math.cos(target) +
              Math.cos(pitch) * Math.sin(target));
          delta = [
            183 + offsetX - (x - view.x) / scale,
            171 + offsetY - (y - view.y) / scale,
          ];
        }
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + delta[0] * scale, y + delta[1] * scale, {
          steps: 6,
        });
        await page.mouse.up();
        const after = await snapshot();
        const rad = (after.angle * Math.PI) / 180;
        const moved = vector
          ? after.x !== before.x || after.y !== before.y
          : after.angle !== before.angle;
        const length = Math.hypot(before.x, before.y);
        const error = vector
          ? Math.abs(after.magnitude - Math.hypot(after.x, after.y))
          : Math.hypot(
              after.x - length * Math.cos(rad),
              after.y - length * Math.sin(rad),
            );
        const feedback = await host.locator("output").textContent();
        const slider = host.locator("[data-clock]");
        let timeline;
        if (await slider.count()) {
          const duration = Number(await slider.getAttribute("max"));
          await slider.press("End");
          const end = await snapshot();
          timeline = {
            duration,
            end,
            ok:
              end.time === duration &&
              !end.playing &&
              Number.isFinite(end.x) &&
              Number.isFinite(end.y),
          };
        }
        await host.locator("[data-reset]").click();
        const reset = await snapshot();
        const expected = (n) => (Math.abs(n) < 0.005 ? "0.00" : n.toFixed(2));
        const displayMatches =
          feedback.includes("x = " + expected(after.x)) &&
          feedback.includes("y = " + expected(after.y));
        const ok =
          moved &&
          error < 1e-8 &&
          displayMatches &&
          (!timeline || timeline.ok) &&
          JSON.stringify(reset) === JSON.stringify(before);
        checks.push({
          nodeId: await host.evaluate((el) => el.closest("figure")?.id),
          before,
          after,
          error,
          feedback,
          ...(timeline ? { timeline } : {}),
          ok,
        });
      }
      if (!checks.length) fail("SCENE_ABSENT", "该版本没有直接交互场景", 422);
      return {
        status:
          errors.length || checks.some((c) => !c.ok)
            ? "needs_revision"
            : "passed",
        errors,
        checks,
      };
    } finally {
      clearTimeout(timer);
      await browser?.close();
    }
  });
}
