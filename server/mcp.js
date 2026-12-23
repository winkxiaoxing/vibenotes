import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
const link = process.env.VIBENOTES_LINK;
let configuredUrl;
try {
  configuredUrl = new URL(link || process.env.VIBENOTES_URL || "http://127.0.0.1:4173");
} catch {
  throw new Error("Invalid VibeNotes local address");
}
if (
  configuredUrl.protocol !== "http:" ||
  !["127.0.0.1", "localhost", "[::1]"].includes(configuredUrl.hostname) ||
  configuredUrl.username ||
  configuredUrl.password ||
  configuredUrl.search ||
  (link ? (!/^\/api\/agent-links\/b_[a-f0-9]{24}$/.test(configuredUrl.pathname) ||
    !/^#vn1_[a-f0-9]{64}$/.test(configuredUrl.hash)) :
    (configuredUrl.pathname !== "/" || configuredUrl.hash))
)
  throw new Error("Use a complete local VIBENOTES_LINK or the local VIBENOTES_URL origin");
const base = configuredUrl.origin,
  token = link ? configuredUrl.hash.slice(1) : process.env.VIBENOTES_TOKEN;
if (!token) {
  console.error(
    "VIBENOTES_TOKEN is required; create a scoped binding in the local workspace.",
  );
  process.exit(1);
}
const client =
  "VibeNotes MCP SDK / " + (process.env.VIBENOTES_CLIENT_NAME || "external");
if (link) {
  const entry = await fetch(base + configuredUrl.pathname, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error", signal: AbortSignal.timeout(10000),
  });
  if (!entry.ok || (await entry.json()).protocol !== "vibenotes.link/1")
    throw new Error("VibeNotes link is no longer available. Request a new link.");
}
const call = async (route, { method = "GET", body, raw = false } = {}) => {
  const r = await fetch(base + "/api" + route, {
    redirect: "error",
    signal: AbortSignal.timeout(130000),
    method,
    headers: {
      Authorization: "Bearer " + token,
      "X-VibeNotes-MCP-Client": client,
      ...(body
        ? {
            "Content-Type": raw
              ? "application/octet-stream"
              : "application/json",
          }
        : {}),
    },
    body: body ? (raw ? body : JSON.stringify(body)) : undefined,
  });
  const json = r.headers.get("content-type")?.includes("application/json");
  if (!r.ok) {
    const err = json
      ? await r.json()
      : { error: { message: "HTTP " + r.status } };
    throw Object.assign(new Error(err.error.message), err.error);
  }
  return json
    ? await r.json()
    : {
        mime: r.headers.get("content-type"),
        data: Buffer.from(await r.arrayBuffer()),
      };
};
const str = { type: "string" },
  int = { type: "integer", minimum: 1 },
  pid = {
    ...str,
    pattern: "^p_[a-f0-9]{24}$",
    description: "Stable project ID returned by list_projects",
  },
  nid = {
    ...str,
    pattern: "^n_[a-f0-9]{24}$",
    description: "Stable note ID returned by list_notes",
  },
  rev = {
    ...int,
    description:
      "Exact current revision from get_note; conflict requires rereading and merging",
  },
  contextHash = {
    type: "string",
    pattern: "^[a-f0-9]{64}$",
    description:
      "Exact context.hash from the latest get_note (or get_project before create). Read all current human rules; refresh on RULES_CONTEXT_CONFLICT.",
  };
