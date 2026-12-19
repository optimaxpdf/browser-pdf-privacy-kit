export { PdfPrivacyKitError } from "./errors.js";
export type { PdfPrivacyKitErrorCode } from "./errors.js";
export { inspectPdfPrivacy } from "./inspect.js";
export { mergePdfs } from "./merge.js";
export { scrubPdfMetadata, scrubPdfMetadataWithReport } from "./scrub.js";
export { parsePageRanges, splitPdfByRanges } from "./split.js";
export type {
  MergeOptions,
  MetadataSummary,
  PageRange,
  PdfInput,
  PrivacyFinding,
  PrivacyReport,
  RedactionAudit,
  RiskLevel,
  ScrubMode,
  ScrubOptions,
  ScrubWithReportResult,
  SplitOptions
} from "./types.js";
