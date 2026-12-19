import { PDFDict, PDFName, PDFStream } from "pdf-lib";
import {
  countAsciiOccurrences,
  decodePdfText,
  loadPdfSafely,
  safeReadDateIso
} from "./internal.js";
import type {
  MetadataSummary,
  PdfInput,
  PrivacyFinding,
  PrivacyReport,
  RedactionAudit,
  RiskLevel
} from "./types.js";

const OVERLAY_SUBTYPES = new Set([
  "/Square",
  "/Circle",
  "/Polygon",
  "/PolyLine",
  "/Ink",
  "/Highlight",
  "/FreeText",
  "/StrikeOut",
  "/Squiggly",
  "/Underline"
]);

function nameToString(value: unknown): string | undefined {
  if (value instanceof PDFName) {
    return value.toString();
  }
  return undefined;
}

function normalizeText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function inspectDictionary(
  dict: PDFDict,
  state: {
    uriActions: number;
    javascriptTokens: number;
    launchActions: number;
    openOrAdditionalActions: number;
    remoteOrSubmitActions: number;
    embeddedFileSpecs: number;
    hasDigitalSignatures: boolean;
    totalAnnotations: number;
    unappliedRedactionAnnotations: number;
    overlayAnnotations: number;
    externalUris: Set<string>;
  }
): void {
  const typeStr = nameToString(dict.lookup(PDFName.of("Type")));
  const subtypeStr = nameToString(dict.lookup(PDFName.of("Subtype")));
  const actionTypeStr = nameToString(dict.lookup(PDFName.of("S")));
  const fieldTypeStr = nameToString(dict.lookup(PDFName.of("FT")));

  const uriVal = dict.lookup(PDFName.of("URI"));
  if (uriVal !== undefined) {
    state.uriActions++;
    const decoded = decodePdfText(uriVal);
    if (decoded) {
      state.externalUris.add(decoded);
    }
  } else if (actionTypeStr === "/URI") {
    state.uriActions++;
  }

  if (
    dict.get(PDFName.of("JS")) !== undefined ||
    dict.get(PDFName.of("JavaScript")) !== undefined ||
    actionTypeStr === "/JavaScript"
  ) {
    state.javascriptTokens++;
  }

  if (actionTypeStr === "/Launch") {
    state.launchActions++;
  }

  if (
    dict.get(PDFName.of("OpenAction")) !== undefined ||
    dict.get(PDFName.of("AA")) !== undefined
  ) {
    state.openOrAdditionalActions++;
  }

  if (
    actionTypeStr === "/GoToR" ||
    actionTypeStr === "/SubmitForm" ||
    actionTypeStr === "/ImportData"
  ) {
    state.remoteOrSubmitActions++;
  }

  if (typeStr === "/Filespec" || dict.get(PDFName.of("EF")) !== undefined) {
    state.embeddedFileSpecs++;
  }

  if (typeStr === "/Sig" || fieldTypeStr === "/Sig") {
    state.hasDigitalSignatures = true;
  }

  const isAnnot =
    typeStr === "/Annot" ||
    (subtypeStr !== undefined && dict.get(PDFName.of("Rect")) !== undefined);
  if (isAnnot) {
    state.totalAnnotations++;
    if (subtypeStr === "/Redact") {
      state.unappliedRedactionAnnotations++;
    } else if (subtypeStr && OVERLAY_SUBTYPES.has(subtypeStr)) {
      state.overlayAnnotations++;
    }
  }

  for (const nestedKey of ["A", "OpenAction", "AA"]) {
    const nested = dict.get(PDFName.of(nestedKey));
    if (nested instanceof PDFDict) {
      inspectDictionary(nested, state);
    }
  }
}

