import { PDFDocument } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import type { PdfInput } from "./types.js";

export async function mergePdfs(inputs: ReadonlyArray<PdfInput>): Promise<Uint8Array> {
  if (inputs.length === 0) {
    throw new PdfPrivacyKitError("INVALID_INPUT", "At least one PDF buffer is required to merge.");
  }

  const merged = await PDFDocument.create();

  for (const input of inputs) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const source = await PDFDocument.load(bytes);
    const indices = source.getPageIndices();
    const copiedPages = await merged.copyPages(source, indices);
    for (const page of copiedPages) {
      merged.addPage(page);
    }
  }

  return merged.save();
}
