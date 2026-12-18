import { PDFDocument } from "pdf-lib";
import { PdfPrivacyKitError } from "./errors.js";
import type { PageRange, PdfInput } from "./types.js";

export async function splitPdfByRanges(
  input: PdfInput,
  ranges: ReadonlyArray<PageRange>
): Promise<Uint8Array[]> {
  if (ranges.length === 0) {
    throw new PdfPrivacyKitError("INVALID_RANGE", "At least one page range is required.");
  }

  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const source = await PDFDocument.load(bytes);
  const totalPages = source.getPageCount();
  const outputs: Uint8Array[] = [];

  for (const range of ranges) {
    if (
      !Number.isInteger(range.start) ||
      !Number.isInteger(range.end) ||
      range.start < 1 ||
      range.end > totalPages ||
      range.start > range.end
    ) {
      throw new PdfPrivacyKitError(
        "INVALID_RANGE",
        `Invalid page range ${range.start}-${range.end} for document with ${totalPages} pages.`
      );
    }

    const doc = await PDFDocument.create();
    const indices: number[] = [];
    for (let p = range.start - 1; p <= range.end - 1; p++) {
      indices.push(p);
    }
    const pages = await doc.copyPages(source, indices);
    for (const page of pages) {
      doc.addPage(page);
    }
    outputs.push(await doc.save());
  }

  return outputs;
}
