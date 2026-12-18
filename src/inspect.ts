import { PDFDocument, PDFName } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import type { PdfInput, PrivacyReport } from "./types.js";

function toUint8Array(input: PdfInput): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new PdfPrivacyKitError("INVALID_INPUT", "Expected Uint8Array or ArrayBuffer.");
}

function countAsciiOccurrences(bytes: Uint8Array, needle: string): number {
  const target = new TextEncoder().encode(needle);
  if (target.length === 0 || bytes.length < target.length) return 0;

  let count = 0;
  for (let i = 0; i <= bytes.length - target.length; i++) {
    let match = true;
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) {
        match = false;
        break;
      }
    }
    if (match) {
      count++;
      i += target.length - 1;
    }
  }
  return count;
}

export async function inspectPdfPrivacy(input: PdfInput): Promise<PrivacyReport> {
  const bytes = toUint8Array(input);
  let doc: PDFDocument;

  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("encrypt")) {
      throw new PdfPrivacyKitError("ENCRYPTED_PDF", "Encrypted PDFs require decryption before inspection.");
    }
    throw new PdfPrivacyKitError("INVALID_INPUT", `Unable to parse PDF: ${msg}`);
  }

  const catalog = doc.catalog;
  const hasAcroForm = Boolean(catalog.lookup(PDFName.of("AcroForm")));
  const namesDict = catalog.lookup(PDFName.of("Names"));
  const hasEmbeddedFiles = Boolean(
    namesDict &&
      typeof namesDict === "object" &&
      "lookup" in namesDict &&
      (namesDict as { lookup: (k: PDFName) => unknown }).lookup(PDFName.of("EmbeddedFiles"))
  );

  const uriActions = countAsciiOccurrences(bytes, "/URI");
  const javascriptTokens =
    countAsciiOccurrences(bytes, "/JS") + countAsciiOccurrences(bytes, "/JavaScript");
  const launchActions = countAsciiOccurrences(bytes, "/Launch");

  let riskLevel: PrivacyReport["riskLevel"] = "low";
  if (javascriptTokens > 0 || launchActions > 0 || hasEmbeddedFiles) {
    riskLevel = "high";
  } else if (hasAcroForm || uriActions > 0 || Boolean(doc.getAuthor() || doc.getCreator())) {
    riskLevel = "medium";
  }

  return {
    pageCount: doc.getPageCount(),
    byteLength: bytes.byteLength,
    title: doc.getTitle() || undefined,
    author: doc.getAuthor() || undefined,
    subject: doc.getSubject() || undefined,
    creator: doc.getCreator() || undefined,
    producer: doc.getProducer() || undefined,
    hasAcroForm,
    hasEmbeddedFiles,
    indicators: {
      uriActions,
      javascriptTokens,
      launchActions
    },
    riskLevel
  };
}
