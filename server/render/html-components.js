// An HTML note can carry an editable foundation declaration without a
// Markdown document or a second publication. Use the normal component
// validator, asset resolver and scene runtime for each JSON data block.
import { fail } from "../core/utils.js";
import { embeddedComponentCSS } from "./design.js";
import { prepareInput } from "./pipeline.js";
import { markdown } from "./markdown.js";
import { sceneRuntime } from "./scenes.js";
import { compositionRuntime } from "./composition.js";

export async function embedComponents(document, input, ctx) {
  const blocks = [...document.querySelectorAll("script[data-vn-component]")];
  if (!blocks.length) return "";
  if (blocks.length > 64)
    fail("COMPONENT_LIMIT", "HTML 中最多放置 64 个组件。", 422);
  const existingPrograms =
    document.querySelectorAll("[data-vn-program]").length;
  let programCount = existingPrograms;
  let sheet;
  for (const [index, block] of blocks.entries()) {
    let declaration;
    try {
      if (
        block.type !== "application/json" ||
        block.hasAttribute("src") ||
        !block.closest("body")
      )
        throw Error();
      declaration = JSON.parse(block.textContent);
    } catch {
      fail(
        "COMPONENT_SOURCE",
        "请在正文中使用 application/json 声明组件。",
        422,
        { index },
      );
    }
    if (declaration?.data?.kind === "composition" && ++programCount > 10)
      fail("COMPOSITION_LIMIT", "每份 HTML 最多放置 10 个动态画面。", 422);
    const note = {
      ...input.note,
      content: "```component\n" + JSON.stringify(declaration) + "\n```",
      renderConfig: {
        designVersion: "2.0.0",
        syntax: "markdown",
        themeId: "scientific",
        layoutId: "interactive",
        mode: "flexible",
      },
    };
    const prepared = await prepareInput(
      { ...input, note, documentModel: undefined },
      ctx.diagnostics,
    );
    const { config, tokens } = prepared.design;
    const markup = await markdown(prepared.note.content, prepared, {
      ...ctx,
      design: config,
      tokens,
    });
    block.outerHTML =
      '<div class="m-paper-body vn-embedded-case">' + markup + "</div>";
    if (!sheet) {
      sheet = document.createElement("style");
      sheet.textContent = embeddedComponentCSS(tokens);
      document.head.prepend(sheet);
    }
  }
  return (
    (document.querySelector(".vn-embedded-case [data-vn-scene]")
      ? sceneRuntime
      : "") +
    (!existingPrograms &&
    document.querySelector(".vn-embedded-case [data-vn-program]")
      ? compositionRuntime
      : "")
  );
}
