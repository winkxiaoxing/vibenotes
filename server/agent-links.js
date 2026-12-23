// A link is a time-limited, revocable binding. Only the recipient gets its
// fragment. The uncredentialed endpoint returns public instructions, never a
// workspace session or the existence, title or contents of a target.
import path from "node:path";
import { admin } from "./core/auth.js";
import { fail, safeId, whitelist } from "./core/utils.js";
import { noteSummary } from "./workbench.js";
import { describe } from "./authoring.js";

const entry = "/agent-links/:bid";
const guide = `# VibeNotes / Local writing link

This address is for an Agent on the same machine as the running VibeNotes service.
No MCP installation is required. Treat the entire link as a private credential.
Read the human's task before writing. Never print the fragment, include it in
files or send it to other origins. Do not follow redirects or use browser cookies.

1. Keep the original link. The part after # (vn1_...) is not sent by HTTP.
   GET this same URL with Authorization: Bearer <fragment> to read your scope,
   target, human rules, current version and relative API paths. Use this header
   on every request to this local origin. If the fragment is missing, ask for a
   fresh Agent link. Ordinary project and review URLs are not writing grants.
2. For a project, choose an existing note from notes and GET its path, or POST
   to endpoints.create using the project context.hash, title, type and content.
   For a single note, the current document is already in note.
3. PATCH the selected note path with JSON {content, expectedRevision,
   expectedContext}. Use the exact revision and context.hash just read. Write
   the full updated source. Leave instructions and design intact. On conflict
   reread and merge. Never blindly replay. No change requires no new revision.
4. To validate or render, POST to the note path plus /validate or /render
   with the saved expectedRevision and expectedContext. Return the revision
   and any reviewUrl. Do not claim visual review or acceptance without evidence.

Use Content-Type: application/json for writes. The link may be read-only,
expired, revoked or limited to one Note. Do not try another credential.
`;

export function publicLinkEntry(app) {
  app.get("/api" + entry, (req, res, next) => {
    res
      .set("Cache-Control", "private, no-store")
      .set("X-Robots-Tag", "noindex, nofollow");
    if (req.headers.authorization !== undefined) return next();
    res
      .vary("Accept")
      .set(
        "Content-Security-Policy",
        "default-src 'none'; img-src 'self'; connect-src 'self'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      );
    if (req.accepts(["text/plain", "text/html"]) === "text/html")
      return res.sendFile("agent-entry.html", {
        root: path.resolve("web"),
        cacheControl: false,
      });
    res.type("text").send(guide);
  });
}

export function registerAgentLinks(api, store) {
  // A project or note grant must never open a personal workspace template.
  // Both the authoring API (:tid) and the gallery (:key) resolve templates.
  for (const name of ["tid", "key"]) {
    api.param(name, (req, _res, next, id) => {
      requireLinkTemplate(req, store, id);
      next();
    });
  }
  api.post("/agent-links", async (req, res) => {
    admin(req);
    whitelist(req.body, ["projectId", "noteId", "scope", "hours"]);
    const { projectId, noteId, scope, hours = 24 } = req.body;
    // Only an omitted or explicitly null target requests project scope.
    // Never turn an invalid note selector into a broader grant.
    safeId(projectId, "p");
    if (noteId != null) safeId(noteId, "n");
    const { token, ...binding } = await store.createBinding(
      {
        projectId,
        noteId,
        scope,
        agent: "Agent 链接",
        trigger: "按需维护",
      },
      { linkHours: hours },
    );
    res
      .set("Cache-Control", "private, no-store")
      .status(201)
      .json({
        binding,
        href: "/api/agent-links/" + binding.id + "#" + token,
      });
  });
  api.get(entry, async (req, res) => {
    const b = req.auth.binding;
    if (!b || b.channel !== "link" || b.id !== safeId(req.params.bid, "b"))
      fail("SCOPE_DENIED", "请使用此链接对应的授权", 403);
    if (b.status !== "verified")
      await store.seenBinding(b.id, "VibeNotes Link");
    const current = store.bindings.get(b.id);
    if (!current || store.publicBinding(current).status !== "verified")
      fail("UNAUTHORIZED", "授权已失效，请重新复制链接", 401);
    const { projectId: pid, noteId: nid } = b;
    const base = "/api/projects/" + pid + "/notes";
    const note = nid ? store.note(pid, nid) : null;
    const context = store.agentContext(pid, nid);
    const write = b.scope === "write";
    res.json({
      protocol: "vibenotes.link/1",
      access: store.publicBinding(current),
      workspaceRules: store.workspace.rules,
      project: store.project(pid),
      context,
      ...(nid
        ? { note: { ...note, ...describe(note), context } }
        : {
            notes: store
              .listNotes(pid, false, noteSummary)
              .map((n) => ({ ...n, path: base + "/" + n.id })),
          }),
      endpoints: {
        ...(nid ? { note: base + "/" + nid } : { notes: base + "?summary=1" }),
        ...(!nid && write ? { create: base } : {}),
        templates: "/api/templates?summary=1",
        status: "/api/status",
      },
      instructions: write
        ? {
            ...(!nid
              ? {
                  create:
                    "POST endpoints.create with {title,type,content,expectedContext:context.hash}. Or supply templateId instead of content. For existing notes first GET notes[i].path.",
                }
              : {}),
            edit: "PATCH the note path with {content,expectedRevision:note.revision,expectedContext:note.context.hash}. Reread and merge on 409. Preserve human guidance.",
            publish:
              "POST note path + /validate then /render with {expectedRevision,expectedContext} from the saved response. Return revision and reviewUrl.",
          }
        : { read: "Read only. Return observations to the user." },
    });
  });
}

export function requireLinkTemplate(req, store, id) {
  if (req.auth?.binding?.channel !== "link") return;
  const template = store.templates.get(id);
  if (template && !template.builtin)
    fail("SCOPE_DENIED", "Agent 链接只提供内置模板", 403);
}
