export type PdfInput = Uint8Array | ArrayBuffer;

export type RiskLevel = "low" | "medium" | "high";

export interface PageRange {
  /** 1-based inclusive start page */
  start: number;
  /** 1-based inclusive end page */
  end: number;
}

export interface PrivacyFinding {
  code:
    | "INFO_METADATA"
    | "XMP_METADATA"
    | "EXTERNAL_URIS"
    | "ACROFORM_FIELDS"
    | "EMBEDDED_FILES"
    | "ACTIVE_SCRIPTS"
    | "LAUNCH_OR_REMOTE_ACTIONS"
    | "UNAPPLIED_REDACTION_ANNOTATIONS"
    | "OVERLAY_ANNOTATIONS"
    | "INCREMENTAL_UPDATES"
    | "DIGITAL_SIGNATURES";
  severity: RiskLevel;
  message: string;
}

export interface MetadataSummary {
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  keywords?: string;
  creationDate?: string;
  modificationDate?: string;
  hasXmpMetadata: boolean;
}

export interface RedactionAudit {
  /** Count of /Redact annotations still present in the PDF structure */
  unappliedRedactionAnnotations: number;
  /** Count of markup/overlay annotations (/Square, /Ink, /Polygon, /Highlight, /FreeText) that can mask text without removing it */
  overlayAnnotations: number;
  /** Number of %%EOF markers in raw bytes; values > 1 suggest incremental updates that may preserve prior revisions */
  eofMarkerCount: number;
  /** True when more than one %%EOF footer is found */
  hasIncrementalUpdates: boolean;
  /** Total annotation objects detected across the document */
  totalAnnotations: number;
}

export interface PrivacyReport {
  pageCount: number;
  byteLength: number;
  title?: string;
  author?: string;
  subject?: string;
  creator?: string;
  producer?: string;
  keywords?: string;
  metadata: MetadataSummary;
  hasXmpMetadata: boolean;
  hasAcroForm: boolean;
  hasEmbeddedFiles: boolean;
  hasDigitalSignatures: boolean;
  externalUris: string[];
  indicators: {
    uriActions: number;
    javascriptTokens: number;
    launchActions: number;
    openOrAdditionalActions: number;
    remoteOrSubmitActions: number;
    embeddedFileSpecs: number;
  };
  rawTokenScan: {
    uriTokens: number;
    javascriptTokens: number;
    launchTokens: number;
  };
  redactionAudit: RedactionAudit;
  findings: PrivacyFinding[];
  riskLevel: RiskLevel;
}

export type ScrubMode = "rebuild" | "in-place";

export interface ScrubOptions {
  mode?: ScrubMode;
  clearInfoDictionary?: boolean;
  stripKeywords?: boolean;
  removeXmpMetadata?: boolean;
  stripPageAnnotations?: boolean;
}

export interface ScrubWithReportResult {
  bytes: Uint8Array;
  before: PrivacyReport;
  after: PrivacyReport;
  bytesDelta: number;
}

export interface MergeOptions {
  preserveGeneratorMetadata?: boolean;
  title?: string;
}

export interface SplitOptions {
  preserveGeneratorMetadata?: boolean;
}
