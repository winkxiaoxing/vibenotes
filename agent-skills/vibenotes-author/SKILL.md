---
name: vibenotes-author
description: Read, update, validate and render authorized VibeNotes documents through its local MCP service, preserving human rules and revision conflicts. Use when maintaining PDF, PPTX or HTML Notes in VibeNotes.
---

# VibeNotes Author

Use the configured `vibenotes` MCP server. The local VibeNotes service must be running; a scoped binding supplies its token. Keep the token in client configuration, outside document sources, project rules, logs and shared packages. This skill does not grant access or change the client's tool approval policy.

Before writing, call `get_status`, then read the target with `get_note`. It returns current workspace rules, project instructions, Note `instructions`, `format`, `renderConfig`, source, revision, assets and `context.hash`. Follow these human requirements. Read relevant components/templates when needed; their examples are synthetic and must not become asserted project facts.

Update **content only**, preserving unaffected content. Pass the exact `expectedRevision` and `expectedContext: context.hash` from the latest read. A human rule change can invalidate context even when the Note revision stayed the same. On `REVISION_CONFLICT` or `RULES_CONTEXT_CONFLICT`, reread and merge with the current requirements; never retry stale content blindly. If nothing changed, avoid a new revision.

After saving, use the returned current context (or reread), then `validate_note`. Fix material errors before rendering. Use `render_note` with the saved revision, context, a stable unique `jobId`, and `wait:false`; poll `get_render_job` with a short increasing delay. Retrying the same job ID with identical revision/context retrieves that task. On a network timeout, check the job before requesting another output. Surface failed/cancelled tasks accurately.

Read actual export metadata, diagnostics and preview pages. For HTML, inspect real interaction and offline resources when relevant; for PPTX/PDF, inspect actual pages. Fix visible clipping, missing text and unusable controls. Return the actual revision, export ID and `reviewUrl`. A render receipt alone is not a visual review, and an Agent cannot submit human acceptance.

To create a Note, project write scope is required. Read `get_project` immediately before `create_note`, passing its current `context.hash`. Note-scoped authorization permits maintaining that Note only. Human instructions, design settings, deletion, sharing imports, bindings and reviews remain human-controlled. Prepare registered component assets only for the authorized target when that tool is available; arbitrary uploads require project write scope.

If tools are unavailable or the service is unreachable, report the actual error and local connection instructions. Do not bypass approvals, write directly into the data directory, or claim completion after a rejected tool call. Cross-session maintenance follows the user's chosen trigger; the skill itself does not create a scheduler.

## V2 authoring protocol

After get_note, call design_resolve. Read only relevant topics via read_guide. Discover stable component IDs with authoring_catalog and use describe_expression before writing a component fence. Inspect output by actual target. For type vnote the stored language is Markdown, the rendering engine is HTML and render_note returns both an HTML file and vnote.url. Use interaction_test on the saved export. State transitions, calculations and visual review all matter. Do not place secrets in published assets or include an authoring package without an explicit request.