export async function inspectPdfPrivacy(input: PdfInput): Promise<PrivacyReport> {
  const { bytes, doc } = await loadPdfSafely(input);

  const catalog = doc.catalog;
  const hasAcroForm = Boolean(catalog.lookup(PDFName.of("AcroForm")));
  const hasXmpMetadata = catalog.get(PDFName.of("Metadata")) !== undefined;

  const namesDict = catalog.lookup(PDFName.of("Names"));
  const hasCatalogEmbeddedFiles = Boolean(
    namesDict instanceof PDFDict && namesDict.lookup(PDFName.of("EmbeddedFiles"))
  );

  const state = {
    uriActions: 0,
    javascriptTokens: 0,
    launchActions: 0,
    openOrAdditionalActions: 0,
    remoteOrSubmitActions: 0,
    embeddedFileSpecs: 0,
    hasDigitalSignatures: false,
    totalAnnotations: 0,
    unappliedRedactionAnnotations: 0,
    overlayAnnotations: 0,
    externalUris: new Set<string>()
  };

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const dict =
      obj instanceof PDFDict ? obj : obj instanceof PDFStream ? obj.dict : undefined;
    if (!dict) continue;
    inspectDictionary(dict, state);
  }

  const hasEmbeddedFiles = hasCatalogEmbeddedFiles || state.embeddedFileSpecs > 0;

  const rawTokenScan = {
    uriTokens: countAsciiOccurrences(bytes, "/URI"),
    javascriptTokens:
      countAsciiOccurrences(bytes, "/JS") + countAsciiOccurrences(bytes, "/JavaScript"),
    launchTokens: countAsciiOccurrences(bytes, "/Launch")
  };

  const eofMarkerCount = countAsciiOccurrences(bytes, "%%EOF");
  const redactionAudit: RedactionAudit = {
    unappliedRedactionAnnotations: state.unappliedRedactionAnnotations,
    overlayAnnotations: state.overlayAnnotations,
    eofMarkerCount,
    hasIncrementalUpdates: eofMarkerCount > 1,
    totalAnnotations: state.totalAnnotations
  };

  const title = normalizeText(doc.getTitle());
  const author = normalizeText(doc.getAuthor());
  const subject = normalizeText(doc.getSubject());
  const creator = normalizeText(doc.getCreator());
  const producer = normalizeText(doc.getProducer());
  const keywords = normalizeText(doc.getKeywords());
  const creationDate = safeReadDateIso(() => doc.getCreationDate());
  const modificationDate = safeReadDateIso(() => doc.getModificationDate());

  const metadata: MetadataSummary = {
    title,
    author,
    subject,
    creator,
    producer,
    keywords,
    creationDate,
    modificationDate,
    hasXmpMetadata
  };

  const findings: PrivacyFinding[] = [];

  if (state.javascriptTokens > 0 || rawTokenScan.javascriptTokens > 0) {
    findings.push({
      code: "ACTIVE_SCRIPTS",
      severity: "high",
      message: `Detected JavaScript indicator(s) (parsed objects: ${state.javascriptTokens}, raw tokens: ${rawTokenScan.javascriptTokens}).`
    });
  }

  if (
    state.launchActions > 0 ||
    state.remoteOrSubmitActions > 0 ||
    rawTokenScan.launchTokens > 0
  ) {
    findings.push({
      code: "LAUNCH_OR_REMOTE_ACTIONS",
      severity: "high",
      message: `Detected external launch or remote/submit action(s) (launch: ${state.launchActions}, remote/submit: ${state.remoteOrSubmitActions}).`
    });
  }

  if (hasEmbeddedFiles) {
    findings.push({
      code: "EMBEDDED_FILES",
      severity: "high",
      message: `Document contains embedded file attachment reference(s) (${state.embeddedFileSpecs} filespec object(s)).`
    });
  }

  if (redactionAudit.unappliedRedactionAnnotations > 0) {
    findings.push({
      code: "UNAPPLIED_REDACTION_ANNOTATIONS",
      severity: "high",
      message: `Found ${redactionAudit.unappliedRedactionAnnotations} unapplied /Redact annotation(s); underlying content may still be recoverable.`
    });
  }

  if (hasXmpMetadata) {
    findings.push({
      code: "XMP_METADATA",
      severity: "medium",
      message:
        "Catalog contains an XMP XML /Metadata stream that can retain author, edit history, or tool identifiers."
    });
  }

  const presentInfoFields = [
    title && "Title",
    author && "Author",
    subject && "Subject",
    creator && "Creator",
    producer && "Producer",
    keywords && "Keywords"
  ].filter((x): x is string => Boolean(x));

  if (presentInfoFields.length > 0) {
    findings.push({
      code: "INFO_METADATA",
      severity: "medium",
      message: `Document Info dictionary exposes: ${presentInfoFields.join(", ")}.`
    });
  }

  if (state.uriActions > 0 || state.externalUris.size > 0) {
    findings.push({
      code: "EXTERNAL_URIS",
      severity: "medium",
      message: `Found ${state.uriActions} URI action(s) referencing ${state.externalUris.size} unique external link(s).`
    });
  }

  if (hasAcroForm) {
    findings.push({
      code: "ACROFORM_FIELDS",
      severity: "medium",
      message: "Document contains interactive AcroForm fields."
    });
  }

  if (redactionAudit.overlayAnnotations > 0) {
    findings.push({
      code: "OVERLAY_ANNOTATIONS",
      severity: "medium",
      message: `Found ${redactionAudit.overlayAnnotations} markup/shape annotation(s) that may visually cover text without removing underlying content.`
    });
  }

  if (redactionAudit.hasIncrementalUpdates) {
    findings.push({
      code: "INCREMENTAL_UPDATES",
      severity: "medium",
      message: `Detected ${eofMarkerCount} %%EOF markers indicating incremental updates; earlier document revisions may remain in the file bytes.`
    });
  }

  if (state.hasDigitalSignatures) {
    findings.push({
      code: "DIGITAL_SIGNATURES",
      severity: "low",
      message:
        "Document includes digital signature structure(s); rewriting or scrubbing metadata will invalidate existing signatures."
    });
  }

  let riskLevel: RiskLevel = "low";
  if (findings.some((f) => f.severity === "high")) {
    riskLevel = "high";
  } else if (findings.some((f) => f.severity === "medium")) {
    riskLevel = "medium";
  }

  return {
    pageCount: doc.getPageCount(),
    byteLength: bytes.byteLength,
    title,
    author,
    subject,
    creator,
    producer,
    keywords,
    metadata,
    hasXmpMetadata,
    hasAcroForm,
    hasEmbeddedFiles,
    hasDigitalSignatures: state.hasDigitalSignatures,
    externalUris: Array.from(state.externalUris),
    indicators: {
      uriActions: state.uriActions,
      javascriptTokens: state.javascriptTokens,
      launchActions: state.launchActions,
      openOrAdditionalActions: state.openOrAdditionalActions,
      remoteOrSubmitActions: state.remoteOrSubmitActions,
      embeddedFileSpecs: state.embeddedFileSpecs
    },
    rawTokenScan,
    redactionAudit,
    findings,
    riskLevel
  };
}
