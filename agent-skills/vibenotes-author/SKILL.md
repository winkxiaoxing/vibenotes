---
name: vibenotes-author
description: Read, update, validate and render authorized VibeNotes documents through its local MCP service, preserving human rules and revision conflicts. Use when maintaining PDF, PPTX or HTML Notes in VibeNotes.
---

# VibeNotes Author

To locate a Note or template, call `list_notes` or `list_templates` with `summary: true`. Narrow the list, then read the chosen item in full. A summary omits document bodies, template examples and authoring rules and cannot be used as write context.

If the human has provided a complete VibeNotes Agent link, keep it private. Use the local MCP server with `VIBENOTES_LINK` or read the link's plain-text instructions over loopback HTTP. Use its fragment as a Bearer credential only on the original local service. Omit cookies and refuse redirects. Inspect `access.scope` and use only the returned endpoint paths in that origin. For project access, select the right document and reread its full state first. An ordinary project or review URL carries no writing permission. If the link is incomplete or inaccessible, stop and explain the missing access. Do not disclose the link in output.

For a standing connection use the configured `vibenotes` MCP server. The local VibeNotes service must be running; a scoped binding supplies its token. Keep the token in client configuration, outside document sources, project rules, logs and shared packages. This skill does not grant access or change the client's tool approval policy.

Before writing, call `get_status`, then read the target with `get_note`. It returns current workspace rules, project instructions, Note `instructions`, `format`, `renderConfig`, source, revision, assets and `context.hash`. Follow these human requirements. Use `read_guide` with `vibenotes-design` for composition and publication guidance. Read `layoutGuide` from `get_note` or `design_resolve` to retain the original page structure. Check each template's source notes. Distinguish published measurements, calculations, illustrations and unanswered questions. Never invent a client, result, date, endorsement or source. Leave unsupported values open for confirmation and never present the template's subject as the user's own findings.

Use update_note for content only and preserve unaffected content. Pass the exact `expectedRevision` and `expectedContext: context.hash` from the latest read. A human rule change can invalidate context even when the Note revision stayed the same. On `REVISION_CONFLICT` or `RULES_CONTEXT_CONFLICT`, reread and merge with the current requirements; never retry stale content blindly. If nothing changed, avoid a new revision.

After saving, use the returned current context (or reread), then `validate_note`. Fix material errors before rendering. Use `render_note` with the saved revision, context, a stable unique `jobId`, and `wait:false`; poll `get_render_job` with a short increasing delay. Retrying the same job ID with identical revision/context retrieves that task. On a network timeout, check the job before requesting another output. Surface failed/cancelled tasks accurately.

Read actual export metadata, diagnostics and preview pages. For HTML, inspect real interaction and offline resources when relevant; for PPTX/PDF, inspect actual pages. Fix visible clipping, missing text and unusable controls. Return the actual revision, export ID and `reviewUrl`. A render receipt alone is not a visual review, and an Agent cannot submit human acceptance.

To create a Note, project write scope is required. Read `get_project` immediately before `create_note`, passing its current `context.hash`. Note-scoped authorization permits maintaining that Note only. Human instructions, the design mode, templates, deletion, sharing imports, bindings and reviews remain human-controlled. Prepare registered component assets only for the authorized target when that tool is available; arbitrary uploads require project write scope.

If tools are unavailable or the service is unreachable, report the actual error and local connection instructions. Do not bypass approvals, write directly into the data directory, or claim completion after a rejected tool call. Cross-session maintenance follows the user's chosen trigger; the skill itself does not create a scheduler.

## V2 authoring protocol

After get_note, call design_resolve. Use design_properties with target, mode and optionally key to discover bounded settings. For Markdown reading Notes use target vnote. Pass expectedRevision and expectedContext to design_patch with a set object of flat property keys, or a reset array or "all". It previews by default. Only when the requested work calls for a design change and canWriteDesign is true may you save with save:true. Use the returned revision and context for validation and rendering. Preserve the source, template and human guidance. Read only relevant topics via read_guide. Discover stable component IDs with authoring_catalog and use describe_expression before writing a component fence. Inspect output by actual target. For type vnote the stored language is Markdown, the rendering engine is HTML and render_note returns both an HTML file and vnote.url. Use interaction_test on the saved export. State transitions, calculations and visual review all matter. Do not place secrets in published assets or include an authoring package without an explicit request.

## Foundation and creative editions

Use `list_components` with `view: "foundation"` for the twelve semantic families. Call `describe_expression` with a C number, registered identifier or case identifier. Put `exampleDeclaration` in a Markdown `component` fence and replace the sample data. For a stored project asset, call `prepare_component_assets` for the target Note and use the returned snippet and current context. Use `get_template` to read the starter, instructions, executable configuration and worked example separately. Read the interaction guide before composing a new animated figure. Prefer one representative real publication per target and inspect the affected pages at their actual viewing size.
