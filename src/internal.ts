import { PDFDocument, PDFHexString, PDFString } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import type { PdfInput } from "./types.js";

export function toUint8Array(input: PdfInput): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new PdfPrivacyKitError(
    "INVALID_INPUT",
    "Expected PDF input as Uint8Array or ArrayBuffer."
  );
}

export async function loadPdfSafely(input: PdfInput): Promise<{
  bytes: Uint8Array;
  doc: PDFDocument;
}> {
  const bytes = toUint8Array(input);
  if (bytes.byteLength === 0) {
    throw new PdfPrivacyKitError("INVALID_INPUT", "PDF input buffer is empty.");
  }

  try {
    const doc = await PDFDocument.load(bytes, {
      ignoreEncryption: false,
      updateMetadata: false
    });
    return { bytes, doc };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("encrypt")) {
      throw new PdfPrivacyKitError(
        "ENCRYPTED_PDF",
        "Encrypted PDFs require decryption before client-side processing."
      );
    }
    throw new PdfPrivacyKitError("INVALID_INPUT", `Unable to parse PDF: ${msg}`);
  }
}

export function countAsciiOccurrences(bytes: Uint8Array, needle: string): number {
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

export function decodePdfText(value: unknown): string | undefined {
  if (value instanceof PDFString || value instanceof PDFHexString) {
    const text = value.decodeText().trim();
    return text.length > 0 ? text : undefined;
  }
  return undefined;
}

export function safeReadDateIso(reader: () => Date | undefined): string | undefined {
  try {
    const value = reader();
    if (!value || Number.isNaN(value.getTime())) return undefined;
    return value.toISOString();
  } catch {
    return undefined;
  }
}
