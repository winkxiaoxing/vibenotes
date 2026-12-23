export type NoteType = "pdf" | "pptx" | "html";
export type RevisionRequest = { expectedRevision: number };
export interface AgentContext {
  workspaceRevision: number;
  projectRevision: number;
  noteRevision?: number;
  hash: string;
}
export type AgentRevisionRequest = RevisionRequest & {
  expectedContext: string;
};
export interface AgentLinkCreate {
  projectId: string;
  noteId?: string | null;
  scope: "read" | "write";
  hours?: 1 | 24 | 168;
}
export interface AgentLinkAccess {
  id: string;
  projectId: string;
  noteId: string | null;
  scope: "read" | "write";
  channel: "link";
  allowDesign: false;
  createdAt: string;
  expiresAt: string;
  status: "pending" | "verified" | "expired" | "unavailable" | "revoked";
  reason?: string;
}
export interface IssuedAgentLink {
  binding: AgentLinkAccess;
  /** Private relative path with a credential in its fragment. Never log this value. */
  href: string;
}
export type PublicationTarget = NoteType | "vnote";
import type { DesignOverrides, DesignKey } from "./design-properties.js";
export type { DesignOverrides, DesignKey } from "./design-properties.js";
export type DesignPatch = AgentRevisionRequest & {
  set?: DesignOverrides;
  reset?: (keyof DesignOverrides)[] | "all";
};
export interface DesignProperty {
  key: DesignKey;
  name: string;
  system: "S01" | "S02" | "S03" | "S04";
  targets: PublicationTarget[];
  units: Partial<Record<PublicationTarget, string>>;
  defaults: Partial<Record<PublicationTarget, unknown>>;
  rules: Partial<Record<PublicationTarget, Record<string, unknown>>>;
  modes: NonNullable<RenderConfig["mode"]>[];
  override: ("template" | "document")[];
  inheritance: string[];
  constraint: "required" | "bounded";
  diagnostics: string[];
  renderer: string;
  effectiveDefault?: unknown;
  source?: string;
}
export interface PageBand {
  enabled?: boolean;
  left?: string;
  center?: string;
  right?: string;
  height?: number;
  offset?: number;
  rule?: number;
}
export interface RenderConfig {
  overrides?: DesignOverrides;
  readonly templateOverrides?: DesignOverrides;
  designVersion?: "2.0.0";
  themeId?: string;
  layoutId?: string;
  mode?: "standard" | "flexible" | "creative";
  syntax?: "markdown";
  style?: string;
  paperFlow?: "journal" | "balanced";
  publicationStyle?: "lncs" | "cvpr" | "iclr" | "robotics";
  accent?: string;
  background?: string;
  text?: string;
  font?: "sans" | "serif";
  appearance?: "original" | "custom";
  originalAppearance?: Pick<
    RenderConfig,
    "accent" | "background" | "text" | "font"
  >;
  columns?: 1 | 2;
  revision?: number;
  numbering?: {
    headings?: boolean;
    figures?: boolean;
    tables?: boolean;
    equations?: boolean;
  };
  chrome?: {
    header?: PageBand;
    footer?: PageBand;
    pageNumbers?: {
      enabled?: boolean;
      start?: number;
      position?: `${"header" | "footer"}-${"left" | "center" | "right"}`;
      format?: "arabic" | "fraction" | "roman" | "Roman" | "chapter";
    };
    showOnFirstPage?: boolean;
  };
  html?: { mode?: "scroll" | "pages"; fonts?: "subset" | "full" };
  diagramTheme?: string;
  diagramThemes?: Record<string, string>;
}
export interface Project {
  id: string;
  name: string;
  description: string;
  instructions: string;
  revision: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
/** Template snapshot decoded from FORMAT.md and exposed by authoring APIs.
 * A journal has a repeating flow rule, not one block per physical page. */
export interface LayoutGuide {
  schema: "vibenotes.layout/1";
  origin: string;
  target: NoteType;
  master: string;
  palette: Record<string, string>;
  rules: string[];
  maxChars?: Record<string, number>;
  pages: {
    layout: string;
    role: string;
    pin?: string;
    sequence?: string;
    motion?: string;
    evidence?: string;
    images?: number;
    points?: [number, number];
    slots?: string[];
    controls?: string[];
    repeatable?: boolean;
  }[];
}
export interface Note {
  /** Read-only and derived. Write content or authorized design changes. */
  layoutGuide?: LayoutGuide;
  id: string;
  projectId: string;
  type: NoteType;
  title: string;
  content: string;
  instructions: string;
  format: string;
  renderConfig: RenderConfig;
  templateId: string | null;
  templateVersion: string | null;
  isExample: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
export interface AssetRef {
  reference: string;
  sha256: string;
}
export interface Asset extends AssetRef {
  renderDerivative?: "jpeg-4096/1";
  origin?: "upload" | "agent" | "generated";
  revision?: number;
  license?: string;
  width?: number;
  height?: number;
  source?: AssetRef & { id: string };
  previous?: { id?: string; sha256: string };
  build?: {
    renderer: "svg-template/1" | "component-data/1";
    component?: string;
    variant?: string;
    theme: string;
    designVersion: "2.0.0";
    sha256: string;
  };
  id: string;
  projectId: string;
  name: string;
  reference: string;
  mime: string;
  size: number;
  sha256: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}
export interface Diagnostic {
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  line?: number;
  column?: number;
  field?: string;
  nodeId?: string;
  endLine?: number;
  page?: number;
  component?: string;
  asset?: string;
  suggestion?: string;
  details?: unknown;
}
export interface ValidationReport {
  target: PublicationTarget;
  status: "passed" | "review" | "needs_revision";
  issues: Array<
    Omit<Diagnostic, "page" | "suggestion" | "nodeId"> & {
      rule: string;
      page: number | null;
      nodeId: string | null;
      source: {
        file: string;
        line: number | null;
        field?: string;
        endLine?: number;
      };
      actual: unknown;
      suggestion: string;
    }
  >;
}
export interface ExportReceipt {
  vnote?: { formatVersion: 1; url: string; size: number; sha256: string };
  report?: ValidationReport;
  id: string;
  jobId?: string;
  projectId: string;
  noteId: string;
  format: NoteType;
  revision: number;
  templateId: string | null;
  templateVersion: string | null;
  createdAt: string;
  url: string;
  previewUrl?: string;
  previewMime?: string;
  previewStatus: "ready" | "unavailable" | "failed";
  pages: number;
  sha256: string;
  size: number;
  assetHashes: { reference: string; sha256: string }[];
  diagnostics: Diagnostic[];
  thumbnail: string;
  reviewUrl: string;
}
export interface RenderRequest extends RevisionRequest {
  format?: NoteType;
  jobId?: string;
  expectedContext?: string;
  async?: boolean;
}
export interface RenderJob {
  id: string;
  projectId: string;
  noteId: string;
  revision: number;
  contextHash?: string;
  status: "queued" | "running" | "publishing" | "done" | "cancelled" | "failed";
  createdAt: string;
  finishedAt?: string;
  exportId?: string;
  error?: string;
  message?: string;
}
export interface PortableManifest {
  schema: "vibenotes-package";
  version: 1;
  kind: "template" | "project" | "note";
  title: string;
  createdAt: string;
  files: Record<string, string>;
}
export interface ReviewEvent {
  id: string;
  exportId: string;
  revision: number;
  decision: "accepted" | "needs_changes";
  comment: string;
  createdAt: string;
}
export interface APIError {
  error: { code: string; message: string; details: Record<string, unknown> };
}