const builder = (name, description, kind) => [
  name,
  description,
  {
    projectId: pid,
    noteId: nid,
    expectedRevision: rev,
    expectedContext: contextHash,
    sourceId: { ...str, pattern: "^a_[a-f0-9]{24}$" },
    sourceHash: contextHash,
    name: str,
    previousId: str,
    license: str,
  },
  [
    "projectId",
    "noteId",
    "expectedRevision",
    "expectedContext",
    "sourceId",
    "sourceHash",
    "name",
  ],
  ({ projectId, ...body }) =>
    call("/projects/" + projectId + "/assets/build", {
      method: "POST",
      body: { ...body, kind },
    }),
];
const defs = [
  [
    "design_properties",
    "Read validated design properties, units, constraints, effective defaults and renderer mappings. For Markdown HTML use target vnote.",
    {
      target: { ...str, enum: ["pdf", "pptx", "html", "vnote"] },
      key: str,
      system: { ...str, enum: ["S01", "S02", "S03", "S04"] },
      mode: { ...str, enum: ["standard", "flexible", "creative"] },
    },
    [],
    (a) => call("/design/properties?" + new URLSearchParams(a)),
  ],
  [
    "design_patch",
    "Validate a Note-only design change. Keys use dot notation. Set save=true only with allowDesign write authorization. Reset keys or all to restore inherited settings. Does not change the mode or human guidance.",
    {
      projectId: pid,
      noteId: nid,
      expectedRevision: rev,
      expectedContext: contextHash,
      set: { type: "object", additionalProperties: true },
      reset: { oneOf: [{ type: "array", items: str }, { const: "all" }] },
      save: { type: "boolean", default: false },
    },
    ["projectId", "noteId", "expectedRevision", "expectedContext"],
    ({ projectId, noteId, save, ...body }) =>
      call(note({ projectId, noteId }) + "/design", {
        method: save ? "PATCH" : "POST",
        body,
      }),
  ],
  [
    "design_resolve",
    "Read the saved Note's resolved design, restrictions, targets and relevant authoring guides.",
    { projectId: pid, noteId: nid },
    ["projectId", "noteId"],
    (a) => call(note(a) + "/design"),
  ],
  [
    "authoring_catalog",
    "List themes, layouts, guides, manifests and schema names. Supply schema to read one JSON Schema.",
    { schema: { ...str, pattern: "^[A-Za-z]+$" } },
    [],
    (a) => call(a.schema ? "/design/schemas/" + a.schema : "/design"),
  ],
  [
    "read_guide",
    "Read one professional authoring guide listed by design_resolve or authoring_catalog.",
    { id: { ...str, pattern: "^[a-z-]+$" } },
    ["id"],
    (a) => call("/skills/" + a.id),
  ],
  [
    "describe_expression",
    "Get a schema, structure, presets, media limits and working examples by C01–C12, expression id or case id.",
    { id: { ...str, pattern: "^(?:C(?:0[1-9]|1[0-2])|[a-z0-9-]+)$" } },
    ["id"],
    (a) => call("/expressions/" + a.id),
  ],
  builder(
    "build_svg",
    "Build a new .svg from a project .txt template using {{accent}}, {{text}}, {{background}}, {{rule}}, {{wash}}, {{muted}}. Project write only.",
    "svg",
  ),
  builder(
    "build_expression_asset",
    "Build a reusable .json from a .txt JSON object {component,variant?,data}. Use asset-scene or a registered motion component. Returns a declaration, keep source for later revisions. Project write only.",
    "component",
  ),
  [
    "preview_asset",
    "Inspect a real raster preview of a project image, OBJ in a standard joint, or a built scene/timeline.",
    { projectId: pid, assetId: { ...str, pattern: "^a_[a-f0-9]{24}$" } },
    ["projectId", "assetId"],
    async (a) => ({
      image: await call(
        "/projects/" + a.projectId + "/assets/" + a.assetId + "/preview",
      ),
      meta: { assetId: a.assetId },
    }),
  ],
  [
    "interaction_test",
    "Reopen a VNOTE export offline, drag its 2D/3D endpoints in Chromium, check calculations and reset.",
    { exportId: { ...str, pattern: "^e_[a-f0-9]{24}$" } },
    ["exportId"],
    (a) =>
      call("/exports/" + a.exportId + "/interaction-test", { method: "POST" }),
  ],

  [
    "get_status",
    "Read actual local service, authorization, workspace rules and dependencies.",
    {},
    [],
    () => call("/status"),
  ],
  [
    "list_projects",
    "List projects within the current authorization.",
    {},
    [],
    () => call("/projects"),
  ],
  [
    "get_project",
    "Read current project context and content requirements.",
    { projectId: pid },
    ["projectId"],
    (a) => call("/projects/" + a.projectId),
  ],
  [
    "list_notes",
    "List authorized notes. Prefer summary=true for discovery, then get_note for current content and rules.",
    { projectId: pid, summary: { type: "boolean" } },
    ["projectId"],
    (a) => call("/projects/" + a.projectId + "/notes" + (a.summary ? "?summary=1" : "")),
  ],
  [
    "get_note",
    "Read latest source, INSTRUCTIONS.md, FORMAT.md, renderConfig, revision, project and workspace rules before every update.",
    { projectId: pid, noteId: nid },
    ["projectId", "noteId"],
    (a) => call(note(a)),
  ],
  [
    "list_templates",
    "Prefer summary=true to discover templates without large manuscripts. Use get_template for the chosen ID. view=samples lists the research documents.",
    { view: { type: "string", enum: ["samples", "templates"] }, summary: { type: "boolean" } },
    [],
    (a) => call("/templates?view=" + (a.view || "templates") + (a.summary ? "&summary=1" : "")),
  ],
  [
    "get_template",
    "Read full professional template, executable design configuration and authoring language.",
    { templateId: str },
    ["templateId"],
    (a) => call("/templates/" + a.templateId),
  ],
  [
    "list_components",
    "Use view=foundation for the twelve core components and ready-to-insert cases. The default lists the original expression families.",
    {view:{type:"string",enum:["foundation","catalog"]}},
    [],
    (a) => call(a.view==="foundation"?"/components?view=foundation":"/components"),
  ],
  [
    "get_component",
    "Read source, parameters and editing boundaries for a component.",
    { componentId: str },
    ["componentId"],
    (a) => call("/components/" + a.componentId),
  ],
  [
    "list_assets",
    "Read shared project assets, canonical once-encoded references and hashes.",
    { projectId: pid },
    ["projectId"],
    (a) => call("/projects/" + a.projectId + "/assets"),
  ],
  [
    "prepare_component_assets",
    "Prepare the registered component assets in the authorized Note's project. Use the returned snippet (which reflects any renamed references) before inserting it. This tool accepts only catalog components.",
    {
      projectId: pid,
      noteId: nid,
      componentId: str,
      expectedContext: contextHash,
    },
    ["projectId", "noteId", "componentId", "expectedContext"],
    (a) =>
      call(note(a) + "/component-assets", {
        method: "POST",
        body: {
          componentId: a.componentId,
          expectedContext: a.expectedContext,
        },
      }),
  ],
  [
    "upload_asset",
    "Upload project-shared asset bytes as base64. Same names are rejected. Requires project write scope.",
    { projectId: pid, name: str, base64: str, license: str },
    ["projectId", "name", "base64"],
    (a) =>
      call(
        "/projects/" +
          a.projectId +
          "/assets?name=" +
          encodeURIComponent(a.name) +
          "&license=" +
          encodeURIComponent(a.license ?? ""),
        { method: "POST", raw: true, body: Buffer.from(a.base64, "base64") },
      ),
  ],
  [
    "create_note",
    "Create a note under project write authorization. Uses a clean template starter by default; preserve real facts.",
    {
      projectId: pid,
      title: str,
      type: { type: "string", enum: ["pdf", "pptx", "html", "vnote"] },
      templateId: str,
      useExample: { type: "boolean" },
      expectedContext: contextHash,
    },
    ["projectId", "title", "type", "expectedContext"],
    (a) => {
      const { projectId, ...body } = a;
      return call("/projects/" + projectId + "/notes", {
        method: "POST",
        body,
      });
    },
  ],
  [
    "update_note",
    "Update authorized source only using latest expectedRevision. Human requirements/design configuration cannot be modified. Never overwrite conflicts.",
    {
      projectId: pid,
      noteId: nid,
      expectedRevision: rev,
      expectedContext: contextHash,
      content: {
        ...str,
        description:
          "Complete Markdown / Markdown Slides / HTML source, preserving all unaffected existing content",
      },
    },
    ["projectId", "noteId", "expectedRevision", "expectedContext", "content"],
    (a) =>
      call(note(a), {
        method: "PATCH",
        body: {
          expectedRevision: a.expectedRevision,
          expectedContext: a.expectedContext,
          content: a.content,
        },
      }),
  ],
  [
    "validate_note",
    "Validate syntax, components, formulas, assets, layout hints and security against this saved revision.",
    {
      projectId: pid,
      noteId: nid,
      expectedRevision: rev,
      expectedContext: contextHash,
    },
    ["projectId", "noteId", "expectedRevision", "expectedContext"],
    (a) =>
      call(note(a) + "/validate", {
        method: "POST",
        body: {
          expectedRevision: a.expectedRevision,
          expectedContext: a.expectedContext,
        },
      }),
  ],
  [
    "render_note",
    "Generate an immutable real PDF/PPTX/offline HTML (type vnote produces HTML plus receipt.vnote.url) from the saved revision. Return diagnostics, actual preview and exact reviewUrl. Inspect and fix diagnostics before delivery.",
    {
      projectId: pid,
      noteId: nid,
      expectedRevision: rev,
      expectedContext: contextHash,
      jobId: { type: "string", pattern: "^j_[a-f0-9]{24}$" },
      wait: {
        type: "boolean",
        description:
          "Use false for large documents: returns jobId immediately; poll list_render_jobs then get_export/get_preview. True waits for final receipt.",
      },
    },
    ["projectId", "noteId", "expectedRevision", "expectedContext"],
    (a) =>
      call(note(a) + "/render", {
        method: "POST",
        body: {
          expectedRevision: a.expectedRevision,
          expectedContext: a.expectedContext,
          ...(a.wait === false ? { async: true } : {}),
          ...(a.jobId ? { jobId: a.jobId } : {}),
        },
      }),
  ],
  [
    "list_render_jobs",
    "Read queued/running/completed render jobs within Note authorization.",
    { projectId: pid, noteId: nid },
    ["projectId", "noteId"],
    (a) => call(note(a) + "/render-jobs"),
  ],
  [
    "get_render_job",
    "Poll one authorized asynchronous render job; status is queued/running/publishing/done/failed/cancelled.",
    {
      projectId: pid,
      noteId: nid,
      jobId: { type: "string", pattern: "^j_[a-f0-9]{24}$" },
    },
    ["projectId", "noteId", "jobId"],
    (a) => call(note(a) + "/render/" + a.jobId),
  ],
  [
    "cancel_render",
    "Cancel an authorized queued or running job. Existing successful outputs remain available.",
    { projectId: pid, noteId: nid, jobId: str },
    ["projectId", "noteId", "jobId"],
    (a) => call(note(a) + "/render/" + a.jobId + "/cancel", { method: "POST" }),
  ],
  [
    "list_exports",
    "Read immutable outputs and diagnostics for authorized Note.",
    { projectId: pid, noteId: nid },
    ["projectId", "noteId"],
    (a) => call(note(a) + "/exports"),
  ],
  [
    "get_export",
    "Read exact output revision, hashes, diagnostics and human review decisions.",
    { exportId: str },
    ["exportId"],
    (a) => call("/exports/" + a.exportId + "/meta"),
  ],
  [
    "get_preview",
    "Read a real rendered PDF/PPTX page as image, or an actual offline HTML artifact and its exact review URL.",
    { exportId: str, page: int },
    ["exportId"],
    async (a) => {
      const e = await call("/exports/" + a.exportId + "/meta");
      if (["application/pdf", "text/html"].includes(e.previewMime)) {
        const image = await call(
          "/exports/" + a.exportId + "/pages/" + (a.page || 1),
        );
        return { image, meta: e };
      }
      const h = await call("/exports/" + a.exportId + "/preview");
      return { ...e, html: h.data?.toString("utf8") };
    },
  ],
  [
    "get_history",
    "Read committed source revision history.",
    { projectId: pid, noteId: nid, revision: int },
    ["projectId", "noteId"],
    (a) => call(note(a) + "/history" + (a.revision ? "/" + a.revision : "")),
  ],
];
function note(a) {
  return "/projects/" + a.projectId + "/notes/" + a.noteId;
}
function checkArguments(def, args) {
  const invalid = (field, message) => {
    throw Object.assign(new Error(message), {
      code: "INVALID_TOOL_ARGUMENTS",
      details: { field, tool: def[0] },
    });
  };
  if (!args || typeof args !== "object" || Array.isArray(args))
    invalid("arguments", "Tool arguments must be an object");
  for (const key of def[3])
    if (args[key] === undefined)
      invalid(key, "Missing required argument: " + key);
  for (const [key, value] of Object.entries(args)) {
    const schema = def[2][key];
    if (!schema) invalid(key, "Unknown argument: " + key);
    if (
      schema.type === "integer"
        ? !Number.isInteger(value)
        : schema.type && typeof value !== schema.type
    )
      invalid(key, "Invalid " + schema.type + " argument: " + key);
    if (schema.minimum !== undefined && value < schema.minimum)
      invalid(key, "Argument is below minimum: " + key);
    if (schema.maximum !== undefined && value > schema.maximum)
      invalid(key, "Argument exceeds maximum: " + key);
    if (schema.enum && !schema.enum.includes(value))
      invalid(key, "Unsupported value: " + key);
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      invalid(key, "Invalid argument format: " + key);
  }
}
const server = new Server(
  { name: "vibenotes", version: "2.0.0" },
  { capabilities: { tools: {} } },
);
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: defs.map(([name, description, properties, required]) => ({
    name,
    description,
    annotations: {
      readOnlyHint: ![
        "prepare_component_assets",
        "upload_asset",
        "build_svg",
        "build_expression_asset",
        "create_note",
        "update_note",
        "design_patch",
        "render_note",
        "cancel_render",
      ].includes(name),
      destructiveHint: false,
      idempotentHint: ![
        "upload_asset",
        "build_svg",
        "build_expression_asset",
        "create_note",
        "update_note",
        "design_patch",
        "render_note",
        "cancel_render",
      ].includes(name),
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
  })),
}));
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const def = defs.find((d) => d[0] === request.params.name);
    if (!def) throw new Error("Unknown tool");
    checkArguments(def, request.params.arguments || {});
    const result = await def[4](request.params.arguments || {});
    if (result?.image)
      return {
        content: [
          { type: "text", text: JSON.stringify(result.meta) },
          {
            type: "image",
            mimeType: result.image.mime,
            data: result.image.data.toString("base64"),
          },
        ],
      };
    return { content: [{ type: "text", text: JSON.stringify(result) }] };
  } catch (e) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify({
            error: {
              code:
                e.code ||
                (e.name === "TimeoutError"
                  ? "REQUEST_TIMEOUT"
                  : e.cause?.code === "ECONNREFUSED"
                    ? "SERVICE_UNREACHABLE"
                    : "MCP_ERROR"),
              message:
                e.cause?.code === "ECONNREFUSED"
                  ? "本地 VibeNotes 服务未启动或 VIBENOTES_URL 不正确"
                  : e.message,
              details:
                e.details ||
                (e.name === "TimeoutError"
                  ? {
                      suggestion:
                        "大文档请用 render_note wait:false，并通过 list_render_jobs 查询；重试前检查已有任务，避免重复生成",
                    }
                  : {}),
            },
          }),
        },
      ],
    };
  }
});
await server.connect(new StdioServerTransport());
