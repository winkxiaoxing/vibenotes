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
      for (const host of await page.locator("[data-vn-program]").all())
        checks.push(await checkProgram(host));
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

// Exercise only the document's own trusted reader. A time-invariant layer is
// legal, so expose pixel changes separately from state/transport correctness.
async function checkProgram(host) {
  await host.scrollIntoViewIfNeeded();
  await host.locator("canvas").waitFor({ state: "visible" });
  const read = () =>
    host.evaluate(async (el) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const canvas = el.querySelector("canvas"),
        ctl = el.sceneController;
      const small = document.createElement("canvas");
      small.width = 80;
      small.height = 48;
      const ctx = small.getContext("2d");
      ctx.drawImage(canvas, 0, 0, 80, 48);
      const bytes = ctx.getImageData(0, 0, 80, 48).data;
      let signature = 2166136261;
      for (const byte of bytes)
        signature = Math.imul(signature ^ byte, 16777619);
      return {
        state: ctl.snapshot(),
        signature: signature >>> 0,
        ...ctl.diagnostics(),
      };
    });
  const clock = host.locator("[data-clock]"),
    control = host.locator("[data-variable]"),
    reset = host.locator("[data-reset]");
  const duration = Number(await clock.getAttribute("max"));
  await reset.click();
  const before = await read();
  const target = before.state.time > duration / 2 ? 0.29 : 0.71;
  await clock.fill((duration * target).toFixed(2));
  const time = Number(await clock.inputValue());
  let parameter = true,
    pointer = true,
    cue = true;
  if (await control.count()) {
    await control.press(
      before.state.value === Number(await control.getAttribute("min"))
        ? "End"
        : "Home",
    );
    const current = Number(await control.inputValue());
    parameter =
      current !== before.state.value && current === (await read()).state.value;
  }
  const stage = host.locator("[data-touch]");
  if (await stage.count()) {
    await stage.press(before.state.px > 0.5 ? "ArrowLeft" : "ArrowRight");
    pointer = (await read()).state.px !== before.state.px;
  }
  const after = await read();
  const jump = host.locator("[data-jump]").last();
  if (await jump.count()) {
    await jump.click();
    cue =
      (await read()).state.time ===
      Number(await jump.getAttribute("data-jump"));
  }
  await reset.click();
  const restored = await read();
  const { id, released } = await host.evaluate((el) => {
    const c = el.sceneController,
      id = el.closest("figure")?.id;
    c.dispose();
    return {
      id,
      released:
        !c.diagnostics().pixels &&
        !el.querySelector("canvas") &&
        !el.sceneController,
    };
  });
  const ok =
    before.pixels > 0 &&
    after.frames > before.frames &&
    parameter &&
    pointer &&
    cue &&
    released &&
    !after.state.playing &&
    !after.state.follow &&
    after.state.time === time &&
    JSON.stringify(before.state) === JSON.stringify(restored.state) &&
    before.signature === restored.signature;
  return {
    nodeId: id,
    kind: "composition",
    before,
    after,
    parameter,
    pointer,
    cue,
    released,
    pixelsChanged: before.signature !== after.signature,
    ok,
  };
}
